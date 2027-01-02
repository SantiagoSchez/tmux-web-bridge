import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { MachineAccountUsage } from '../../shared/rotation.js';
import type { Schedule } from '../../shared/schedule.js';
import type { AgentMessage, AgentRef, Automation, AutomationInfo, AutomationRun, ExtLaunchRequest, ExtLaunchResult, MessageAutomation, PaneState, ScheduledMessage } from '../../shared/types.js';
import { AgentMessageStore } from './agent-store.js';
import { reporting } from './fixtures/activity-report.js';
import { AutomationError, Automations, reportAutomationRun, type AutomationDeps } from './automations.js';
import type { LaunchedAt } from './tasks.js';

const at = (s: string) => new Date(s);

// ---------------------------------------------------------------- the scheduler

const base = {
  name: 'Deps nocturnas',
  host: 'mac',
  target: { folder: '~/Proyectos', sub: 'twb' },
  prompt: 'Sube las dependencias',
  worktree: true,
  skipPermissions: false,
  schedule: { kind: 'days', days: [0, 1, 2, 3, 4, 5, 6], time: '18:00' } as Schedule,
};

/** What a test that is not about it needs of the hub: every machine and folder is there and connected, with no account read, and no messenger. */
const hub: Pick<AutomationDeps, 'check' | 'connected' | 'usage' | 'write' | 'message' | 'withdraw' | 'follow' | 'closeEarlier'> = {
  closeEarlier: async () => {},
  withdraw: () => {},
  message: () => undefined,
  follow: (ref) => ref,
  check: () => null,
  connected: () => true,
  usage: () => null,
  write: async () => {
    throw new Error('sin mensajero');
  },
};

/** `a`, known to be one that launches an agent. */
function launching(a: AutomationInfo) {
  assert.ok(a.does !== 'message', 'an automation that launches');
  return a;
}

function setup(dir: string, clock: { now: Date }, panes: Map<string, PaneState | null>, fail?: string, over: Partial<AutomationDeps> = {}) {
  const launched: Omit<ExtLaunchRequest, 'host'>[] = [];
  let n = 0;
  const auto = new Automations(dir, {
    now: () => clock.now,
    paneState: (_h, pane) => (panes.has(pane) ? panes.get(pane) : undefined),
    serverPid: () => 100,
    launch: async (_a, req, onTyped) => {
      if (fail) throw new Error(fail);
      launched.push(req);
      const pane = `%${++n}`;
      panes.set(pane, 'busy');
      onTyped?.({ session: '$1', window: `@${n}`, pane, serverPid: 100 });
      return { host: 'mac', hostName: 'Mac', session: '$1', space: 'twb', window: `@${n}`, windowName: 'x', pane, createdSpace: false } satisfies ExtLaunchResult;
    },
    ...hub,
    ...over,
  });
  return { auto, launched };
}

function withDir(fn: (dir: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-auto-'));
    try {
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

test(
  'it runs when its time comes, once, in a worktree named after it and the date, and plans the next one',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T17:00:00') };
    const { auto, launched } = setup(dir, clock, new Map());
    const a = auto.upsert(base);
    assert.equal(a.nextRun, at('2026-11-12T18:00:00').getTime());
    await auto.tick();
    assert.equal(launched.length, 0);
    clock.now = at('2026-11-12T18:00:10');
    await auto.tick();
    await auto.tick();
    assert.equal(launched.length, 1);
    assert.equal(launched[0].worktree, 'deps-nocturnas-20261112-1800');
    const info = auto.info[0];
    assert.equal(info.nextRun, at('2026-11-13T18:00:00').getTime());
    assert.equal(info.runs[0].status, 'launched');
    assert.equal(info.runs[0].pane, '%1');
  }),
);

test(
  'a run is skipped while the previous one is still at it, and goes ahead once it is done or gone',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const panes = new Map<string, PaneState | null>();
    const { auto, launched } = setup(dir, clock, panes);
    const { id } = auto.upsert(base);
    assert.equal((await auto.runNow(id)).status, 'launched');
    const skipped = await auto.runNow(id);
    assert.equal(skipped.status, 'skipped');
    assert.match(skipped.message ?? '', /seguía trabajando/);
    panes.set('%1', 'question');
    assert.equal((await auto.runNow(id)).status, 'skipped');
    panes.set('%1', 'done');
    assert.equal((await auto.runNow(id)).status, 'launched');
    panes.delete('%2');
    assert.equal((await auto.runNow(id)).status, 'launched');
    assert.equal(launched.length, 3);
  }),
);

test(
  'a launch that fails is a run with its error; changes are kept across a restart, and disabled ones do not run',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const { auto } = setup(dir, clock, new Map(), 'Mac no está conectada');
    const runs: string[] = [];
    auto.on('run', (_a, r) => runs.push(r.status));
    const { id } = auto.upsert({ ...base, worktree: false });
    const run = await auto.runNow(id);
    assert.deepEqual([run.status, run.message], ['error', 'Mac no está conectada']);
    assert.deepEqual(runs, ['error']);
    auto.upsert({ ...base, id, enabled: false });
    const again = setup(dir, clock, new Map());
    assert.equal(again.auto.info[0].enabled, false);
    assert.equal(again.auto.info[0].nextRun, null);
    assert.equal(again.auto.info[0].runs.length, 1);
    clock.now = at('2026-11-12T18:00:30');
    await again.auto.tick();
    assert.equal(again.launched.length, 0);
    assert.throws(() => again.auto.upsert({ ...base, prompt: ' ' }), /Falta el prompt/);
    // The temporary folder is a target of the board's tasks only: an automation is in a folder.
    assert.throws(() => again.auto.upsert({ ...base, target: { temp: true } } as never), /Falta la carpeta/);
    assert.throws(() => again.auto.upsert({ ...base, schedule: { kind: 'cron', expr: 'nada' } }), /5 campos/);
    again.auto.remove(id);
    assert.equal(again.auto.info.length, 0);
  }),
);

test(
  'an automation keeps the base branch of its worktrees across a restart and runs with it; empty or invalid ones do not stay',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const panes = new Map<string, PaneState | null>();
    const { auto, launched } = setup(dir, clock, panes);
    const { id } = auto.upsert({ ...base, base: 'release/2.0' });
    await auto.runNow(id);
    const worktree = 'deps-nocturnas-20261112-1000';
    assert.deepEqual(launched[0], { target: base.target, prompt: base.prompt, name: worktree, worktree, base: 'release/2.0', skipPermissions: false, agent: 'claude' });
    assert.equal(launching(setup(dir, clock, new Map()).auto.info[0]).base, 'release/2.0');
    panes.set('%1', null);
    auto.upsert({ ...base, id, worktree: false, skipPermissions: true });
    await auto.runNow(id);
    assert.deepEqual(launched[1], { target: base.target, prompt: base.prompt, name: base.name, skipPermissions: true, agent: 'claude' });
    assert.throws(() => auto.upsert({ ...base, id, base: 'no vale' }), /no es un nombre de rama válido/);
    assert.equal(launching(auto.upsert({ ...base, id, base: ' ' })).base, undefined);
    assert.equal(launching(auto.upsert({ ...base, id, base: 'release/2.0', worktree: false })).base, undefined);
    assert.equal(launching(auto.upsert({ ...base, id })).base, undefined);
  }),
);

test(
  'an automation keeps its agent and launches it at its time and by hand; an unknown agent is refused',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T17:00:00') };
    const panes = new Map<string, PaneState | null>();
    const { auto, launched } = setup(dir, clock, panes);
    const saved = launching(auto.upsert({ ...base, agent: 'agy' }));
    const { id } = saved;
    assert.equal(saved.agent, 'agy');
    assert.equal(launching(setup(dir, clock, new Map()).auto.info[0]).agent, 'agy');
    clock.now = at('2026-11-12T18:00:10');
    await auto.tick();
    panes.set('%1', null);
    await auto.runNow(id);
    assert.deepEqual(launched.map((r) => r.agent), ['agy', 'agy']);
    // A change that names another agent is kept; a typo is refused and the automation stays as it was.
    assert.equal(launching(auto.upsert({ ...base, id, agent: 'claude' })).agent, 'claude');
    assert.throws(() => auto.upsert({ ...base, id, agent: 'gemini' }), /^Error: Agente desconocido: gemini$/);
    assert.throws(() => auto.upsert({ ...base, agent: 'gemini' }), /^Error: Agente desconocido: gemini$/);
    assert.equal(auto.info.length, 1);
    assert.equal(launching(auto.info[0]).agent, 'claude');
  }),
);

test(
  'an automation saved without an agent, or with one the hub does not know, launches Claude Code',
  withDir(async (dir) => {
    const first = setup(dir, { now: at('2026-11-12T17:00:00') }, new Map());
    first.auto.upsert(base);
    first.auto.upsert({ ...base, name: 'Otra', agent: 'agy' });
    const saved = JSON.parse(readFileSync(join(dir, 'automations.json'), 'utf8')) as { list: Record<string, unknown>[] };
    delete saved.list[0].agent;
    saved.list[1].agent = 'gemini';
    writeFileSync(join(dir, 'automations.json'), JSON.stringify(saved));
    const clock = { now: at('2026-11-12T17:00:00') };
    const { auto, launched } = setup(dir, clock, new Map());
    assert.deepEqual(auto.info.map((a) => launching(a).agent), ['claude', 'claude']);
    for (const a of auto.info) await auto.runNow(a.id);
    assert.deepEqual(launched.map((r) => r.agent), ['claude', 'claude']);
  }),
);

const nightly = { id: 'a1', name: 'Nocturna', host: 'dev-box' } as Automation;

test('an automation that could not launch is an entry of «Actividad» and then a push that closes once «Actividad» is opened', (t) => {
  const { deps, activity, sent } = reporting(t);
  reportAutomationRun(deps, undefined, nightly, { at: 1, status: 'error', manual: false, message: 'sin conexión' });
  assert.deepEqual(activity.list.map((e) => [e.kind, e.windowName, e.text]), [['error', 'Nocturna', 'sin conexión']]);
  assert.deepEqual(sent, [{ title: '⚠️ Nocturna', about: { kind: 'activity' }, entries: 1 }]);
});

test('an automation that launched or was skipped pushes nothing', (t) => {
  const { deps, activity, sent } = reporting(t);
  reportAutomationRun(deps, undefined, nightly, { at: 1, status: 'launched', manual: false, window: '@1', pane: '%1' });
  reportAutomationRun(deps, undefined, nightly, { at: 2, status: 'skipped', manual: false, message: 'la anterior sigue' });
  assert.deepEqual(activity.list.map((e) => e.kind), ['skipped', 'launch']);
  assert.deepEqual(sent, []);
});

/** A launch the test moves on by hand: `typed` tells its line is typed, `end` lets it answer and `fail` makes it throw. */
function manualLaunches() {
  const launches: { name: string; typed(): void; end(notice?: string): void; fail(why: string): void }[] = [];
  const launch = (from: { name: string }, _req: unknown, onTyped?: (at: LaunchedAt) => void) =>
    new Promise<ExtLaunchResult>((resolve, reject) => {
      const n = launches.length + 1;
      const where = { session: '$1', window: `@${n}`, pane: `%${n}` };
      const result = { host: 'mac', hostName: 'Mac', space: 'twb', windowName: from.name, createdSpace: false, ...where };
      launches.push({ name: from.name, typed: () => onTyped?.({ ...where, serverPid: 100 }), end: (notice) => resolve({ ...result, ...(notice ? { notice } : {}) }), fail: (why) => reject(new Error(why)) });
    });
  return { launches, launch, names: () => launches.map((l) => l.name) };
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

test(
  'the next one due starts once the line of the previous one is typed, and each run is recorded when its launch ends',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T17:59:00') };
    const { launches, launch, names } = manualLaunches();
    const auto = new Automations(dir, { ...hub, now: () => clock.now, paneState: () => undefined, serverPid: () => 100, launch });
    const first = auto.upsert({ ...base, name: 'Primera' });
    auto.upsert({ ...base, name: 'Segunda' });
    const statuses = () => auto.info.map((a) => a.runs.map((r) => r.status));
    clock.now = at('2026-11-12T18:00:05');
    let looked = false;
    void auto.tick().then(() => (looked = true));
    await flush();
    assert.deepEqual(names(), ['Primera']);
    launches[0].typed();
    await flush();
    assert.deepEqual(names(), ['Primera', 'Segunda']);
    launches[1].typed();
    await flush();
    assert.equal(looked, true);
    assert.deepEqual(statuses(), [['launching'], ['launching']]);
    assert.equal((await auto.runNow(first.id)).message, 'Ya se estaba lanzando');
    launches[1].end();
    launches[0].end();
    await flush();
    assert.deepEqual(statuses(), [['skipped', 'launched'], ['launched']]);
  }),
);

test(
  'while one has yet to type its line, the next look opens no other window and runs none twice',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T17:59:00') };
    const { launches, launch, names } = manualLaunches();
    const auto = new Automations(dir, { ...hub, now: () => clock.now, paneState: () => undefined, serverPid: () => 100, launch });
    auto.upsert({ ...base, name: 'Primera' });
    auto.upsert({ ...base, name: 'Segunda', schedule: { ...base.schedule, time: '18:01' } });
    clock.now = at('2026-11-12T18:00:05');
    const first = auto.tick();
    clock.now = at('2026-11-12T18:01:05');
    void auto.tick();
    await flush();
    assert.deepEqual(names(), ['Primera']);
    launches[0].typed();
    await first;
    void auto.tick();
    await flush();
    assert.deepEqual(names(), ['Primera', 'Segunda']);
  }),
);

// ---------------------------------------------------------------- what is left on record of a launch

const UNKNOWN = 'twb no ha reconocido el agente en el terminal: comprueba en él que ha arrancado';

