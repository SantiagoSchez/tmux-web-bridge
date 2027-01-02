import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { checkAgentText, fromAutomation } from '../../shared/agent-messages.js';
import { agentById, agentProblem, allowsLimitsSchedule } from '../../shared/agents.js';
import { isFinished } from '../../shared/automation-list.js';
import type { MachineAccountUsage } from '../../shared/rotation.js';
import { limitsDue, nextRun, scheduleProblem } from '../../shared/schedule.js';
import type {
  AgentMessage,
  AgentRef,
  Automation,
  AutomationInfo,
  AutomationLimits,
  AutomationRun,
  AutomationSchedule,
  ExtLaunchRequest,
  ExtLaunchResult,
  LaunchAutomation,
  MessageAutomation,
  PaneState,
  ScheduledMessage,
} from '../../shared/types.js';
import { branchNameProblem, runWorktreeName, worktreeNameProblem } from '../../shared/worktree.js';
import type { ActivityLog } from './activity.js';
import type { HostMonitor } from './host.js';
import type { PushService } from './push.js';
import type { LaunchedAt } from './tasks.js';
import { untilTyped } from './until-typed.js';

// Automations: what the hub does on its own at the times the owner sets, launching a prompt as a
// new agent (a window of a folder's space, optionally in a new worktree per run) or writing it to
// an agent already open, once or on a schedule that repeats, the weekly limit of an account
// among them. Kept in dataDir/automations.json with their last runs. A run is saved as launching
// before it is launched, so a hub that stops in the middle leaves it on record, as an error, and
// never repeats it. A message handed to the agents' messages is then a run in sending, which ends
// as its message does. A repeating one is skipped while its message waits, or while an agent
// works, or waits for you, in the window of the last launched run or of a later one that failed,
// on the machine the automation runs on and while the tmux server of that window is running. A one-off that has had its run is
// finished: it stays 7 days. One whose time passed while the hub was stopped runs on the first
// check, marked late; the others wait for their next time.

/** Finished ones aside. */
const MAX_AUTOMATIONS = 50;
const MAX_RUNS = 20;
const MAX_OLDER_RUNS = 30;
const MAX_PROMPT = 10_000;
/** How many weekly windows an automation of the limits remembers it ran in. */
const MAX_WINDOWS = 10;
const TICK_MS = 20_000;
/** How long a finished one-off stays after its run. */
const KEEP_MS = 7 * 86_400_000;
/** A one-off run later than this after its time is late: the hub was stopped at it (longer than a tick). */
const LATE_MS = 60_000;
/** Why a launch the hub was stopped in did not end. */
const INTERRUPTED = 'El hub se reinició mientras lo lanzaba';
/** Why a run is skipped while the message of an earlier one has not reached its agent. */
const WAITING = 'El mensaje anterior seguía esperando a su agente';
/** Why a run in sending ends when its message is no longer in the hub's store: it may have reached the agent. */
const LOST = 'No se sabe si llegó: el hub ya no conserva el mensaje';
/** Why the message of an automation is withdrawn. */
const PAUSED = 'Se pausó antes de entregar el mensaje';
const DELETED = 'Se borró antes de entregar el mensaje';
const LAUNCHING = 'Esa automatización se está lanzando';
const PASSED = 'Esa hora ya ha pasado';
const WINDOW_ID = /^@\d+$/;
const PANE_ID = /^%\d+$/;
/** The format of automations.json: the one before had none, and kept the one-offs in scheduled.json. */
const VERSION = 2;

/** What the scheduler needs from the rest of the hub. */
export interface AutomationDeps {
  /**
   * Launches one run of `a` on its machine and answers once its agent runs; `onTyped` is told once
   * the line that starts it is typed. Throws why it could not.
   */
  launch(a: LaunchAutomation, req: Omit<ExtLaunchRequest, 'host'>, onTyped?: (at: LaunchedAt) => void): Promise<ExtLaunchResult>;
  /** Writes the message of `a` to its agent and answers with the id of its AgentMessage. Throws why it could not. */
  write(a: MessageAutomation): Promise<number>;
  /** Ends that message as rejected with `reason`, unless it no longer waits for its agent. */
  withdraw(automation: string, messageId: number, reason: string): void;
  /** The AgentMessage of that id; undefined once it is no longer kept. */
  message(id: number): AgentMessage | undefined;
  /** The agent `ref` names as the hub sees it now, renamed, moved or closed: `ref` itself when nothing of it changed. */
  follow(ref: AgentRef): AgentRef;
  /** Why the machine, or the folder of a launch on it, is not one of the hub's, or null. */
  check(host: string, target?: LaunchAutomation['target']): string | null;
  /** Whether the machine answers. */
  connected(host: string): boolean;
  /** The Claude account of the machine and what it has used of its limits; null when not known. */
  usage(host: string): MachineAccountUsage | null;
  /** The state of a pane: undefined when it is gone, null when nothing runs in it. */
  paneState(host: string, pane: string): PaneState | null | undefined;
  /** The pid of the machine's tmux server, undefined when it is not known. */
  serverPid(host: string): number | undefined;
  /**
   * Closes the windows earlier runs left open on `host`, where nothing is left to see nor to lose,
   * and writes in each run what became of it (automation-cleanup.ts).
   */
  closeEarlier(host: string, runs: readonly AutomationRun[]): Promise<void>;
  now?: () => Date;
}

