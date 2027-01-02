import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_TASK_SETTINGS,
  DONE_KEEP_MS,
  duplicateError,
  doneHeld,
  expiredDone,
  finishedPanes,
  moveProblem,
  newSessions,
  openTaskOf,
  openWithAgent,
  ownTitle,
  planQueue,
  sanitizeTaskSettings,
  loadText,
  loadWarning,
  loadLine,
  machineOption,
  machineLoad,
  queuePlaces,
  taskError,
  taskKey,
  taskState,
  taskWindow,
  withWriting,
  talkPane,
  detailView,
  addedNotices,
  askingPanes,
  otherAgents,
  otherWaits,
  paneKey,
  boardColumn,
  boardOrder,
  settleColumns,
  stepWaiting,
  waitsForOwner,
  withAnswered,
  withLaunching,
  LAUNCHING_MS,
  windowChanges,
  familyOf,
  familyHeir,
  projectChoices,
  canSeparate,
  familyRoot,
  familyState,
  familyCounts,
  filterTasks,
  roomOn,
  rankMachines,
  type RankCandidate,
  projectName,
  projectsOf,
  type CardTime,
  type FamilyState,
  type QueueMachine,
  type SettledColumn,
  type TaskState,
  type TaskStatus,
} from '../../shared/board.js';
import { boardPlaces } from '../../shared/board-teams.js';
import { mostUrgent } from '../../shared/window-details.js';
import type { BoardColumn, BoardTask, HostInfo, PaneInfo, PaneState, TaskOrigin, TaskSettings, WindowInfo } from '../../shared/types.js';

const card = (n: number): TaskOrigin => ({
  kind: 'trello',
  card: `card${n}`,
  shortLink: `sl${n}`,
  idShort: n,
  board: { id: 'b1', name: 'Producto' },
  title: `Tarjeta ${n}`,
  url: `https://trello.com/c/sl${n}`,
});
const issue = (n: number): TaskOrigin => ({ kind: 'github', repo: 'acme/shop', number: n, title: `Issue ${n}`, url: `https://github.com/acme/shop/issues/${n}` });
const mail = (messageId: string, account = 'yo@example.com'): TaskOrigin => ({ kind: 'mail', account, messageId, title: 'Factura de diciembre', url: `https://mail.example.com/m/${messageId}` });

let seq = 0;
function task(host: string, over: Partial<BoardTask> = {}): BoardTask {
  seq++;
  return {
    id: `t${seq}`,
    origin: card(seq),
    host,
    target: { folder: '~/shop' },
    prompt: 'Haz la tarjeta',
    skipPermissions: false,
    agent: 'claude',
    column: 'inbox',
    addedAt: seq,
    warnings: [],
    ...over,
  };
}

const machine = (id: string, over: Partial<QueueMachine> = {}): QueueMachine => ({ id, name: id, connected: true, folders: ['~/shop'], ...over });
const MACHINES = [machine('mac'), machine('linux-box')];
const LIMITS: TaskSettings = { limits: { mac: 2, 'linux-box': 2 }, paused: false };
/** `n` tasks of a machine already in course. */
const busy = (host: string, n: number) => Array.from({ length: n }, () => task(host, { column: 'doing' }));

test('the queue launches the first Inbox task in arrival order', () => {
  const a = task('linux-box', { addedAt: 20 });
  const b = task('linux-box', { addedAt: 10 });
  assert.equal(planQueue([a, b], LIMITS, MACHINES).launch, b.id);
});

test('a machine at its limit is skipped for the next task of another machine, which keeps its place', () => {
  const forMac = task('mac');
  const forLinux = task('linux-box');
  const plan = planQueue([...busy('mac', 2), forMac, forLinux], LIMITS, MACHINES);
  assert.equal(plan.launch, forLinux.id);
  assert.equal(plan.waiting[forMac.id], 'mac está al límite (2/2 en curso)');
});

test('a task for a machine over its limit waits, and says that the machine is over it', () => {
  const next = task('mac');
  const plan = planQueue([...busy('mac', 3), next], LIMITS, MACHINES);
  assert.equal(plan.launch, null);
  assert.equal(plan.waiting[next.id], 'mac está por encima de su límite (3/2 en curso)');
});

test('a machine with no limit of its own takes ten tasks at once', () => {
  const none: TaskSettings = { limits: {}, paused: false };
  const tenth = task('mac');
  assert.equal(planQueue([...busy('mac', 9), tenth], none, MACHINES).launch, tenth.id);
  const eleventh = task('mac');
  const plan = planQueue([...busy('mac', 10), eleventh], none, MACHINES);
  assert.equal(plan.launch, null);
  assert.equal(plan.waiting[eleventh.id], 'mac está al límite (10/10 en curso)');
});

test('no limit holds the machines together: a free machine takes a task with many in course on the others', () => {
  const next = task('spare');
  const tasks = [...busy('mac', 10), ...busy('linux-box', 10), ...busy('third', 10), next];
  assert.equal(planQueue(tasks, { limits: {}, paused: false }, [...MACHINES, machine('third'), machine('spare')]).launch, next.id);
});

test('each machine keeps its own order, whatever the others hold', () => {
  const forMac = task('mac', { addedAt: 10 });
  const later = task('mac', { addedAt: 30 });
  const forLinux = task('linux-box', { addedAt: 20 });
  const tasks = [later, forLinux, forMac];
  assert.equal(planQueue(tasks, LIMITS, MACHINES).launch, forMac.id);
  assert.equal(planQueue([...tasks, ...busy('mac', 2)], LIMITS, MACHINES).launch, forLinux.id);
});

test('a task being launched counts against the limit of its machine', () => {
  const launching = task('mac', { launching: true });
  const next = task('mac');
  assert.equal(planQueue([launching, next], { ...LIMITS, limits: { mac: 1 } }, MACHINES).launch, null);
});

test('tasks in Done count against no limit', () => {
  const plan = planQueue([task('mac', { column: 'done' }), task('mac')], { ...LIMITS, limits: { mac: 1 } }, MACHINES);
  assert.notEqual(plan.launch, null);
});

test('a machine named after a property of every object is a machine like the others', () => {
  for (const id of ['constructor', '__proto__']) {
    const next = task(id);
    assert.equal(planQueue([...busy(id, 9), next], { limits: {}, paused: false }, [machine(id)]).launch, next.id, id);
    const limited = sanitizeTaskSettings(JSON.parse(`{"limits":{"${id}":1}}`), DEFAULT_TASK_SETTINGS);
    assert.equal(planQueue([...busy(id, 1), next], limited, [machine(id)]).launch, null, id);
  }
});

test('the load of a machine counts its tasks in course, sessions and launching ones too, against its limit', () => {
  const session = task('mac', { column: 'doing', origin: { kind: 'own', title: 'Abierta a mano' } });
  const tasks = [session, task('mac', { launching: true }), task('mac'), task('mac', { column: 'done' }), task('linux-box', { column: 'doing' })];
  assert.deepEqual(machineLoad(tasks, LIMITS, 'mac'), { running: 2, limit: 2 });
  assert.deepEqual(machineLoad(tasks, { limits: {}, paused: false }, 'linux-box'), { running: 1, limit: 10 });
  assert.deepEqual(machineLoad(tasks, LIMITS, 'spare'), { running: 0, limit: 10 });
});

test('a load below its limit says only its count; at it and over it, that too', () => {
  const below = { running: 3, limit: 10 };
  assert.equal(loadText(below), '3/10 en curso');
  assert.equal(loadWarning(below), null);
  const at = { running: 4, limit: 4 };
  assert.equal(loadText(at), '4/4 en curso');
  assert.equal(loadWarning(at), 'al límite');
  const over = { running: 12, limit: 10 };
  assert.equal(loadText(over), '12/10 en curso');
  assert.equal(loadWarning(over), 'por encima de su límite');
});

test('a machine is named in a drop-down with its count as a detail, and only its name when there is none; the line under it says it too', () => {
  assert.deepEqual(machineOption('linux-box', true, { running: 3, limit: 10 }), { label: 'linux-box', detail: '3/10 en curso', warn: false });
  assert.deepEqual(machineOption('mac', false, { running: 0, limit: 4 }), { label: 'mac (sin conexión)', detail: '0/4 en curso', warn: false });
  assert.deepEqual(machineOption('mac', true), { label: 'mac' });
  assert.deepEqual(machineOption('mac', false), { label: 'mac (sin conexión)' });
  // With no room left, at its limit or over it, the count is warned about.
  assert.equal(machineOption('mac', true, { running: 4, limit: 4 }).warn, true);
  assert.equal(machineOption('mac', true, { running: 12, limit: 10 }).warn, true);
  assert.equal(loadLine({ running: 3, limit: 10 }), '3/10 en curso');
  assert.equal(loadLine({ running: 4, limit: 4 }), '4/4 en curso · al límite');
  assert.equal(loadLine({ running: 12, limit: 10 }), '12/10 en curso · por encima de su límite');
});

test('a place in the queue counts the Inbox tasks of its machine that the queue can launch, in arrival order', () => {
  const second = task('mac', { addedAt: 20 });
  const first = task('mac', { addedAt: 10 });
  const elsewhere = task('linux-box', { addedAt: 1 });
  const failed = task('mac', { addedAt: 2, error: 'No se pudo lanzar' });
  const launching = task('mac', { addedAt: 3, launching: true });
  const doing = task('mac', { addedAt: 4, column: 'doing' });
  assert.deepEqual([...queuePlaces([second, first, elsewhere, failed, launching, doing])].sort(), [[elsewhere.id, 1], [first.id, 1], [second.id, 2]].sort());
});

test('a machine offline is skipped, its tasks keep their order and say why', () => {
  const first = task('mac');
  const second = task('mac');
  const other = task('linux-box');
  const plan = planQueue([first, second, other], LIMITS, [machine('mac', { connected: false }), machine('linux-box')]);
  assert.equal(plan.launch, other.id);
  assert.match(plan.waiting[first.id], /mac no está conectada/);
  assert.match(plan.waiting[second.id], /mac no está conectada/);
});

test('an account past its threshold blocks every task of its machine', () => {
  const first = task('mac');
  const second = task('mac');
  const plan = planQueue([first, second], LIMITS, [machine('mac', { accountPast: 'La cuenta de mac está al 95 % de su límite de 5 h' })]);
  assert.equal(plan.launch, null);
  assert.match(plan.waiting[first.id], /La cuenta de mac está al 95 %/);
});

test('a task whose machine or folder is gone gets an error and does not block the next one', () => {
  const gone = task('old-box');
  const noFolder = task('mac', { target: { folder: '~/borrada' } });
  const next = task('mac');
  const plan = planQueue([gone, noFolder, next], LIMITS, MACHINES);
  assert.equal(plan.launch, next.id);
  assert.match(plan.errors[gone.id], /La máquina «old-box» ya no está en el panel/);
  assert.match(plan.errors[noFolder.id], /La carpeta ~\/borrada ya no está entre las de mac/);
});

test('a task in the temporary folder needs only its machine: none on a machine with no folders, an error once the machine is gone', () => {
  const bare = machine('bare', { folders: [] });
  const temp = task('bare', { target: { temp: true } });
  assert.equal(taskError(temp, [bare]), null);
  assert.equal(planQueue([temp], LIMITS, [bare]).launch, temp.id);
  assert.equal(taskError(temp, [machine('mac')]), 'La máquina «bare» ya no está en el panel');
  const next = task('mac');
  const plan = planQueue([temp, next], LIMITS, MACHINES);
  assert.match(plan.errors[temp.id], /La máquina «bare» ya no está en el panel/);
  assert.equal(plan.launch, next.id);
  // A folder is still checked.
  assert.match(String(taskError(task('bare', { target: { folder: '~/shop' } }), [bare])), /La carpeta ~\/shop ya no está entre las de bare/);
});

test('a task with an error is skipped and does not hold its machine back', () => {
  const failed = task('mac', { error: 'No se pudo lanzar' });
  const next = task('mac');
  assert.equal(planQueue([failed, next], LIMITS, MACHINES).launch, next.id);
});

test('a paused queue launches nothing, and its tasks say so', () => {
  const t = task('mac');
  const plan = planQueue([t], { ...LIMITS, paused: true }, MACHINES);
  assert.equal(plan.launch, null);
  assert.match(plan.waiting[t.id], /pausa/);
});

test('a card or an issue with a task queued or under way is taken, and the refusal says which; one done is not', () => {
  const queued = task('mac', { origin: card(500) });
  const running = task('mac', { origin: issue(42), column: 'doing' });
  const done = task('mac', { origin: issue(7), column: 'done' });
  const tasks = [queued, running, done];
  assert.equal(openTaskOf(tasks, card(500))?.id, queued.id);
  assert.equal(openTaskOf(tasks, issue(42))?.id, running.id);
  assert.equal(openTaskOf(tasks, issue(7)), undefined);
  assert.equal(duplicateError(queued), 'La tarjeta ya tiene una tarea en cola');
  assert.equal(duplicateError(running), 'El issue ya tiene una tarea en marcha');
});

test('a card is known by its id and an issue by its repository and number', () => {
  assert.equal(taskKey(card(3)), 'trello:card3');
  assert.equal(taskKey(issue(42)), 'github:acme/shop#42');
});

