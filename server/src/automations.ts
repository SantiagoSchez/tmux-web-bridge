import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { agentById, agentProblem } from '../../shared/agents.js';
import { nextRun, scheduleProblem, type Schedule } from '../../shared/schedule.js';
import type { Automation, AutomationInfo, AutomationRun, AutomationSchedule, ExtLaunchRequest, ExtLaunchResult, LaunchAutomation, PaneState } from '../../shared/types.js';
import { branchNameProblem, runWorktreeName, worktreeNameProblem } from '../../shared/worktree.js';
import type { ActivityLog } from './activity.js';
import type { HostMonitor } from './host.js';
import type { PushService } from './push.js';
import { INTERRUPTED } from './scheduled.js';
import type { LaunchedAt } from './tasks.js';
import { untilTyped } from './until-typed.js';

// Automations: prompts the hub launches on its own on a schedule (Settings ›
// Automatizaciones), as a task in a new window of a folder's space, optionally in a new
// worktree per run. Kept in dataDir/automations.json with their last runs. A run is saved as
// launching before it is launched, so a hub that stops in the middle leaves it on record, as
// an error. A run is skipped while an agent works, or waits for you, in the window of the last
// launched run or of a later one that failed, on the machine the automation runs on and while
// the tmux server of that window is running.

const MAX_AUTOMATIONS = 50;
const MAX_RUNS = 20;
const MAX_PROMPT = 10_000;
const TICK_MS = 20_000;

/** What the scheduler needs from the rest of the hub. */
export interface AutomationDeps {
  /**
   * Launches one run of `a` on its machine and answers once its agent runs; `onTyped` is told once
   * the line that starts it is typed. Throws why it could not.
   */
  launch(a: Automation, req: Omit<ExtLaunchRequest, 'host'>, onTyped?: (at: LaunchedAt) => void): Promise<ExtLaunchResult>;
  /** The state of a pane: undefined when it is gone, null when nothing runs in it. */
  paneState(host: string, pane: string): PaneState | null | undefined;
  /** The pid of the machine's tmux server, undefined when it is not known. */
  serverPid(host: string): number | undefined;
  now?: () => Date;
}

/** Still at it: its Claude is working or waiting for an answer. */
const BUSY: ReadonlySet<PaneState> = new Set(['busy', 'question', 'attention']);

/**
 * The runs whose window is looked at before the next one: those with a window, skipped ones aside,
 * and with no newer launched run on their machine, since an error does not say that no agent started.
 */
function checkedRuns(runs: AutomationRun[]): AutomationRun[] {
  const launchedOn = new Set<string | undefined>();
  return runs.filter((r) => {
    if (r.status === 'skipped' || !r.pane || launchedOn.has(r.host)) return false;
    if (r.status === 'launched') launchedOn.add(r.host);
    return true;
  });
}

/**
 * A history cut to MAX_RUNS once a run is put at its head: the oldest run that is not looked at goes,
 * or the oldest of all when every one is. The run just added goes only when it is a skipped one and
 * every other is looked at. One still being launched stays: its window is yet to come.
 */
function trimmed(runs: AutomationRun[]): AutomationRun[] {
  if (runs.length <= MAX_RUNS) return runs;
  const checked = new Set(checkedRuns(runs));
  const spare = runs.findLastIndex((r, i) => i > 0 && r.status !== 'launching' && !checked.has(r));
  const drop = spare > 0 ? spare : runs[0].status === 'skipped' ? 0 : runs.length - 1;
  return runs.filter((_, i) => i !== drop);
}

/** One of `info`: the scheduler only knows the automations that launch an agent. */
type LaunchInfo = LaunchAutomation & Pick<AutomationInfo, 'nextRun' | 'runs'>;

interface Saved {
  list: LaunchAutomation[];
  runs: Record<string, AutomationRun[]>;
}

/**
 * Events: 'change' (AutomationInfo[]), 'run' (Automation, AutomationRun).
 */