/** A refusal, with the HTTP status the route answers. */
export class AutomationError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409,
  ) {
    super(message);
  }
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
 * A history cut once a run is put at its head: the last MAX_RUNS runs whatever became of them, and
 * up to MAX_OLDER_RUNS older ones still of use: one whose window holds the next run, one left open,
 * to be looked at again, one still being launched and one whose message waits. Past that number the
 * oldest left open goes first, then the oldest of the rest, and never one being launched or waiting.
 */
function trimmed(runs: AutomationRun[]): AutomationRun[] {
  if (runs.length <= MAX_RUNS) return runs;
  const checked = new Set(checkedRuns(runs));
  const underWay = (r: AutomationRun) => r.status === 'launching' || r.status === 'sending';
  const older = runs.slice(MAX_RUNS).filter((r) => checked.has(r) || r.kept !== undefined || underWay(r));
  while (older.length > MAX_OLDER_RUNS) {
    let drop = older.findLastIndex((r) => r.kept !== undefined && !underWay(r));
    if (drop < 0) drop = older.findLastIndex((r) => !underWay(r));
    if (drop < 0) break;
    older.splice(drop, 1);
  }
  return [...runs.slice(0, MAX_RUNS), ...older];
}

/** Whether `b` does the same kind of thing as `a`, on the same machine and, when it launches, in the same folder. */
function samePlace(a: Automation, b: Automation): boolean {
  if (a.does === 'message' || b.does === 'message') return a.does === b.does && a.host === b.host;
  return a.host === b.host && a.target.folder === b.target.folder && a.target.sub === b.target.sub;
}

interface Saved {
  version: number;
  list: Automation[];
  runs: Record<string, AutomationRun[]>;
}

type LimitsSchedule = Extract<AutomationSchedule, { kind: 'limits' }>;

/**
 * Events: 'change' (AutomationInfo[]), 'run' (Automation, AutomationRun).
 */