/** A scheduler over `dir` whose launches the test moves on by hand, and the runs it tells. */
function byHand(dir: string, panes = new Map<string, PaneState | null>(), over: Partial<AutomationDeps> = {}) {
  const { launches, launch } = manualLaunches();
  const auto = new Automations(dir, { ...hub, now: () => at('2026-11-12T10:00:00'), paneState: (_h, pane) => panes.get(pane), serverPid: () => 100, launch, ...over });
  const told: AutomationRun[] = [];
  auto.on('run', (_a, r: AutomationRun) => told.push({ ...r }));
  return { auto, launches, told, panes };
}

/** The runs of the first automation as a hub that read the file now would find them, before it does anything with them. */
const saved = (dir: string) => (JSON.parse(readFileSync(join(dir, 'automations.json'), 'utf8')) as { runs: Record<string, AutomationRun[]> }).runs;

const where = { session: '$1', window: '@1', pane: '%1' };

test(
  'a run is on record as being launched before its window opens, with its window once the line is typed, and stays one entry',
  withDir(async (dir) => {
    const { auto, launches, told } = byHand(dir);
    const { id } = auto.upsert(base);
    const onFile: AutomationRun[][] = [];
    auto.once('change', () => onFile.push(saved(dir)[id]));
    const run = auto.runNow(id);
    assert.equal(launches.length, 1);
    assert.deepEqual(onFile[0]?.map((r) => [r.status, r.manual, r.window]), [['launching', true, undefined]]);
    launches[0].typed();
    assert.deepEqual(saved(dir)[id].map(({ status, host, serverPid, session, window, pane }) => ({ status, host, serverPid, session, window, pane })), [{ status: 'launching', host: 'mac', serverPid: 100, ...where }]);
    assert.equal(told.length, 0);
    launches[0].end();
    assert.equal((await run).status, 'launched');
    assert.deepEqual(saved(dir)[id].map((r) => [r.status, r.window, r.worktree]), [['launched', '@1', 'deps-nocturnas-20261112-1000']]);
    assert.deepEqual(told.map((r) => r.status), ['launched']);
  }),
);

test(
  'the history keeps its last 20 runs, the one being launched among them',
  withDir(async (dir) => {
    const { auto, launches } = byHand(dir);
    const { id } = auto.upsert(base);
    for (let i = 0; i < 20; i++) {
      const run = auto.runNow(id);
      launches[i].fail('Mac no está conectada');
      await run;
    }
    void auto.runNow(id);
    assert.equal(auto.info[0].runs.length, 20);
    assert.equal(auto.info[0].runs[0].status, 'launching');
  }),
);

test(
  'a launch that fails once its line is typed is one run, with its error and its window; one that fails before has no window',
  withDir(async (dir) => {
    const { auto, launches, told, panes } = byHand(dir);
    const { id } = auto.upsert(base);
    const typed = auto.runNow(id);
    launches[0].typed();
    launches[0].fail('El agente no ha arrancado');
    await typed;
    assert.deepEqual(auto.info[0].runs.map((r) => [r.status, r.message, r.window]), [['error', 'El agente no ha arrancado', '@1']]);
    // No agent at work in that window: the next run goes ahead.
    panes.set('%1', null);
    const next = auto.runNow(id);
    launches[1].fail('Mac no está conectada');
    await next;
    assert.deepEqual(auto.info[0].runs.map((r) => [r.status, r.window]), [['error', undefined], ['error', '@1']]);
    assert.deepEqual(told.map((r) => r.status), ['error', 'error']);
  }),
);

/** A run of `id` whose launch ends well, or fails with `why` once its line is typed. */
async function ranByHand({ auto, launches }: ReturnType<typeof byHand>, id: string, why?: string): Promise<void> {
  const run = auto.runNow(id);
  const launch = launches.at(-1)!;
  launch.typed();
  if (why) launch.fail(why);
  else launch.end();
  await run;
}

test(
  'a run is skipped while an agent works in the window of a launch that failed once its line was typed, with later failures on top',
  withDir(async (dir) => {
    const hand = byHand(dir);
    const { auto, launches, panes } = hand;
    const { id } = auto.upsert(base);
    await ranByHand(hand, id);
    panes.set('%1', 'done');
    // The machine stops answering once the line is typed, and then cannot be reached at all.
    await ranByHand(hand, id, 'Mac ha dejado de contestar');
    const unreachable = auto.runNow(id);
    launches[2].fail('Mac no está conectada');
    await unreachable;
    panes.set('%2', 'busy');
    const next = auto.runNow(id);
    assert.equal(launches.length, 3, 'no window is opened');
    const skipped = await next;
    assert.deepEqual([skipped.status, skipped.message, skipped.session, skipped.window, skipped.pane], ['skipped', 'La anterior seguía trabajando', '$1', '@2', '%2']);
  }),
);

test(
  'a run that failed after the last launched one does not hide the agent that one still has at work',
  withDir(async (dir) => {
    const hand = byHand(dir);
    const { auto, launches, panes } = hand;
    const { id } = auto.upsert(base);
    await ranByHand(hand, id);
    panes.set('%1', 'done');
    await ranByHand(hand, id, 'El agente no ha arrancado');
    panes.set('%2', null);
    panes.set('%1', 'attention');
    const next = auto.runNow(id);
    assert.equal(launches.length, 2, 'no window is opened');
    const skipped = await next;
    assert.deepEqual([skipped.status, skipped.window], ['skipped', '@1']);
  }),
);

test(
  'the windows of the runs before the last launched one do not hold the next run',
  withDir(async (dir) => {
    const hand = byHand(dir);
    const { auto, launches, panes } = hand;
    const { id } = auto.upsert(base);
    await ranByHand(hand, id, 'El agente no ha arrancado');
    await ranByHand(hand, id);
    panes.set('%2', 'done');
    await ranByHand(hand, id);
    panes.set('%3', 'done');
    panes.set('%1', 'busy');
    panes.set('%2', 'busy');
    void auto.runNow(id);
    assert.equal(launches.length, 4);
  }),
);

test(
  'an agent that works for many runs is still seen: the skipped ones do not push its run out of the history',
  withDir(async (dir) => {
    const panes = new Map<string, PaneState | null>();
    const { auto, launched } = setup(dir, { now: at('2026-11-12T10:00:00') }, panes);
    const { id } = auto.upsert(base);
    await auto.runNow(id);
    panes.set('%1', 'question');
    for (let i = 0; i < 25; i++) await auto.runNow(id);
    const next = await auto.runNow(id);
    assert.equal(next.status, 'skipped');
    assert.equal(launched.length, 1);
    assert.deepEqual(auto.info[0].runs.map((r) => r.status), [...Array<string>(20).fill('skipped'), 'launched']);
    assert.deepEqual(auto.info[0].runs[0], next);
  }),
);

test(
  'a skipped run is on record in a history full of launched ones, at the cost of the oldest',
  withDir(async (dir) => {
    const panes = new Map<string, PaneState | null>();
    const { auto } = setup(dir, { now: at('2026-11-12T10:00:00') }, panes);
    const { id } = auto.upsert(base);
    for (let i = 1; i <= 20; i++) {
      await auto.runNow(id);
      if (i < 20) panes.set(`%${i}`, 'done');
    }
    await auto.runNow(id);
    const { runs } = auto.info[0];
    assert.deepEqual(runs.map((r) => r.status), ['skipped', ...Array<string>(19).fill('launched')]);
    assert.equal(runs.at(-1)!.pane, '%2');
  }),
);

test(
  'a skipped run is in the history though the 20 before it all hold the next one',
  withDir(async (dir) => {
    const hand = byHand(dir);
    const { auto, launches, panes } = hand;
    const { id } = auto.upsert(base);
    for (let i = 0; i < 20; i++) await ranByHand(hand, id, 'Mac ha dejado de contestar');
    panes.set('%1', 'busy');
    for (let i = 0; i < 2; i++) {
      const next = auto.runNow(id);
      assert.equal(launches.length, 20, 'no window is opened');
      await next;
    }
    assert.deepEqual(auto.info[0].runs.map((r) => r.status), ['skipped', 'skipped', ...Array<string>(20).fill('error')]);
    assert.equal(auto.info[0].runs.at(-1)!.pane, '%1');
  }),
);

test(
  'a hub that starts and finds a run being launched keeps it as an error, tells it once, to «Actividad» and a push, and does not launch it again',
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-auto-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const first = byHand(dir);
    const { id } = first.auto.upsert(base);
    void first.auto.runNow(id);
    first.launches[0].typed();

    const second = byHand(dir);
    const { deps, activity, sent } = reporting(t);
    second.auto.on('run', (a: Automation, r: AutomationRun) => reportAutomationRun(deps, undefined, a, r));
    // Nothing is told while it is built: whoever tells of the runs is not listening yet.
    assert.equal(second.told.length, 0);
    second.auto.start();
    second.auto.stop();
    assert.deepEqual(second.told.map((r) => [r.status, r.message, r.window, r.manual]), [['error', 'El hub se reinició mientras lo lanzaba', '@1', true]]);
    assert.deepEqual(activity.list.map((e) => [e.kind, e.window, e.pane, e.text]), [['error', '@1', '%1', 'El hub se reinició mientras lo lanzaba']]);
    assert.deepEqual(sent.map((s) => s.title), ['⚠️ Deps nocturnas']);
    await second.auto.tick();
    assert.equal(second.launches.length, 0);
    assert.deepEqual(second.auto.info[0].runs.map((r) => r.status), ['error']);

    const third = byHand(dir);
    third.auto.start();
    third.auto.stop();
    assert.deepEqual(third.told, []);
  },
);

test(
  'after a run the hub was stopped in, the next one is skipped while the agent of its window works',
  withDir(async (dir) => {
    const first = byHand(dir);
    const { id } = first.auto.upsert(base);
    void first.auto.runNow(id);
    first.launches[0].typed();

    const second = byHand(dir, new Map([['%1', 'busy']]));
    const skipped = await second.auto.runNow(id);
    assert.deepEqual([skipped.status, skipped.message, skipped.window], ['skipped', 'La anterior seguía trabajando', '@1']);
    assert.equal(second.launches.length, 0);
    second.panes.set('%1', 'done');
    void second.auto.runNow(id);
    assert.equal(second.launches.length, 1);
  }),
);

test(
  'an automation deleted while it launches does not come back, nor do its runs, and the launch is still told',
  withDir(async (dir) => {
    const { auto, launches, told } = byHand(dir);
    const { id } = auto.upsert(base);
    const run = auto.runNow(id);
    auto.remove(id);
    launches[0].typed();
    launches[0].end();
    await run;
    assert.deepEqual(auto.info, []);
    assert.deepEqual(saved(dir), {});
    assert.deepEqual(told.map((r) => r.status), ['launched']);
  }),
);

test(
  'an automation deleted while the one before it opens its window leaves no runs behind',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T17:59:00') };
    const { launches, launch } = manualLaunches();
    const auto = new Automations(dir, { ...hub, now: () => clock.now, paneState: () => undefined, serverPid: () => 100, launch });
    const first = auto.upsert({ ...base, name: 'Primera' });
    const second = auto.upsert({ ...base, name: 'Segunda' });
    clock.now = at('2026-11-12T18:00:05');
    const looked = auto.tick();
    auto.remove(second.id);
    launches[0].typed();
    await flush();
    for (const l of launches) l.typed();
    // The deleted one ends first, so the save of the other would carry whatever it left behind.
    for (const l of [...launches].reverse()) l.end();
    await looked;
    await flush();
    assert.deepEqual(Object.keys(saved(dir)), [first.id]);
  }),
);

test(
  'a run keeps the warning its launch came with, across a restart',
  withDir(async (dir) => {
    const { auto, launches, told } = byHand(dir);
    const { id } = auto.upsert(base);
    const run = auto.runNow(id);
    launches[0].typed();
    launches[0].end(UNKNOWN);
    assert.deepEqual([(await run).status, (await run).notice, (await run).message], ['launched', UNKNOWN, undefined]);
    assert.equal(byHand(dir).auto.info[0].runs[0].notice, UNKNOWN);
    assert.equal(told[0].notice, UNKNOWN);
  }),
);

// ---------------------------------------------------------------- whose windows hold the next run

test(
  'the runs that failed while the machine was away do not push the one whose agent works out of the history',
  withDir(async (dir) => {
    const hand = byHand(dir);
    const { auto, launches, panes } = hand;
    const { id } = auto.upsert(base);
    await ranByHand(hand, id);
    for (let i = 0; i < 25; i++) {
      const run = auto.runNow(id);
      launches.at(-1)!.fail('Mac no está conectada');
      await run;
    }
    panes.set('%1', 'busy');
    const next = auto.runNow(id);
    assert.equal(launches.length, 26, 'no window is opened');
    const skipped = await next;
    // The 20 last and, beyond them, the one whose window holds the next.
    assert.deepEqual([skipped.status, skipped.window, auto.info[0].runs.length], ['skipped', '@1', 21]);
  }),
);

test(
  'a run being launched keeps its place in a history where every other window is looked at',
  withDir(async (dir) => {
    const hand = byHand(dir);
    const { auto, launches } = hand;
    const { id } = auto.upsert(base);
    for (let i = 0; i < 19; i++) await ranByHand(hand, id, 'Mac ha dejado de contestar');
    void auto.runNow(id);
    await auto.runNow(id);
    launches[19].typed();
    assert.deepEqual(saved(dir)[id].filter((r) => r.status === 'launching').map((r) => r.pane), ['%20']);
  }),
);

/** Two machines the test sets by hand: the tmux server each one runs, and what its panes show. A launch opens the next pane of its machine, with an agent at work. */
function machines(dir: string) {
  const pids = new Map<string, number | undefined>([['mac', 100], ['dev-box', 200]]);
  const panes = new Map<string, PaneState | null>();
  const opened: string[] = [];
  const auto = new Automations(dir, {
    ...hub,
    now: () => at('2026-11-12T10:00:00'),
    paneState: (host, pane) => panes.get(`${host} ${pane}`),
    serverPid: (host) => pids.get(host),
    launch: async (a, _req, onTyped) => {
      opened.push(a.host);
      const n = opened.filter((host) => host === a.host).length;
      const where = { session: '$1', window: `@${n}`, pane: `%${n}` };
      panes.set(`${a.host} %${n}`, 'busy');
      onTyped?.({ ...where, serverPid: pids.get(a.host) ?? null });
      return { host: a.host, hostName: a.host, space: 'shop', windowName: 'x', createdSpace: false, ...where };
    },
  });
  return { auto, pids, panes, opened };
}