test('an email is known by its account and its Message-ID', () => {
  assert.equal(taskKey(mail('abc@x')), 'mail:yo@example.com#abc@x');
  assert.notEqual(taskKey(mail('abc@x')), taskKey(mail('abc@x', 'otra@example.com')));
});

test('an email with a task queued or under way is taken, in another account or done it is not, and the refusal says «El correo»', () => {
  const queued = task('mac', { origin: mail('abc@x') });
  const running = task('mac', { origin: mail('def@x'), column: 'doing' });
  const done = task('mac', { origin: mail('ghi@x'), column: 'done' });
  const tasks = [queued, running, done];
  assert.equal(openTaskOf(tasks, mail('abc@x'))?.id, queued.id);
  assert.equal(openTaskOf(tasks, mail('def@x'))?.id, running.id);
  assert.equal(openTaskOf(tasks, mail('abc@x', 'otra@example.com')), undefined);
  assert.equal(openTaskOf(tasks, mail('ghi@x')), undefined);
  assert.equal(duplicateError(queued), 'El correo ya tiene una tarea en cola');
  assert.equal(duplicateError(running), 'El correo ya tiene una tarea en marcha');
});

const own = (title: string): TaskOrigin => ({ kind: 'own', title });

test('a task written by hand has no key: two with the same text are two tasks, and neither takes the other', () => {
  const queued = task('mac', { origin: own('Pasa los tests') });
  const running = task('mac', { origin: own('Pasa los tests'), column: 'doing' });
  assert.equal(taskKey(own('Pasa los tests')), null);
  assert.equal(openTaskOf([queued, running], own('Pasa los tests')), undefined);
});

test('the title of a task written by hand is the first line of its text that is not blank', () => {
  assert.equal(ownTitle('Quita los avisos del build'), 'Quita los avisos del build');
  assert.equal(ownTitle('\n  \n\t\n  Quita los avisos del build  \n\nY tres líneas más'), 'Quita los avisos del build');
  assert.equal(ownTitle('Quita los avisos del build\r\nY otra'), 'Quita los avisos del build');
  assert.equal(ownTitle('   \n\n'), '');
});

test('the title of a task written by hand holds no control characters, and a line of only those is blank', () => {
  assert.equal(ownTitle('Quita\tlos\u0000\u001b avisos\u007f'), 'Quita los avisos');
  assert.equal(ownTitle('\u0001\u0002\nPasa los tests'), 'Pasa los tests');
});

test('the title of a task written by hand is cut to 90 characters with «…», counting whole characters', () => {
  assert.equal(ownTitle('a'.repeat(90)), 'a'.repeat(90));
  assert.equal(ownTitle('a'.repeat(91)), `${'a'.repeat(89)}…`);
  assert.equal(ownTitle('🐛'.repeat(120)), `${'🐛'.repeat(89)}…`);
  assert.equal(ownTitle(`${'a'.repeat(88)} bcdef`), `${'a'.repeat(88)}…`);
});

test('a task under way is marked done and one done reopened, and a queued one gets under way only by launching', () => {
  assert.equal(moveProblem(task('mac', { column: 'doing' }), 'done'), null);
  assert.equal(moveProblem(task('mac', { column: 'done' }), 'doing'), null);
  assert.equal(moveProblem(task('mac'), 'done'), 'Una tarea en cola solo se pone en marcha al lanzarse');
  assert.equal(moveProblem(task('mac'), 'doing'), 'Una tarea en cola solo se pone en marcha al lanzarse');
  assert.equal(moveProblem(task('mac', { column: 'doing' }), 'doing'), 'La tarea ya está en marcha');
  assert.equal(moveProblem(task('mac', { column: 'done' }), 'done'), 'La tarea ya está hecha');
});

test('Done keeps a task 7 days from when it got there', () => {
  const now = 1_000_000_000_000;
  const old = task('mac', { column: 'done', doneAt: now - DONE_KEEP_MS - 60_000 });
  const recent = task('mac', { column: 'done', doneAt: now - DONE_KEEP_MS + 60_000 });
  const doing = task('mac', { column: 'doing', doingAt: now - 30 * DONE_KEEP_MS });
  assert.deepEqual(expiredDone([old, recent, doing], now, () => undefined), [old.id]);
});

const launched = (host: string, window: string, serverPid: number | null, over: Partial<BoardTask> = {}) =>
  task(host, { column: 'doing', window: { session: '$1', space: 'shop', window, windowName: 'Login', pane: '%9', serverPid }, windowSeen: true, ...over });

test('a task whose window is gone from the tmux server it was launched on reaches Done', () => {
  const t = launched('mac', '@3', 100);
  assert.deepEqual(windowChanges([t], 'mac', { status: 'ok', serverPid: 100, windows: new Set(['@1']) }), { done: [t.id], lost: [], found: [] });
});

test('a machine whose tmux server was restarted, or runs none, leaves the task in Doing without its window', () => {
  const t = launched('mac', '@3', 100);
  assert.deepEqual(windowChanges([t], 'mac', { status: 'ok', serverPid: 200, windows: new Set(['@3']) }), { done: [], lost: [t.id], found: [] });
  assert.deepEqual(windowChanges([t], 'mac', { status: 'ok', windows: new Set() }), { done: [], lost: [t.id], found: [] });
});

test('a machine that does not answer changes no task', () => {
  const t = launched('mac', '@3', 100);
  assert.deepEqual(windowChanges([t], 'mac', { status: 'error', windows: new Set() }), { done: [], lost: [], found: [] });
});

test('a lost window seen again on its server is found, and tasks of other machines or columns are left alone', () => {
  const lost = launched('mac', '@3', 100, { windowLost: true });
  const elsewhere = launched('linux-box', '@3', 7);
  const finished = launched('mac', '@4', 100, { column: 'done' });
  assert.deepEqual(windowChanges([lost, elsewhere, finished], 'mac', { status: 'ok', serverPid: 100, windows: new Set(['@3']) }), { done: [], lost: [], found: [lost.id] });
});

test('a window no poll has seen yet is found by the first poll that has it, and not taken as closed before', () => {
  const fresh = launched('mac', '@3', 100, { windowSeen: undefined });
  assert.deepEqual(windowChanges([fresh], 'mac', { status: 'ok', serverPid: 100, windows: new Set() }), { done: [], lost: [], found: [] });
  assert.deepEqual(windowChanges([fresh], 'mac', { status: 'ok', serverPid: 100, windows: new Set(['@3']) }), { done: [], lost: [], found: [fresh.id] });
});

test('a task launched before the hub read the server pid reaches Done only once a poll confirms the window was there', () => {
  const t = launched('mac', '@3', null);
  assert.deepEqual(windowChanges([t], 'mac', { status: 'ok', serverPid: 100, windows: new Set() }), { done: [], lost: [t.id], found: [] });
});

test('a limit is a whole number from 1 with no maximum, and anything else keeps the one there was', () => {
  const prev: TaskSettings = { limits: { mac: 4 }, paused: false };
  assert.deepEqual(sanitizeTaskSettings(undefined, DEFAULT_TASK_SETTINGS), { limits: {}, paused: false });
  for (const bad of [0, -1, 2.5, '3', null, NaN, Infinity, 2 ** 53]) {
    assert.deepEqual(sanitizeTaskSettings({ limits: { mac: bad, 'linux-box': bad }, paused: 'yes' }, prev), prev, String(bad));
  }
  for (const bad of [5, 'mac', null, [7]]) assert.deepEqual(sanitizeTaskSettings({ limits: bad }, prev), prev, JSON.stringify(bad));
  assert.deepEqual(sanitizeTaskSettings({ limits: { mac: 500, 'linux-box': 1 } }, prev), { limits: { mac: 500, 'linux-box': 1 }, paused: false });
});

test('a change names only the machines it changes: the others keep their limit and the queue its pause', () => {
  const prev: TaskSettings = { limits: { mac: 4, 'linux-box': 6 }, paused: true };
  assert.deepEqual(sanitizeTaskSettings({ limits: { mac: 2 } }, prev), { limits: { mac: 2, 'linux-box': 6 }, paused: true });
  assert.deepEqual(sanitizeTaskSettings({ paused: false }, prev), { limits: { mac: 4, 'linux-box': 6 }, paused: false });
});

test('the two limits the queue had before are not read', () => {
  assert.deepEqual(sanitizeTaskSettings({ maxRunning: 3, maxPerMachine: 2, paused: true }, DEFAULT_TASK_SETTINGS), { limits: {}, paused: true });
});

// The state of a task, the order of the cards and the arrows of the detail.

const pane = (id: string, state: PaneState | null, over: Partial<PaneInfo> = {}) => ({ id, state, ...over }) as PaneInfo;
const windowOf = (id: string, panes: PaneInfo[], state: PaneState | null = panes[0]?.state ?? null) => ({ id, state, panes }) as WindowInfo;

/** A machine as the panel holds it: one space with these windows, on the tmux server 100. */
const hostWith = (windows: WindowInfo[], over: Partial<HostInfo> = {}): HostInfo => ({
  id: 'linux-box',
  name: 'linux-box',
  status: 'ok',
  serverPid: 100,
  sessions: [{ id: '$1', name: 'shop', created: 1, num: 1, icon: '', attached: 0, windows }],
  ...over,
});

const inWindow = (over: Partial<BoardTask> = {}) =>
  task('linux-box', { column: 'doing', window: { session: '$1', space: 'shop', window: '@1', windowName: 'shop', pane: '%1', serverPid: 100 }, windowSeen: true, ...over });

const showing = (state: PaneState | null, over: Partial<PaneInfo> = {}) => hostWith([windowOf('@1', [pane('%1', state, over)])]);

test('the state of an Inbox task: launching, failed or queued', () => {
  assert.deepEqual(taskState(task('linux-box', { launching: true }), undefined), { state: 'launching' });
  assert.deepEqual(taskState(task('linux-box', { error: 'No existe la carpeta' }), showing('busy')), { state: 'failed' });
  assert.deepEqual(taskState(task('linux-box'), showing('busy')), { state: 'queued' });
  // Waiting in the queue for its machine is still being queued, not offline.
  assert.deepEqual(taskState(task('linux-box', { waiting: 'linux-box no está conectada' }), showing(null, {})), { state: 'queued' });
});

test('the state of a task in Doing is that of its pane, with since when it has it', () => {
  const states: [PaneState, TaskState][] = [
    ['question', 'question'],
    ['attention', 'permission'],
    ['done', 'finished'],
    ['idle', 'seen'],
    ['busy', 'working'],
  ];
  for (const [shown, state] of states) assert.deepEqual(taskState(inWindow(), showing(shown, { since: 500 })), { state, since: 500 });
  assert.deepEqual(taskState(inWindow(), showing('busy')), { state: 'working' });
});

test('a task whose window the hub cannot find is lost', () => {
  const lost = { state: 'lost' };
  assert.deepEqual(taskState(inWindow({ windowLost: true }), showing('busy')), lost);
  assert.deepEqual(taskState(inWindow(), hostWith([windowOf('@2', [pane('%2', 'busy')])])), lost);
  // Another tmux server: a window of the same id is not the task's.
  assert.deepEqual(taskState(inWindow(), { ...showing('busy'), serverPid: 200 }), lost);
  assert.deepEqual(taskState(inWindow(), { ...showing('busy'), serverPid: undefined }), lost);
  assert.deepEqual(taskState(inWindow({ window: undefined }), showing('busy')), lost);
});

test('a task whose machine does not answer is offline, whatever its window', () => {
  const offline = { state: 'offline' };
  assert.deepEqual(taskState(inWindow(), { ...showing('question'), status: 'error' }), offline);
  assert.deepEqual(taskState(inWindow({ windowLost: true }), { ...showing('busy'), status: 'connecting' }), offline);
  assert.deepEqual(taskState(inWindow(), undefined), offline);
});

test('a task whose own pane is gone or says nothing takes the state of its window', () => {
  const other = hostWith([windowOf('@1', [pane('%9', 'busy', { since: 700 })], 'busy')]);
  assert.deepEqual(taskState(inWindow(), other), { state: 'working', since: 700 });
  const split = hostWith([windowOf('@1', [pane('%1', null), pane('%2', 'attention', { since: 800 })], 'attention')]);
  assert.deepEqual(taskState(inWindow(), split), { state: 'permission', since: 800 });
});

test('a task in Done, and a window with no agent state, have no state', () => {
  assert.equal(taskState(inWindow({ column: 'done' }), showing('question')), null);
  assert.equal(taskState(inWindow(), showing(null)), null);
  assert.equal(taskState(inWindow(), showing('ssh')), null);
});

test("a task's window and pane are found only where the task launched them", () => {
  const host = showing('busy');
  const found = taskWindow(inWindow(), host);
  assert.equal(found?.session.name, 'shop');
  assert.equal(found?.window.id, '@1');
  assert.equal(found?.pane?.id, '%1');
  assert.equal(taskWindow(inWindow(), { ...host, serverPid: 200 }), null);
  assert.equal(taskWindow(inWindow({ windowLost: true }), host), null);
  assert.equal(taskWindow(inWindow(), { ...host, status: 'error' }), null);
});

// The sessions: the tasks the hub writes by itself for the windows with an agent that no task launched.

