import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanupText, isFinished, outcomeText, rowWords, runText, sortAutomations } from '../../shared/automation-list.js';
import type { AutomationInfo, AutomationLimits, AutomationRun, LaunchAutomation, MessageAutomation } from '../../shared/types.js';

// November 2026: the 19th is a Thursday.
const at = (day: number, hh: number, mm = 0) => new Date(2026, 10, day, hh, mm).getTime();

type State = Pick<AutomationInfo, 'nextRun' | 'runs' | 'limits'>;

const launch = (over: Partial<LaunchAutomation & State> = {}): AutomationInfo => ({
  id: 'a1',
  name: 'Repaso',
  enabled: true,
  host: 'h1',
  prompt: 'Repasa los tests',
  target: { folder: 'shop' },
  worktree: false,
  skipPermissions: false,
  agent: 'claude',
  schedule: { kind: 'days', days: [0, 1, 2, 3, 4, 5, 6], time: '01:00' },
  nextRun: at(20, 1),
  runs: [],
  ...over,
});

const message = (over: Partial<MessageAutomation & State> = {}): AutomationInfo => ({
  id: 'm1',
  name: 'Sigue',
  enabled: true,
  host: 'h2',
  prompt: 'Sigue con la siguiente tarea',
  does: 'message',
  to: { host: 'h2', hostName: 'mac', space: 'api', window: '@3', windowName: 'tests', pane: '%7', serverPid: 100 },
  schedule: { kind: 'every', hours: 1, minute: 0 },
  nextRun: at(19, 11),
  runs: [],
  ...over,
});

const ran = (over: Partial<AutomationRun> = {}): AutomationRun => ({ at: at(18, 1), status: 'launched', ...over });

// ---------------------------------------------------------------- the order

const once = (time: number) => ({ kind: 'once', at: time }) as const;
const limits = { kind: 'limits', hours: 6, left: 20 } as const;

test('a one-off is finished once it has a run, whatever became of it', () => {
  assert.equal(isFinished(launch({ schedule: once(at(19, 3)) })), false);
  assert.equal(isFinished(launch({ schedule: once(at(19, 3)), runs: [ran({ status: 'error' })] })), true);
  assert.equal(isFinished(launch({ runs: [ran()] })), false);
});

test('the list has those with a next run first, then those waiting for a limit, the paused and the finished', () => {
  const list = [
    launch({ id: 'report', schedule: once(at(18, 9)), nextRun: null, runs: [ran({ at: at(18, 9) })] }),
    launch({ id: 'weekly', enabled: false, nextRun: null }),
    launch({ id: 'spend', schedule: limits, nextRun: null }),
    launch({ id: 'nightly', nextRun: at(20, 1) }),
    launch({ id: 'migrate', schedule: once(at(19, 23)), nextRun: at(19, 23) }),
  ];
  assert.deepEqual(sortAutomations(list).map((a) => a.id), ['migrate', 'nightly', 'spend', 'weekly', 'report']);
  assert.equal(list[0].id, 'report', 'the list given is not moved');
});

test('the finished ones show the newest on top', () => {
  const done = (id: string, day: number) => launch({ id, schedule: once(at(day, 9)), nextRun: null, runs: [ran({ at: at(day, 9) })] });
  assert.deepEqual(sortAutomations([done('old', 12), done('new', 18), done('middle', 15)]).map((a) => a.id), ['new', 'middle', 'old']);
});

test('a paused one of the limits is a paused one, and one with no time to come goes with the paused', () => {
  const list = [
    launch({ id: 'never', schedule: { kind: 'cron', expr: '0 0 30 2 *' }, nextRun: null }),
    launch({ id: 'paused', schedule: limits, enabled: false, nextRun: null }),
    launch({ id: 'waits', schedule: limits, nextRun: null }),
  ];
  assert.deepEqual(sortAutomations(list).map((a) => a.id), ['waits', 'never', 'paused']);
});

test('only a run since it was set to run once finishes a one-off that repeated before', () => {
  const changed = (runs: AutomationRun[]) => launch({ schedule: once(at(19, 10)), onceSince: at(18, 12), nextRun: at(19, 10), runs });
  const before = changed([ran({ at: at(18, 1) })]);
  assert.equal(isFinished(before), false);
  assert.equal(isFinished(changed([ran({ at: at(18, 12) }), ran({ at: at(18, 1) })])), true);
  assert.equal(isFinished(changed([ran({ at: at(19, 10), status: 'error' }), ran({ at: at(18, 1) })])), true);
  const row = rowWords(before, 'mac');
  assert.deepEqual([row.next, row.last?.text], ['Próxima: jue, 19 nov, 10:00', 'Lanzada mié, 18 nov, 01:00']);
  const nightly = launch({ id: 'nightly', nextRun: at(20, 1) });
  assert.deepEqual(sortAutomations([nightly, { ...before, id: 'changed' }]).map((a) => a.id), ['changed', 'nightly']);
});

// ---------------------------------------------------------------- the words of a row