test(
  'an automation moved to another machine is not held by an agent in the pane of the same id there',
  withDir(async (dir) => {
    const { auto, pids, panes, opened } = machines(dir);
    // The two tmux servers may well have the same pid.
    pids.set('dev-box', 100);
    const { id } = auto.upsert(base);
    await auto.runNow(id);
    auto.upsert({ ...base, id, host: 'dev-box' });
    panes.set('dev-box %1', 'busy');
    assert.equal((await auto.runNow(id)).status, 'launched');
    assert.deepEqual(opened, ['mac', 'dev-box']);
  }),
);

test(
  'an automation moved to another machine and back is skipped while the first agent still works',
  withDir(async (dir) => {
    const { auto, panes, opened } = machines(dir);
    const { id } = auto.upsert(base);
    await auto.runNow(id);
    auto.upsert({ ...base, id, host: 'dev-box' });
    // Two runs there, so its last pane is not one the first machine has.
    await auto.runNow(id);
    panes.set('dev-box %1', 'done');
    await auto.runNow(id);
    panes.set('dev-box %2', 'done');
    auto.upsert({ ...base, id });
    const skipped = await auto.runNow(id);
    assert.deepEqual([skipped.status, skipped.message, skipped.window], ['skipped', 'La anterior seguía trabajando', '@1']);
    assert.deepEqual(opened, ['mac', 'dev-box', 'dev-box']);
  }),
);

test(
  'a pane of the same id does not hold the next run once tmux has restarted',
  withDir(async (dir) => {
    const { auto, pids, opened } = machines(dir);
    const { id } = auto.upsert(base);
    await auto.runNow(id);
    // The agent of something else, in the new server.
    pids.set('mac', 101);
    assert.equal((await auto.runNow(id)).status, 'launched');
    assert.deepEqual(opened, ['mac', 'mac']);
  }),
);

test(
  'a window holds the next run when the pid of its tmux server, the kept one or the running one, is not known',
  withDir(async (dir) => {
    const { auto, pids, opened } = machines(dir);
    pids.set('mac', undefined);
    const { id } = auto.upsert(base);
    await auto.runNow(id);
    pids.set('mac', 100);
    assert.equal((await auto.runNow(id)).status, 'skipped', 'no pid kept');
    pids.set('dev-box', 200);
    auto.upsert({ ...base, id, host: 'dev-box' });
    await auto.runNow(id);
    pids.set('dev-box', undefined);
    assert.equal((await auto.runNow(id)).status, 'skipped', 'no pid running');
    assert.deepEqual(opened, ['mac', 'dev-box']);
  }),
);

test(
  'a run saved without its machine counts as of the one the automation had then, also once it is moved',
  withDir(async (dir) => {
    const first = machines(dir);
    const { id } = first.auto.upsert(base);
    await first.auto.runNow(id);
    const file = join(dir, 'automations.json');
    const old = JSON.parse(readFileSync(file, 'utf8')) as { runs: Record<string, AutomationRun[]> };
    for (const run of old.runs[id]) {
      delete run.host;
      delete run.serverPid;
    }
    writeFileSync(file, JSON.stringify(old));

    const second = machines(dir);
    second.panes.set('mac %1', 'busy');
    assert.equal((await second.auto.runNow(id)).status, 'skipped');
    second.auto.upsert({ ...base, id, host: 'dev-box' });
    second.panes.set('dev-box %1', 'busy');
    assert.equal((await second.auto.runNow(id)).status, 'launched');
    assert.deepEqual(second.opened, ['dev-box']);
  }),
);

// ---------------------------------------------------------------- one-offs

const DAY = 86_400_000;
const ms = (s: string) => at(s).getTime();
const once = (when: string) => ({ ...base, schedule: { kind: 'once' as const, at: ms(when) } });
const ALREADY = { message: 'Esa automatización ya se ha ejecutado', status: 409 };
const BEING = { message: 'Esa automatización se está lanzando', status: 409 };

test(
  'a one-off runs once when its time comes, with its choices, in a worktree named after the time it was due',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto, launched } = setup(dir, clock, new Map());
    const saved = auto.upsert({ ...once('2026-11-12T18:30:00'), base: 'main', skipPermissions: true, agent: 'agy' });
    assert.equal(saved.nextRun, ms('2026-11-12T18:30:00'));
    await auto.tick();
    assert.equal(launched.length, 0);
    clock.now = at('2026-11-12T18:30:15');
    await auto.tick();
    await auto.tick();
    const worktree = 'deps-nocturnas-20261112-1830';
    assert.deepEqual(launched, [{ target: base.target, prompt: base.prompt, name: worktree, worktree, base: 'main', skipPermissions: true, agent: 'agy' }]);
    const [info] = auto.info;
    assert.equal(info.nextRun, null);
    assert.deepEqual(info.runs.map((r) => [r.at, r.status, r.manual, r.late, r.pane, r.worktree]), [[clock.now.getTime(), 'launched', false, undefined, '%1', worktree]]);
  }),
);

test(
  'a one-off whose time passed while the hub was stopped runs on the first check, late and with the time it was due',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T02:00:00') };
    setup(dir, clock, new Map()).auto.upsert(once('2026-11-12T03:00:00'));
    clock.now = at('2026-11-12T08:00:00');
    const { auto, launched } = setup(dir, clock, new Map());
    assert.equal(auto.info[0].nextRun, ms('2026-11-12T03:00:00'));
    await auto.tick();
    assert.equal(launched[0].worktree, 'deps-nocturnas-20261112-0300');
    assert.deepEqual([auto.info[0].runs[0].status, auto.info[0].runs[0].late], ['launched', true]);
    assert.deepEqual(auto.info[0].schedule, { kind: 'once', at: ms('2026-11-12T03:00:00') });
  }),
);

test(
  'a one-off run by hand before its time is finished and does not run again',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto, launched } = setup(dir, clock, new Map());
    const { id } = auto.upsert(once('2026-11-13T09:00:00'));
    const run = await auto.runNow(id);
    assert.deepEqual([run.status, run.manual, run.late, run.worktree], ['launched', true, undefined, 'deps-nocturnas-20261112-0900']);
    assert.equal(auto.info[0].nextRun, null);
    clock.now = at('2026-11-13T09:00:05');
    await auto.tick();
    assert.equal(launched.length, 1);
  }),
);

test(
  'two runs in the same minute work in a worktree each',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const panes = new Map<string, PaneState | null>();
    const { auto, launched } = setup(dir, clock, panes);
    const { id } = auto.upsert(base);
    await auto.runNow(id);
    panes.set('%1', 'idle');
    clock.now = at('2026-11-12T09:00:20');
    await auto.runNow(id);
    assert.deepEqual(launched.map((l) => l.worktree), ['deps-nocturnas-20261112-0900', 'deps-nocturnas-20261112-0900-2']);
    assert.deepEqual(auto.info[0].runs.map((r) => r.worktree), ['deps-nocturnas-20261112-0900-2', 'deps-nocturnas-20261112-0900']);
  }),
);

test(
  'a nightly automation changed to run once is pending until its time, is not skipped for the agent still at work, and is finished then',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T17:59:00') };
    const panes = new Map<string, PaneState | null>();
    const { auto, launched } = setup(dir, clock, panes);
    const { id } = auto.upsert(base);
    clock.now = at('2026-11-12T18:00:05');
    await auto.tick();
    clock.now = at('2026-11-12T19:00:00');
    const changed = auto.upsert({ ...once('2026-11-13T10:00:00'), id });
    assert.deepEqual([changed.onceSince, changed.nextRun, changed.runs.length], [clock.now.getTime(), ms('2026-11-13T10:00:00'), 1]);
    await auto.tick();
    assert.equal(launched.length, 1);
    // Edited again before its time: it was set to run once when it stopped repeating.
    clock.now = at('2026-11-12T20:00:00');
    assert.equal(auto.upsert({ ...once('2026-11-13T10:00:00'), id, prompt: 'Otro' }).onceSince, changed.onceSince);
    assert.equal(panes.get('%1'), 'busy');
    clock.now = at('2026-11-13T10:00:05');
    await auto.tick();
    assert.equal(launched.length, 2);
    assert.deepEqual(auto.info[0].runs.map((r) => r.status), ['launched', 'launched']);
    assert.throws(() => auto.upsert({ ...base, id }), ALREADY);
  }),
);

test(
  'one saved to repeat again forgets when it was set to run once',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto } = setup(dir, clock, new Map());
    const { id } = auto.upsert(base);
    assert.equal(auto.upsert({ ...once('2026-11-13T10:00:00'), id }).onceSince, clock.now.getTime());
    assert.equal(auto.upsert({ ...base, id }).onceSince, undefined);
    // A new one-off has no earlier runs to leave out.
    assert.equal(auto.upsert(once('2026-11-13T10:00:00')).onceSince, undefined);
  }),
);

test(
  'what the hub keeps of an automation is never taken from the panel, and is kept across its edits and a restart',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto } = setup(dir, clock, new Map());
    const sent = auto.upsert({ ...base, onceSince: 5, ranIn: ['personal:sevenDay:1'] });
    assert.deepEqual([sent.onceSince, sent.ranIn], [undefined, undefined]);
    const file = join(dir, 'automations.json');
    const stored = JSON.parse(readFileSync(file, 'utf8')) as { list: Record<string, unknown>[] };
    stored.list[0].ranIn = ['personal:sevenDay:1'];
    stored.list[0].onceSince = 7;
    stored.list[0].schedule = { kind: 'once', at: ms('2026-11-13T10:00:00') };
    writeFileSync(file, JSON.stringify(stored));
    const again = setup(dir, clock, new Map()).auto;
    const edited = again.upsert({ ...once('2026-11-14T10:00:00'), id: sent.id, onceSince: 9, ranIn: [] });
    assert.deepEqual([edited.onceSince, edited.ranIn], [7, ['personal:sevenDay:1']]);
    assert.deepEqual(setup(dir, clock, new Map()).auto.info[0].ranIn, ['personal:sevenDay:1']);
  }),
);

test(
  'a finished one-off is neither edited, paused nor run again, and can be removed',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto, launched } = setup(dir, clock, new Map(), 'Mac no está conectada');
    const { id } = auto.upsert(once('2026-11-12T10:00:00'));
    clock.now = at('2026-11-12T10:00:05');
    await auto.tick();
    // Finished whatever became of its run.
    assert.equal(auto.info[0].runs[0].status, 'error');
    assert.throws(() => auto.upsert({ ...once('2026-11-13T10:00:00'), id }), ALREADY);
    assert.throws(() => auto.setEnabled(id, false), ALREADY);
    await assert.rejects(auto.runNow(id), ALREADY);
    assert.equal(auto.info[0].runs.length, 1);
    assert.equal(launched.length, 0);
    auto.remove(id);
    assert.deepEqual(auto.info, []);
  }),
);

test(
  'a finished one-off leaves the list 7 days after its run; a pending one and one that repeats stay',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const panes = new Map<string, PaneState | null>();
    const { auto } = setup(dir, clock, panes);
    const done = auto.upsert({ ...once('2026-11-12T10:00:00'), name: 'Hecha' });
    const young = auto.upsert({ ...once('2026-11-13T10:00:00'), name: 'Joven' });
    const pending = auto.upsert({ ...once('2026-12-20T10:00:00'), name: 'Pendiente' });
    const nightlyOne = auto.upsert({ ...base, name: 'Repite' });
    await auto.runNow(nightlyOne.id);
    clock.now = at('2026-11-12T10:00:00');
    await auto.tick();
    clock.now = at('2026-11-13T10:00:00');
    await auto.tick();
    const changes: number[] = [];
    auto.on('change', (list: AutomationInfo[]) => changes.push(list.length));
    // Just 7 days after the run it is still there.
    clock.now = new Date(ms('2026-11-12T10:00:00') + 7 * DAY);
    await auto.tick();
    assert.equal(auto.info.some((a) => a.id === done.id), true);
    clock.now = new Date(ms('2026-11-12T10:00:00') + 7 * DAY + 20_000);
    await auto.tick();
    const left = [young.id, pending.id, nightlyOne.id];
    assert.deepEqual(auto.info.map((a) => a.id), left);
    assert.ok(changes.includes(3), 'its leaving is told');
    assert.deepEqual(setup(dir, clock, new Map()).auto.info.map((a) => a.id), left);
    assert.equal(JSON.parse(readFileSync(join(dir, 'automations.json'), 'utf8')).runs[done.id], undefined);
  }),
);

test(
  'only the automations that are not finished count for the 50',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto } = setup(dir, clock, new Map());
    const first = auto.upsert(once('2026-11-13T10:00:00'));
    for (let i = 1; i < 50; i++) auto.upsert(base);
    const full = { message: 'Como mucho 50 automatizaciones', status: 400 };
    assert.throws(() => auto.upsert(base), full);
    // One of the 50 can still be edited, and a finished one makes room.
    auto.upsert({ ...once('2026-11-13T11:00:00'), id: first.id });
    await auto.runNow(first.id);
    auto.upsert(base);
    assert.equal(auto.info.length, 51);
    assert.throws(() => auto.upsert(base), full);
  }),
);

// ---------------------------------------------------------------- a launch under way