const withAgent = (id: string, state: PaneState | null = 'busy', over: Partial<PaneInfo> = {}) => pane(id, state, { agent: 'claude', ...over });

/** A task the hub wrote for the window `@n` of the tmux server 100. */
const session = (window: string, over: Partial<BoardTask> = {}) =>
  inWindow({ origin: { kind: 'session', title: 'claude' }, window: { session: '$1', space: 'shop', window, windowName: 'claude', pane: '%1', serverPid: 100 }, ...over });

/** A machine with a second space, `web`, after `shop`. */
const twoSpaces = (shop: WindowInfo[], web: WindowInfo[]): HostInfo => {
  const host = hostWith(shop);
  host.sessions.push({ id: '$2', name: 'web', created: 2, num: 2, icon: '', attached: 0, windows: web });
  return host;
};
const given = (tasks: BoardTask[], machine: HostInfo) => newSessions(tasks, 'linux-box', machine).map((a) => [a.session.name, a.window.id, a.pane.id]);

test('a window with an agent gets a session, once however many spaces list it, and a window with a shell none', () => {
  const linked = windowOf('@1', [withAgent('%1')]);
  const machine = twoSpaces([linked, windowOf('@2', [pane('%2', null)])], [linked, windowOf('@3', [pane('%3', null), withAgent('%4', 'idle')])]);
  assert.deepEqual(given([], machine), [
    ['shop', '@1', '%1'],
    ['web', '@3', '%4'],
  ]);
});

test('a window of a task in any column gets no session; one of another machine or tmux server is not that task\'s', () => {
  const machine = hostWith(['@1', '@2', '@3', '@4', '@5'].map((id, i) => windowOf(id, [withAgent(`%${i + 1}`)])));
  const of = (window: string, serverPid: number | null) => ({ session: '$1', space: 'shop', window, windowName: 'claude', pane: '%9', serverPid });
  const tasks = [
    inWindow({ window: of('@1', 100) }),
    inWindow({ window: of('@2', 100), column: 'done' }),
    // Launched before the hub had read the server's pid: its window all the same.
    inWindow({ window: of('@3', null) }),
    task('mac', { column: 'doing', window: of('@4', 100) }),
    inWindow({ window: of('@5', 99), windowLost: true }),
  ];
  assert.deepEqual(given(tasks, machine).map(([, window]) => window), ['@4', '@5']);
});

test('a machine that does not answer, or whose tmux server the hub does not know, gets no session', () => {
  const machine = hostWith([windowOf('@1', [withAgent('%1')])]);
  for (const over of [{ status: 'error' as const }, { status: 'connecting' as const }, { serverPid: undefined }])
    assert.deepEqual(given([], { ...machine, ...over }), [], JSON.stringify(over));
});

test("a session speaks for the most urgent agent of its window, the first one on a tie; a launched task for its own pane", () => {
  const panes = (...list: PaneInfo[]) => hostWith([windowOf('@1', list, 'question')]);
  const spoken = (t: BoardTask, machine: HostInfo) => taskWindow(t, machine)?.pane?.id;
  const one = panes(withAgent('%1', 'busy'), withAgent('%2', 'question'), pane('%3', 'ssh'));
  assert.equal(spoken(session('@1'), one), '%2');
  assert.deepEqual(taskState(session('@1'), one), { state: 'question' });
  assert.equal(spoken(inWindow(), one), '%1');
  assert.equal(spoken(session('@1'), panes(withAgent('%1', 'busy'), withAgent('%2', 'busy'))), '%1');
  // An agent that says nothing is after one that says anything, and a shell is no agent.
  assert.equal(spoken(session('@1'), panes(withAgent('%1', null), withAgent('%2', 'idle'))), '%2');
  assert.equal(spoken(session('@1'), panes(pane('%1', null))), undefined);
});

test('the panel talks to the agent the card speaks for while nothing is drafted for another', () => {
  const two = hostWith([windowOf('@1', [withAgent('%1', 'busy'), withAgent('%2', 'question')], 'question')]);
  const talk = (drafted: string[]) => {
    const { pane, to, gone } = talkPane(session('@1'), two, drafted);
    return { pane: pane?.id, to, gone };
  };
  assert.deepEqual(talk([]), { pane: '%2', to: '%2', gone: [] });
  // Something not sent for the other one holds it, whatever starts to ask.
  assert.deepEqual(talk(['%1']), { pane: '%1', to: '%1', gone: [] });
  // With something for both, the one written last.
  assert.deepEqual(talk(['%2', '%1']), { pane: '%1', to: '%1', gone: [] });
  assert.deepEqual(talk(['%1', '%2']), { pane: '%2', to: '%2', gone: [] });
});

test('what was drafted for an agent that is no longer there does not hold the panel, and is told apart', () => {
  const machine = hostWith([windowOf('@1', [pane('%1', null), withAgent('%2', 'busy')], 'busy')]);
  const { pane: shown, to, gone } = talkPane(session('@1'), machine, ['%1', '%9']);
  assert.deepEqual({ pane: shown?.id, to, gone }, { pane: '%2', to: '%2', gone: ['%1', '%9'] });
});

test('with no agent to talk to, a text stays with the pane it was written for, and nothing is told gone', () => {
  const talk = (t: BoardTask, machine: HostInfo, drafted: string[]) => {
    const { pane: shown, to, gone } = talkPane(t, machine, drafted);
    return { pane: shown?.id, to, gone };
  };
  const shells = hostWith([windowOf('@1', [pane('%2', null)], null)]);
  assert.deepEqual(talk(session('@1'), shells, ['%2']), { pane: undefined, to: '%2', gone: [] });
  const away = hostWith([windowOf('@1', [withAgent('%2')])], { status: 'error' });
  assert.deepEqual(talk(session('@1'), away, ['%2']), { pane: undefined, to: '%2', gone: [] });
  // With nothing written, the pane the task was last read from: the hub says why it takes nothing.
  assert.deepEqual(talk(session('@1'), away, []), { pane: undefined, to: '%1', gone: [] });
});

/** A session's window with an agent in each of these states, `%1`, `%2`…, its own state the most urgent of them. */
const agents = (...states: (PaneState | null)[]): HostInfo => hostWith([windowOf('@1', states.map((state, i) => withAgent(`%${i + 1}`, state)), mostUrgent(states))]);

/** The detail of that session, which gives talkPane back the finished turn it has been showing. */
function detail(drafted: string[] = []) {
  const t = session('@1');
  let finished: string | undefined;
  return (machine: HostInfo) => {
    const talk = talkPane(t, machine, drafted, finished);
    finished = talk.finished;
    return talk.pane?.id;
  };
}

test('the detail stays on the agent whose finished turn it shows once that turn counts as seen', () => {
  const on = detail();
  assert.equal(on(agents('done', 'done')), '%1');
  assert.equal(on(agents('idle', 'done')), '%1');
  assert.equal(on(agents('idle', 'done')), '%1');
  // A detail opened now has shown nothing yet.
  assert.equal(detail()(agents('idle', 'done')), '%2');
});

test('the detail goes to the agent that finishes beside one at work, and stays on it', () => {
  const on = detail();
  assert.equal(on(agents('busy', 'busy')), '%1');
  assert.equal(on(agents('busy', 'done')), '%2');
  assert.equal(on(agents('busy', 'idle')), '%2');
  // Another one finishing does not take it away, even the one before it in the window.
  assert.equal(on(agents('done', 'idle')), '%2');
});

test('the detail leaves a seen turn for good once its agent works or goes, or another one asks', () => {
  const left: [string, HostInfo][] = [
    ['it works again', agents('busy', 'done')],
    ['its state is gone', agents(null, 'done')],
    ['its agent is gone', hostWith([windowOf('@1', [pane('%1', null), withAgent('%2', 'done')], 'done')])],
    ['its pane is gone', hostWith([windowOf('@1', [withAgent('%2', 'done')], 'done')])],
    ['another one asks', agents('idle', 'question')],
    ['another one asks permission', agents('idle', 'attention')],
  ];
  for (const [why, machine] of left) {
    const on = detail();
    on(agents('done', 'done'));
    assert.equal(on(machine), '%2', why);
    // Back to a seen turn beside another finished one: what it showed before holds nothing.
    assert.equal(on(agents('idle', 'done')), '%2', why);
  }
});

test('a turn the detail never showed as finished does not hold it', () => {
  const on = detail();
  assert.equal(on(agents('idle', 'busy')), '%2');
  assert.equal(on(agents('idle', 'idle')), '%1');
  assert.equal(on(agents('idle', 'done')), '%2');
});

test('a machine that stops answering for a while does not make the detail forget the turn it shows', () => {
  const on = detail();
  on(agents('done', 'done'));
  assert.equal(on({ ...agents('idle', 'done'), status: 'error' }), undefined);
  assert.equal(on(agents('idle', 'done')), '%1');
});

test('something not sent holds the detail before the finished turn it shows does', () => {
  const t = session('@1');
  assert.equal(talkPane(t, agents('idle', 'busy'), ['%2'], '%1').pane?.id, '%2');
  assert.equal(talkPane(t, agents('idle', 'question'), ['%1'], '%1').pane?.id, '%1');
});

test("a launched task's panel talks to its own pane, whatever else runs in its window", () => {
  const two = hostWith([windowOf('@1', [withAgent('%1', 'busy'), withAgent('%2', 'question')], 'question')]);
  assert.equal(talkPane(inWindow(), two, ['%2']).pane?.id, '%1');
  const closed = hostWith([windowOf('@1', [withAgent('%2', 'busy')])]);
  const { pane: shown, to, gone } = talkPane(inWindow(), closed, ['%1']);
  assert.deepEqual({ pane: shown?.id, to, gone }, { pane: undefined, to: '%1', gone: [] });
  // Nor does a finished turn of another one hold it.
  assert.equal(talkPane(inWindow(), agents('idle', 'done'), [], '%2').pane?.id, '%1');
});

test("the hub reads the question of every agent of a session's window that waits, and of a launched task's own only", () => {
  const asks = (t: BoardTask, machine: HostInfo) => askingPanes(t, machine).map((p) => p.id);
  const panes = hostWith([windowOf('@1', [withAgent('%1', 'question'), withAgent('%2', 'attention'), withAgent('%3', 'busy'), pane('%4', 'question')], 'question')]);
  assert.deepEqual(asks(session('@1'), panes), ['%1', '%2']);
  assert.deepEqual(asks(inWindow(), panes), ['%1']);
  assert.deepEqual(asks(inWindow(), hostWith([windowOf('@1', [withAgent('%1', 'busy'), withAgent('%2', 'question')], 'question')])), []);
  assert.deepEqual(asks(session('@1', { column: 'done' }), panes), []);
  // The pane a card speaks for stands for its window's state, as the card does.
  assert.deepEqual(asks(inWindow(), hostWith([windowOf('@1', [withAgent('%1', null), pane('%2', 'question')], 'question')])), ['%1']);
});

test("another agent of a window has its own state and time, not the card's", () => {
  const machine = hostWith([windowOf('@1', [withAgent('%1', 'busy', { since: 10 }), withAgent('%2', 'question', { since: 20 }), withAgent('%3', null)], 'question')]);
  const of = (pane?: string) => taskState(session('@1'), machine, pane);
  assert.deepEqual(of(), { state: 'question', since: 20 });
  assert.deepEqual(of('%2'), { state: 'question', since: 20 });
  assert.deepEqual(of('%1'), { state: 'working', since: 10 });
  assert.equal(of('%3'), null);
});

test('what another agent than the one shown waits for is told, a question before a permission', () => {
  const t = session('@1');
  const machine = hostWith([windowOf('@1', [withAgent('%1', 'busy'), withAgent('%2', 'attention'), withAgent('%3', 'question')], 'question')]);
  assert.equal(otherWaits(t, machine, '%1'), 'question');
  assert.equal(otherWaits(t, machine, '%3'), 'permission');
  // One whose mark outlived what it asked waits for nothing.
  assert.equal(otherWaits({ ...t, unasked: ['%3'] }, machine, '%1'), 'permission');
  assert.equal(otherWaits({ ...t, unasked: ['%2', '%3'] }, machine, '%1'), undefined);
  // The one shown is not another one, and a launched task has only its own.
  assert.equal(otherWaits(t, hostWith([windowOf('@1', [withAgent('%1', 'question')], 'question')]), '%1'), undefined);
  assert.equal(otherWaits(inWindow(), machine, '%1'), undefined);
});

test("a session's detail tells of another agent's finished turn, when none of the others asks", () => {
  const t = session('@1');
  const nothing = new Set<string>();
  assert.equal(otherWaits(t, agents('idle', 'done'), '%1'), 'finished');
  assert.equal(otherWaits(t, agents('question', 'done'), '%1'), 'finished');
  assert.equal(otherWaits(t, agents('idle', 'done', 'question'), '%1'), 'question');
  assert.equal(otherWaits(t, agents('idle', 'done', 'attention'), '%1'), 'permission');
  // One whose mark outlived what it asked leaves the finished one to be told.
  assert.equal(otherWaits({ ...t, unasked: ['%3'] }, agents('idle', 'done', 'question'), '%1'), 'finished');
  // The one shown is not another one, a seen turn waits for nothing, and a shell is no agent.
  assert.equal(otherWaits(t, agents('done', 'idle'), '%1'), undefined);
  assert.equal(otherWaits(t, hostWith([windowOf('@1', [withAgent('%1', 'idle'), pane('%2', 'done')], 'done')]), '%1'), undefined);
  assert.equal(otherWaits(inWindow(), agents('idle', 'done'), '%1'), undefined);
  assert.equal(otherWaits(session('@1', { column: 'done' }), agents('idle', 'done'), '%1'), undefined);
});