export class Automations extends EventEmitter {
  private readonly file: string;
  private list: Automation[] = [];
  private runs: Record<string, AutomationRun[]> = {};
  /** When each enabled one that repeats runs next (epoch ms), from when the hub started or it changed: missed runs are not caught up. */
  private next = new Map<string, number>();
  private running = new Set<string>();
  /** The list as the devices were last told it, as JSON. */
  private told = '';
  /** The last closing of earlier runs asked for by each automation, done or not. */
  private readonly closings = new Map<string, Promise<void>>();
  /** The runs a stopped hub left being launched, errors by now, until `start` tells them. */
  private interrupted: [Automation, AutomationRun][] = [];
  private ticking = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    dataDir: string,
    private readonly deps: AutomationDeps,
  ) {
    super();
    this.file = join(dataDir, 'automations.json');
    const scheduled = join(dataDir, 'scheduled.json');
    const saved = readJson<Partial<Saved>>(this.file);
    this.list = (Array.isArray(saved?.list) ? saved.list : []).flatMap((a) => {
      const read = sanitize(a, a?.id);
      if (!read) console.warn(`[automations] «${a?.name}» ilegible: se descarta`);
      return read ?? [];
    });
    this.runs = saved?.runs ?? {};
    // A file that cannot be read is only written over when there are messages to bring in.
    if (saved ? saved.version !== VERSION : existsSync(scheduled)) this.migrate(scheduled);
    // Read into the write above and never again: a hub stopped before this only has this left to do.
    if (existsSync(scheduled)) renameSync(scheduled, join(dataDir, 'scheduled.v1.json'));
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

  /**
   * Brings the files of the earlier version into one write: each scheduled message becomes a one-off
   * with its id and time, and its result the only run of its history. The file written over is copied
   * first, and until that write is done both stay as they were, so each message is brought in once.
   */
  private migrate(scheduled: string): void {
    if (existsSync(this.file)) copyFileSync(this.file, this.file.replace(/json$/, 'v1.json'));
    const old = readJson<{ list?: ScheduledMessage[] }>(scheduled)?.list;
    for (const m of Array.isArray(old) ? old : []) {
      if (!m || typeof m.id !== 'string' || typeof m.at !== 'number') continue;
      const a = sanitize({ ...m, enabled: true, schedule: { kind: 'once', at: m.at } }, m.id);
      if (!a) continue;
      this.list.push(a);
      const run = runOfMessage(m, this.now.getTime());
      if (run) this.runs[a.id] = [run];
    }
    this.write();
  }

  private get now(): Date {
    return this.deps.now?.() ?? new Date();
  }

  /**
   * Starts the schedule, its first check one interval from now. Call it once 'run' is listened to:
   * the interrupted runs are told here, and those whose message ended while the hub was stopped.
   */
  start(): void {
    // What the first panel to connect finds: nothing to tell anyone until it changes.
    this.told = JSON.stringify(this.info);
    for (const [a, run] of this.interrupted.splice(0)) this.tell(a, run);
    this.messagesChanged();
    // Nothing waits for a check of the timer: a rejection of one would end the hub.
    this.timer ??= setInterval(() => void this.tick().catch((err: unknown) => console.warn(`[automations] no se han podido revisar: ${(err as Error).message}`)), TICK_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Ends the runs in sending whose message has ended or is gone. Call it on each change of the messages. */
  messagesChanged(): void {
    const ended: [Automation, AutomationRun][] = [];
    for (const a of this.list) {
      for (const run of this.runs[a.id] ?? []) {
        const outcome = run.status === 'sending' ? this.outcome(a, run) : undefined;
        if (!outcome) continue;
        Object.assign(run, outcome);
        ended.push([a, run]);
      }
    }
    if (!ended.length) return;
    this.save();
    for (const [a, run] of ended) this.tell(a, run);
  }

  /** How a run in sending of `a` ends, as its message did; undefined while it waits. */
  private outcome(a: Automation, run: AutomationRun): Pick<AutomationRun, 'status' | 'message'> | undefined {
    const m = this.deps.message(run.messageId!);
    // The number alone is not enough: a store that lost its file numbers from the start again.
    if (!m || !fromAutomation(m.from) || m.from.automation !== a.id) return { status: 'error', message: LOST };
    if (m.status === 'delivered') return { status: 'sent' };
    // Only a pause or a delete rejects one: nobody is asked about the message of an automation.
    if (m.status === 'rejected') return { status: 'skipped', message: m.reason };
    if (m.status === 'failed' || m.status === 'expired') return { status: 'error', message: m.reason ?? 'El mensaje no se pudo entregar' };
    return undefined;
  }

  /** Sets when one that repeats runs after `from`. */
  private plan(a: Automation, from = this.now): void {
    const at = a.enabled ? nextRun(a.schedule, from) : null;
    if (at) this.next.set(a.id, at.getTime());
    else this.next.delete(a.id);
  }

  private write(): void {
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify({ version: VERSION, list: this.list, runs: this.runs } satisfies Saved, null, 2), { mode: 0o600 });
    renameSync(tmp, this.file);
  }

  private save(): void {
    this.write();
    this.publish();
  }

  /**
   * Emits 'change' when the list is not the one last told, and returns it. What holds back an
   * automation of the limits changes with nothing saved, so each check calls it, and so does a panel
   * that connects: what it is given is then what the others hold.
   */
  publish(): AutomationInfo[] {
    const list = this.info;
    const json = JSON.stringify(list);
    if (json !== this.told) {
      this.told = json;
      this.emit('change', list);
    }
    return list;
  }

  get info(): AutomationInfo[] {
    return this.list.map((a) => this.infoOf(a));
  }

  private infoOf(a: Automation): AutomationInfo {
    return {
      ...a,
      nextRun: this.nextOf(a),
      runs: this.runs[a.id] ?? [],
      ...(a.schedule.kind === 'limits' && { limits: this.look(a, a.schedule).limits }),
    };
  }

  private nextOf(a: Automation): number | null {
    if (a.schedule.kind !== 'once') return this.next.get(a.id) ?? null;
    // Its time even once it has passed: a one-off the hub was stopped at is still to run.
    return a.enabled && !this.finished(a) ? a.schedule.at : null;
  }

  private finished(a: Automation): boolean {
    return isFinished({ ...a, runs: this.runs[a.id] ?? [] });
  }

  private find(id: string): Automation {
    const a = this.list.find((x) => x.id === id);
    if (!a) throw new AutomationError('Esa automatización ya no existe', 404);
    return a;
  }

  /** Refuses a one-off that has had its run, or is having it: it is neither changed nor run again. */
  private notFinished(a: Automation): void {
    if (this.finished(a)) throw new AutomationError(this.running.has(a.id) ? LAUNCHING : 'Esa automatización ya se ha ejecutado', 409);
  }

  /** Changes what is kept of an automation, without saving it. */
  private patch(a: Automation, change: Partial<Pick<Automation, 'enabled' | 'ranIn'>>): Automation {
    const changed = { ...a, ...change };
    this.list = this.list.map((x) => (x.id === a.id ? changed : x));
    return changed;
  }

  /** A new one (no id) or a change to one; returns it as kept. */
  upsert(raw: unknown): AutomationInfo {
    const id = typeof (raw as { id?: unknown })?.id === 'string' && (raw as { id: string }).id ? (raw as { id: string }).id : undefined;
    const current = id ? this.find(id) : undefined;
    if (current) {
      this.notFinished(current);
      if (this.running.has(current.id)) throw new AutomationError(LAUNCHING, 409);
    } else if (this.list.filter((a) => !this.finished(a)).length >= MAX_AUTOMATIONS) {
      throw new AutomationError(`Como mucho ${MAX_AUTOMATIONS} automatizaciones`, 400);
    }
    const now = this.now;
    const a = sanitize(raw, id ?? randomBytes(6).toString('hex'), now);
    if (!a) throw new AutomationError('Automatización inválida', 400);
    // One that keeps its place is saved though the hub no longer knows it, to be paused or edited.
    const refused = current && samePlace(current, a) ? null : this.deps.check(a.host, a.does === 'message' ? undefined : a.target);
    if (refused) throw new AutomationError(refused, 400);
    if (current?.ranIn) a.ranIn = current.ranIn;
    // One that stops repeating is finished by its runs from now on, not by those in its history.
    const since = a.schedule.kind !== 'once' || !current ? undefined : current.schedule.kind === 'once' ? current.onceSince : now.getTime();
    if (since !== undefined) a.onceSince = since;
    this.list = current ? this.list.map((x) => (x.id === id ? a : x)) : [...this.list, a];
    this.plan(a);
    this.save();
    if (current?.enabled && !a.enabled) this.withdraw(a.id, this.runs[a.id] ?? [], PAUSED);
    return this.infoOf(a);
  }

  /** Pauses or resumes one, leaving the rest of it as it is. A one-off whose time has passed needs a new one first. */
  setEnabled(id: string, enabled: boolean): AutomationInfo {
    const a = this.find(id);
    this.notFinished(a);
    if (enabled && !a.enabled && a.schedule.kind === 'once' && a.schedule.at <= this.now.getTime()) throw new AutomationError(PASSED, 400);
    const changed = this.patch(a, { enabled });
    this.plan(changed);
    this.save();
    if (a.enabled && !enabled) this.withdraw(id, this.runs[id] ?? [], PAUSED);
    return this.infoOf(changed);
  }

  /** Pauses those of a machine that leaves the hub, without checking what they name there. */
  pauseHost(host: string): void {
    const paused = this.list.filter((a) => a.host === host && a.enabled && !this.finished(a));
    if (!paused.length) return;
    for (const a of paused) this.plan(this.patch(a, { enabled: false }));
    this.save();
    for (const a of paused) this.withdraw(a.id, this.runs[a.id] ?? [], PAUSED);
  }

  /** Removes one, also while it launches: that launch goes on, and leaves nothing here. */
  remove(id: string): void {
    this.find(id);
    const runs = this.runs[id] ?? [];
    this.forget(id);
    this.save();
    this.withdraw(id, runs, DELETED);
  }

  /** Has the messages of automation `id` that `runs` still wait for withdrawn, each ending its run saying `reason`. */
  private withdraw(id: string, runs: readonly AutomationRun[], reason: string): void {
    for (const run of runs) if (run.status === 'sending') this.deps.withdraw(id, run.messageId!, reason);
  }

  private forget(id: string): void {
    this.list = this.list.filter((a) => a.id !== id);
    delete this.runs[id];
    this.next.delete(id);
  }

  /** «Ejecutar ahora»: one run out of schedule (also skipped if the last one is still at it). */
  async runNow(id: string): Promise<AutomationRun> {
    const a = this.find(id);
    this.notFinished(a);
    return this.run(a, true);
  }

  /**
   * Follows the agents of the messages, drops the one-offs that finished more than 7 days ago and
   * starts those that are due, one window at a time, answering once the last one has typed its line: each run is recorded when its launch ends
   * (exported for the tests; the timer calls it).
   */
  async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      this.prune();
      this.followAgents();
      await this.startDue();
      this.publish();
    } finally {
      this.ticking = false;
    }
  }

  private prune(): void {
    const before = this.now.getTime() - KEEP_MS;
    const old = this.list.filter((a) => this.finished(a) && this.runs[a.id][0].at < before);
    if (!old.length) return;
    for (const a of old) this.forget(a.id);
    this.save();
  }

  /** Keeps the agent each unfinished message writes to as the hub sees it now: its new name, its worktree once closed. */
  private followAgents(): void {
    let changed = false;
    this.list = this.list.map((a) => {
      if (a.does !== 'message' || this.finished(a)) return a;
      let to: AgentRef;
      try {
        to = this.deps.follow(a.to);
      } catch (err) {
        console.warn(`[automations] ${a.name}: no se ha podido seguir a su agente: ${(err as Error).message}`);
        return a;
      }
      if (to === a.to) return a;
      changed = true;
      return { ...a, to };
    });
    if (changed) this.save();
  }

  /** Whether the check at `now` starts `a`, with the window it is due in when its schedule is that of the limits. */
  private due(a: Automation, now: number): { window?: string } | null {
    if (!a.enabled) return null;
    if (a.schedule.kind === 'once') return a.schedule.at <= now && !this.finished(a) ? {} : null;
    if (a.schedule.kind !== 'limits') return (this.next.get(a.id) ?? Infinity) <= now ? {} : null;
    // It waits, with nothing on record, rather than be skipped or fail: that would use up its week.
    const { window } = this.running.has(a.id) ? {} : this.look(a, a.schedule);
    return window ? { window } : null;
  }

  /** What is known of the account of an automation of the limits, what holds it back now, and else the window it is due in. */
  private look(a: Automation, schedule: LimitsSchedule): { limits: AutomationLimits; window?: string } {
    const now = this.now;
    const usage = this.deps.usage(a.host);
    const verdict = limitsDue(schedule, usage, a.ranIn ?? [], now);
    const waiting = !this.deps.connected(a.host) ? 'away' : this.unsent(a) || this.atWork(a) ? 'working' : verdict.kind === 'run' ? undefined : verdict.kind;
    const reset = (usage?.usage.sevenReset ?? 0) * 1000;
    return {
      limits: {
        ...(usage && reset > now.getTime() && { reset, left: Math.floor(100 - usage.usage.seven) }),
        ...(waiting && { waiting }),
      },
      ...(!waiting && verdict.kind === 'run' && { window: verdict.window }),
    };
  }

  private async startDue(): Promise<void> {
    const now = this.now.getTime();
    for (const { id } of this.list.filter((a) => this.due(a, now))) {
      // Read again after each launch: it may have been run, moved, paused or removed meanwhile.
      let a = this.list.find((x) => x.id === id);
      const due = a && this.due(a, now);
      if (!a || !due) continue;
      // The week is used up in the same save as its run, whatever becomes of it.
      if (due.window) a = this.patch(a, { ranIn: [...(a.ranIn ?? []), due.window].slice(-MAX_WINDOWS) });
      // The next one is planned before running, so a slow launch never runs it twice.
      this.plan(a, new Date(now));
      const starting = a;
      await untilTyped((typed) => this.run(starting, false, typed), `[automations] ${starting.name}`);
    }
  }

  /** Whether the message of an earlier run of `a` still waits for its agent. */
  private unsent(a: Automation): boolean {
    return !!this.runs[a.id]?.some((r) => r.status === 'sending');
  }

  /** The earlier run of `a` whose agent is still at work. A message leaves no window of its own. */
  private atWork(a: Automation): AutomationRun | undefined {
    if (a.does === 'message') return undefined;
    // A pane id says nothing by itself: each tmux server counts its own.
    const server = this.deps.serverPid(a.host);
    return checkedRuns(this.runs[a.id] ?? []).find((r) => {
      if (r.host !== a.host || (r.serverPid != null && server !== undefined && r.serverPid !== server)) return false;
      const state = this.deps.paneState(a.host, r.pane!);
      return !!state && BUSY.has(state);
    });
  }

  private async run(a: Automation, manual: boolean, onTyped?: () => void): Promise<AutomationRun> {
    const at = this.now.getTime();
    if (this.running.has(a.id)) return this.skip(a, { at, status: 'skipped', manual, message: 'Ya se estaba lanzando' });
    const once = a.schedule.kind === 'once' ? a.schedule.at : undefined;
    // A one-off is never skipped for an earlier run: it has no next time.
    if (once === undefined && this.unsent(a)) return this.skip(a, { at, status: 'skipped', manual, message: WAITING });
    const atWork = once === undefined ? this.atWork(a) : undefined;
    if (atWork) {
      // Its window, with the machine and the tmux server without which an id names no window.
      const { session, window, pane, host, serverPid } = atWork;
      return this.skip(a, { at, status: 'skipped', manual, message: 'La anterior seguía trabajando', session, window, pane, host, ...(serverPid !== undefined && { serverPid }) });
    }
    this.running.add(a.id);
    // One entry of the history from here to the end of the launch.
    const run: AutomationRun = { at, status: 'launching', manual };
    const due = manual ? undefined : once;
    if (due !== undefined && at > due + LATE_MS) run.late = true;
    try {
      if (a.does === 'message') {
        this.keep(a, run);
        const messageId = await this.deps.write(a);
        // Paused or deleted while it was being handed over. Withdrawn before the run names it, so it ends once.
        const now = this.list.find((x) => x.id === a.id);
        const why = !now ? DELETED : a.enabled && !now.enabled ? PAUSED : undefined;
        if (why) this.deps.withdraw(a.id, messageId, why);
        Object.assign(run, { status: 'sending', messageId });
        // The store may have ended it before its id was here: an idle agent takes it at once.
        Object.assign(run, this.outcome(a, run));
      } else {
        // Named after the time it was due, which for a one-off run late is not now. Two runs by hand in
        // a minute would share one, and neither could be closed while the other is there.
        if (a.worktree) run.worktree = runWorktreeName(a.name, new Date(due ?? at), (this.runs[a.id] ?? []).map((r) => r.worktree));
        this.keep(a, run);
        await this.launch(a, run, onTyped);
      }
    } catch (err) {
      Object.assign(run, { status: 'error', message: (err as Error).message });
    } finally {
      this.running.delete(a.id);
    }
    this.save();
    // Skipped here only as its message was withdrawn: one deleted leaves nothing behind.
    if (run.status === 'skipped' && !this.list.some((x) => x.id === a.id)) return run;
    this.tell(a, run);
    // A one-off has no switch, and a message opens no window.
    if (run.status === 'launched' && a.does !== 'message' && a.closeEarlier && a.schedule.kind !== 'once') this.closeEarlier(a.id, run);
    return run;
  }

  /**
   * Has the windows of the runs before `latest` closed, once any closing of this automation still
   * under way ends. Nothing waits for it: the new run is recorded and answered as it is.
   */
  private closeEarlier(id: string, latest: AutomationRun): void {
    const closed = (this.closings.get(id) ?? Promise.resolve())
      .then(async () => {
        const runs = this.runs[id] ?? [];
        const from = runs.indexOf(latest);
        // A skipped run names the window of an earlier one, which only that one closes.
        const earlier = from < 0 ? [] : runs.slice(from + 1).filter((r) => r.status !== 'skipped' && r.host && r.pane && !r.closed);
        if (!earlier.length) return;
        // An automation moved to another machine left windows on the one it ran on.
        for (const host of new Set(earlier.map((r) => r.host!))) await this.deps.closeEarlier(host, earlier.filter((r) => r.host === host));
        this.save();
      })
      .catch((err: unknown) => console.warn(`[automations] no se pudieron cerrar las ejecuciones anteriores: ${(err as Error).message}`));
    this.closings.set(id, closed);
  }

  private async launch(a: LaunchAutomation, run: AutomationRun, onTyped?: () => void): Promise<void> {
    const { worktree } = run;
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
  }

  /** Puts a run at the head of the history of `a`, unless it has been deleted. */
  private keep(a: Automation, run: AutomationRun): void {
    if (!this.list.some((x) => x.id === a.id)) return;
    this.runs[a.id] = trimmed([run, ...(this.runs[a.id] ?? [])]);
    this.save();
  }

  private skip(a: Automation, run: AutomationRun): AutomationRun {
    this.keep(a, run);
    return this.tell(a, run);
  }

  /** Tells of a run that has ended, or of a message now waiting for its agent. */
  private tell(a: Automation, run: AutomationRun): AutomationRun {
    console.log(`[automations] ${a.name}: ${run.status}${run.late ? ' (tarde)' : ''}${run.message ? ` (${run.message})` : ''}`);
    this.emit('run', a, run);
    return run;
  }
}