test('a row says when it runs, when next, and what it launches and where', () => {
  assert.deepEqual(rowWords(launch(), 'linux-box'), {
    when: 'Cada día a las 01:00',
    next: 'Próxima: vie, 20 nov, 01:00',
    action: 'linux-box › shop · Claude Code',
    last: null,
  });
  const inWorktree = launch({ target: { folder: 'projects', sub: 'my-app' }, worktree: true, base: 'main', agent: 'agy' });
  assert.equal(rowWords(inWorktree, 'dev-box').action, 'dev-box › my-app · worktree desde main · Antigravity');
  assert.equal(rowWords(launch({ worktree: true }), 'dev-box').action, 'dev-box › shop · worktree · Claude Code');
});

test('a row of a message names the agent it writes to, its space and its machine', () => {
  assert.equal(rowWords(message(), 'mac').action, 'Escribe a «tests» de «api» en mac');
});

test('the next run of a row that has none: finished, paused or never', () => {
  assert.equal(rowWords(launch({ schedule: once(at(18, 9)), enabled: false, nextRun: null, runs: [ran()] }), 'mac').next, 'Terminada');
  assert.equal(rowWords(launch({ enabled: false, nextRun: null }), 'mac').next, 'Pausada');
  assert.equal(rowWords(launch({ nextRun: null }), 'mac').next, 'No volverá a ejecutarse');
});

test('a row of the limits says why it waits', () => {
  const next = (state?: AutomationLimits) => rowWords(launch({ schedule: limits, nextRun: null, limits: state }), 'mac').next;
  const reset = at(19, 12);
  assert.equal(next({ waiting: 'away', reset, left: 35 }), 'Espera a que la máquina se conecte');
  assert.equal(next({ waiting: 'working', reset, left: 35 }), 'Espera a que termine el agente de la ejecución anterior');
  assert.equal(next({ waiting: 'unknown' }), 'No se conoce el límite de la cuenta');
  assert.equal(next({ waiting: 'early', reset, left: 35 }), 'Queda un 35 %. Podrá ejecutarse desde el jue, 19 nov, 06:00');
  assert.equal(next({ waiting: 'spent', reset, left: 12 }), 'Queda un 12 %: hace falta más del 20 %');
  assert.equal(next({ waiting: 'ran', reset, left: 50 }), 'Ya se ejecutó esta semana. El límite se reinicia el jue, 19 nov, 12:00');
  assert.equal(next({ reset, left: 35 }), 'A punto de ejecutarse');
  assert.equal(next(), 'Espera al límite semanal');
  const written = rowWords(message({ schedule: limits, nextRun: null, limits: { waiting: 'working', reset, left: 35 } }), 'mac');
  assert.equal(written.next, 'Espera a que se entregue el mensaje anterior');
});

test('a row says how its last run ended, and whether it failed', () => {
  const last = (run: AutomationRun) => rowWords(launch({ runs: [run, ran({ at: at(12, 1) })] }), 'mac').last;
  assert.deepEqual(last(ran()), { text: 'Lanzada mié, 18 nov, 01:00', failed: false });
  assert.deepEqual(last(ran({ status: 'error', message: 'mac no está conectada' })), { text: 'Falló mié, 18 nov, 01:00: mac no está conectada', failed: true });
});

// ---------------------------------------------------------------- the words of a run

test('each state of a run has its words', () => {
  const words = (status: AutomationRun['status']) => runText(launch(), ran({ status }));
  assert.equal(words('launching'), 'Lanzándose mié, 18 nov, 01:00');
  assert.equal(words('launched'), 'Lanzada mié, 18 nov, 01:00');
  assert.equal(words('skipped'), 'Saltada mié, 18 nov, 01:00');
  assert.equal(words('error'), 'Falló mié, 18 nov, 01:00');
  assert.equal(words('sending'), 'Mensaje en espera mié, 18 nov, 01:00');
  assert.equal(words('sent'), 'Mensaje entregado mié, 18 nov, 01:00');
});

test('a run says that it was made by hand, and why it ended so or what to know of it', () => {
  assert.equal(runText(launch(), ran({ status: 'skipped', manual: true, message: 'La anterior seguía trabajando' })), 'Saltada mié, 18 nov, 01:00 (a mano): La anterior seguía trabajando');
  assert.equal(runText(launch(), ran({ notice: 'twb aún no ha reconocido el agente' })), 'Lanzada mié, 18 nov, 01:00: twb aún no ha reconocido el agente');
});

test('what became of a run is its state and its reason or warning, without when it was', () => {
  assert.equal(outcomeText(ran({ status: 'sent' })), 'Mensaje entregado');
  assert.equal(outcomeText(ran({ status: 'error', message: 'La máquina no está conectada' })), 'Falló: La máquina no está conectada');
  assert.equal(outcomeText(ran({ notice: 'twb aún no ha reconocido el agente' })), 'Lanzada: twb aún no ha reconocido el agente');
});

test('a one-off that ran late says so, and when it was due', () => {
  const late = launch({ schedule: once(at(18, 3)) });
  assert.equal(runText(late, ran({ at: at(18, 8), late: true })), 'Lanzada mié, 18 nov, 08:00 (tarde: tocaba el mié, 18 nov, 03:00)');
});

test('the history says when a later run closed a window, or why it was left open', () => {
  assert.equal(cleanupText(ran()), null);
  assert.equal(cleanupText(ran({ closed: true })), 'Cerrada por una ejecución posterior');
  assert.equal(cleanupText(ran({ kept: 'tiene 2 commits que no están en origin' })), 'Se ha dejado abierta: tiene 2 commits que no están en origin');
});