test("the finished turns a card waits for: the task's own agent's, every one of a session's window, or the window's", () => {
  const marks = (t: BoardTask, machine: HostInfo) => finishedPanes(t, machine).map((p) => p.id);
  // A launched task's card speaks for its own agent, whatever another one of its window did.
  assert.deepEqual(marks(inWindow(), agents('done', 'done')), ['%1']);
  assert.deepEqual(marks(session('@1'), agents('done', 'busy', 'done')), ['%1', '%3']);
  // With no state of its own pane, or with the pane gone, the card speaks for its window.
  assert.deepEqual(marks(inWindow(), hostWith([windowOf('@1', [withAgent('%1', null), withAgent('%2', 'done')], 'done')])), ['%2']);
  assert.deepEqual(marks(inWindow(), hostWith([windowOf('@1', [withAgent('%2', 'done'), withAgent('%3', 'done')], 'done')])), ['%2', '%3']);
});

test('a card that does not wait for a finished turn has none to mark as read', () => {
  const marks = (t: BoardTask, machine: HostInfo | undefined) => finishedPanes(t, machine).map((p) => p.id);
  for (const state of ['busy', 'idle', 'question', 'attention'] as const) assert.deepEqual(marks(inWindow(), agents(state, 'done')), [], String(state));
  // A session with an agent that asks waits for that first.
  assert.deepEqual(marks(session('@1'), agents('done', 'question')), []);
  assert.deepEqual(marks(inWindow(), { ...agents('done'), status: 'error' }), []);
  assert.deepEqual(marks(inWindow(), undefined), []);
  assert.deepEqual(marks(inWindow({ windowLost: true }), agents('done')), []);
  assert.deepEqual(marks(inWindow({ column: 'done' }), agents('done')), []);
  assert.deepEqual(marks(inWindow({ column: 'inbox' }), agents('done')), []);
});

test('a session is left to its own rules by those of the launched windows', () => {
  const machine = { status: 'ok' as const, serverPid: 200, windows: new Set<string>() };
  assert.deepEqual(windowChanges([session('@1')], 'linux-box', machine), { done: [], lost: [], found: [] });
});

test('a task in Done whose window is open with an agent is neither removed nor expired, nor expired while its machine does not answer', () => {
  const now = 1_000_000_000_000;
  const old = { column: 'done' as const, doneAt: now - DONE_KEEP_MS - 60_000 };
  const open = hostWith([windowOf('@1', [withAgent('%5', 'idle')]), windowOf('@2', [pane('%2', null)])]);
  const launchedThere = inWindow(old);
  const written = session('@1', old);
  const shell = session('@2', old);
  const closed = session('@3', old);
  const all = [launchedThere, written, shell, closed];
  assert.deepEqual(all.map((t) => openWithAgent(t, open)), [true, true, false, false]);
  assert.deepEqual(expiredDone(all, now, () => open), [shell.id, closed.id]);
  // Another tmux server has none of them, and a machine taken out of the panel has no window.
  assert.deepEqual(expiredDone(all, now, () => ({ ...open, serverPid: 200 })), all.map((t) => t.id));
  assert.deepEqual(expiredDone(all, now, () => undefined), all.map((t) => t.id));
  // What a machine that does not answer has open is not known.
  assert.deepEqual(expiredDone(all, now, () => ({ ...open, status: 'error' })), []);
  assert.equal(openWithAgent(written, { ...open, status: 'error' }), false);
});

test('what keeps a done task is its agent still open or its machine not answering', () => {
  const done = { column: 'done' as const };
  const open = hostWith([windowOf('@1', [withAgent('%5', 'idle')]), windowOf('@2', [pane('%2', null)])]);
  assert.equal(doneHeld(inWindow(done), open), 'open');
  assert.equal(doneHeld(session('@1', done), open), 'open');
  assert.equal(doneHeld(session('@2', done), open), null, 'a shell');
  assert.equal(doneHeld(session('@3', done), open), null, 'a closed window');
  assert.equal(doneHeld(inWindow(done), { ...open, serverPid: 200 }), null, 'another tmux server');
  assert.equal(doneHeld(inWindow(done), { ...open, status: 'error' }), 'offline');
  assert.equal(doneHeld(inWindow(done), { ...open, status: 'connecting' }), 'offline');
  assert.equal(doneHeld(inWindow(done), undefined), null, 'a machine out of the panel');
  assert.equal(doneHeld(task('linux-box', done), { ...open, status: 'error' }), null, 'a task with no window');
});

test('the owner is waited for on a question, a permission, a finished turn, a failed launch and a lost window', () => {
  const all: TaskState[] = ['launching', 'queued', 'failed', 'question', 'permission', 'answered', 'finished', 'seen', 'working', 'lost', 'offline'];
  assert.deepEqual(all.filter((state) => waitsForOwner({ state })), ['failed', 'question', 'permission', 'finished', 'lost']);
});

// An agent whose message to another waits for the owner (design D1 of board-agent-messages).

test('a card in Doing says since when its agent writes, over the state it has, at rest when its window shows none', () => {
  const doing = inWindow();
  assert.deepEqual(withWriting(doing, { state: 'working', since: 5 }, 8), { state: 'working', since: 5, writes: 8 });
  assert.deepEqual(withWriting(doing, { state: 'offline' }, 8), { state: 'offline', writes: 8 });
  assert.deepEqual(withWriting(doing, null, 8), { state: 'seen', writes: 8 });
  // With no message waiting, what there is stands.
  assert.deepEqual(withWriting(doing, { state: 'working', since: 5 }, undefined), { state: 'working', since: 5 });
  assert.equal(withWriting(doing, null, undefined), null);
  // Out of Doing no card writes.
  assert.equal(withWriting(task('linux-box', { column: 'done' }), null, 8), null);
  assert.deepEqual(withWriting(task('linux-box'), { state: 'queued' }, 8), { state: 'queued' });
});

test('a card whose agent writes is waited for, whatever its state, its machine answering or not', () => {
  const states: TaskState[] = ['launching', 'working', 'answered', 'seen', 'finished', 'offline'];
  assert.deepEqual(states.map((state) => boardColumn(inWindow(), { state, writes: 8 }, 'working')), states.map(() => 'needsOwner'));
  assert.deepEqual(states.map((state) => waitsForOwner({ state, writes: 8 })), states.map(() => true));
  // A card in «Hechas» stays there.
  assert.equal(boardColumn(task('linux-box', { column: 'done' }), { state: 'seen', writes: 8 }), 'done');
});

test('a question or permission mark whose agent asks nothing any more is answered, with no time of its own', () => {
  const t = { unasked: ['%1'] };
  assert.deepEqual(withAnswered(t, '%1', { state: 'question', since: 5 }), { state: 'answered' });
  assert.deepEqual(withAnswered(t, '%1', { state: 'permission', since: 5 }), { state: 'answered' });
  // Another pane of the task, none, or a task of which nothing of the kind is known.
  assert.deepEqual(withAnswered(t, '%2', { state: 'permission', since: 5 }), { state: 'permission', since: 5 });
  assert.deepEqual(withAnswered(t, undefined, { state: 'permission', since: 5 }), { state: 'permission', since: 5 });
  assert.deepEqual(withAnswered({}, '%1', { state: 'question', since: 5 }), { state: 'question', since: 5 });
  // What was said of an earlier mark says nothing of the one there is now.
  assert.deepEqual(withAnswered(t, '%1', { state: 'finished', since: 9 }), { state: 'finished', since: 9 });
  assert.equal(withAnswered(t, '%1', null), null);
});

// A task just launched, while its agent starts (design D16).

const LAUNCHED_AT = 100_000;
const justLaunched = (over: Partial<BoardTask> = {}) => inWindow({ doingAt: LAUNCHED_AT, ...over });
const after = (t: BoardTask, state: TaskState | null, ms: number) => withLaunching(t, state && { state, since: LAUNCHED_AT }, LAUNCHED_AT + ms);

test('a task just launched whose agent shows no state, or has begun no turn, is launching for 20 seconds', () => {
  assert.equal(LAUNCHING_MS, 20_000);
  for (const state of [null, 'seen'] as const) {
    assert.deepEqual(after(justLaunched(), state, 0), { state: 'launching' });
    assert.deepEqual(after(justLaunched(), state, LAUNCHING_MS - 1), { state: 'launching' });
    assert.equal(after(justLaunched(), state, LAUNCHING_MS)?.state ?? null, state);
  }
});

test('a task just launched whose agent works, asks or loses its window says so at once', () => {
  const states: TaskState[] = ['working', 'answered', 'question', 'permission', 'finished', 'lost', 'offline'];
  for (const state of states) assert.deepEqual(after(justLaunched(), state, 3000), { state, since: LAUNCHED_AT });
});

test('a session, a task with no launch time and one out of Doing have no time to launch', () => {
  const session = justLaunched({ origin: { kind: 'session', title: 'Abierta a mano' } });
  assert.equal(after(session, null, 0), null);
  assert.equal(after(inWindow({ doingAt: undefined }), null, 0), null);
  assert.equal(after(justLaunched({ column: 'done' }), null, 0), null);
  assert.deepEqual(after(justLaunched({ column: 'inbox' }), 'seen', 0), { state: 'seen', since: LAUNCHED_AT });
});

test("a device whose clock is far behind the hub's does not take an old launch for a new one", () => {
  assert.deepEqual(after(justLaunched(), null, -5000), { state: 'launching' });
  assert.equal(after(justLaunched(), null, -3_600_000), null);
});

test('a task just launched is in «Trabajando» from its launch to its first turn', () => {
  const t = justLaunched();
  assert.equal(columnOf(t, after(t, null, 500)!.state), 'working');
  assert.equal(columnOf(t, after(t, 'seen', 4000)!.state), 'working');
  assert.equal(columnOf(t, after(t, 'seen', 25_000)!.state), 'resting');
  assert.equal(columnOf(t, after(t, 'question', 3000)!.state), 'needsOwner');
});

// The column each card is shown in (design D1).

const columnOf = (t: BoardTask, state: TaskState | null, last?: BoardColumn) => boardColumn(t, state && { state }, last);

test('a task in the Inbox is queued, one that is launching too, and one that could not launch waits for the owner', () => {
  assert.equal(columnOf(task('linux-box'), 'queued'), 'queued');
  assert.equal(columnOf(task('linux-box', { launching: true }), 'launching'), 'queued');
  assert.equal(columnOf(task('linux-box', { error: 'x' }), 'failed'), 'needsOwner');
});

test("a task in Doing goes where its agent's state says: at work, waiting for the owner or at rest", () => {
  const doing = (state: TaskState | null) => columnOf(inWindow(), state);
  assert.deepEqual((['working', 'answered', 'launching'] as const).map(doing), ['working', 'working', 'working']);
  assert.deepEqual((['question', 'permission', 'finished', 'lost'] as const).map(doing), ['needsOwner', 'needsOwner', 'needsOwner', 'needsOwner']);
  assert.deepEqual([doing('seen'), doing(null)], ['resting', 'resting']);
});

test('a task whose machine does not answer stays in the column it was in, and rests when that is not known', () => {
  const offline = (last?: BoardColumn) => columnOf(inWindow(), 'offline', last);
  assert.deepEqual((['working', 'needsOwner', 'resting'] as const).map(offline), ['working', 'needsOwner', 'resting']);
  assert.equal(offline(), 'resting');
  // A task launched or reopened since it was last seen: the column it had then is not of a task in Doing.
  assert.deepEqual((['queued', 'done'] as const).map(offline), ['resting', 'resting']);
});

test('a task whose machine does not answer, with no column known here, is in the one the hub remembers', () => {
  const offline = (hub: BoardColumn, last?: BoardColumn) => columnOf(inWindow(movedTo(hub, 100)), 'offline', last);
  assert.deepEqual((['working', 'needsOwner', 'resting'] as const).map((c) => offline(c)), ['working', 'needsOwner', 'resting']);
  // What is known here comes before what the hub remembers.
  assert.deepEqual([offline('working', 'needsOwner'), offline('needsOwner', 'resting')], ['needsOwner', 'resting']);
  assert.deepEqual((['queued', 'done'] as const).map((c) => offline(c)), ['resting', 'resting']);
});