test(
  'a check that runs while a one-off is still starting does not launch it again, and it holds no other',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { launches, launch, names } = manualLaunches();
    const auto = new Automations(dir, { ...hub, now: () => clock.now, paneState: () => undefined, serverPid: () => 100, launch });
    const first = auto.upsert({ ...once('2026-11-12T10:00:00'), name: 'Primera' });
    auto.upsert({ ...once('2026-11-12T10:00:00'), name: 'Segunda' });
    clock.now = at('2026-11-12T10:00:05');
    const looked = auto.tick();
    assert.deepEqual(names(), ['Primera']);
    launches[0].typed();
    await flush();
    launches[1].typed();
    await looked;
    clock.now = at('2026-11-12T10:00:25');
    await auto.tick();
    assert.equal(launches.length, 2);
    await assert.rejects(auto.runNow(first.id), BEING);
    for (const l of launches) l.end();
    await flush();
    assert.deepEqual(auto.info.map((a) => a.runs.map((r) => r.status)), [['launched'], ['launched']]);
  }),
);

test(
  'an automation being launched cannot be edited, but can be paused',
  withDir(async (dir) => {
    const { auto, launches } = byHand(dir);
    const { id } = auto.upsert(base);
    const run = auto.runNow(id);
    assert.throws(() => auto.upsert({ ...base, id, prompt: 'Otro' }), BEING);
    assert.equal(auto.info[0].prompt, base.prompt);
    assert.equal(auto.setEnabled(id, false).enabled, false);
    launches[0].end();
    await run;
    assert.equal(auto.upsert({ ...base, id, prompt: 'Otro' }).prompt, 'Otro');
  }),
);

test(
  'a one-off moved, paused or removed while another launches is not run at its old time',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { launches, launch, names } = manualLaunches();
    const auto = new Automations(dir, { ...hub, now: () => clock.now, paneState: () => undefined, serverPid: () => 100, launch });
    const add = (name: string) => auto.upsert({ ...once('2026-11-12T10:00:00'), name }).id;
    add('Primera');
    const moved = add('Movida');
    const paused = add('Pausada');
    const removed = add('Quitada');
    const byHandToo = add('A mano');
    clock.now = at('2026-11-12T10:00:05');
    const looked = auto.tick();
    auto.upsert({ ...once('2026-11-12T12:00:00'), name: 'Movida', id: moved });
    auto.setEnabled(paused, false);
    auto.remove(removed);
    const run = auto.runNow(byHandToo);
    launches[0].typed();
    await looked;
    assert.deepEqual(names(), ['Primera', 'A mano']);
    for (const l of launches) l.end();
    await run;
    assert.equal(auto.info.find((a) => a.id === moved)?.nextRun, ms('2026-11-12T12:00:00'));
    assert.deepEqual(auto.info.find((a) => a.id === byHandToo)?.runs.map((r) => [r.manual, r.status]), [[true, 'launched']]);
  }),
);

test(
  'a one-off the hub was launching when it stopped ends in the error of a restart, is told and is not launched again',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { launches, launch } = manualLaunches();
    const deps: AutomationDeps = { ...hub, now: () => clock.now, paneState: () => undefined, serverPid: () => 100, launch };
    const first = new Automations(dir, deps);
    first.upsert(once('2026-11-12T10:00:00'));
    clock.now = at('2026-11-12T10:00:05');
    void first.tick();
    assert.equal(saved(dir)[first.info[0].id][0].status, 'launching');
    clock.now = at('2026-11-12T10:05:00');
    const again = new Automations(dir, deps);
    const told: (string | undefined)[][] = [];
    again.on('run', (_a, r: AutomationRun) => told.push([r.status, r.message]));
    again.start();
    again.stop();
    await again.tick();
    assert.equal(launches.length, 1);
    assert.deepEqual(told, [['error', 'El hub se reinició mientras lo lanzaba']]);
    assert.deepEqual([again.info[0].nextRun, again.info[0].runs.map((r) => r.status)], [null, ['error']]);
  }),
);

// ---------------------------------------------------------------- pausing, and refusals

test(
  'a paused automation does not run on its own, can be run by hand, and resumed waits for its next time',
  withDir(async (dir) => {
    // 2026-11-16 is a Monday.
    const clock = { now: at('2026-11-16T10:00:00') };
    const panes = new Map<string, PaneState | null>();
    const { auto, launched } = setup(dir, clock, panes);
    const { id } = auto.upsert(base);
    const changes: boolean[] = [];
    auto.on('change', (list: AutomationInfo[]) => changes.push(list[0].enabled));
    const paused = auto.setEnabled(id, false);
    assert.deepEqual([paused.enabled, paused.nextRun, changes], [false, null, [false]]);
    assert.equal(setup(dir, clock, new Map()).auto.info[0].enabled, false);
    clock.now = at('2026-11-17T18:00:10');
    await auto.tick();
    assert.equal(launched.length, 0);
    assert.equal((await auto.runNow(id)).status, 'launched');
    clock.now = at('2026-11-19T10:00:00');
    assert.equal(auto.setEnabled(id, true).nextRun, at('2026-11-19T18:00:00').getTime());
    await auto.tick();
    assert.equal(launched.length, 1);
  }),
);

test(
  'a one-off resumed before its time runs at it; after it, it is refused until it has a new time',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-16T10:00:00') };
    const { auto, launched } = setup(dir, clock, new Map());
    const { id } = auto.upsert(once('2026-11-16T18:00:00'));
    auto.setEnabled(id, false);
    assert.equal(auto.setEnabled(id, true).nextRun, ms('2026-11-16T18:00:00'));
    auto.setEnabled(id, false);
    clock.now = at('2026-11-17T10:00:00');
    await auto.tick();
    assert.throws(() => auto.setEnabled(id, true), { message: 'Esa hora ya ha pasado', status: 400 });
    assert.equal(auto.info[0].enabled, false);
    await auto.tick();
    assert.equal(launched.length, 0);
    auto.upsert({ ...once('2026-11-18T18:00:00'), id });
    clock.now = at('2026-11-18T18:00:05');
    await auto.tick();
    assert.equal(launched.length, 1);
  }),
);

const tests: AgentRef = { host: 'mac', hostName: 'Mac', space: 'api', window: '@3', windowName: 'tests', pane: '%7', agent: 'claude', serverPid: 100 };
const message = { does: 'message' as const, name: 'Sigue', to: tests, prompt: 'Sigue con la siguiente tarea', schedule: { kind: 'every' as const, hours: 1, minute: 0 } };

test(
  'a removed machine pauses its automations, those that write to its agents too, and no others',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    // The machine is no longer one of the hub's by then.
    let gone = false;
    const { auto } = setup(dir, clock, new Map(), undefined, { check: (host) => (gone && host === 'mac' ? 'No existe la máquina «mac»' : null) });
    const done = auto.upsert(once('2026-11-13T10:00:00'));
    await auto.runNow(done.id);
    auto.upsert(base);
    auto.upsert(once('2026-11-13T10:00:00'));
    auto.upsert(message);
    auto.upsert({ ...base, host: 'dev-box' });
    gone = true;
    let changes = 0;
    auto.on('change', () => changes++);
    auto.pauseHost('mac');
    assert.deepEqual(auto.info.map((a) => [a.host, a.enabled, a.nextRun === null]), [
      ['mac', true, true],
      ['mac', false, true],
      ['mac', false, true],
      ['mac', false, true],
      ['dev-box', true, false],
    ]);
    assert.equal(changes, 1);
    assert.deepEqual(setup(dir, clock, new Map()).auto.info.map((a) => a.enabled), [true, false, false, false, true]);
  }),
);

test(
  'an automation that cannot be saved is refused saying why, with the status of the refusal',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto } = setup(dir, clock, new Map(), undefined, {
      check: (host, target) => (host !== 'mac' ? `No existe la máquina «${host}»` : target && target.folder !== base.target.folder ? 'Esa carpeta no está entre las de Mac' : null),
    });
    const gone = { message: 'Esa automatización ya no existe', status: 404 };
    assert.throws(() => auto.upsert({ ...base, id: 'nada' }), gone);
    assert.throws(() => auto.remove('nada'), gone);
    assert.throws(() => auto.setEnabled('nada', true), gone);
    await assert.rejects(auto.runNow('nada'), gone);
    const bad = (raw: unknown, why: string) => assert.throws(() => auto.upsert(raw), { message: why, status: 400 });
    bad(null, 'Automatización inválida');
    bad({ ...base, name: '  \n ' }, 'Falta el nombre');
    bad({ ...base, host: '' }, 'Falta la máquina');
    bad({ ...base, host: 'linux-box' }, 'No existe la máquina «linux-box»');
    bad({ ...base, target: { folder: '~/otra' } }, 'Esa carpeta no está entre las de Mac');
    bad({ ...base, target: { temp: true } }, 'Falta la carpeta');
    bad({ ...base, prompt: '   ' }, 'Falta el prompt');
    bad({ ...base, prompt: 'x'.repeat(10_001) }, 'El prompt es demasiado largo');
    bad(once('2026-11-12T08:00:00'), 'Esa hora ya ha pasado');
    bad({ ...base, schedule: { kind: 'once' } }, 'Falta la fecha y la hora');
    bad({ ...base, agent: 'gemini' }, 'Agente desconocido: gemini');
    assert.throws(() => auto.upsert({ ...base, base: 'a..b' }), { status: 400, message: /rama/ });
    assert.equal(auto.info.length, 0);
    assert.ok(new AutomationError('no', 409) instanceof Error);
  }),
);

test(
  'an edit that keeps the machine and folder is saved though the hub no longer knows them; a new one, and one that moves, are refused',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    // Once gone, neither the machine of the automations nor any folder of it is the hub's.
    let gone = false;
    const { auto } = setup(dir, clock, new Map(), undefined, {
      check: (host, target) => (!gone ? null : host === 'mac' ? 'No existe la máquina «mac»' : target ? 'Esa carpeta no está entre las de dev-box' : null),
    });
    const launches = auto.upsert(base);
    const elsewhere = auto.upsert({ ...base, host: 'dev-box' });
    const writes = auto.upsert(message);
    gone = true;
    assert.equal(auto.upsert({ ...base, id: launches.id, name: 'Otro nombre' }).name, 'Otro nombre');
    assert.equal(auto.upsert({ ...base, id: elsewhere.id, host: 'dev-box', prompt: 'Otra cosa' }).prompt, 'Otra cosa');
    assert.equal(auto.upsert({ ...message, id: writes.id, to: { ...tests, pane: '%8' } }).prompt, message.prompt);
    const refused = (raw: unknown, why: string) => assert.throws(() => auto.upsert(raw), { status: 400, message: why });
    refused(base, 'No existe la máquina «mac»');
    refused({ ...base, id: elsewhere.id }, 'No existe la máquina «mac»');
    refused({ ...base, id: elsewhere.id, host: 'dev-box', target: { folder: '~/otra' } }, 'Esa carpeta no está entre las de dev-box');
    refused({ ...base, id: elsewhere.id, host: 'dev-box', target: { ...base.target, sub: 'api' } }, 'Esa carpeta no está entre las de dev-box');
    // To write to an agent, or to launch one again, is another place too.
    refused({ ...message, id: launches.id }, 'No existe la máquina «mac»');
    refused({ ...base, id: writes.id }, 'No existe la máquina «mac»');
  }),
);

// ---------------------------------------------------------------- messages

test(
  'a message automation is checked, kept with the machine of its agent and edited',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto } = setup(dir, clock, new Map(), undefined, { check: (host) => (host === 'mac' ? null : `No existe la máquina «${host}»`) });
    // The machine is the agent's, whatever the panel says.
    const a = auto.upsert({ ...message, host: 'dev-box' });
    assert.ok(a.does === 'message');
    assert.deepEqual([a.host, a.to, a.prompt, a.nextRun], ['mac', tests, message.prompt, ms('2026-11-12T10:00:00')]);
    assert.deepEqual(['agent', 'target', 'worktree', 'skipPermissions'].filter((k) => k in a), []);
    assert.equal(auto.upsert({ ...message, id: a.id, prompt: 'Sigue' }).prompt, 'Sigue');
    assert.deepEqual(setup(dir, clock, new Map()).auto.info.map((x) => [x.does, x.host, x.prompt]), [['message', 'mac', 'Sigue']]);
    const bad = (raw: unknown, why: RegExp) => assert.throws(() => auto.upsert(raw), { status: 400, message: why });
    bad({ ...message, to: undefined }, /^Falta el agente$/);
    bad({ ...message, to: { ...tests, pane: 7 } }, /^Falta el agente$/);
    bad({ ...message, to: { ...tests, host: 'linux-box' } }, /^No existe la máquina «linux-box»$/);
    bad({ ...message, to: { ...tests, agent: 'gemini' } }, /^Agente desconocido: gemini$/);
    bad({ ...message, prompt: '  ' }, /^El mensaje está vacío$/);
    bad({ ...message, prompt: 'x'.repeat(8001) }, /8000 caracteres/);
    bad({ ...message, prompt: 'hola\n[twb] de alguien' }, /«\[twb\]»/);
    assert.equal(auto.info.length, 1);
  }),
);

test(
  'a message automation hands its message to be written and waits with the id it got',
  withDir(async (dir) => {
    const written: Automation[] = [];
    const { auto, launched } = setup(dir, { now: at('2026-11-12T09:00:00') }, new Map(), undefined, {
      write: async (a) => {
        written.push(a);
        return 41;
      },
      message: (id) => ({ id, at: 0, from: { automation: written[0].id, name: written[0].name }, to: tests, text: written[0].prompt, status: 'accepted' }),
    });
    const { id } = auto.upsert(message);
    const run = await auto.runNow(id);
    assert.deepEqual([run.status, run.messageId, run.manual], ['sending', 41, true]);
    assert.deepEqual(written.map((a) => [a.id, a.prompt]), [[id, message.prompt]]);
    assert.equal(saved(dir)[id][0].status, 'sending');
    assert.equal(launched.length, 0);
  }),
);