/** The JSON of a file; null when there is none, or it cannot be read. */
function readJson<T>(file: string): T | null {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch {
    console.warn(`[automations] ${basename(file)} ilegible: sin lo que guardaba`);
    return null;
  }
}

/** The result of a scheduled message of the earlier version as a run; null for a pending one. */
function runOfMessage(m: ScheduledMessage, now: number): AutomationRun | null {
  if (m.status === 'pending') return null;
  return {
    // One left being launched has no time of its own: it ends as this hub starts.
    at: m.ranAt ?? now,
    status: m.status,
    host: m.host,
    ...(m.late && { late: true }),
    ...(m.message && { message: m.message }),
    ...(m.notice && { notice: m.notice }),
    ...(m.session && { session: m.session }),
    ...(m.window && { window: m.window }),
    ...(m.pane && { pane: m.pane }),
    ...(m.worktreeName && { worktree: m.worktreeName }),
  };
}

/** A run of `a` into «Actividad», and a failed one to a push too: nobody is watching when it should have run. */
export function reportAutomationRun(
  deps: { activity: Pick<ActivityLog, 'add'>; push: Pick<PushService, 'send'> },
  host: Pick<HostMonitor, 'name' | 'findPane'> | undefined,
  a: Automation,
  run: AutomationRun,
): void {
  // Only a run that has ended is told: a message still waiting for its agent has not.
  if (run.status === 'launching' || run.status === 'sending' || run.status === 'sent') return;
  const hostName = host?.name ?? a.host;
  if (run.status === 'launched') {
    const win = run.pane ? host?.findPane(run.pane) : null;
    deps.activity.add({ kind: 'launch', source: 'automation', host: a.host, hostName, space: win?.session.name, window: run.window, windowName: win?.window.name, pane: run.pane, text: a.name });
  } else {
    deps.activity.add({ kind: run.status, source: 'automation', host: a.host, hostName, window: run.window, windowName: a.name, pane: run.pane, text: run.message });
  }
  if (run.status !== 'error') return;
  const failed = a.does === 'message' ? 'no ha podido escribir su mensaje' : 'no se ha podido lanzar';
  void deps.push.send({ title: `⚠️ ${a.name}`, body: `La automatización ${failed}: ${run.message ?? 'error'}`, tag: `automation:${a.id}`, url: '/' }, { about: { kind: 'activity' } });
}