export class Automations extends EventEmitter {
  private readonly file: string;
  private list: LaunchAutomation[] = [];
  private runs: Record<string, AutomationRun[]> = {};
  /** When each enabled one runs next (epoch ms), from when the hub started or it changed: missed runs are not caught up. */
  private next = new Map<string, number>();
  private running = new Set<string>();
  /** The runs a stopped hub left being launched, errors by now, until `start` tells them. */
  private interrupted: [LaunchAutomation, AutomationRun][] = [];
  private ticking = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    dataDir: string,
    private readonly deps: AutomationDeps,
  ) {
    super();
    this.file = join(dataDir, 'automations.json');
    if (existsSync(this.file)) {
      try {
        const data = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<Saved>;
        this.list = (data.list ?? []).map((a) => sanitize(a, a.id)).filter((a): a is LaunchAutomation => !!a);
        this.runs = data.runs ?? {};
      } catch {
        console.warn('[automations] automations.json ilegible: sin automatizaciones');
      }
    }
    for (const a of this.list) {
      this.plan(a);
      for (const run of this.runs[a.id] ?? []) {
        // Saved without its machine: it is of the one the automation has as the file is read, which a later change does not move.
        run.host ??= a.host;
        // The window may be open already, so it is never launched again.
        if (run.status !== 'launching') continue;
        Object.assign(run, { status: 'error', message: INTERRUPTED });
        this.interrupted.push([a, run]);
      }
    }
    if (this.interrupted.length) this.write();
  }

  private get now(): Date {
    return this.deps.now?.() ?? new Date();
  }

  /** Starts the schedule. Call it once 'run' is listened to: the interrupted runs are told here. */
  start(): void {
    for (const [a, run] of this.interrupted.splice(0)) this.tell(a, run);
    this.timer ??= setInterval(() => void this.tick(), TICK_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private plan(a: LaunchAutomation): void {
    const at = a.enabled ? nextRun(a.schedule, this.now) : null;
    if (at) this.next.set(a.id, at.getTime());
    else this.next.delete(a.id);
  }

  private write(): void {
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify({ list: this.list, runs: this.runs } satisfies Saved, null, 2), { mode: 0o600 });
    renameSync(tmp, this.file);
  }

  private save(): void {
    this.write();
    this.emit('change', this.info);
  }

  get info(): LaunchInfo[] {
    return this.list.map((a) => ({ ...a, nextRun: this.next.get(a.id) ?? null, runs: this.runs[a.id] ?? [] }));
  }

  /** A new one (no id) or a change to one; returns it as kept. */
  upsert(raw: unknown): LaunchInfo {
    const id = typeof (raw as { id?: unknown })?.id === 'string' && (raw as { id: string }).id ? (raw as { id: string }).id : undefined;
    if (id && !this.list.some((a) => a.id === id)) throw new Error('Esa automatización ya no existe');
    if (!id && this.list.length >= MAX_AUTOMATIONS) throw new Error(`Como mucho ${MAX_AUTOMATIONS} automatizaciones`);
    const a = sanitize(raw, id ?? randomBytes(6).toString('hex'), true);
    if (!a) throw new Error('Automatización inválida');
    this.list = id ? this.list.map((x) => (x.id === id ? a : x)) : [...this.list, a];
    this.plan(a);
    this.save();
    return this.info.find((x) => x.id === a.id)!;
  }

  remove(id: string): void {
    if (!this.list.some((a) => a.id === id)) throw new Error('Esa automatización ya no existe');
    this.list = this.list.filter((a) => a.id !== id);
    delete this.runs[id];
    this.next.delete(id);
    this.save();
  }

  /** «Ejecutar ahora»: one run out of schedule (also skipped if the last one is still at it). */
  async runNow(id: string): Promise<AutomationRun> {
    const a = this.list.find((x) => x.id === id);
    if (!a) throw new Error('Esa automatización ya no existe');
    return this.run(a, true);
  }

  /**
   * Starts those whose time came, one window at a time, and answers once the last one has typed its
   * line: each run is recorded when its launch ends (exported for the tests; the timer calls it).
   */
  async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      await this.startDue();
    } finally {
      this.ticking = false;
    }
  }

  private async startDue(): Promise<void> {
    const now = this.now.getTime();
    const due = this.list.filter((a) => a.enabled && (this.next.get(a.id) ?? Infinity) <= now);
    for (const a of due) {
      // The next one is planned before running, so a slow launch never runs it twice.
      const after = nextRun(a.schedule, new Date(now));
      if (after) this.next.set(a.id, after.getTime());
      else this.next.delete(a.id);
      await untilTyped((typed) => this.run(a, false, typed), `[automations] ${a.name}`);
    }
  }

  private async run(a: LaunchAutomation, manual: boolean, onTyped?: () => void): Promise<AutomationRun> {
    if (this.running.has(a.id)) return this.skip(a, { at: Date.now(), status: 'skipped', manual, message: 'Ya se estaba lanzando' });
    // A pane id says nothing by itself: each tmux server counts its own.
    const server = this.deps.serverPid(a.host);
    const atWork = checkedRuns(this.runs[a.id] ?? []).find((r) => {
      if (r.host !== a.host || (r.serverPid != null && server !== undefined && r.serverPid !== server)) return false;
      const state = this.deps.paneState(a.host, r.pane!);
      return !!state && BUSY.has(state);
    });
    if (atWork) {
      return this.skip(a, { at: Date.now(), status: 'skipped', manual, message: 'La anterior seguía trabajando', session: atWork.session, window: atWork.window, pane: atWork.pane });
    }
    this.running.add(a.id);
    const worktree = a.worktree ? runWorktreeName(a.name, this.now) : undefined;
    // One entry of the history from here to the end of the launch.
    const run: AutomationRun = { at: Date.now(), status: 'launching', manual, worktree };
    try {
      this.keep(a, run);
      const req: Omit<ExtLaunchRequest, 'host'> = { target: a.target, prompt: a.prompt, name: worktree ?? a.name };
      if (worktree) req.worktree = worktree;
      if (a.base) req.base = a.base;
      req.skipPermissions = a.skipPermissions;
      req.agent = a.agent;
      const r = await this.deps.launch(a, req, (at) => {
        Object.assign(run, at, { host: a.host });
        this.save();
        onTyped?.();
      });
      Object.assign(run, { status: 'launched', session: r.session, window: r.window, pane: r.pane, ...(r.notice ? { notice: r.notice } : {}) });
    } catch (err) {
      Object.assign(run, { status: 'error', message: (err as Error).message });
    } finally {
      this.running.delete(a.id);
    }
    this.save();
    return this.tell(a, run);
  }

  /** Puts a run at the head of the history of `a`, unless it has been deleted. */
  private keep(a: LaunchAutomation, run: AutomationRun): void {
    if (!this.list.some((x) => x.id === a.id)) return;
    this.runs[a.id] = trimmed([run, ...(this.runs[a.id] ?? [])]);
    this.save();
  }

  private skip(a: LaunchAutomation, run: AutomationRun): AutomationRun {
    this.keep(a, run);
    return this.tell(a, run);
  }

  /** Tells of a run that has ended. */
  private tell(a: LaunchAutomation, run: AutomationRun): AutomationRun {
    console.log(`[automations] ${a.name}: ${run.status}${run.message ? ` (${run.message})` : ''}`);
    this.emit('run', a, run);
    return run;
  }
}

