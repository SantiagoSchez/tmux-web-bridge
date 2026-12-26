import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_TASK_SETTINGS,
  DONE_KEEP_MS,
  duplicateError,
  expiredDone,
  moveProblem,
  openTaskOf,
  ownTitle,
  planQueue,
  sanitizeTaskSettings,
  taskError,
  taskKey,
  windowChanges,
  type QueueMachine,
} from '../../shared/board.js';
import type { BoardTask, TaskOrigin, TaskSettings } from '../../shared/types.js';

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
const LIMITS: TaskSettings = { maxRunning: 3, maxPerMachine: 2, paused: false };

test('the queue launches the first Inbox task in arrival order', () => {
  const a = task('linux-box', { addedAt: 20 });
  const b = task('linux-box', { addedAt: 10 });
  assert.equal(planQueue([a, b], LIMITS, MACHINES).launch, b.id);
});

test('a machine at its limit is skipped for the next task of another machine, which keeps its place', () => {
  const doing = [task('mac', { column: 'doing' }), task('mac', { column: 'doing' })];
  const forMac = task('mac');
  const forLinux = task('linux-box');
  const plan = planQueue([...doing, forMac, forLinux], LIMITS, MACHINES);
  assert.equal(plan.launch, forLinux.id);
  assert.match(plan.waiting[forMac.id], /mac ya tiene 2 tareas en curso/);
});

test('a task waiting for an answer keeps its slot: the global limit counts every task in Doing', () => {
  const plan = planQueue([task('mac', { column: 'doing' }), task('linux-box')], { ...LIMITS, maxRunning: 1 }, MACHINES);
  assert.equal(plan.launch, null);
});

test('a task being launched counts against both limits', () => {
  const launching = task('mac', { launching: true });
  const next = task('mac');
  assert.equal(planQueue([launching, next], { ...LIMITS, maxPerMachine: 1 }, MACHINES).launch, null);
  assert.equal(planQueue([launching, next], { ...LIMITS, maxRunning: 1 }, MACHINES).launch, null);
});

test('tasks in Done count against no limit', () => {
  const plan = planQueue([task('mac', { column: 'done' }), task('mac')], { ...LIMITS, maxRunning: 1, maxPerMachine: 1 }, MACHINES);
  assert.notEqual(plan.launch, null);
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

test('a card or an issue with a task in Inbox or Doing is taken, one in Done is not', () => {
  const queued = task('mac', { origin: card(500) });
  const running = task('mac', { origin: issue(42), column: 'doing' });
  const done = task('mac', { origin: issue(7), column: 'done' });
  const tasks = [queued, running, done];
  assert.equal(openTaskOf(tasks, card(500))?.id, queued.id);
  assert.equal(openTaskOf(tasks, issue(42))?.id, running.id);
  assert.equal(openTaskOf(tasks, issue(7)), undefined);
  assert.equal(duplicateError(queued), 'La tarjeta ya tiene una tarea en Inbox');
  assert.equal(duplicateError(running), 'El issue ya tiene una tarea en Doing');
});

test('a card is known by its id and an issue by its repository and number', () => {
  assert.equal(taskKey(card(3)), 'trello:card3');
  assert.equal(taskKey(issue(42)), 'github:acme/shop#42');
});

test('an email is known by its account and its Message-ID', () => {
  assert.equal(taskKey(mail('abc@x')), 'mail:yo@example.com#abc@x');
  assert.notEqual(taskKey(mail('abc@x')), taskKey(mail('abc@x', 'otra@example.com')));
});

test('an email with a task in Inbox or Doing is taken, in another account or in Done it is not, and the refusal says «El correo»', () => {
  const queued = task('mac', { origin: mail('abc@x') });
  const running = task('mac', { origin: mail('def@x'), column: 'doing' });
  const done = task('mac', { origin: mail('ghi@x'), column: 'done' });
  const tasks = [queued, running, done];
  assert.equal(openTaskOf(tasks, mail('abc@x'))?.id, queued.id);
  assert.equal(openTaskOf(tasks, mail('def@x'))?.id, running.id);
  assert.equal(openTaskOf(tasks, mail('abc@x', 'otra@example.com')), undefined);
  assert.equal(openTaskOf(tasks, mail('ghi@x')), undefined);
  assert.equal(duplicateError(queued), 'El correo ya tiene una tarea en Inbox');
  assert.equal(duplicateError(running), 'El correo ya tiene una tarea en Doing');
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

test('a task moves from Doing to Done and back, never to the Inbox, and an Inbox task only by launching', () => {
  assert.equal(moveProblem(task('mac', { column: 'doing' }), 'done'), null);
  assert.equal(moveProblem(task('mac', { column: 'done' }), 'doing'), null);
  assert.match(moveProblem(task('mac'), 'done') ?? '', /Inbox/);
  assert.match(moveProblem(task('mac'), 'doing') ?? '', /Inbox/);
  assert.match(moveProblem(task('mac', { column: 'doing' }), 'doing') ?? '', /ya está en Doing/);
});

test('Done keeps a task 7 days from when it got there', () => {
  const now = 1_000_000_000_000;
  const old = task('mac', { column: 'done', doneAt: now - DONE_KEEP_MS - 60_000 });
  const recent = task('mac', { column: 'done', doneAt: now - DONE_KEEP_MS + 60_000 });
  const doing = task('mac', { column: 'doing', doingAt: now - 30 * DONE_KEEP_MS });
  assert.deepEqual(expiredDone([old, recent, doing], now), [old.id]);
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

test('the limits are whole numbers from 1 to 20, and a value out of range keeps the previous one', () => {
  const prev: TaskSettings = { maxRunning: 4, maxPerMachine: 2, paused: false };
  assert.deepEqual(sanitizeTaskSettings(undefined, DEFAULT_TASK_SETTINGS), { maxRunning: 3, maxPerMachine: 2, paused: false });
  assert.deepEqual(sanitizeTaskSettings({ maxRunning: 0, maxPerMachine: 21 }, prev), prev);
  assert.deepEqual(sanitizeTaskSettings({ maxRunning: 2.5, paused: 'yes' }, prev), prev);
  assert.deepEqual(sanitizeTaskSettings({ maxRunning: 20, maxPerMachine: 1, paused: true }, prev), { maxRunning: 20, maxPerMachine: 1, paused: true });
});