/**
 * An automation as kept, from what the panel sent, checked at `now`; without it, as read from the
 * file, which also holds what only the hub sets. Null (or, checking, an error) when it is not one.
 */
function sanitize(raw: unknown, id: string, now?: Date): Automation | null {
  const strict = now !== undefined;
  const fail = (why: string) => {
    if (strict) throw new AutomationError(why, 400);
    return null;
  };
  if (!raw || typeof raw !== 'object') return fail('Automatización inválida');
  const x = raw as Fields;
  const name = typeof x.name === 'string' ? x.name.replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 60) : '';
  if (!name) return fail('Falta el nombre');
  const part = x.does === 'message' ? messagePart(x, strict) : launchPart(x, name, strict);
  if (typeof part === 'string') return fail(part);
  const problem = scheduleProblem(x.schedule, now);
  if (problem) return fail(problem);
  const schedule = tidy(x.schedule as AutomationSchedule);
  // Claude Code's, when an agent is not named: a message stored before Antigravity was between its panes.
  const agent = 'to' in part ? (part.to.agent ?? 'claude') : part.agent;
  if (strict && schedule.kind === 'limits' && !allowsLimitsSchedule(agent)) return fail('El horario del límite semanal solo vale para Claude Code');
  return {
    id,
    name,
    enabled: x.enabled !== false,
    ...part,
    schedule,
    ...(!strict && typeof x.onceSince === 'number' && { onceSince: x.onceSince }),
    ...(!strict && Array.isArray(x.ranIn) && { ranIn: x.ranIn }),
  };
}