/** A run of `a` into «Actividad», and one that did not launch to a push too: nobody is watching when it should have. */
export function reportAutomationRun(
  deps: { activity: Pick<ActivityLog, 'add'>; push: Pick<PushService, 'send'> },
  host: Pick<HostMonitor, 'name' | 'findPane'> | undefined,
  a: Automation,
  run: AutomationRun,
): void {
  // Only a run that has ended is told. The scheduler writes no messages, so it makes no run that is sending or sent.
  if (run.status === 'launching' || run.status === 'sending' || run.status === 'sent') return;
  const hostName = host?.name ?? a.host;
  if (run.status === 'launched') {
    const win = run.pane ? host?.findPane(run.pane) : null;
    deps.activity.add({ kind: 'launch', source: 'automation', host: a.host, hostName, space: win?.session.name, window: run.window, windowName: win?.window.name, pane: run.pane, text: a.name });
  } else {
    deps.activity.add({ kind: run.status, source: 'automation', host: a.host, hostName, window: run.window, windowName: a.name, pane: run.pane, text: run.message });
  }
  if (run.status !== 'error') return;
  void deps.push.send({ title: `⚠️ ${a.name}`, body: `La automatización no se ha podido lanzar: ${run.message ?? 'error'}`, tag: `automation:${a.id}`, url: '/' }, { about: { kind: 'activity' } });
}