test(
  'a message that cannot be written ends its run in that error, told as any other',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:30:00') };
    const { auto } = setup(dir, clock, new Map());
    const told: string[][] = [];
    auto.on('run', (a: Automation, r: AutomationRun) => told.push([a.name, r.status, r.message ?? '']));
    auto.upsert(message);
    clock.now = at('2026-11-12T10:00:05');
    await auto.tick();
    assert.deepEqual(told, [['Sigue', 'error', 'sin mensajero']]);
    assert.equal(auto.info[0].runs[0].status, 'error');
  }),
);

// ---------------------------------------------------------------- the schedule of the limits

const WEEK = 7 * DAY;
/** Thursday at 12:00: when the week of the account resets. */
const RESET = ms('2026-11-19T12:00:00');
const HOUR = 3_600_000;
const limits = { ...base, name: 'Aprovechar', schedule: { kind: 'limits' as const, hours: 6, left: 20 } };
const account = (used: number, reset = RESET, id = 'personal'): MachineAccountUsage => ({ account: id, alias: id, usage: { five: 0, seven: used, fiveReset: 0, sevenReset: reset / 1000 } });

/** A hub with one machine, whose connection, account and panes the test sets by hand. */
function limitsHub(dir: string) {
  const world = { now: at('2026-11-18T18:00:00'), connected: true, usage: account(65) as MachineAccountUsage | null, panes: new Map<string, PaneState | null>() };
  const build = () => setup(dir, world, world.panes, undefined, { connected: () => world.connected, usage: () => world.usage });
  return { world, build, ...build() };
}

test(
  'an automation of the limits runs once in each week, within its hours of the reset',
  withDir(async (dir) => {
    const { world, auto, launched, build } = limitsHub(dir);
    const { id, nextRun } = auto.upsert(limits);
    assert.equal(nextRun, null);
    await auto.tick();
    assert.deepEqual([launched.length, auto.info[0].limits], [0, { reset: RESET, left: 35, waiting: 'early' }]);
    world.now = at('2026-11-19T06:00:20');
    await auto.tick();
    world.panes.set('%1', 'done');
    world.now = at('2026-11-19T06:00:40');
    await auto.tick();
    assert.equal(launched.length, 1);
    assert.deepEqual(auto.info[0].runs.map((r) => [r.status, r.manual, r.late, r.worktree]), [['launched', false, undefined, 'aprovechar-20261119-0600']]);
    assert.deepEqual(auto.info[0].limits, { reset: RESET, left: 35, waiting: 'ran' });
    // A hub that starts again knows it ran.
    const again = build();
    await again.auto.tick();
    assert.equal(again.launched.length, 0);
    // The next week it runs again.
    world.usage = account(65, RESET + WEEK);
    world.now = new Date(RESET + WEEK - 5 * HOUR);
    await again.auto.tick();
    assert.equal(again.launched.length, 1);
    assert.equal(again.auto.info.find((a) => a.id === id)?.ranIn?.length, 2);
  }),
);

test(
  'an automation of the limits waits with the machine away, its limit unknown, too little left or its agent at work, and leaves nothing in the history',
  withDir(async (dir) => {
    const { world, auto, launched } = limitsHub(dir);
    auto.upsert(limits);
    const told: string[] = [];
    auto.on('run', (_a, r: AutomationRun) => told.push(r.status));
    world.now = at('2026-11-19T07:00:00');
    const waits = async (waiting: string) => {
      await auto.tick();
      assert.equal(auto.info[0].limits?.waiting, waiting);
      assert.deepEqual([launched.length, auto.info[0].runs.length, auto.info[0].ranIn], [0, 0, undefined]);
    };
    world.connected = false;
    await waits('away');
    world.connected = true;
    world.usage = null;
    await waits('unknown');
    assert.deepEqual(auto.info[0].limits, { waiting: 'unknown' });
    // A reading whose reset has passed says nothing of the week under way.
    world.usage = account(10, ms('2026-11-19T06:00:00'));
    await waits('unknown');
    world.usage = account(88);
    await waits('spent');
    assert.deepEqual(auto.info[0].limits, { reset: RESET, left: 12, waiting: 'spent' });
    assert.deepEqual(told, []);
    // All of it ends before the reset: it runs.
    world.usage = account(65);
    await auto.tick();
    assert.equal(launched.length, 1);
    // The next week, with the agent of that run still at work.
    world.usage = account(65, RESET + WEEK);
    world.now = new Date(RESET + WEEK - 5 * HOUR);
    await auto.tick();
    assert.deepEqual([launched.length, auto.info[0].runs.length, auto.info[0].limits?.waiting], [1, 1, 'working']);
    assert.deepEqual(told, ['launched']);
    world.panes.set('%1', 'done');
    assert.equal(auto.info[0].limits?.waiting, undefined);
    await auto.tick();
    assert.equal(launched.length, 2);
  }),
);

test(
  'two accounts that take turns on a machine count apart, and a reading a few seconds off is the same week',
  withDir(async (dir) => {
    const { world, auto, launched } = limitsHub(dir);
    auto.upsert(limits);
    world.now = at('2026-11-19T07:00:00');
    const look = async (usage: MachineAccountUsage) => {
      world.usage = usage;
      await auto.tick();
      for (const pane of world.panes.keys()) world.panes.set(pane, 'done');
      return launched.length;
    };
    assert.equal(await look(account(65)), 1);
    assert.equal(await look(account(65, RESET, 'trabajo')), 2);
    assert.equal(await look(account(65, RESET + 40_000)), 2);
    assert.equal(await look(account(65, RESET - 40_000, 'trabajo')), 2);
  }),
);

test(
  'it keeps the last 10 weeks it ran in, saved before it launches',
  withDir(async (dir) => {
    const { world, auto, launched } = limitsHub(dir);
    auto.upsert(limits);
    for (let week = 0; week < 12; week++) {
      world.usage = account(65, RESET + week * WEEK);
      world.now = new Date(RESET + week * WEEK - 5 * HOUR);
      await auto.tick();
      for (const pane of world.panes.keys()) world.panes.set(pane, 'done');
    }
    assert.deepEqual([launched.length, auto.info[0].ranIn?.length], [12, 10]);
    const { launches, launch } = manualLaunches();
    const deps: AutomationDeps = { ...hub, now: () => world.now, usage: () => world.usage, paneState: () => undefined, serverPid: () => 100, launch };
    world.usage = account(65, RESET + 12 * WEEK);
    world.now = new Date(RESET + 12 * WEEK - 5 * HOUR);
    void new Automations(dir, deps).tick();
    assert.equal(launches.length, 1);
    // The hub stops in the middle: the week is used, and the run is the error of the restart.
    const again = new Automations(dir, deps);
    await again.tick();
    assert.equal(launches.length, 1);
    assert.equal(again.info[0].runs[0].status, 'error');
  }),
);

test(
  'a run by hand of an automation of the limits does not use up the week, and a paused one does not run',
  withDir(async (dir) => {
    const { world, auto, launched } = limitsHub(dir);
    const { id } = auto.upsert(limits);
    await auto.runNow(id);
    assert.equal(auto.info[0].ranIn, undefined);
    world.panes.set('%1', 'done');
    world.now = at('2026-11-19T07:00:00');
    auto.setEnabled(id, false);
    await auto.tick();
    assert.equal(launched.length, 1);
    auto.setEnabled(id, true);
    await auto.tick();
    assert.equal(launched.length, 2);
  }),
);

test(
  'what holds back an automation of the limits is told at the check that sees it change, once, with nothing saved',
  withDir(async (dir) => {
    const { world, auto } = limitsHub(dir);
    auto.upsert(limits);
    const told: AutomationInfo['limits'][] = [];
    auto.on('change', (list: AutomationInfo[]) => told.push(list[0]!.limits));
    await auto.tick();
    assert.deepEqual(told, []);
    const file = join(dir, 'automations.json');
    const before = readFileSync(file, 'utf8');
    world.connected = false;
    await auto.tick();
    await auto.tick();
    world.connected = true;
    world.usage = account(70);
    await auto.tick();
    assert.deepEqual(told, [
      { reset: RESET, left: 35, waiting: 'away' },
      { reset: RESET, left: 30, waiting: 'early' },
    ]);
    assert.equal(readFileSync(file, 'utf8'), before);
  }),
);

test(
  'the list a panel is given as it connects is the one the others were told, also when it changed since the last check',
  withDir(async (dir) => {
    const { world, auto } = limitsHub(dir);
    auto.upsert(limits);
    const told: (string | undefined)[] = [];
    auto.on('change', (list: AutomationInfo[]) => told.push(list[0]!.limits?.waiting));
    world.connected = false;
    assert.equal(auto.publish()[0]!.limits?.waiting, 'away');
    auto.publish();
    assert.deepEqual(told, ['away']);
    // Back as it was before the panel connected: the one that connected then still has to hear it.
    world.connected = true;
    await auto.tick();
    assert.deepEqual(told, ['away', 'early']);
  }),
);

test(
  'a hub that has just started has nothing to tell until something changes',
  withDir(async (dir) => {
    limitsHub(dir).auto.upsert(limits);
    const { auto } = limitsHub(dir);
    let changes = 0;
    auto.on('change', () => changes++);
    auto.start();
    try {
      auto.publish();
      await auto.tick();
      assert.equal(changes, 0);
    } finally {
      auto.stop();
    }
  }),
);

test(
  'the schedule of the limits is refused for an agent other than Claude Code',
  withDir(async (dir) => {
    const { auto } = setup(dir, { now: at('2026-11-12T09:00:00') }, new Map());
    const only = { message: 'El horario del límite semanal solo vale para Claude Code', status: 400 };
    assert.throws(() => auto.upsert({ ...limits, agent: 'agy' }), only);
    assert.throws(() => auto.upsert({ ...limits, agent: 'copilot' }), only);
    assert.throws(() => auto.upsert({ ...message, schedule: limits.schedule, to: { ...tests, agent: 'agy' } }), only);
    assert.equal(auto.upsert({ ...limits, agent: 'claude' }).schedule.kind, 'limits');
    assert.equal(auto.upsert({ ...message, schedule: limits.schedule }).schedule.kind, 'limits');
    assert.throws(() => auto.upsert({ ...limits, schedule: { kind: 'limits', hours: 100, left: 20 } }), { status: 400, message: /van de 1 a 96/ });
  }),
);

// ---------------------------------------------------------------- the files of before

const oldAutomations = {
  list: [
    { id: 'aaa111', name: 'Deps', enabled: true, host: 'mac', target: { folder: '~/Proyectos', sub: 'twb' }, prompt: 'Sube las dependencias', worktree: true, base: 'main', skipPermissions: false, agent: 'claude', schedule: { kind: 'days', days: [1, 2, 3, 4, 5], time: '01:00' } },
    { id: 'bbb222', name: 'Pausada', enabled: false, host: 'dev-box', target: { folder: '~/shop' }, prompt: 'Repasa', worktree: false, skipPermissions: true, agent: 'agy', schedule: { kind: 'every', hours: 6, minute: 0 } },
  ],
  runs: { aaa111: [{ at: ms('2026-11-12T01:00:00'), status: 'launched', manual: false, host: 'mac', serverPid: 100, session: '$1', window: '@2', pane: '%2', worktree: 'deps-20261112-0100' }] },
};

const oldBase = { host: 'mac', target: { folder: '~/Proyectos' }, prompt: 'Migra', worktree: false, skipPermissions: false, agent: 'claude' as const };
const oldMessages: { list: (Omit<ScheduledMessage, 'agent'> & { agent?: ScheduledMessage['agent'] })[] } = {
  list: [
    { ...oldBase, id: 'm-pending', name: 'Migrar', worktree: true, base: 'main', skipPermissions: true, agent: 'agy', at: ms('2026-11-13T03:00:00'), status: 'pending' },
    { ...oldBase, id: 'm-launched', name: 'Informe', at: ms('2026-11-09T10:00:00'), status: 'launched', ranAt: ms('2026-11-09T11:30:00'), late: true, notice: 'sin reconocer', session: '$1', window: '@4', pane: '%4', worktreeName: 'informe-20261109-1000', worktree: true },
    { ...oldBase, id: 'm-error', name: 'Fallida', at: ms('2026-11-10T10:00:00'), status: 'error', ranAt: ms('2026-11-10T10:00:05'), message: 'Mac no está conectada' },
    { ...oldBase, id: 'm-launching', name: 'A medias', agent: undefined, at: ms('2026-11-12T08:59:00'), status: 'launching' },
  ],
};

const ALL = ['aaa111', 'bbb222', 'm-pending', 'm-launched', 'm-error', 'm-launching'];
const MIGRATED_AT = '2026-11-12T09:00:00';

/** The files a hub of the earlier version leaves, as their text. */
function oldFiles(dir: string) {
  const automations = JSON.stringify(oldAutomations, null, 2);
  const scheduled = JSON.stringify(oldMessages, null, 2);
  writeFileSync(join(dir, 'automations.json'), automations);
  writeFileSync(join(dir, 'scheduled.json'), scheduled);
  return { automations, scheduled };
}

const text = (dir: string, name: string) => readFileSync(join(dir, name), 'utf8');

/** Each automation listed once, the two copies as the files were, and no `scheduled.json` left. */
function assertMigrated(dir: string, auto: Automations, before: { automations: string; scheduled: string }) {
  assert.deepEqual(auto.info.map((a) => a.id), ALL);
  assert.equal(text(dir, 'automations.v1.json'), before.automations);
  assert.equal(text(dir, 'scheduled.v1.json'), before.scheduled);
  assert.equal(existsSync(join(dir, 'scheduled.json')), false);
  assert.equal(JSON.parse(text(dir, 'automations.json')).version, 2);
}

