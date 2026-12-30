import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { describeSchedule, nextRun, parseCron, scheduleProblem, type Schedule } from '../../shared/schedule.js';
import type { Automation, AutomationRun, ExtLaunchRequest, ExtLaunchResult, PaneState } from '../../shared/types.js';
import { reporting } from './fixtures/activity-report.js';
import { Automations, reportAutomationRun } from './automations.js';
import type { LaunchedAt } from './tasks.js';

const at = (s: string) => new Date(s);
const next = (s: Schedule, from: string) => nextRun(s, at(from))?.toString().slice(0, 21);

test('days: the next of those days at that time, today if it is still to come', () => {
  const workdays: Schedule = { kind: 'days', days: [1, 2, 3, 4, 5], time: '09:30' };
  // 2026-11-12 is a Thursday.
  assert.equal(next(workdays, '2026-11-12T08:00:00'), at('2026-11-12T09:30:00').toString().slice(0, 21));
  assert.equal(next(workdays, '2026-11-12T09:30:00'), at('2026-11-13T09:30:00').toString().slice(0, 21));
  assert.equal(next(workdays, '2026-11-13T10:00:00'), at('2026-11-16T09:30:00').toString().slice(0, 21));
});

test('every n hours: from midnight, at the minute chosen', () => {
  const s: Schedule = { kind: 'every', hours: 6, minute: 15 };
  assert.equal(next(s, '2026-11-12T06:15:00'), at('2026-11-12T12:15:00').toString().slice(0, 21));
  assert.equal(next(s, '2026-11-12T19:00:00'), at('2026-11-13T00:15:00').toString().slice(0, 21));
});

test('cron: lists, ranges, steps, Sunday as 0 or 7, and either day field when both are set', () => {
  assert.equal(next({ kind: 'cron', expr: '0 18 * * 1-5' }, '2026-11-14T10:00:00'), at('2026-11-16T18:00:00').toString().slice(0, 21));
  assert.equal(next({ kind: 'cron', expr: '*/20 * * * *' }, '2026-11-12T10:41:00'), at('2026-11-12T11:00:00').toString().slice(0, 21));
  assert.equal(next({ kind: 'cron', expr: '0 3 * * 7' }, '2026-11-12T00:00:00'), at('2026-11-15T03:00:00').toString().slice(0, 21));
  // The 1st of the month, or any Monday: Monday the 16th comes first.
  assert.equal(next({ kind: 'cron', expr: '0 8 1 * 1' }, '2026-11-13T00:00:00'), at('2026-11-16T08:00:00').toString().slice(0, 21));
  assert.equal(nextRun({ kind: 'cron', expr: '0 0 31 2 *' }, at('2026-11-12T00:00:00')), null);
  assert.throws(() => parseCron('0 18 * *'), /5 campos/);
  assert.throws(() => parseCron('61 * * * *'), /se sale/);
});

test('schedules are checked and described in words', () => {
  assert.equal(scheduleProblem({ kind: 'days', days: [], time: '09:00' }), 'Elige al menos un día');
  assert.equal(scheduleProblem({ kind: 'days', days: [1], time: '9:00' }), 'La hora tiene que ser HH:MM');
  assert.ok(scheduleProblem({ kind: 'every', hours: 5, minute: 0 }));
  assert.ok(scheduleProblem({ kind: 'cron', expr: 'x' }));
  assert.equal(describeSchedule({ kind: 'days', days: [0, 1, 2, 3, 4, 5, 6], time: '18:00' }), 'Cada día a las 18:00');
  assert.equal(describeSchedule({ kind: 'days', days: [5, 1, 2, 3, 4], time: '09:30' }), 'Laborables a las 09:30');
  assert.equal(describeSchedule({ kind: 'days', days: [0, 1, 4], time: '08:00' }), 'Lunes, jueves y domingo a las 08:00');
  assert.equal(describeSchedule({ kind: 'every', hours: 6, minute: 0 }), 'Cada 6 h, en punto');
});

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