/** An automation as kept, from what the panel sent; null (or, `strict`, an error) when it is not one. */
function sanitize(raw: unknown, id: string, strict = false): LaunchAutomation | null {
  const fail = (why: string) => {
    if (strict) throw new Error(why);
    return null;
  };
  if (!raw || typeof raw !== 'object') return fail('Automatización inválida');
  const x = raw as Partial<LaunchAutomation>;
  const name = typeof x.name === 'string' ? x.name.replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 60) : '';
  if (!name) return fail('Falta el nombre');
  if (typeof x.host !== 'string' || !x.host) return fail('Falta la máquina');
  const t = x.target as { folder?: unknown; sub?: unknown } | undefined;
  if (!t || typeof t.folder !== 'string' || !t.folder) return fail('Falta la carpeta');
  if (t.sub !== undefined && typeof t.sub !== 'string') return fail('Carpeta inválida');
  const prompt = typeof x.prompt === 'string' ? x.prompt.trim() : '';
  if (!prompt) return fail('Falta el prompt');
  if (prompt.length > MAX_PROMPT) return fail('El prompt es demasiado largo');
  const problem = scheduleProblem(x.schedule);
  if (problem) return fail(problem);
  // Saved without an agent (before they were chosen), or with one this hub does not know: Claude Code, as it launched.
  const unknownAgent = agentProblem(x.agent);
  if (unknownAgent && strict) return fail(unknownAgent);
  const agent = (x.agent && agentById(x.agent)?.id) || 'claude';
  // The base of each run's worktree: only with worktrees; empty, each run launches without one.
  const branch = x.worktree === true && typeof x.base === 'string' ? x.base.trim() : '';
  if (x.worktree === true) {
    const wt = worktreeNameProblem(runWorktreeName(name, new Date()));
    if (wt) return fail(wt);
    const bad = branch && branchNameProblem(branch);
    if (bad) return fail(bad);
  }
  const s = x.schedule as AutomationSchedule;
  // The scheduler runs only what repeats: a one-off and the limits' schedule have no next time to plan.
  if (s.kind === 'once' || s.kind === 'limits') return fail('Horario desconocido');
  const schedule: Schedule =
    s.kind === 'days' ? { kind: 'days', days: [...new Set(s.days)].sort(), time: s.time } : s.kind === 'every' ? { kind: 'every', hours: s.hours, minute: s.minute } : { kind: 'cron', expr: s.expr.trim().replace(/\s+/g, ' ') };
  return {
    id,
    name,
    enabled: x.enabled !== false,
    host: x.host,
    target: t.sub ? { folder: t.folder, sub: t.sub } : { folder: t.folder },
    prompt,
    worktree: x.worktree === true,
    ...(branch ? { base: branch } : {}),
    skipPermissions: x.skipPermissions === true,
    agent,
    schedule,
  };
}