test(
  'the first start keeps every automation and turns each scheduled message into a one-off with its id, time and result',
  withDir(async (dir) => {
    const before = oldFiles(dir);
    const clock = { now: at(MIGRATED_AT) };
    const { auto, launched } = setup(dir, clock, new Map());
    assertMigrated(dir, auto, before);
    const [deps, paused, pending, done, failed, halfway] = auto.info;
    assert.deepEqual(deps, { ...oldAutomations.list[0], nextRun: ms('2026-11-13T01:00:00'), runs: oldAutomations.runs.aaa111 });
    assert.deepEqual(paused, { ...oldAutomations.list[1], nextRun: null, runs: [] });
    assert.deepEqual(pending, {
      id: 'm-pending', name: 'Migrar', enabled: true, host: 'mac', target: { folder: '~/Proyectos' }, prompt: 'Migra', worktree: true, base: 'main', skipPermissions: true, agent: 'agy',
      schedule: { kind: 'once', at: ms('2026-11-13T03:00:00') }, nextRun: ms('2026-11-13T03:00:00'), runs: [],
    });
    assert.deepEqual(done.runs, [{ at: ms('2026-11-09T11:30:00'), status: 'launched', late: true, notice: 'sin reconocer', session: '$1', window: '@4', pane: '%4', worktree: 'informe-20261109-1000', host: 'mac' }]);
    assert.deepEqual(done.schedule, { kind: 'once', at: ms('2026-11-09T10:00:00') });
    assert.deepEqual(failed.runs, [{ at: ms('2026-11-10T10:00:05'), status: 'error', message: 'Mac no está conectada', host: 'mac' }]);
    assert.deepEqual(halfway.runs, [{ at: clock.now.getTime(), status: 'error', message: 'El hub se reinició mientras lo lanzaba', host: 'mac' }]);
    assert.equal(launching(halfway).agent, 'claude');
    const told: string[] = [];
    auto.on('run', (a: Automation) => told.push(a.id));
    auto.start();
    auto.stop();
    assert.deepEqual(told, ['m-launching']);
    await auto.tick();
    assert.equal(launched.length, 0);
    clock.now = at('2026-11-13T03:00:05');
    await auto.tick();
    assert.equal(launched.filter((r) => r.name === 'migrar-20261113-0300').length, 1);
    assert.equal(auto.info.find((a) => a.id === 'm-pending')?.runs[0].status, 'launched');
    // The result of three days before leaves the list four days after the change.
    clock.now = new Date(ms('2026-11-09T11:30:00') + 7 * DAY + 20_000);
    await auto.tick();
    assert.equal(auto.info.some((a) => a.id === 'm-launched'), false);
  }),
);

test(
  'a second start converts nothing again',
  withDir(async (dir) => {
    const before = oldFiles(dir);
    const clock = { now: at(MIGRATED_AT) };
    setup(dir, clock, new Map()).auto.remove('m-error');
    const again = setup(dir, clock, new Map()).auto;
    assert.deepEqual(again.info.map((a) => a.id), ALL.filter((id) => id !== 'm-error'));
    assert.equal(text(dir, 'automations.v1.json'), before.automations);
    assert.equal(text(dir, 'scheduled.v1.json'), before.scheduled);
  }),
);

// A directory where a file is about to be written stops the change there, as a hub that dies at that point would.
for (const [when, obstacle] of [
  ['before the copy of the automations', 'automations.v1.json'],
  ['between the copy and the new file', 'automations.json.tmp'],
] as const) {
  test(
    `a change stopped ${when} is done whole on the next start`,
    withDir(async (dir) => {
      const before = oldFiles(dir);
      const clock = { now: at(MIGRATED_AT) };
      mkdirSync(join(dir, obstacle, 'x'), { recursive: true });
      assert.throws(() => setup(dir, clock, new Map()), /EISDIR|ENOTEMPTY|EEXIST/);
      assert.equal(text(dir, 'automations.json'), before.automations);
      assert.equal(text(dir, 'scheduled.json'), before.scheduled);
      rmSync(join(dir, obstacle), { recursive: true });
      assertMigrated(dir, setup(dir, clock, new Map()).auto, before);
    }),
  );
}

test(
  'a change stopped after the new file is written only sets the old messages aside on the next start',
  withDir(async (dir) => {
    const before = oldFiles(dir);
    const clock = { now: at(MIGRATED_AT) };
    mkdirSync(join(dir, 'scheduled.v1.json', 'x'), { recursive: true });
    assert.throws(() => setup(dir, clock, new Map()), /EISDIR|ENOTEMPTY|EEXIST/);
    assert.equal(JSON.parse(text(dir, 'automations.json')).version, 2);
    assert.equal(text(dir, 'scheduled.json'), before.scheduled);
    rmSync(join(dir, 'scheduled.v1.json'), { recursive: true });
    // Never read again: a message that only the old file has is not listed.
    const left = JSON.stringify({ list: [...oldMessages.list, { ...oldMessages.list[0], id: 'm-extra' }] });
    writeFileSync(join(dir, 'scheduled.json'), left);
    assertMigrated(dir, setup(dir, clock, new Map()).auto, { ...before, scheduled: left });
  }),
);

test(
  'a hub with only one of the two files, or none, changes what it has',
  withDir(async (dir) => {
    const clock = { now: at(MIGRATED_AT) };
    const none = join(dir, 'none');
    const onlyOld = join(dir, 'messages');
    const onlyNew = join(dir, 'automations');
    for (const d of [none, onlyOld, onlyNew]) mkdirSync(d);
    assert.deepEqual(setup(none, clock, new Map()).auto.info, []);
    assert.equal(existsSync(join(none, 'automations.json')), false);
    writeFileSync(join(onlyOld, 'scheduled.json'), JSON.stringify(oldMessages));
    assert.deepEqual(setup(onlyOld, clock, new Map()).auto.info.map((a) => a.id), ALL.slice(2));
    assert.equal(existsSync(join(onlyOld, 'scheduled.v1.json')), true);
    writeFileSync(join(onlyNew, 'automations.json'), JSON.stringify(oldAutomations));
    assert.deepEqual(setup(onlyNew, clock, new Map()).auto.info.map((a) => a.id), ALL.slice(0, 2));
    assert.equal(JSON.parse(text(onlyNew, 'automations.json')).version, 2);
    assert.equal(existsSync(join(onlyNew, 'automations.v1.json')), true);
  }),
);

test(
  'an old file that cannot be read is set aside as it was',
  withDir(async (dir) => {
    writeFileSync(join(dir, 'automations.json'), '{ roto');
    writeFileSync(join(dir, 'scheduled.json'), '{ roto también');
    assert.deepEqual(setup(dir, { now: at(MIGRATED_AT) }, new Map()).auto.info, []);
    assert.equal(text(dir, 'automations.v1.json'), '{ roto');
    assert.equal(text(dir, 'scheduled.v1.json'), '{ roto también');
  }),
);

// ---------------------------------------------------------------- the run of a message

const LOST = 'No se sabe si llegó: el hub ya no conserva el mensaje';
const WAITING = 'El mensaje anterior seguía esperando a su agente';
const INTERRUPTED = 'El hub se reinició mientras lo lanzaba';
const sentOnce = { ...message, schedule: { kind: 'once' as const, at: ms('2026-11-12T11:00:00') } };

/**
 * The hub's store of messages, where the automations write as the messenger does: `atOnce` is what
 * became of a message before its id was answered, as with an agent that is idle.
 */
function mail(dir: string, clock: { now: Date }, atOnce?: Partial<AgentMessage>) {
  const store = new AgentMessageStore(dir, () => clock.now.getTime());
  /** The run as it was saved when each message was added. */
  const savedAtWrite: (string | undefined)[] = [];
  const end = (id: number, status: AgentMessage['status'], reason?: string) =>
    store.update({ ...store.get(id)!, status, endedAt: clock.now.getTime(), ...(reason && { reason }) });
  /** What the hub was asked to withdraw: automation, message and why. */
  const withdrawn: [string, number, string][] = [];
  const deps: Pick<AutomationDeps, 'write' | 'message' | 'withdraw'> = {
    message: (id) => store.get(id),
    // As the messenger does with one that still waits.
    withdraw: (automation, id, reason) => {
      withdrawn.push([automation, id, reason]);
      if (store.get(id)?.status === 'accepted') end(id, 'rejected', reason);
    },
    write: async (a: MessageAutomation) => {
      savedAtWrite.push(saved(dir)[a.id]?.[0]?.status);
      const { id } = store.add({ at: clock.now.getTime(), from: { automation: a.id, name: a.name }, to: a.to, text: a.prompt, status: 'accepted', by: 'automation' });
      if (atOnce) store.update({ ...store.get(id)!, ...atOnce });
      return id;
    },
  };
  return { store, deps, end, savedAtWrite, withdrawn };
}

/** The scheduler with the store it writes in, wired as the hub wires them, and what it tells of its runs. */
function mailing(dir: string, clock: { now: Date }, atOnce?: Partial<AgentMessage>, over: Partial<AutomationDeps> = {}) {
  const box = mail(dir, clock, atOnce);
  const { auto } = setup(dir, clock, new Map(), undefined, { ...box.deps, ...over });
  box.store.on('change', () => auto.messagesChanged());
  const told: [string, string | undefined][] = [];
  auto.on('run', (_a, r: AutomationRun) => told.push([r.status, r.message]));
  return { ...box, auto, told };
}

const history = (auto: Automations, id: string) => auto.info.find((a) => a.id === id)!.runs.map((r) => [r.status, r.message]);

test(
  'the run of a message is saved as launching, then as sending with the message, and ends as sent once delivered',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const { auto, store, end, savedAtWrite, told } = mailing(dir, clock);
    const { id } = auto.upsert(message);
    const run = await auto.runNow(id);
    assert.deepEqual(savedAtWrite, ['launching']);
    assert.deepEqual([run.status, run.messageId], ['sending', store.list[0].id]);
    assert.equal(saved(dir)[id][0].status, 'sending');
    store.update({ ...store.list[0], status: 'delivering' });
    assert.equal(saved(dir)[id][0].status, 'sending');
    end(run.messageId!, 'delivered');
    assert.equal(saved(dir)[id][0].status, 'sent');
    assert.deepEqual(told, [['sending', undefined], ['sent', undefined]]);
  }),
);

test(
  'the run of a message that expires or cannot be delivered ends in error with its reason',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const { auto, end, told } = mailing(dir, clock);
    const { id } = auto.upsert(message);
    end((await auto.runNow(id)).messageId!, 'expired', 'No se pudo entregar en 24 horas');
    end((await auto.runNow(id)).messageId!, 'failed', 'El destino es ahora un terminal');
    assert.deepEqual(history(auto, id), [['error', 'El destino es ahora un terminal'], ['error', 'No se pudo entregar en 24 horas']]);
    assert.deepEqual(told.filter(([status]) => status === 'error').length, 2);
  }),
);

test(
  'a message that ends before its id is saved still ends its run',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    for (const [atOnce, outcome] of [[{ status: 'delivered' }, ['sent', undefined]], [{ status: 'failed', reason: 'No se pudo abrir el agente' }, ['error', 'No se pudo abrir el agente']]] as const) {
      const { auto, told } = mailing(dir, clock, atOnce);
      const { id } = auto.upsert(message);
      const run = await auto.runNow(id);
      assert.deepEqual([run.status, run.message], outcome);
      assert.deepEqual([saved(dir)[id][0].status, told], [outcome[0], [outcome]]);
    }
  }),
);

test(
  'the next run is skipped while the message waits, however many are, and the history keeps the one that waits',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const { auto, store, end } = mailing(dir, clock);
    const { id } = auto.upsert(message);
    const first = await auto.runNow(id);
    for (let i = 0; i < 25; i++) assert.deepEqual([(await auto.runNow(id)).status, auto.info[0].runs[0].message], ['skipped', WAITING]);
    assert.equal(store.list.length, 1);
    assert.equal(auto.info[0].runs.length, 21);
    assert.equal(auto.info[0].runs.at(-1)!.status, 'sending');
    end(first.messageId!, 'delivered');
    assert.equal(auto.info[0].runs.at(-1)!.status, 'sent');
    assert.equal((await auto.runNow(id)).status, 'sending');
  }),
);

test(
  'a one-off whose message waits has had its run, and stays 7 days from it',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const { auto, end } = mailing(dir, clock);
    const { id } = auto.upsert(sentOnce);
    clock.now = at('2026-11-12T11:00:10');
    await auto.tick();
    assert.deepEqual([auto.info[0].runs[0].status, auto.info[0].nextRun], ['sending', null]);
    await assert.rejects(auto.runNow(id), ALREADY);
    assert.throws(() => auto.setEnabled(id, false), ALREADY);
    end(auto.info[0].runs[0].messageId!, 'delivered');
    clock.now = new Date(ms('2026-11-12T11:00:10') + 7 * DAY - 1);
    await auto.tick();
    assert.equal(auto.info.length, 1);
    clock.now = new Date(ms('2026-11-12T11:00:10') + 7 * DAY + 1);
    await auto.tick();
    assert.equal(auto.info.length, 0);
  }),
);

test(
  'a message automation changed to run once is not skipped for the message that still waits',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const { auto, store } = mailing(dir, clock);
    const { id } = auto.upsert(message);
    await auto.runNow(id);
    clock.now = at('2026-11-12T10:30:00');
    auto.upsert({ ...sentOnce, id });
    clock.now = at('2026-11-12T11:00:10');
    await auto.tick();
    assert.deepEqual(history(auto, id).map(([status]) => status), ['sending', 'sending']);
    assert.equal(store.list.length, 2);
  }),
);

test(
  'after a restart, a run in sending is told what became of its message, or goes on waiting for it',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const before = mailing(dir, clock);
    const ids = [before.auto.upsert(message).id, before.auto.upsert({ ...message, name: 'Otra' }).id, before.auto.upsert({ ...message, name: 'Tercera' }).id];
    for (const id of ids) await before.auto.runNow(id);
    const [delivered, expired, waiting] = before.store.list.map((m) => m.id);
    // The hub stops, and the store ends two of them before the automations hear of it.
    before.store.removeAllListeners();
    before.end(delivered, 'delivered');
    before.end(expired, 'expired', 'No se pudo entregar en 24 horas');
    const after = mailing(dir, clock);
    after.auto.start();
    after.auto.stop();
    assert.deepEqual(ids.map((id) => saved(dir)[id][0].status), ['sent', 'error', 'sending']);
    assert.deepEqual(after.told, [['sent', undefined], ['error', 'No se pudo entregar en 24 horas']]);
    after.end(waiting, 'delivered');
    assert.equal(saved(dir)[ids[2]][0].status, 'sent');
  }),
);