function setup(dir: string, clock: { now: Date }, panes: Map<string, PaneState | null>, fail?: string) {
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
    assert.equal(setup(dir, clock, new Map()).auto.info[0].base, 'release/2.0');
    panes.set('%1', null);
    auto.upsert({ ...base, id, worktree: false, skipPermissions: true });
    await auto.runNow(id);
    assert.deepEqual(launched[1], { target: base.target, prompt: base.prompt, name: base.name, skipPermissions: true, agent: 'claude' });
    assert.throws(() => auto.upsert({ ...base, id, base: 'no vale' }), /no es un nombre de rama válido/);
    assert.equal(auto.upsert({ ...base, id, base: ' ' }).base, undefined);
    assert.equal(auto.upsert({ ...base, id, base: 'release/2.0', worktree: false }).base, undefined);
    assert.equal(auto.upsert({ ...base, id }).base, undefined);
  }),
);

test(
  'an automation keeps its agent and launches it at its time and by hand; an unknown agent is refused',
  withDir(async (dir) => {
    const clock = { now: at('2026-11-12T17:00:00') };
    const panes = new Map<string, PaneState | null>();
    const { auto, launched } = setup(dir, clock, panes);
    const { id, agent } = auto.upsert({ ...base, agent: 'agy' });
    assert.equal(agent, 'agy');
    assert.equal(setup(dir, clock, new Map()).auto.info[0].agent, 'agy');
    clock.now = at('2026-11-12T18:00:10');
    await auto.tick();
    panes.set('%1', null);
    await auto.runNow(id);
    assert.deepEqual(launched.map((r) => r.agent), ['agy', 'agy']);
    // A change that names another agent is kept; a typo is refused and the automation stays as it was.
    assert.equal(auto.upsert({ ...base, id, agent: 'claude' }).agent, 'claude');
    assert.throws(() => auto.upsert({ ...base, id, agent: 'gemini' }), /^Error: Agente desconocido: gemini$/);
    assert.throws(() => auto.upsert({ ...base, agent: 'gemini' }), /^Error: Agente desconocido: gemini$/);
    assert.equal(auto.info.length, 1);
    assert.equal(auto.info[0].agent, 'claude');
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
    assert.deepEqual(auto.info.map((a) => a.agent), ['claude', 'claude']);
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
    const auto = new Automations(dir, { now: () => clock.now, paneState: () => undefined, serverPid: () => 100, launch });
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
    const auto = new Automations(dir, { now: () => clock.now, paneState: () => undefined, serverPid: () => 100, launch });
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

const UNKNOWN = 'twb no ha reconocido el agente en la ventana: comprueba en ella que ha arrancado';

/** A scheduler over `dir` whose launches the test moves on by hand, and the runs it tells. */
function byHand(dir: string, panes = new Map<string, PaneState | null>()) {
  const { launches, launch } = manualLaunches();
  const auto = new Automations(dir, { now: () => at('2026-11-12T10:00:00'), paneState: (_h, pane) => panes.get(pane), serverPid: () => 100, launch });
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
    assert.deepEqual(auto.info[0].runs.map((r) => r.status), [...Array<string>(19).fill('skipped'), 'launched']);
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
  'a skipped run is not kept when it could only take the place of a failed run whose window is still looked at',
  withDir(async (dir) => {
    const hand = byHand(dir);
    const { auto, launches, told, panes } = hand;
    const { id } = auto.upsert(base);
    for (let i = 0; i < 20; i++) await ranByHand(hand, id, 'Mac ha dejado de contestar');
    panes.set('%1', 'busy');
    for (let i = 0; i < 2; i++) {
      const next = auto.runNow(id);
      assert.equal(launches.length, 20, 'no window is opened');
      await next;
    }
    assert.deepEqual(auto.info[0].runs.map((r) => r.status), Array<string>(20).fill('error'));
    assert.equal(auto.info[0].runs.at(-1)!.pane, '%1');
    assert.deepEqual(told.slice(20).map((r) => r.status), ['skipped', 'skipped']);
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
    const auto = new Automations(dir, { now: () => clock.now, paneState: () => undefined, serverPid: () => 100, launch });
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
    assert.deepEqual([skipped.status, skipped.window, auto.info[0].runs.length], ['skipped', '@1', 20]);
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