test('a message holds up an agent less than a question or a permission, and more than a finished turn', () => {
  const card = (id: string, over: Partial<BoardTask> = {}) => inWindow({ id, ...over });
  const cards: [BoardTask, TaskStatus][] = [
    [card('lost'), { state: 'lost', since: 1 }],
    [card('finished'), { state: 'finished', since: 2 }],
    [card('failed', { column: 'inbox', error: 'No existe la carpeta' }), { state: 'failed' }],
    // It takes the more urgent of the two, with the time of that one.
    [card('finishedWrites'), { state: 'finished', since: 10, writes: 600 }],
    [card('writesAtWork'), { state: 'working', since: 1, writes: 500 }],
    [card('writesOffline'), { state: 'offline', writes: 450 }],
    [card('writesAtRest'), { state: 'seen', writes: 400 }],
    [card('permission'), { state: 'permission', since: 800 }],
    [card('questionWrites'), { state: 'question', since: 950, writes: 1 }],
    [card('question'), { state: 'question', since: 900 }],
  ];
  const order = boardOrder(cards.map(([t]) => t), new Map(cards.map(([t, status]) => [t.id, status])));
  assert.deepEqual(ids(order.waiting), ['question', 'questionWrites', 'permission', 'writesAtRest', 'writesOffline', 'writesAtWork', 'finishedWrites', 'finished', 'failed', 'lost']);
});

test('the last column says nothing of a task whose state is known', () => {
  assert.equal(columnOf(inWindow(), 'working', 'needsOwner'), 'working');
  assert.equal(columnOf(task('linux-box'), 'queued', 'needsOwner'), 'queued');
});

test('a task in Done is done', () => {
  assert.equal(columnOf(task('linux-box', { column: 'done' }), null, 'working'), 'done');
});

// The second a change of column waits before it moves its card (design D5).

/** The board as settleColumns leaves it after each look: the columns the cards' states ask for, at a time, with the cards in use. */
function settling(start: Record<string, BoardColumn>) {
  let settled: ReadonlyMap<string, SettledColumn> = settleColumns(new Map(), new Map(Object.entries(start)), new Set(), 0).settled;
  return (at: number, now: Record<string, BoardColumn>, inUse: string[] = []) => {
    const next = settleColumns(settled, new Map(Object.entries(now)), new Set(inUse), at);
    settled = next.settled;
    return { shown: Object.fromEntries([...settled].map(([id, s]) => [id, s.column])), lookAt: next.lookAt };
  };
}

test('a new task is in its column at once, and a task that is gone is forgotten', () => {
  const look = settling({ a: 'working' });
  assert.deepEqual(look(5000, { a: 'working', b: 'needsOwner' }), { shown: { a: 'working', b: 'needsOwner' }, lookAt: undefined });
  assert.deepEqual(look(6000, { b: 'needsOwner' }), { shown: { b: 'needsOwner' }, lookAt: undefined });
});

test('a change that lasts a second moves the card, and says when to look until then', () => {
  const look = settling({ a: 'working' });
  assert.deepEqual(look(1000, { a: 'needsOwner' }), { shown: { a: 'working' }, lookAt: 2000 });
  assert.deepEqual(look(1999, { a: 'needsOwner' }), { shown: { a: 'working' }, lookAt: 2000 });
  assert.deepEqual(look(2000, { a: 'needsOwner' }), { shown: { a: 'needsOwner' }, lookAt: undefined });
});

test('a change undone within a second moves no card, and the next one waits a whole second again', () => {
  const look = settling({ a: 'needsOwner' });
  look(1000, { a: 'working' });
  assert.deepEqual(look(1500, { a: 'needsOwner' }), { shown: { a: 'needsOwner' }, lookAt: undefined });
  assert.deepEqual(look(2100, { a: 'working' }), { shown: { a: 'needsOwner' }, lookAt: 3100 });
});

test('a second change before the first one moved the card waits its own second', () => {
  const look = settling({ a: 'working' });
  look(1000, { a: 'needsOwner' });
  assert.deepEqual(look(1600, { a: 'resting' }), { shown: { a: 'working' }, lookAt: 2600 });
  assert.deepEqual(look(2000, { a: 'resting' }), { shown: { a: 'working' }, lookAt: 2600 });
  assert.deepEqual(look(2600, { a: 'resting' }), { shown: { a: 'resting' }, lookAt: undefined });
});

test('a card in use stays where it is, and moves as soon as it is left', () => {
  const look = settling({ a: 'needsOwner' });
  assert.deepEqual(look(1000, { a: 'working' }, ['a']), { shown: { a: 'needsOwner' }, lookAt: 2000 });
  // With the second gone by, only leaving the card moves it: there is no time to look at.
  assert.deepEqual(look(60_000, { a: 'working' }, ['a']), { shown: { a: 'needsOwner' }, lookAt: undefined });
  assert.deepEqual(look(60_001, { a: 'working' }), { shown: { a: 'working' }, lookAt: undefined });
});

test('a card left before its change is a second old waits for the rest of it', () => {
  const look = settling({ a: 'needsOwner' });
  look(1000, { a: 'working' }, ['a']);
  assert.deepEqual(look(1400, { a: 'working' }), { shown: { a: 'needsOwner' }, lookAt: 2000 });
});

test('a task marked as done or reopened moves at once, unless its card is in use', () => {
  const look = settling({ a: 'working', b: 'done', c: 'working' });
  assert.deepEqual(look(1000, { a: 'done', b: 'resting', c: 'done' }, ['c']), { shown: { a: 'done', b: 'resting', c: 'working' }, lookAt: undefined });
  assert.deepEqual(look(1100, { a: 'done', b: 'resting', c: 'done' }), { shown: { a: 'done', b: 'resting', c: 'done' }, lookAt: undefined });
});

test('with several cards about to move, the board looks again when the first one is due', () => {
  const look = settling({ a: 'working', b: 'working' });
  look(1000, { a: 'working', b: 'needsOwner' });
  assert.equal(look(1300, { a: 'resting', b: 'needsOwner' }).lookAt, 2000);
});

// The order of the cards inside their columns: the last card that moved on top (design D18).

/** The tasks and their states, for boardOrder, and the column and place of each card that is not where its state asks. */
function boardOf(entries: [BoardTask, TaskState | null, number?][], shown: [BoardTask, BoardColumn, number][] = []) {
  const states = new Map<string, TaskStatus | null>(entries.map(([t, state, since]) => [t.id, state ? { state, ...(since === undefined ? {} : { since }) } : null]));
  return boardOrder(
    entries.map(([t]) => t),
    states,
    new Map(shown.map(([t, column, place]) => [t.id, { column, place }])),
  );
}
const ids = (list: BoardTask[]) => list.map((t) => t.id);
/** What the hub has stored of a card: the column it is in and since when. */
const movedTo = (column: BoardColumn, at: number) => ({ moved: { column, at } });

test('every column shows first the last card that got to it, by the time the hub has for it', () => {
  // Each pair came to its column the other way round than it came to its stage.
  const queued = (addedAt: number, at: number) => task('linux-box', { addedAt, ...movedTo('queued', at) });
  const doing = (column: BoardColumn, doingAt: number, at: number) => inWindow({ doingAt, ...movedTo(column, at) });
  const done = (doneAt: number, at: number) => task('linux-box', { column: 'done', doneAt, ...movedTo('done', at) });
  const pairs: [BoardColumn, TaskState | null, BoardTask, BoardTask][] = [
    ['queued', 'queued', queued(10, 200), queued(20, 100)],
    ['resting', 'seen', doing('resting', 10, 200), doing('resting', 20, 100)],
    ['working', 'working', doing('working', 10, 200), doing('working', 20, 100)],
    ['needsOwner', 'finished', doing('needsOwner', 10, 200), doing('needsOwner', 20, 100)],
    ['done', null, done(10, 200), done(20, 100)],
  ];
  for (const [column, state, last, first] of pairs) assert.deepEqual(ids(boardOf([[first, state], [last, state]])[column]), ids([last, first]), column);
});

test('a card the hub has no time for yet takes that of its stage', () => {
  const queued = [task('linux-box', { addedAt: 10 }), task('linux-box', { addedAt: 20 })];
  const resting = [inWindow({ addedAt: 30, doingAt: 40 }), inWindow({ addedAt: 10, doingAt: 50 })];
  const done = [task('linux-box', { column: 'done', addedAt: 30, doneAt: 60 }), task('linux-box', { column: 'done', addedAt: 10, doneAt: 70 })];
  const order = boardOf([...queued.map((t): [BoardTask, TaskState] => [t, 'queued']), ...resting.map((t): [BoardTask, TaskState] => [t, 'seen']), ...done.map((t): [BoardTask, null] => [t, null])]);
  assert.deepEqual(ids(order.queued), ids([queued[1], queued[0]]));
  assert.deepEqual(ids(order.resting), ids([resting[1], resting[0]]));
  assert.deepEqual(ids(order.done), ids([done[1], done[0]]));
});

test('cards of the same time keep one order, however the tasks are listed', () => {
  const a = task('linux-box', { id: 'a', addedAt: 10 });
  const b = task('linux-box', { id: 'b', addedAt: 10 });
  assert.deepEqual(ids(boardOf([[a, 'queued'], [b, 'queued']]).queued), ['b', 'a']);
  assert.deepEqual(ids(boardOf([[b, 'queued'], [a, 'queued']]).queued), ['b', 'a']);
});

/** What a card's state asks for and what the hub has stored of it, as a device hears of them. */
type Heard = [column: BoardColumn, hubColumn: BoardColumn, hubAt: number];

/**
 * A device with the board open: each look, at a time of the hub's clock, settles its cards and gives
 * the ids of a column, top first. `ahead` is what the hub's clock is ahead of the device's.
 */
function device(ahead = 0) {
  let settled: ReadonlyMap<string, SettledColumn> = new Map();
  return (at: number, cards: Record<string, Heard>, inUse: string[] = []) => {
    const now = new Map(Object.entries(cards).map(([id, [column]]) => [id, column]));
    const times = new Map(Object.entries(cards).map(([id, [, column, time]]) => [id, { column, at: time }]));
    settled = settleColumns(settled, now, new Set(inUse), at - ahead, times, ahead).settled;
    const view = boardOrder(Object.keys(cards).map((id) => task('linux-box', { id })), new Map(), settled);
    return (column: BoardColumn) => ids(view[column]);
  };
}

test('a card that moves on the screen goes above all the others while the hub has not said when it got there', () => {
  const look = device();
  const resting: Record<string, Heard> = { a: ['working', 'working', 5000], b: ['working', 'working', 9000] };
  assert.deepEqual(look(0, { ...resting, c: ['needsOwner', 'needsOwner', 100] })('working'), ['b', 'a']);
  // The hub has not said its new time yet, and what it has is older than both.
  look(10_000, { ...resting, c: ['working', 'needsOwner', 100] });
  assert.deepEqual(look(11_000, { ...resting, c: ['working', 'needsOwner', 100] })('working'), ['c', 'b', 'a']);
  assert.deepEqual(look(12_000, { ...resting, c: ['working', 'working', 10_000] })('working'), ['c', 'b', 'a']);
});

test("the hub's time for a column a card got to on screen leaves it where it is", () => {
  const look = device();
  const cards = (a: Heard, b: Heard) => ({ a, b, c: ['working', 'working', 100] as Heard });
  look(0, cards(['resting', 'resting', 10], ['resting', 'resting', 20]));
  look(1000, cards(['working', 'resting', 10], ['resting', 'resting', 20]));
  look(2000, cards(['working', 'resting', 10], ['resting', 'resting', 20]));
  look(3000, cards(['working', 'resting', 10], ['working', 'resting', 20]));
  assert.deepEqual(look(4000, cards(['working', 'resting', 10], ['working', 'resting', 20]))('working'), ['b', 'a', 'c']);
  // The hub records the first one alone: it stays under the one that moved after it.
  assert.deepEqual(look(5000, cards(['working', 'working', 1000], ['working', 'resting', 20]))('working'), ['b', 'a', 'c']);
});

test('another state in the same column and a state that passes move no card', () => {
  const look = device();
  const b: Heard = ['needsOwner', 'needsOwner', 200];
  assert.deepEqual(look(0, { a: ['needsOwner', 'needsOwner', 100], b })('needsOwner'), ['b', 'a']);
  // Its turn is lost in place of finished: the same column, and the same time of the hub.
  assert.deepEqual(look(1000, { a: ['needsOwner', 'needsOwner', 100], b })('needsOwner'), ['b', 'a']);
  look(2000, { a: ['working', 'needsOwner', 100], b });
  assert.deepEqual(look(2500, { a: ['needsOwner', 'needsOwner', 100], b })('needsOwner'), ['b', 'a']);
});

test('a later time of the hub for the column a card is in counts: it went and came back unseen', () => {
  const look = device();
  const b: Heard = ['resting', 'resting', 200];
  assert.deepEqual(look(0, { a: ['resting', 'resting', 100], b })('resting'), ['b', 'a']);
  assert.deepEqual(look(60_000, { a: ['resting', 'resting', 300], b })('resting'), ['a', 'b']);
});

test('a card the board first saw before the hub recorded its move takes the time when it comes', () => {
  const look = device();
  const b: Heard = ['working', 'working', 200];
  // At work already, while the hub still has it waiting since before.
  assert.deepEqual(look(0, { a: ['working', 'needsOwner', 100], b })('working'), ['b', 'a']);
  assert.deepEqual(look(5000, { a: ['working', 'working', 300], b })('working'), ['a', 'b']);
});