test(
  'a run whose message the hub no longer keeps ends in error, and holds back none after it',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const before = mailing(dir, clock);
    const { id } = before.auto.upsert(message);
    const other = before.auto.upsert({ ...message, name: 'Otra' }).id;
    await before.auto.runNow(id);
    await before.auto.runNow(other);
    // One gone, and the number of the other taken by a message that is not of its automation.
    const [, reused] = before.store.list;
    rmSync(join(dir, 'agent-messages.json'));
    writeFileSync(join(dir, 'agent-messages.json'), JSON.stringify({ nextId: 99, messages: [{ ...reused, from: tests }] }));
    const after = mailing(dir, clock);
    assert.deepEqual(after.store.list.map((m) => m.id), [reused.id]);
    after.auto.start();
    after.auto.stop();
    for (const a of [id, other]) assert.deepEqual(history(after.auto, a), [['error', LOST]]);
    assert.equal((await after.auto.runNow(id)).status, 'sending');
  }),
);

test(
  'a hub stopped while it writes a message leaves the run interrupted and never writes it again',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const { auto } = setup(dir, clock, new Map(), undefined, { write: () => new Promise<number>(() => {}) });
    const { id } = auto.upsert(sentOnce);
    clock.now = at('2026-11-12T11:00:10');
    void auto.tick();
    assert.equal(saved(dir)[id][0].status, 'launching');
    const after = mailing(dir, clock);
    await after.auto.tick();
    assert.deepEqual(history(after.auto, id), [['error', INTERRUPTED]]);
    assert.equal(after.store.list.length, 0);
  }),
);

test('a machine not connected when the time of a message comes makes its run an error that says so, with its push', async (t) => {
  const { deps, activity, sent } = reporting(t);
  await withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    const { auto } = mailing(dir, clock, undefined, { write: async () => { throw new Error('La máquina mac no está conectada'); } });
    auto.on('run', (a: Automation, r: AutomationRun) => reportAutomationRun(deps, undefined, a, r));
    auto.upsert(sentOnce);
    clock.now = at('2026-11-12T11:00:10');
    await auto.tick();
    assert.deepEqual(history(auto, auto.info[0].id), [['error', 'La máquina mac no está conectada']]);
  })();
  assert.deepEqual(activity.list.map((e) => e.text), ['La máquina mac no está conectada']);
  assert.deepEqual(sent.map((p) => p.title), ['⚠️ Sigue']);
});

test(
  'each check keeps the agent of a message as the hub follows it, saving only when it changed',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    let name = 'tests';
    const follow = (ref: AgentRef) => (ref.windowName === name ? ref : { ...ref, windowName: name });
    const { auto } = mailing(dir, clock, undefined, { follow });
    auto.upsert(message);
    auto.upsert({ ...message, name: 'Pausada', enabled: false });
    auto.upsert(base);
    let changes = 0;
    auto.on('change', () => changes++);
    await auto.tick();
    assert.equal(changes, 0);
    name = 'pruebas';
    await auto.tick();
    await auto.tick();
    assert.equal(changes, 1);
    const names = () => auto.info.flatMap((a) => (a.does === 'message' ? [a.to.windowName] : []));
    assert.deepEqual(names(), ['pruebas', 'pruebas']);
    assert.deepEqual(setup(dir, clock, new Map()).auto.info.flatMap((a) => (a.does === 'message' ? [a.to.windowName] : [])), ['pruebas', 'pruebas']);
  }),
);

test(
  'a run writes to the agent as the last check followed it, and a finished one-off is followed no more',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T10:00:00') };
    let name = 'tests';
    const follow = (ref: AgentRef) => (ref.windowName === name ? ref : { ...ref, windowName: name });
    const { auto, store, end } = mailing(dir, clock, undefined, { follow });
    auto.upsert(sentOnce);
    name = 'pruebas';
    clock.now = at('2026-11-12T11:00:10');
    await auto.tick();
    assert.equal(store.list[0].to.windowName, 'pruebas');
    end(store.list[0].id, 'delivered');
    name = 'otra';
    await auto.tick();
    assert.deepEqual(auto.info.flatMap((a) => (a.does === 'message' ? [a.to.windowName] : [])), ['pruebas']);
  }),
);

test(
  'an automation of the limits waits while its message does, without using up its week',
  withDir(async (dir) => {
    const world = { now: at('2026-11-19T05:00:00') };
    const box = mail(dir, world);
    const { auto } = setup(dir, world, new Map(), undefined, { ...box.deps, usage: () => account(65) });
    box.store.on('change', () => auto.messagesChanged());
    auto.upsert({ ...message, schedule: limits.schedule });
    const first = await auto.runNow(auto.info[0].id);
    world.now = at('2026-11-19T06:00:20');
    await auto.tick();
    assert.deepEqual([auto.info[0].limits?.waiting, auto.info[0].runs.length, box.store.list.length], ['working', 1, 1]);
    box.end(first.messageId!, 'delivered');
    await auto.tick();
    assert.deepEqual(auto.info[0].runs.map((r) => r.status), ['sending', 'sent']);
  }),
);

// ---------------------------------------------------------------- the message of a paused or deleted one

const PAUSED = 'Se pausó antes de entregar el mensaje';
const DELETED = 'Se borró antes de entregar el mensaje';

test(
  'pausing an automation withdraws the message that waits: its run is skipped saying why, and it holds no later one',
  withDir(async (dir) => {
    const { auto, store, told, withdrawn } = mailing(dir, { now: at('2026-11-12T10:00:00') });
    const { id } = auto.upsert(message);
    const messageId = (await auto.runNow(id)).messageId!;
    const paused = auto.setEnabled(id, false);
    assert.deepEqual(withdrawn, [[id, messageId, PAUSED]]);
    assert.deepEqual(paused.runs.map((r) => [r.status, r.message]), [['skipped', PAUSED]]);
    assert.equal(saved(dir)[id][0].status, 'skipped');
    assert.deepEqual(told, [['sending', undefined], ['skipped', PAUSED]]);
    // Paused, it is still run by hand, and pausing it again is no new pause.
    assert.equal((await auto.runNow(id)).status, 'sending');
    auto.setEnabled(id, false);
    assert.equal(withdrawn.length, 1);
    assert.equal(store.list[1].status, 'accepted');
  }),
);

test(
  'saving an active automation switched off withdraws the message that waits, as pausing it does',
  withDir(async (dir) => {
    const { auto, withdrawn } = mailing(dir, { now: at('2026-11-12T10:00:00') });
    const { id } = auto.upsert(message);
    const messageId = (await auto.runNow(id)).messageId!;
    auto.upsert({ ...message, id, prompt: 'Sigue con la otra' });
    assert.deepEqual(withdrawn, [], 'saved as active, its message waits');
    auto.upsert({ ...message, id, enabled: false });
    assert.deepEqual(withdrawn, [[id, messageId, PAUSED]]);
    assert.deepEqual(history(auto, id), [['skipped', PAUSED]]);
    // One that was off already is not paused again.
    await auto.runNow(id);
    auto.upsert({ ...message, id, enabled: false });
    assert.equal(withdrawn.length, 1);
  }),
);

test(
  'removing a machine withdraws the messages that wait of the automations it pauses',
  withDir(async (dir) => {
    const { auto, store } = mailing(dir, { now: at('2026-11-12T10:00:00') });
    const { id } = auto.upsert(message);
    await auto.runNow(id);
    auto.pauseHost('mac');
    assert.equal(store.list[0].status, 'rejected');
    assert.deepEqual(history(auto, id), [['skipped', PAUSED]]);
  }),
);

test(
  'deleting an automation withdraws its message, and nothing is told of its run',
  withDir(async (dir) => {
    const { auto, store, told, withdrawn } = mailing(dir, { now: at('2026-11-12T10:00:00') });
    const { id } = auto.upsert(message);
    const messageId = (await auto.runNow(id)).messageId!;
    auto.remove(id);
    assert.deepEqual(withdrawn, [[id, messageId, DELETED]]);
    assert.equal(store.list[0].status, 'rejected');
    assert.deepEqual([auto.info, told], [[], [['sending', undefined]]]);
  }),
);

test(
  'a message handed over as its automation is paused or deleted is withdrawn once it has its number',
  withDir(async (dir) => {
    for (const how of ['paused', 'deleted'] as const) {
      const box = mail(dir, { now: at('2026-11-12T10:00:00') });
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      const { auto } = setup(dir, { now: at('2026-11-12T10:00:00') }, new Map(), undefined, { ...box.deps, write: async (a) => (await held, box.deps.write(a)) });
      box.store.on('change', () => auto.messagesChanged());
      const told: string[] = [];
      auto.on('run', (_a, r: AutomationRun) => told.push(r.status));
      const { id } = auto.upsert(message);
      const running = auto.runNow(id);
      if (how === 'paused') auto.setEnabled(id, false);
      else auto.remove(id);
      assert.deepEqual(box.withdrawn, [], 'there is no message yet');
      release();
      const run = await running;
      const why = how === 'paused' ? PAUSED : DELETED;
      assert.deepEqual([run.status, run.message], ['skipped', why], how);
      assert.deepEqual(box.withdrawn, [[id, run.messageId!, why]], how);
      // A deleted one leaves nothing behind.
      assert.deepEqual(told, how === 'paused' ? ['skipped'] : [], how);
    }
  }),
);

// ---------------------------------------------------------------- what a run tells

const writing = { id: 'm1', name: 'Seguir', host: 'mac', does: 'message' as const, to: tests } as Automation;

test('a message that could not be delivered is an entry of «Actividad» and then a push that says so', (t) => {
  const { deps, activity, sent } = reporting(t);
  const bodies: string[] = [];
  const push = { send: (p: { body: string }, o?: Parameters<typeof deps.push.send>[1]) => (bodies.push(p.body), deps.push.send(p as Parameters<typeof deps.push.send>[0], o)) };
  reportAutomationRun({ ...deps, push }, undefined, writing, { at: 1, status: 'error', manual: false, message: 'No se pudo entregar en 24 horas' });
  assert.deepEqual(activity.list.map((e) => [e.kind, e.source, e.windowName, e.text]), [['error', 'automation', 'Seguir', 'No se pudo entregar en 24 horas']]);
  assert.deepEqual(sent, [{ title: '⚠️ Seguir', about: { kind: 'activity' }, entries: 1 }]);
  assert.deepEqual(bodies, ['La automatización no ha podido escribir su mensaje: No se pudo entregar en 24 horas']);
});

test('a message waiting or delivered tells nothing, and a skipped one is only an entry', (t) => {
  const { deps, activity, sent } = reporting(t);
  reportAutomationRun(deps, undefined, writing, { at: 1, status: 'sending', manual: false, messageId: 1 });
  reportAutomationRun(deps, undefined, writing, { at: 1, status: 'sent', manual: false, messageId: 1 });
  reportAutomationRun(deps, undefined, writing, { at: 2, status: 'skipped', manual: false, message: WAITING });
  assert.deepEqual(activity.list.map((e) => [e.kind, e.text]), [['skipped', WAITING]]);
  assert.deepEqual(sent, []);
});

// ---------------------------------------------------------------- the agent of a message, from outside

const extra = { basura: { x: 1 } };

test(
  'the agent of a message is kept with the fields the hub knows, each built again',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto } = setup(dir, clock, new Map());
    const closed = { serverPid: 100, window: '@2' };
    const worktree = { folder: '/repo/.claude/worktrees/login', repo: '/repo/.git' };
    const full = { ...tests, window: null, pane: null, serverPid: null, closed, namesake: true as const, worktree };
    const sent = { ...full, ...extra, closed: { ...closed, ...extra }, worktree: { ...worktree, ...extra } };
    const a = auto.upsert({ ...message, to: sent });
    assert.ok(a.does === 'message');
    assert.deepEqual(a.to, full);
    const again = setup(dir, clock, new Map()).auto.info[0]!;
    assert.ok(again.does === 'message');
    assert.deepEqual(again.to, full);
    assert.doesNotMatch(readFileSync(join(dir, 'automations.json'), 'utf8'), /basura/);
  }),
);

test(
  'an agent with a field of the wrong kind refuses the request, and nothing is saved',
  withDir(async (dir) => {
    const { auto } = setup(dir, { now: at('2026-11-12T09:00:00') }, new Map());
    const { id } = auto.upsert(message);
    const before = readFileSync(join(dir, 'automations.json'), 'utf8');
    const wrong: Record<string, unknown>[] = [
      { host: '' }, { host: 7 }, { hostName: null }, { space: 1 }, { windowName: undefined },
      { window: 3 }, { window: '3' }, { window: '%3' }, { pane: '7' }, { pane: '@7' }, { pane: undefined },
      { serverPid: '100' }, { serverPid: undefined },
      { closed: {} }, { closed: null }, { closed: 'yes' }, { closed: { serverPid: '1', window: '@1' } }, { closed: { serverPid: 1, window: 'x' } }, { closed: { window: '@1' } },
      { namesake: false }, { namesake: 'yes' },
      { worktree: {} }, { worktree: null }, { worktree: { folder: 1, repo: '/r/.git' } }, { worktree: { folder: '/w' } }, { worktree: { folder: '', repo: '/r/.git' } },
    ];
    for (const over of wrong) {
      const to = { ...tests, ...over };
      for (const raw of [{ ...message, to }, { ...message, id, to }]) assert.throws(() => auto.upsert(raw), { status: 400, message: 'Falta el agente' }, JSON.stringify(over));
    }
    for (const agent of [5, null, 'gemini']) assert.throws(() => auto.upsert({ ...message, id, to: { ...tests, agent } }), { status: 400, message: /^Agente desconocido/ });
    assert.equal(readFileSync(join(dir, 'automations.json'), 'utf8'), before);
    assert.equal(auto.info.length, 1);
  }),
);