/** What is sent or read of an automation of either kind, before it is checked. */
type Fields = Partial<Omit<LaunchAutomation, 'does'> & Omit<MessageAutomation, 'does'>> & { does?: unknown };

/** What only a launch has, or why it is not one. */
function launchPart(x: Fields, name: string, strict: boolean): Pick<LaunchAutomation, 'host' | 'target' | 'prompt' | 'worktree' | 'base' | 'skipPermissions' | 'agent' | 'closeEarlier'> | string {
  if (typeof x.host !== 'string' || !x.host) return 'Falta la máquina';
  const t = x.target as { folder?: unknown; sub?: unknown } | undefined;
  if (!t || typeof t.folder !== 'string' || !t.folder) return 'Falta la carpeta';
  if (t.sub !== undefined && typeof t.sub !== 'string') return 'Carpeta inválida';
  const prompt = typeof x.prompt === 'string' ? x.prompt.trim() : '';
  if (!prompt) return 'Falta el prompt';
  if (prompt.length > MAX_PROMPT) return 'El prompt es demasiado largo';
  // Saved without an agent (before they were chosen), or with one this hub does not know: Claude Code, as it launched.
  const unknownAgent = agentProblem(x.agent);
  if (unknownAgent && strict) return unknownAgent;
  const agent = (x.agent && agentById(x.agent)?.id) || 'claude';
  // The base of each run's worktree: only with worktrees; empty, each run launches without one.
  const branch = x.worktree === true && typeof x.base === 'string' ? x.base.trim() : '';
  if (x.worktree === true) {
    const wt = worktreeNameProblem(runWorktreeName(name, new Date()));
    if (wt) return wt;
    const bad = branch && branchNameProblem(branch);
    if (bad) return bad;
  }
  return {
    host: x.host,
    target: t.sub ? { folder: t.folder, sub: t.sub } : { folder: t.folder },
    prompt,
    worktree: x.worktree === true,
    ...(branch && { base: branch }),
    skipPermissions: x.skipPermissions === true,
    agent,
    ...(x.closeEarlier === true && { closeEarlier: true }),
  };
}