test('a card in use changes place once left when the hub says it went and came back', () => {
  const look = device();
  const b: Heard = ['needsOwner', 'needsOwner', 200];
  look(0, { a: ['needsOwner', 'needsOwner', 100], b });
  assert.deepEqual(look(1000, { a: ['needsOwner', 'needsOwner', 300], b }, ['a'])('needsOwner'), ['b', 'a']);
  assert.deepEqual(look(2000, { a: ['needsOwner', 'needsOwner', 300], b })('needsOwner'), ['a', 'b']);
});

test('cards that move at the same time land in the order the hub has them', () => {
  const cards = (column: BoardColumn, hubColumn: BoardColumn, a: number, b: number): Record<string, Heard> => ({ a: [column, hubColumn, a], b: [column, hubColumn, b] });
  const look = device();
  look(0, cards('resting', 'resting', 1, 2));
  look(1000, cards('working', 'working', 20, 10));
  assert.deepEqual(look(2000, cards('working', 'working', 20, 10))('working'), ['a', 'b']);
  // Of one same time, as a device that opens the board then orders them.
  const tied = device();
  tied(0, cards('resting', 'resting', 1, 2));
  tied(1000, cards('working', 'working', 10, 10));
  assert.deepEqual(tied(2000, cards('working', 'working', 10, 10))('working'), ['b', 'a']);
});

test('a device that slept through several changes shows the cards as one that opens the board then', () => {
  const phone = device();
  phone(0, { a: ['working', 'working', 100], b: ['resting', 'resting', 200] });
  // B got to work at 1000; A asked at 1005 and was back at 1010.
  const woken: Record<string, Heard> = { a: ['working', 'working', 1010], b: ['working', 'working', 1000] };
  phone(5000, woken);
  assert.deepEqual(phone(6000, woken)('working'), ['a', 'b']);
  assert.deepEqual(device()(6000, woken)('working'), ['a', 'b']);
});

test('the cards that land in one look are in the order of the hub, among themselves and with those there', () => {
  const look = device();
  look(0, { a: ['working', 'working', 100], b: ['working', 'working', 200], c: ['working', 'working', 300], d: ['resting', 'resting', 50] });
  // a and b went and came back, d got there between them, and c did not move.
  const woken: Record<string, Heard> = { a: ['working', 'working', 2000], b: ['working', 'working', 1000], c: ['working', 'working', 300], d: ['working', 'working', 1500] };
  look(5000, woken);
  assert.deepEqual(look(6000, woken)('working'), ['a', 'd', 'b', 'c']);
});

test('a card in use while another one got to its column lands below it once left', () => {
  const look = device();
  const b: Heard = ['resting', 'resting', 50];
  look(0, { a: ['resting', 'resting', 100], b });
  look(1000, { a: ['working', 'working', 1000], b }, ['a']);
  const both: Record<string, Heard> = { a: ['working', 'working', 1000], b: ['working', 'working', 2000] };
  look(2000, both, ['a']);
  look(3000, both, ['a']);
  assert.deepEqual(look(4000, both)('working'), ['b', 'a']);
  assert.deepEqual(device()(4000, both)('working'), ['b', 'a']);
});

test('a card the hub never saw leave its column takes its old place when it goes back', () => {
  const look = device();
  const cards = (a: Heard): Record<string, Heard> => ({ a, b: ['needsOwner', 'needsOwner', 300], c: ['needsOwner', 'needsOwner', 100] });
  look(0, cards(['needsOwner', 'needsOwner', 200]));
  // Answered: the device takes it to «Trabajando», while the hub has it waiting still.
  look(1000, cards(['working', 'needsOwner', 200]));
  assert.deepEqual(look(2000, cards(['working', 'needsOwner', 200]))('working'), ['a']);
  look(3000, cards(['needsOwner', 'needsOwner', 200]));
  assert.deepEqual(look(4000, cards(['needsOwner', 'needsOwner', 200]))('needsOwner'), ['b', 'a', 'c']);
});

test('fifty cards that change column at once end in the order of the hub', () => {
  // The ids go against the times, so that a tie would show.
  const many = Array.from({ length: 50 }, (_, i) => `c${99 - i}`);
  const start = Date.parse('2026-12-06T10:00:00Z');
  // One at work since before them all and one since after them all.
  const cards = (column: BoardColumn, from: number): Record<string, Heard> => ({
    y: ['working', 'working', start],
    z: ['working', 'working', start + 10_000],
    ...Object.fromEntries(many.map((id, i): [string, Heard] => [id, [column, column, from + i]])),
  });
  const look = device();
  look(start + 20_000, cards('resting', start - 60_000));
  look(start + 30_000, cards('working', start + 5000));
  assert.deepEqual(look(start + 31_000, cards('working', start + 5000))('working'), ['z', ...many.toReversed(), 'y']);
});

test('a card in use whose first time of the hub comes meanwhile takes it once left', () => {
  const look = device();
  const b: Heard = ['working', 'working', 3000];
  look(0, { a: ['resting', 'resting', 10], b: ['resting', 'resting', 20] });
  // Answered on this device: at work here, while the hub has it resting still.
  look(1000, { a: ['working', 'resting', 10], b: ['resting', 'resting', 20] });
  look(2000, { a: ['working', 'resting', 10], b: ['resting', 'resting', 20] });
  look(3000, { a: ['working', 'resting', 10], b });
  assert.deepEqual(look(4000, { a: ['working', 'resting', 10], b })('working'), ['b', 'a']);
  look(5000, { a: ['working', 'working', 5000], b }, ['a']);
  assert.deepEqual(look(6000, { a: ['working', 'working', 5000], b })('working'), ['a', 'b']);
});

test('a menu closed before the time of the hub comes leaves the card below one that got there after', () => {
  const look = device();
  const b: Heard = ['working', 'working', 3000];
  look(0, { a: ['resting', 'resting', 10], b: ['resting', 'resting', 20] });
  look(1000, { a: ['working', 'resting', 10], b: ['resting', 'resting', 20] }, ['a']);
  look(3000, { a: ['working', 'resting', 10], b }, ['a']);
  look(4000, { a: ['working', 'resting', 10], b }, ['a']);
  assert.deepEqual(look(5000, { a: ['working', 'resting', 10], b })('working'), ['b', 'a']);
  assert.deepEqual(look(6000, { a: ['working', 'working', 1000], b })('working'), ['b', 'a']);
});

test("a device with a wrong clock puts on top the last card that moved, before and after the hub's time comes", () => {
  const hour = 3_600_000;
  for (const ahead of [hour, -hour]) {
    const look = device(ahead);
    const start = 10 * hour;
    const c: Heard = ['working', 'working', start - 60_000];
    const resting: Heard = ['resting', 'resting', start - 90_000];
    look(start, { a: resting, b: resting, c });
    look(start + 1000, { a: ['working', 'resting', start - 90_000], b: resting, c });
    assert.deepEqual(look(start + 2000, { a: ['working', 'resting', start - 90_000], b: resting, c })('working'), ['a', 'c']);
    // The hub has said the time of the first and not yet that of the second.
    const a: Heard = ['working', 'working', start + 1000];
    look(start + 3000, { a, b: ['working', 'resting', start - 90_000], c });
    assert.deepEqual(look(start + 4000, { a, b: ['working', 'resting', start - 90_000], c })('working'), ['b', 'a', 'c']);
  }
});

test("a board opened with a machine down has its card in the hub's column and place, where it stays when the machine answers", () => {
  const look = device();
  const down = boardColumn(inWindow(movedTo('needsOwner', 200)), { state: 'offline' });
  const others: Record<string, Heard> = { a: ['needsOwner', 'needsOwner', 100], c: ['needsOwner', 'needsOwner', 300] };
  assert.deepEqual(look(0, { ...others, b: [down, 'needsOwner', 200] })('needsOwner'), ['c', 'b', 'a']);
  assert.deepEqual(look(60_000, { ...others, b: ['needsOwner', 'needsOwner', 200] })('needsOwner'), ['c', 'b', 'a']);
});

test('a machine that stops answering moves no card', () => {
  const look = device();
  const others: Record<string, Heard> = { a: ['working', 'working', 100], c: ['working', 'working', 300] };
  look(0, { ...others, b: ['working', 'working', 200] });
  const column = boardColumn(inWindow(), { state: 'offline' }, 'working');
  assert.deepEqual(look(1000, { ...others, b: [column, 'working', 200] })('working'), ['c', 'b', 'a']);
  assert.deepEqual(look(60_000, { ...others, b: [column, 'working', 200] })('working'), ['c', 'b', 'a']);
});

test('«En cola» shows the last one that got there on top, and the queue still takes the first added first', () => {
  const first = task('linux-box', { addedAt: 10 });
  const second = task('linux-box', { addedAt: 20 });
  const failed = task('linux-box', { addedAt: 30, error: 'x' });
  const order = boardOf([
    [first, 'queued'],
    [failed, 'failed'],
    [second, 'queued'],
  ]);
  assert.deepEqual(ids(order.queued), ids([second, first]));
  assert.deepEqual(ids(order.needsOwner), ids([failed]));
  const places = queuePlaces([first, failed, second]);
  assert.deepEqual([places.get(first.id), places.get(second.id)], [1, 2]);
});

test('«Te esperan» holds the tasks the header counts, and no other column has one of them', () => {
  const states: TaskState[] = ['working', 'answered', 'seen', 'question', 'permission', 'finished', 'lost'];
  const order = boardOf([
    ...states.map((s): [BoardTask, TaskState] => [inWindow(), s]),
    [task('linux-box', { error: 'x' }), 'failed'],
    [task('linux-box'), 'queued'],
    [task('linux-box', { column: 'done' }), null],
  ]);
  assert.equal(order.waiting.length, 5);
  assert.deepEqual(ids(order.needsOwner).sort(), ids(order.waiting).sort());
  assert.deepEqual([order.queued.length, order.working.length, order.resting.length, order.done.length], [1, 2, 1, 1]);
});

test('a dimmed card stays in its place in «Te esperan», and the header does not count it', () => {
  const dimmed = inWindow(movedTo('needsOwner', 200));
  const question = inWindow(movedTo('needsOwner', 100));
  const lost = inWindow(movedTo('needsOwner', 300));
  const order = boardOf(
    [
      [dimmed, 'offline'],
      [question, 'question'],
      [lost, 'lost'],
    ],
    [[dimmed, 'needsOwner', 200]],
  );
  assert.deepEqual(ids(order.needsOwner), ids([lost, dimmed, question]));
  assert.deepEqual(ids(order.waiting), ids([question, lost]));
});

test('each card is listed in the column it is shown in, at its place there', () => {
  // Just answered and not moved yet: it keeps the place it had among those that wait.
  const answered = inWindow(movedTo('working', 500));
  const question = inWindow(movedTo('needsOwner', 100));
  // Just reopened and not moved yet.
  const reopened = inWindow(movedTo('working', 600));
  const done = task('linux-box', { column: 'done', doneAt: 300 });
  const order = boardOf(
    [
      [question, 'question'],
      [answered, 'working'],
      [done, null],
      [reopened, 'working'],
    ],
    [
      [answered, 'needsOwner', 50],
      [reopened, 'done', 200],
    ],
  );
  assert.deepEqual(ids(order.needsOwner), ids([question, answered]));
  assert.deepEqual(ids(order.done), ids([done, reopened]));
  assert.deepEqual(order.working, []);
  assert.deepEqual(ids(order.waiting), ids([question]));
});

test('Done shows the last one that got there first', () => {
  const old = task('linux-box', { column: 'done', doneAt: 100 });
  const recent = task('linux-box', { column: 'done', doneAt: 200 });
  assert.deepEqual(ids(boardOf([[old, null], [recent, null]]).done), ids([recent, old]));
});

test('who waits goes by urgency and, inside each, by who has waited longest', () => {
  const lost = inWindow();
  const failed = task('linux-box', { error: 'x' });
  const finished = inWindow();
  const permission = inWindow();
  const questionNew = inWindow();
  const questionOld = inWindow();
  const working = inWindow();
  const order = boardOf([
    [lost, 'lost'],
    [failed, 'failed'],
    [working, 'working', 1],
    [finished, 'finished', 100],
    [permission, 'permission', 50],
    [questionNew, 'question', 900],
    [questionOld, 'question', 300],
  ]);
  assert.deepEqual(ids(order.waiting), ids([questionOld, questionNew, permission, finished, failed, lost]));
});

test('the header and the arrows go by urgency, whatever the order of the cards', () => {
  const question = inWindow(movedTo('needsOwner', 100));
  const finished = inWindow(movedTo('needsOwner', 200));
  const order = boardOf([
    [question, 'question', 100],
    [finished, 'finished', 200],
  ]);
  assert.deepEqual(ids(order.needsOwner), ids([finished, question]));
  assert.deepEqual(ids(order.waiting), ids([question, finished]));
});

test('a state the hub did not see begin has waited longer than any it did', () => {
  const seenBegin = inWindow();
  const before = inWindow();
  assert.deepEqual(ids(boardOf([[seenBegin, 'finished', 100], [before, 'finished']]).waiting), ids([before, seenBegin]));
});