test('a stored message that cannot be read is left out, saying so, and the others are kept as they were saved', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  return withDir(async (dir) => {
    // Before Antigravity an agent was not named.
    const { agent: _, ...old } = tests;
    const stored = (id: string, to: unknown) => ({ ...message, id, name: id, enabled: true, host: 'mac', to });
    const list = [stored('antigua', old), stored('rota', { ...tests, closed: {} }), stored('otra', { ...tests, agent: 'gemini', ...extra })];
    writeFileSync(join(dir, 'automations.json'), JSON.stringify({ version: 2, list, runs: {} }));
    const { auto } = setup(dir, { now: at('2026-11-12T09:00:00') }, new Map());
    assert.deepEqual(auto.info.map((a) => [a.id, a.does === 'message' && a.to]), [['antigua', old], ['otra', old]]);
    assert.deepEqual(warn.mock.calls.map((c) => c.arguments[0]), ['[automations] «rota» ilegible: se descarta']);
    await auto.tick();
  })();
});

test('an agent that cannot be followed is logged, and the others are followed and run at their times', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  return withDir(async (dir) => {
    const clock = { now: at('2026-11-12T09:00:00') };
    const { auto, store } = mailing(dir, clock, undefined, {
      follow: (ref) => {
        if (ref.pane === '%7') throw new Error('roto');
        return { ...ref, windowName: 'renamed' };
      },
    });
    auto.upsert(message);
    auto.upsert({ ...message, name: 'Otra', to: { ...tests, pane: '%8' } });
    clock.now = at('2026-11-12T10:00:00');
    await auto.tick();
    assert.deepEqual(store.list.map((m) => [m.from, m.to.windowName]).map(([from, name]) => [(from as { name: string }).name, name]), [['Sigue', 'tests'], ['Otra', 'renamed']]);
    assert.deepEqual(warn.mock.calls.map((c) => c.arguments[0]), ['[automations] Sigue: no se ha podido seguir a su agente: roto']);
  })();
});

test('a check that fails on the timer is logged and does not stop the hub', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const warn = t.mock.method(console, 'warn', () => {});
  return withDir(async (dir) => {
    let broken = false;
    const { auto } = setup(dir, { now: at('2026-11-12T09:00:00') }, new Map(), undefined, {
      connected: () => {
        if (broken) throw new Error('roto');
        return true;
      },
    });
    auto.upsert({ ...base, schedule: { kind: 'limits', hours: 6, left: 20 } });
    auto.start();
    broken = true;
    t.mock.timers.tick(20_000);
    await settled();
    auto.stop();
    assert.deepEqual(warn.mock.calls.map((c) => c.arguments[0]), ['[automations] no se han podido revisar: roto']);
  })();
});

// ---------------------------------------------------------------- closing the earlier runs

const tidied = { ...base, worktree: false, closeEarlier: true };
const settled = () => new Promise((resolve) => setImmediate(resolve));

/** A scheduler whose launched agents wait with nothing to see, and what it asks to close: its machine and windows. */
function closing(dir: string, closeAll: (runs: readonly AutomationRun[]) => Promise<void> = async () => {}) {
  const clock = { now: at('2026-11-12T17:00:00') };
  const panes = new Map<string, PaneState | null>();
  const asked: [string, (string | undefined)[]][] = [];
  const made = setup(dir, clock, panes, undefined, {
    closeEarlier: (host, runs) => {
      asked.push([host, runs.map((r) => r.window)]);
      return closeAll(runs);
    },
  });
  /** «Ejecutar ahora», a minute later, its agent then waiting. */
  const run = async (id: string) => {
    clock.now = new Date(clock.now.getTime() + 60_000);
    const done = await made.auto.runNow(id);
    for (const pane of panes.keys()) panes.set(pane, 'idle');
    await settled();
    return done;
  };
  return { ...made, clock, panes, asked, run };
}

test(
  'a skipped run names the window of the run at work with its machine and tmux server, and only that run closes it',
  withDir(async (dir) => {
    const closed: [string | undefined, string][] = [];
    const { auto, run, panes, asked, clock } = closing(dir, async (runs) => {
      for (const r of runs) {
        closed.push([r.window, r.status]);
        r.closed = true;
      }
    });
    const { id } = auto.upsert(tidied);
    await run(id);
    panes.set('%1', 'busy');
    const skipped = await run(id);
    assert.deepEqual([skipped.status, skipped.window, skipped.pane, skipped.host, skipped.serverPid], ['skipped', '@1', '%1', 'mac', 100]);
    await run(id);
    assert.deepEqual([asked, closed], [[['mac', ['@1']]], [['@1', 'launched']]]);
    // Read again from the file, it is still left alone.
    const later = closing(dir);
    later.clock.now = clock.now;
    await later.run(id);
    assert.ok(later.asked.every(([, windows]) => windows.length === 1), JSON.stringify(later.asked));
    const kept = later.auto.info[0]!.runs.find((r) => r.status === 'skipped')!;
    assert.deepEqual([kept.host, kept.serverPid, kept.closed, kept.kept], ['mac', 100, undefined, undefined]);
  }),
);

test(
  'a skip of a run kept before the tmux server was says nothing of it',
  withDir(async (dir) => {
    const runs = { a1: [{ at: ms('2026-11-12T09:00:00'), status: 'launched', session: '$1', window: '@1', pane: '%1' }] };
    writeFileSync(join(dir, 'automations.json'), JSON.stringify({ version: 2, list: [{ ...tidied, id: 'a1', enabled: true, agent: 'claude' }], runs }));
    const { auto } = setup(dir, { now: at('2026-11-12T10:00:00') }, new Map([['%1', 'busy']]));
    const skipped = await auto.runNow('a1');
    assert.deepEqual([skipped.status, skipped.host, 'serverPid' in skipped], ['skipped', 'mac', false]);
  }),
);

test(
  'once a run has launched, the windows of the earlier ones are closed, and what became of each is saved and told',
  withDir(async (dir) => {
    const { auto, asked, run } = closing(dir, async (runs) => {
      runs[0]!.closed = true;
      if (runs[1]) runs[1].kept = 'su agente está trabajando';
    });
    const { id } = auto.upsert(tidied);
    let told: AutomationInfo[] = [];
    auto.on('change', (list: AutomationInfo[]) => (told = list));
    await run(id);
    assert.deepEqual(asked, [], 'nothing came before the first');
    await run(id);
    await run(id);
    // The one already closed is not asked about again.
    assert.deepEqual(asked, [['mac', ['@1']], ['mac', ['@2']]]);
    assert.deepEqual(saved(dir)[id]!.map((r) => [r.window, r.closed]), [['@3', undefined], ['@2', true], ['@1', true]]);
    assert.deepEqual(told[0]!.runs.map((r) => r.closed), [undefined, true, true]);
  }),
);

test(
  'nothing is closed with the switch off, for a one-off, for a message, nor after a launch that failed',
  withDir(async (dir) => {
    const { auto, asked, run, clock, panes } = closing(dir);
    const off = auto.upsert({ ...tidied, closeEarlier: false });
    await run(off.id);
    await run(off.id);
    const turned = auto.upsert({ ...tidied, name: 'Una' });
    await run(turned.id);
    clock.now = new Date(clock.now.getTime() + 60_000);
    auto.upsert({ ...tidied, id: turned.id, name: 'Una', schedule: { kind: 'once', at: clock.now.getTime() + 3_600_000 } });
    await run(turned.id);
    assert.deepEqual(asked, []);

    const others: string[] = [];
    const record = async (host: string) => void others.push(host);
    const failing = setup(dir, clock, panes, 'no se pudo abrir la ventana', { closeEarlier: record });
    const again = failing.auto.upsert({ ...tidied, id: off.id });
    assert.equal((await failing.auto.runNow(again.id)).status, 'error');
    await settled();
    assert.deepEqual(others, [], 'a launch that failed');

    const box = mail(dir, clock);
    const writer = setup(dir, clock, panes, undefined, { ...box.deps, closeEarlier: record });
    const sent = writer.auto.upsert({ ...message, closeEarlier: true });
    assert.equal((await writer.auto.runNow(sent.id)).status, 'sending');
    await settled();
    assert.deepEqual(others, [], 'a message');
  }),
);

test(
  'the new run does not wait for the closing, and a later closing waits for the one under way',
  withDir(async (dir) => {
    const ends: (() => void)[] = [];
    const { auto, asked, run } = closing(dir, () => new Promise((resolve) => ends.push(resolve)));
    const { id } = auto.upsert(tidied);
    await run(id);
    assert.equal((await run(id)).status, 'launched');
    assert.equal((await run(id)).status, 'launched');
    assert.deepEqual(asked, [['mac', ['@1']]]);
    ends.shift()!();
    await settled();
    // It asks about what came before its own run, as things are by then.
    assert.deepEqual(asked, [['mac', ['@1']], ['mac', ['@2', '@1']]]);
  }),
);

test(
  'a closing that fails leaves the new run launched, and the next one closes all the same',
  withDir(async (dir) => {
    let calls = 0;
    const { auto, asked, run } = closing(dir, async () => {
      if (!calls++) throw new Error('sin respuesta');
    });
    const { id } = auto.upsert(tidied);
    await run(id);
    await run(id);
    await run(id);
    assert.deepEqual(asked.length, 2);
    assert.deepEqual(auto.info[0]!.runs.map((r) => r.status), ['launched', 'launched', 'launched']);
  }),
);

test(
  'an automation moved to another machine closes on each machine the runs it opened there',
  withDir(async (dir) => {
    const { auto, asked, run } = closing(dir);
    const { id } = auto.upsert(tidied);
    await run(id);
    auto.upsert({ ...tidied, id, host: 'linux-box' });
    await run(id);
    await run(id);
    assert.deepEqual(asked, [
      ['mac', ['@1']],
      ['linux-box', ['@2']],
      ['mac', ['@1']],
    ]);
  }),
);

test(
  'a run whose window was left open stays in the history past its limit, to be looked at again',
  withDir(async (dir) => {
    const { auto, run } = closing(dir, async (runs) => {
      for (const r of runs) {
        if (r.window === '@1') r.kept = 'su agente ha terminado y no lo has visto';
        else r.closed = true;
      }
    });
    const { id } = auto.upsert(tidied);
    for (let i = 0; i < 25; i++) await run(id);
    const windows = auto.info[0]!.runs.map((r) => r.window);
    assert.deepEqual([windows.length, windows[0], windows.at(-1)], [21, '@25', '@1']);
  }),
);

const UNSEEN = 'su agente ha terminado y no lo has visto';

test(
  'a skip and a failure after 25 windows left open show on top, and the 25 are still there to be closed',
  withDir(async (dir) => {
    let seen = false;
    const panes = new Map<string, PaneState | null>();
    const hand = byHand(dir, panes, {
      closeEarlier: async (_host, runs) => {
        for (const r of runs) {
          if (seen && r.window === '@1') Object.assign(r, { closed: true, kept: undefined });
          else r.kept = UNSEEN;
        }
      },
    });
    const { auto, launches } = hand;
    const { id } = auto.upsert(tidied);
    const ranAndSeen = async () => {
      await ranByHand(hand, id);
      panes.set(`%${launches.length}`, 'idle');
      await settled();
    };
    for (let i = 0; i < 26; i++) await ranAndSeen();
    panes.set('%26', 'busy');
    assert.equal((await auto.runNow(id)).status, 'skipped');
    panes.set('%26', 'idle');
    const failing = auto.runNow(id);
    launches.at(-1)!.fail('Mac no está conectada');
    await failing;
    const runs = () => auto.info[0]!.runs;
    assert.deepEqual(runs().slice(0, 2).map((r) => r.status), ['error', 'skipped']);
    assert.equal(runs().filter((r) => r.kept).length, 25);
    // The owner looks at the oldest: the next launch closes it.
    seen = true;
    await ranAndSeen();
    assert.equal(runs().find((r) => r.window === '@1')!.closed, true);
  }),
);

test(
  'past 30 older runs still of use the oldest left open goes first, and never one launching or sending',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T17:00:00') };
    const { id } = setup(dir, clock, new Map()).auto.upsert(base);
    const file = join(dir, 'automations.json');
    const stored = JSON.parse(readFileSync(file, 'utf8')) as { runs: Record<string, AutomationRun[]> };
    const run = (n: number, over: Partial<AutomationRun> = {}): AutomationRun => ({ at: n, status: 'launched', host: 'mac', serverPid: 100, window: `@${n}`, pane: `%${n}`, ...over });
    stored.runs[id] = [
      // The last 20, newest first: 100 down to 81.
      ...Array.from({ length: 20 }, (_, i) => run(100 - i)),
      // Older and of use: 30 left open, then one that holds the next run on another machine and a message that waits.
      ...Array.from({ length: 30 }, (_, i) => run(60 - i, { kept: UNSEEN })),
      run(2, { host: 'dev-box' }),
      run(1, { status: 'sending', messageId: 7, window: undefined, pane: undefined }),
    ];
    writeFileSync(file, JSON.stringify(stored));
    const { auto } = setup(dir, clock, new Map());
    await auto.runNow(id);
    const old = auto.info[0]!.runs.slice(20).map((r) => r.at);
    // The run that left the last 20 is not of use. Of the 32 that are, two go: the oldest left open.
    assert.deepEqual(old, [...Array.from({ length: 28 }, (_, i) => 60 - i), 2, 1]);
  }),
);

test(
  'past 30 older runs that all hold the next one, the oldest goes',
  withDir(async (dir) => {
    const hand = byHand(dir);
    const { id } = hand.auto.upsert(base);
    for (let i = 0; i < 55; i++) await ranByHand(hand, id, 'Mac ha dejado de contestar');
    const windows = hand.auto.info[0]!.runs.map((r) => r.window);
    assert.deepEqual([windows.length, windows[0], windows.at(-1)], [50, '@55', '@6']);
  }),
);