/** What only a message has, its machine being that of its agent, or why it is not one. */
function messagePart(x: Fields, strict: boolean): Pick<MessageAutomation, 'does' | 'host' | 'to' | 'prompt'> | string {
  const to = agentRef(x.to);
  if (!to) return 'Falta el agente';
  const prompt = typeof x.prompt === 'string' ? x.prompt.trim() : '';
  // Asked of what was sent: `to` has no agent the hub does not know.
  const bad = strict ? (agentProblem((x.to as { agent?: unknown }).agent) ?? checkAgentText(prompt)) : null;
  return bad ?? { does: 'message', host: to.host, to, prompt };
}

/**
 * The agent a message goes to, built again from the fields of an AgentRef, each one checked, with
 * any other left out; null when one of them is not of its kind. An agent the hub does not know is
 * left out too: whoever takes one from outside refuses it apart, saying which.
 */
function agentRef(raw: unknown): AgentRef | null {
  if (!isObject(raw)) return null;
  const { host, hostName, space, window, windowName, pane, agent, serverPid, closed, namesake, worktree } = raw;
  if (!isText(host) || !host || !isText(hostName) || !isText(space) || !isText(windowName)) return null;
  if (window !== null && !isId(window, WINDOW_ID)) return null;
  if (pane !== null && !isId(pane, PANE_ID)) return null;
  if (serverPid !== null && typeof serverPid !== 'number') return null;
  const ref: AgentRef = { host, hostName, space, window, windowName, pane, serverPid };
  const known = isText(agent) ? agentById(agent) : null;
  if (known) ref.agent = known.id;
  if (closed !== undefined) {
    if (!isObject(closed) || !isId(closed.window, WINDOW_ID) || (closed.serverPid !== null && typeof closed.serverPid !== 'number')) return null;
    ref.closed = { serverPid: closed.serverPid, window: closed.window };
  }
  if (namesake !== undefined) {
    if (namesake !== true) return null;
    ref.namesake = true;
  }
  if (worktree !== undefined) {
    if (!isObject(worktree) || !isText(worktree.folder) || !worktree.folder || !isText(worktree.repo) || !worktree.repo) return null;
    ref.worktree = { folder: worktree.folder, repo: worktree.repo };
  }
  return ref;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
const isText = (v: unknown): v is string => typeof v === 'string';
const isId = (v: unknown, shape: RegExp): v is string => isText(v) && shape.test(v);

/** A schedule with its own fields only, written one way. */
function tidy(s: AutomationSchedule): AutomationSchedule {
  if (s.kind === 'once') return { kind: 'once', at: s.at };
  if (s.kind === 'limits') return { kind: 'limits', hours: s.hours, left: s.left };
  if (s.kind === 'days') return { kind: 'days', days: [...new Set(s.days)].sort(), time: s.time };
  if (s.kind === 'every') return { kind: 'every', hours: s.hours, minute: s.minute };
  return { kind: 'cron', expr: s.expr.trim().replace(/\s+/g, ' ') };
}