test('tasks that failed to launch or lost their window keep the order they came in', () => {
  const later = task('linux-box', { addedAt: 2000, error: 'x' });
  const sooner = task('linux-box', { addedAt: 1000, error: 'x' });
  const lostLater = inWindow({ doingAt: 2000 });
  const lostSooner = inWindow({ doingAt: 1000 });
  const order = boardOf([
    [later, 'failed'],
    [sooner, 'failed'],
    [lostLater, 'lost'],
    [lostSooner, 'lost'],
  ]);
  assert.deepEqual(ids(order.waiting), ids([sooner, later, lostSooner, lostLater]));
});

test('the arrows go through who waits, both ways, going round at the ends', () => {
  const all = ['a', 'b', 'c'];
  assert.equal(stepWaiting(all, all, 'a', 1), 'b');
  assert.equal(stepWaiting(all, all, 'c', 1), 'a');
  assert.equal(stepWaiting(all, all, 'a', -1), 'c');
  assert.equal(stepWaiting(all, all, 'b', -1), 'a');
});

test('from a task that no longer waits, the arrows go on from the place it had', () => {
  const walked = ['a', 'b', 'c', 'd'];
  const waiting = ['a', 'c', 'd'];
  assert.equal(stepWaiting(walked, waiting, 'b', 1), 'c');
  assert.equal(stepWaiting(walked, waiting, 'b', -1), 'a');
  assert.equal(stepWaiting(walked, ['a', 'c'], 'd', 1), 'a');
});

test('the current order does not move the place the arrows walk', () => {
  assert.equal(stepWaiting(['a', 'b', 'c'], ['c', 'a', 'b'], 'a', 1), 'b');
});

test('tasks that started waiting meanwhile come after those that were there', () => {
  const walked = ['a', 'b'];
  // «z» is now the most urgent one.
  const waiting = ['z', 'a', 'b', 'y'];
  assert.equal(stepWaiting(walked, waiting, 'a', 1), 'b');
  assert.equal(stepWaiting(walked, waiting, 'b', 1), 'z');
  assert.equal(stepWaiting(walked, waiting, 'z', 1), 'y');
  assert.equal(stepWaiting(walked, waiting, 'y', 1), 'a');
  assert.equal(stepWaiting(walked, waiting, 'a', -1), 'y');
});

test('from a task that never waited, the arrows open the most urgent one, or the last going back', () => {
  assert.equal(stepWaiting(['b', 'a'], ['a', 'b'], 'x', 1), 'a');
  assert.equal(stepWaiting(['b', 'a'], ['a', 'b'], 'x', -1), 'b');
});

test('with no other task that waits, the arrows open nothing', () => {
  assert.equal(stepWaiting(['a'], ['a'], 'a', 1), null);
  assert.equal(stepWaiting(['a', 'b'], ['a'], 'a', -1), null);
  assert.equal(stepWaiting(['a', 'b'], [], 'a', 1), null);
  assert.equal(stepWaiting([], [], 'x', -1), null);
  // One waits, and it is not the open one.
  assert.equal(stepWaiting(['a'], ['a'], 'x', 1), 'a');
});

// «En otros paneles»: the agents of a card's window other than the one it shows.

/** The panes a card lists under its agent, which it talks to as the card does (talkPane). */
const beside = (t: BoardTask, machine: HostInfo, drafted: string[] = []) =>
  otherAgents(t, machine, talkPane(t, machine, drafted).pane?.id).map((p) => p.id);

test("a session's card lists the other agents of its window in the window's order, and no pane without an agent", () => {
  const machine = hostWith([windowOf('@1', [withAgent('%1', 'busy'), withAgent('%2', 'question'), pane('%3', 'ssh'), pane('%4', null), withAgent('%5', null)], 'question')]);
  assert.deepEqual(beside(session('@1'), machine), ['%1', '%5']);
  assert.deepEqual(beside(session('@1'), hostWith([windowOf('@1', [withAgent('%1'), pane('%2', null)])])), []);
});

test("a launched task's card lists every other agent of its window, one that asks too", () => {
  const machine = hostWith([windowOf('@1', [withAgent('%1', 'busy'), withAgent('%2', 'question')], 'question')]);
  assert.deepEqual(beside(inWindow(), machine), ['%2']);
});

test('a card whose launched pane has no agent left shows the most urgent of its window, and lists the rest', () => {
  const left = [withAgent('%2', 'busy'), withAgent('%3', 'question')];
  assert.deepEqual(beside(inWindow(), hostWith([windowOf('@1', [pane('%1', null), ...left], 'question')])), ['%2']);
  // Its pane gone altogether.
  assert.deepEqual(beside(inWindow(), hostWith([windowOf('@1', left, 'question')])), ['%2']);
});

test('a card held on another agent lists the most urgent one, as any other', () => {
  const two = hostWith([windowOf('@1', [withAgent('%1', 'busy'), withAgent('%2', 'question')], 'question')]);
  assert.deepEqual(beside(session('@1'), two, ['%1']), ['%2']);
});

test('a card in Done lists no agent, though its window is still open, nor one of a machine that does not answer', () => {
  const two = hostWith([windowOf('@1', [withAgent('%1', 'busy'), withAgent('%2', 'question')], 'question')]);
  assert.deepEqual(beside(inWindow({ column: 'done' }), two), []);
  assert.deepEqual(beside(inWindow(), { ...two, status: 'error' }), []);
});

// The view the open detail of a task sends, by which a finished turn counts as seen.

const viewing = (t: BoardTask, machine: HostInfo | undefined, on = talkPane(t, machine, []).pane?.id) => detailView(t, machine, on);
const seeing = (paneId: string) => ({ host: 'linux-box', session: '$1', window: '@1', pane: paneId });

test("the detail of a launched task shows its own pane, whatever the window's other agents did", () => {
  const machine = hostWith([windowOf('@1', [withAgent('%1', 'done'), withAgent('%2', 'done')], 'done')]);
  assert.deepEqual(viewing(inWindow(), machine), seeing('%1'));
  // A pane at work beside one that finished: the finished one is not the one looked at.
  assert.deepEqual(viewing(inWindow(), hostWith([windowOf('@1', [withAgent('%1', 'busy'), withAgent('%2', 'done')], 'done')])), seeing('%1'));
});

test("the detail of a session's window with two agents shows the one it is on", () => {
  const machine = hostWith([windowOf('@1', [withAgent('%1', 'done'), withAgent('%2', 'done'), withAgent('%3', null)], 'done')]);
  assert.deepEqual(viewing(session('@1'), machine), seeing('%1'));
  assert.deepEqual(viewing(session('@1'), machine, '%2'), seeing('%2'));
  // Another agent than the card's with no state says nothing of the window's: it is the one shown.
  assert.deepEqual(viewing(session('@1'), machine, '%3'), seeing('%3'));
});

test('a launched task whose own pane says nothing shows the pane whose turn the detail tells of', () => {
  const machine = hostWith([windowOf('@1', [pane('%1', null), withAgent('%2', 'done')], 'done')]);
  assert.deepEqual(viewing(inWindow(), machine), seeing('%2'));
});

test("a task whose pane closed shows the pane with its window's state, or else the window's active one", () => {
  const done = hostWith([windowOf('@1', [withAgent('%8', 'busy'), withAgent('%9', 'done')], 'done')]);
  assert.deepEqual(viewing(inWindow(), done), seeing('%9'));
  const shells = hostWith([windowOf('@1', [pane('%8', null), pane('%9', null, { active: true })], null)]);
  assert.deepEqual(viewing(inWindow(), shells), seeing('%9'));
  // The pane the detail was on closed: it is on the card's again.
  assert.deepEqual(viewing(session('@1'), done, '%1'), seeing('%9'));
});

test('a detail out of Doing, or of a machine that does not answer, shows no pane', () => {
  const machine = showing('done');
  assert.equal(viewing(inWindow({ column: 'done' }), machine), null);
  assert.equal(viewing(task('linux-box'), machine), null);
  assert.equal(viewing(inWindow(), { ...machine, status: 'error' }), null);
  assert.equal(viewing(inWindow(), undefined), null);
  assert.equal(viewing(inWindow({ windowLost: true }), machine), null);
});

// ---------------------------------------------------------------- families

/** A card in course that `of`'s agent opened. */
const childOf = (of: BoardTask, over: Partial<BoardTask> = {}) =>
  task(of.host, { column: 'doing', parent: { task: of.id, host: of.host, space: 'shop', windowName: 'plan' }, ...over });

test('a family is rooted at the card at its top, from any depth', () => {
  const plan = task('linux-box', { column: 'doing' });
  const api = childOf(plan);
  const apiTests = childOf(api);
  assert.equal(familyRoot([plan, api, apiTests], apiTests.id), plan.id);
});

test('a card whose orchestrator is gone heads its own family, and a cycle does not loop', () => {
  const gone = task('linux-box', { column: 'doing' });
  const orphan = childOf(gone);
  assert.equal(familyRoot([orphan], orphan.id), orphan.id);
  const a = task('mac', { column: 'doing' });
  const b = childOf(a);
  a.parent = { task: b.id, host: 'mac', space: 'shop', windowName: 'b' };
  assert.equal(familyRoot([a, b], a.id), b.id);
});

test('a family is a card and every card opened from it, whoever else is on the board', () => {
  const plan = task('linux-box', { column: 'doing' });
  const api = childOf(plan);
  const apiTests = childOf(api);
  const tests = childOf(plan, { host: 'mac' });
  const other = task('mac');
  const all = [other, apiTests, plan, api, tests];
  assert.deepEqual(familyOf(all, plan.id), [apiTests, plan, api, tests]);
  assert.deepEqual(familyOf(all, api.id), [apiTests, api]);
});

test('the cards of an orchestrator that left the board are still its family', () => {
  const plan = task('linux-box', { column: 'doing' });
  const api = childOf(plan);
  const apiTests = childOf(api);
  assert.deepEqual(familyOf([api, apiTests, task('mac')], plan.id), [api, apiTests]);
});

/** The panel's states of those cards, `[card, state]` each. */
const statesOf = (...all: [BoardTask, TaskState][]) => new Map<string, TaskStatus>(all.map(([t, state]) => [t.id, { state }]));

test('an agent counts as waiting, finished or out of reach by its state, and else as the column of its card', () => {
  const doing = task('mac', { column: 'doing' });
  assert.equal(familyState(doing, { state: 'answered' }), 'working');
  assert.equal(familyState(doing, { state: 'permission' }), 'waiting');
  assert.equal(familyState(doing, { state: 'finished' }), 'finished');
  assert.equal(familyState(task('mac', { column: 'done' }), undefined), 'done');
  assert.equal(familyState(task('mac', { moved: { column: 'needsOwner', at: 1 } }), { state: 'offline' }), 'offline');
});

test('an agent that writes counts as waiting, a finished turn too, unless its machine does not answer', () => {
  const doing = task('mac', { column: 'doing' });
  assert.deepEqual((['working', 'seen', 'finished'] as const).map((state) => familyState(doing, { state, writes: 8 })), ['waiting', 'waiting', 'waiting']);
  assert.equal(familyState(doing, { state: 'offline', writes: 8 }), 'offline');
  assert.equal(familyState(task('mac', { column: 'done' }), { state: 'seen', writes: 8 }), 'done');
});

test('the states of a team are counted with what asks for the owner first', () => {
  const each: FamilyState[] = ['done', 'offline', 'queued', 'resting', 'working', 'finished', 'waiting'];
  assert.equal(familyCounts(each), '1 te espera, 1 ha terminado, 1 trabajando, 1 en reposo, 1 en cola, 1 sin conexión, 1 hecho');
});

test('filtered to a family, the columns, their counts and the jump over who waits cover only it', () => {
  const plan = task('linux-box', { column: 'doing' });
  const api = childOf(plan);
  const tests = childOf(plan, { host: 'mac' });
  const outside = task('mac', { column: 'doing' });
  const all = [plan, api, tests, outside];
  const states = statesOf([plan, 'seen'], [api, 'working'], [tests, 'question'], [outside, 'permission']);
  const order = boardOrder(filterTasks(all, { kind: 'family', root: plan.id }), states);
  assert.deepEqual([order.resting.length, order.working.length, order.needsOwner.length], [1, 1, 1]);
  assert.deepEqual(order.waiting.map((t) => t.id), [tests.id]);
  assert.equal(stepWaiting([tests.id, outside.id], order.waiting.map((t) => t.id), tests.id, 1), null);
  assert.equal(filterTasks(all, null), all);
});

test('the columns take only the cards of their own, who waits comes from every task, and the agents in teams are counted apart', () => {
  const plan = task('linux-box', { column: 'doing' });
  const api = childOf(plan);
  // Its question is not a second old, or the owner is on its row: it is still in its team.
  const tests = childOf(plan);
  const lint = childOf(plan);
  const asks = childOf(plan);
  const docs = childOf(plan, { column: 'inbox' });
  const old = childOf(plan, { column: 'done' });
  const all = [plan, api, tests, lint, asks, docs, old];
  const states = statesOf([plan, 'working'], [api, 'working'], [tests, 'question'], [lint, 'seen'], [asks, 'permission'], [docs, 'queued']);
  const columns: [BoardTask, BoardColumn][] = [[plan, 'working'], [api, 'working'], [tests, 'working'], [lint, 'resting'], [asks, 'needsOwner'], [docs, 'queued'], [old, 'done']];
  const shown = new Map(columns.map(([t, column]) => [t.id, { column, place: 1 }]));
  const order = boardOrder(all, states, shown, boardPlaces(all, shown, states).places);
  assert.deepEqual(
    [order.queued, order.resting, order.working, order.needsOwner, order.done].map(ids),
    [[], [], [plan.id], [asks.id], []],
  );
  assert.deepEqual(order.waiting.map((t) => t.id), [tests.id, asks.id]);
  assert.deepEqual(order.inTeams, { queued: 1, resting: 1, working: 2, needsOwner: 0, done: 1 });
  // With no places, every task is a card.
  const cards = boardOrder(all, states, shown);
  assert.equal(cards.working.length, 3);
  assert.deepEqual(cards.inTeams, { queued: 0, resting: 0, working: 0, needsOwner: 0, done: 0 });
});

test('an agent at work that leaves its team goes by when it got to «Trabajando», not by when it left', () => {
  const plan = task('linux-box', { column: 'doing', moved: { column: 'needsOwner', at: 30 } });
  const api = childOf(plan, { column: 'doing', moved: { column: 'working', at: 10 } });
  const web = task('mac', { column: 'doing', moved: { column: 'working', at: 20 } });
  const all = [plan, api, web];
  const states = statesOf([plan, 'finished'], [api, 'working'], [web, 'working']);
  const shown = new Map(all.map((t) => [t.id, { column: t.moved!.column, place: t.moved!.at }]));
  const order = boardOrder(all, states, shown, boardPlaces(all, shown, states).places);
  assert.deepEqual(ids(order.working), [web.id, api.id]);
});

test('filtered to a project, the board holds its cards on every machine, queued ones too', () => {
  const shop = 'github.com/acme/shop';
  const linux = task('linux-box', { column: 'doing', repo: shop });
  const worktree = task('mac', { column: 'doing', repo: shop });
  const queued = task('mac', { repo: shop });
  const api = task('linux-box', { column: 'doing', repo: 'github.com/acme/api' });
  const none = task('mac', { column: 'doing' });
  const all = [linux, worktree, queued, api, none];
  const only = filterTasks(all, { kind: 'project', repo: shop });
  assert.deepEqual(only, [linux, worktree, queued]);
  const order = boardOrder(only, statesOf([linux, 'finished'], [worktree, 'working'], [queued, 'queued']));
  assert.deepEqual([order.queued.length, order.working.length, order.needsOwner.length, order.resting.length], [1, 1, 1, 0]);
  assert.deepEqual(order.waiting, [linux]);
});

test('the projects of a board are its repositories, each once, named without their site', () => {
  const tasks = [task('mac', { repo: 'github.com/acme/shop' }), task('linux-box', { repo: 'github.com/acme/api' }), task('mac', { repo: 'github.com/acme/shop' }), task('mac')];
  assert.deepEqual(projectsOf(tasks), ['github.com/acme/api', 'github.com/acme/shop']);
  assert.equal(projectName('github.com/acme/shop'), 'acme/shop');
});

test('spellings of one repository that differ only in case are one project, under one name', () => {
  const upper = task('linux-box', { repo: 'github.com/Acme/Shop' });
  const lower = task('mac', { repo: 'github.com/acme/shop' });
  const api = task('mac', { repo: 'github.com/acme/api' });
  for (const tasks of [[upper, lower, api], [lower, api, upper]]) {
    assert.deepEqual(projectsOf(tasks), ['github.com/acme/api', 'github.com/Acme/Shop']);
    for (const repo of ['github.com/Acme/Shop', 'github.com/acme/shop']) assert.deepEqual(filterTasks(tasks, { kind: 'project', repo }), tasks.filter((t) => t !== api));
  }
  assert.deepEqual(projectChoices([upper, lower]), []);
});

test('a family filter goes on with the new card of its top agent when the family moves to it', () => {
  const at = (serverPid: number, windowName = 'plan') => ({ session: '$0', space: 'shop', window: '@1', windowName, pane: '%1', serverPid });
  const plan = task('linux-box', { column: 'doing', window: at(100) });
  const tests = childOf(plan, { host: 'mac' });
  const before = [plan, tests];
  const again = task('linux-box', { column: 'doing', window: at(200) });
  const moved = { ...tests, parent: { ...tests.parent!, task: again.id } };
  const done: BoardTask = { ...plan, column: 'done' };
  assert.equal(familyHeir(before, [done, moved, again], plan.id), again.id);
  // Also with the old card off the board.
  assert.equal(familyHeir(before, [moved, again], plan.id), again.id);
  assert.equal(familyHeir(before, before, plan.id), plan.id);
  // «Separar» leaves the family with no agent, which no other card takes.
  assert.equal(familyHeir(before, [plan, { ...tests, parent: undefined }, again], plan.id), plan.id);
  // Its agent went to a card of another window, or of another machine.
  for (const other of [{ ...again, window: at(200, 'docs') }, { ...again, host: 'dev-box' }]) {
    assert.equal(familyHeir(before, [done, moved, other], plan.id), plan.id);
  }
  // Two cards of that name: neither is taken.
  const twin = task('linux-box', { column: 'doing', window: at(200) });
  const second = childOf(twin);
  assert.equal(familyHeir(before, [done, moved, again, twin, second], plan.id), plan.id);
});

test('a board offers a choice of project only with two or more of them', () => {
  const shop = task('mac', { repo: 'github.com/acme/shop' });
  const api = task('linux-box', { repo: 'github.com/acme/api' });
  assert.deepEqual(projectChoices([shop, api, task('mac')]), ['github.com/acme/api', 'github.com/acme/shop']);
  assert.deepEqual(projectChoices([shop, task('linux-box', { repo: 'github.com/acme/shop' }), task('mac')]), []);
  assert.deepEqual(projectChoices([]), []);
});

test('«Separar» is offered for a card another agent opened, and not while it launches', () => {
  const plan = task('linux-box', { column: 'doing' });
  assert.equal(canSeparate(plan), false);
  for (const column of ['inbox', 'doing', 'done'] as const) assert.equal(canSeparate(childOf(plan, { column })), true, column);
  assert.equal(canSeparate(childOf(plan, { column: 'inbox', launching: true })), false);
});

test('a machine has no room while it is out of reach, its account past, full or the queue paused', () => {
  const paused = { ...LIMITS, paused: true };
  assert.equal(roomOn(busy('mac', 1), LIMITS, machine('mac')), null);
  assert.deepEqual(roomOn(busy('mac', 2), LIMITS, machine('mac')), { why: 'full', text: 'mac está al límite (2/2 en curso)', en: 'mac is at its limit of tasks (2/2)' });
  assert.deepEqual(roomOn(busy('mac', 3), LIMITS, machine('mac')), { why: 'full', text: 'mac está por encima de su límite (3/2 en curso)', en: 'mac is over its limit of tasks (3/2)' });
  assert.deepEqual(roomOn(busy('mac', 2), paused, machine('mac', { connected: false, accountPast: 'La cuenta va por el 96 %' })), { why: 'offline', text: 'mac no está conectada', en: 'mac is not connected' });
  assert.deepEqual(roomOn(busy('mac', 2), paused, machine('mac', { accountPast: 'La cuenta va por el 96 %' })), { why: 'account', text: 'La cuenta va por el 96 %', en: 'the account of mac is past its usage limit' });
  assert.deepEqual(roomOn([], paused, machine('mac')), { why: 'paused', text: 'la cola está en pausa', en: 'the queue is paused' });
});

// ---------------------------------------------------------------- the machine a launch goes to

const GB = 1024 ** 3;
/** A machine with a reading of its load, CPU and memory as percentages. */
const loaded = (id: string, cpu: number, mem = 30, over: Partial<RankCandidate> = {}): RankCandidate => ({
  id,
  name: id,
  connected: true,
  stats: { at: 1, cpu, memTotal: 100 * GB, memAvailable: (100 - mem) * GB },
  ...over,
});
const THREE: TaskSettings = { limits: { a: 3, b: 3, c: 3 }, paused: false };
const ranked = (tasks: BoardTask[], machines: RankCandidate[], settings = THREE, launches: { host: string; status: 'pending' | 'accepted' | 'rejected' }[] = []) =>
  rankMachines(tasks, settings, launches, machines).map((r) => `${r.machine.id} ${r.group}`);

test('a machine that can start a task goes before one that is free of tasks but loaded', () => {
  const tasks = busy('a', 2);
  assert.deepEqual(ranked(tasks, [loaded('b', 95), loaded('a', 20)]), ['a free', 'b loaded']);
  assert.deepEqual(ranked(tasks, [loaded('b', 20, 90), loaded('a', 20)]), ['a free', 'b loaded']);
  assert.deepEqual(ranked(tasks, [loaded('b', 89.4, 89), loaded('a', 20)]), ['b free', 'a free']);
});

test('the fewest tasks for its limit goes first, then the lowest CPU use, a value not known counting against none', () => {
  const settings = { limits: { a: 2, b: 8 }, paused: false };
  assert.deepEqual(ranked([...busy('a', 1), ...busy('b', 2)], [loaded('a', 10), loaded('b', 50)], settings), ['b free', 'a free']);
  assert.deepEqual(ranked([], [loaded('a', 40), loaded('b', 10)]), ['b free', 'a free']);
  assert.deepEqual(ranked([], [loaded('a', 1), { id: 'b', name: 'b', connected: true }]), ['b free', 'a free']);
});

test('a machine where a launch would wait goes after those that can start, and one out of reach last', () => {
  const machines = [loaded('a', 1, 1, { connected: false }), loaded('b', 1, 1, { accountPast: 'La cuenta va por el 96 %' }), loaded('c', 99)];
  const ranks = rankMachines([], THREE, [], machines);
  assert.deepEqual(ranks.map((r) => [r.machine.id, r.group, r.noRoom?.why]), [['c', 'loaded', undefined], ['b', 'waits', 'account'], ['a', 'unreachable', 'offline']]);
  assert.deepEqual(ranked(busy('a', 3), [loaded('a', 1), loaded('b', 99)]), ['b loaded', 'a waits']);
  assert.deepEqual(ranked([], [loaded('a', 1)], { ...THREE, paused: true }), ['a waits']);
});

test('the launches waiting count, so several in a row spread out', () => {
  const machines = [loaded('a', 10), loaded('b', 20), loaded('c', 30)];
  assert.deepEqual(ranked([], machines, THREE, [{ host: 'a', status: 'pending' }]), ['b free', 'c free', 'a free']);
  assert.deepEqual(ranked([], machines, THREE, [{ host: 'a', status: 'pending' }, { host: 'b', status: 'pending' }]), ['c free', 'a free', 'b free']);
  // An accepted launch is counted by its card; a decided one waits for nothing.
  assert.deepEqual(ranked([], machines, THREE, [{ host: 'a', status: 'accepted' }, { host: 'a', status: 'rejected' }])[0], 'a free');
});

test('what already waits on a machine fills its limit, whatever it runs', () => {
  const tasks = [...busy('a', 1), task('a'), task('a', { error: 'No existe la carpeta' }), ...busy('b', 2)];
  const machines = [loaded('a', 1), loaded('b', 1), loaded('c', 50)];
  const ranks = rankMachines(tasks, THREE, [{ host: 'a', status: 'pending' }, { host: 'c', status: 'pending' }], machines);
  assert.deepEqual(
    ranks.map((r) => [r.machine.id, r.group, r.running, r.waiting, r.limit, r.cpu, r.mem]),
    [['c', 'free', 0, 1, 3, 50, 30], ['b', 'free', 2, 0, 3, 1, 30], ['a', 'waits', 1, 2, 3, 1, 30]],
  );
  assert.deepEqual(ranks[2].noRoom, { why: 'queue', text: 'a no admite más: 1 en curso y 2 en espera, con un límite de 3', en: 'what already waits on a fills its limit of tasks (1 running, 2 waiting, limit 3)' });
});

test('with every machine full, the one with the fewest tasks for its limit goes first', () => {
  const settings = { limits: { a: 1, b: 2 }, paused: false };
  assert.deepEqual(ranked([...busy('a', 1), task('a'), ...busy('b', 2), task('b')], [loaded('a', 1), loaded('b', 99)], settings), ['b waits', 'a waits']);
});

test('a task still launching when its call is answered is told as being launched, with its warnings', () => {
  assert.deepEqual(addedNotices({ task: task('linux-box', { launching: true, warnings: ['No se ha podido leer el issue'] }) }, 'linux-box'), [
    { text: 'Se está lanzando en linux-box: el tablero dirá si arranca', kind: 'ok' },
    { text: 'No se ha podido leer el issue', kind: 'warn' },
  ]);
});

test('a task launched when it is added says the machine, the space and the agent', () => {
  const window = { session: '$1', space: 'shop', window: '@2', windowName: '3-login', pane: '%5', serverPid: 7 };
  assert.deepEqual(addedNotices({ task: task('linux-box', { column: 'doing', window }) }, 'linux-box'), [
    { text: 'Lanzada en linux-box › shop · agente «3-login»', kind: 'ok' },
  ]);
});

test('a second task on a card that is an agent opened outside the board calls it an agent', () => {
  assert.equal(duplicateError(task('linux-box', { origin: { kind: 'session', title: 'claude' }, column: 'doing' })), 'El agente ya tiene una tarea en marcha');
});
