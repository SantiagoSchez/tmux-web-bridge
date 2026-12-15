import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HubStatus, StatusMachine, StatusPane, StatusPaneState } from '../../shared/types.js';
import { ALL_ACCOUNTS, claudeView, clawdView, CLAWD_FRAMES, FRAME_MS, COLORS, keyText, limitsView, machineView, ROTATE_MS, tasksView, waitingPanes, type KeyView } from './keys.js';
import type { PollView } from './poll.js';

let seq = 0;
function pane(host: string, space: string, windowName: string, state: StatusPaneState): StatusPane {
  seq++;
  return { host, hostName: host, space, spaceNum: 1, window: `@${seq}`, windowIndex: seq, windowName, pane: `%${seq}`, paneIndex: 0, state, link: `#/h/${host}/w/${seq}/p/${seq}` };
}

function machine(id: string, panes: StatusPane[], over: Partial<StatusMachine> = {}): StatusMachine {
  return { id, name: id, status: 'ok', panes, ...over };
}

function ok(over: Partial<HubStatus> = {}): PollView & { kind: 'ok' } {
  return { kind: 'ok', status: { at: 0, machines: [], counts: { question: 0, attention: 0, done: 0, busy: 0 }, tasks: { inbox: 0, doing: 0 }, accounts: [], ...over } };
}

const lineColor = (v: KeyView, text: string) => v.lines.find((l) => l.text.includes(text))?.color;

// Claude esperando

test('the Claude key counts the panes that wait and shows the most urgent one', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'web', 'done'), pane('dev-box', 'shop', 'tests', 'done')]), machine('mac', [pane('mac', 'blog', 'api', 'question')])] });
  const v = claudeView(view, {});
  assert.equal(v.background, COLORS.question);
  assert.equal(v.icon, 'question');
  assert.equal(keyText(v), '3 api');
});

test('panes at work do not count, and with none waiting the key is at rest', () => {
  const v = claudeView(ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'api', 'busy'), pane('dev-box', 'shop', 'web', 'busy')])] }), {});
  assert.equal(v.background, COLORS.rest);
  assert.equal(v.icon, undefined);
  assert.equal(keyText(v), '0');
});

test('the most urgent pane is ordered across machines: a question before an attention before a done', () => {
  const panes = waitingPanes(
    ok({ machines: [machine('a', [pane('a', 's', 'one', 'done')]), machine('b', [pane('b', 's', 'two', 'attention')]), machine('c', [pane('c', 's', 'three', 'done')])] }).status,
    {},
  );
  assert.deepEqual(
    panes.map((p) => p.windowName),
    ['two', 'one', 'three'],
  );
});

test('a key filtered by a space counts only the panes of spaces with that name', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'checkout', 'question')]), machine('mac', [pane('mac', 'blog', 'posts', 'attention')])] });
  const v = claudeView(view, { space: 'shop' });
  assert.equal(keyText(v), '1 checkout');
  assert.equal(v.icon, 'question');
});

test('a key filtered by a machine, or by a machine and a space, counts only those', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'a', 'question'), pane('dev-box', 'blog', 'b', 'done')]), machine('mac', [pane('mac', 'shop', 'c', 'attention')])] });
  assert.equal(keyText(claudeView(view, { host: 'mac' })), '1 c');
  assert.equal(keyText(claudeView(view, { host: 'dev-box', space: 'blog' })), '1 b');
});

test('a filter whose machine no longer exists leaves the key at 0', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'a', 'question')])] });
  assert.equal(keyText(claudeView(view, { host: 'gone' })), '0');
});

// Tareas

test('the tasks key shows Inbox and Doing', () => {
  assert.equal(keyText(tasksView(ok({ tasks: { inbox: 3, doing: 2 } }))), 'Tareas Inbox 3 Doing 2');
});

// Límites de Claude

const limitsStatus = ok({
  accounts: [
    { id: 'w', alias: 'work', fiveHour: { pct: 83, resetsAt: 1 }, sevenDay: { pct: 41, resetsAt: 2 } },
    { id: 'p', alias: 'personal', sevenDay: { pct: 65, resetsAt: 2 } },
  ],
});

test("the limits key shows the chosen account's two uses, coloured as the usage strip", () => {
  const v = limitsView(limitsStatus, { account: 'w' });
  assert.equal(keyText(v), 'work 5 h 83 % Sem 41 %');
  assert.equal(lineColor(v, '5 h'), COLORS.high);
  assert.equal(lineColor(v, 'Sem'), COLORS.low);
});

test('a use from 60 % is amber, and a use the hub does not know shows a dash', () => {
  const v = limitsView(limitsStatus, { account: 'p' });
  assert.equal(keyText(v), 'personal 5 h — Sem 65 %');
  assert.equal(lineColor(v, 'Sem'), COLORS.mid);
});

test("an older hub's answer, without accounts, shows a dash for both uses", () => {
  const view = ok();
  Reflect.deleteProperty(view.status, 'accounts');
  assert.equal(keyText(limitsView(view, { account: 'w' })), 'Límites 5 h — Sem —');
});

test('an account the hub no longer keeps says so, and a key with none chosen asks for one', () => {
  assert.equal(keyText(limitsView(limitsStatus, { account: 'gone' })), 'Sin cuenta');
  assert.equal(keyText(limitsView(limitsStatus, {})), 'Elige una cuenta');
});

test('«Todas» shows each account in turn, in the hub\'s order, and the first again after the last', () => {
  const at = (now: number) => keyText(limitsView(limitsStatus, { account: ALL_ACCOUNTS }, undefined, now));
  assert.equal(at(0), 'work 5 h 83 % Sem 41 %');
  assert.equal(at(ROTATE_MS - 1), 'work 5 h 83 % Sem 41 %');
  assert.equal(at(ROTATE_MS), 'personal 5 h — Sem 65 %');
  assert.equal(at(2 * ROTATE_MS), 'work 5 h 83 % Sem 41 %');
});

test('«Todas» takes in an account the hub adds while it rotates', () => {
  const one = ok({ accounts: [{ id: 'w', alias: 'work' }] });
  assert.equal(keyText(limitsView(one, { account: ALL_ACCOUNTS }, undefined, ROTATE_MS)), 'work 5 h — Sem —');
  const two = ok({ accounts: [{ id: 'w', alias: 'work' }, { id: 'p', alias: 'personal' }] });
  assert.equal(keyText(limitsView(two, { account: ALL_ACCOUNTS }, undefined, ROTATE_MS)), 'personal 5 h — Sem —');
});

test('«Todas» keeps the alias whatever the title, says when there is no account, and an older hub shows dashes', () => {
  assert.equal(keyText(limitsView(limitsStatus, { account: ALL_ACCOUNTS }, 'Cuentas', 0)), 'work 5 h 83 % Sem 41 %');
  assert.equal(keyText(limitsView(ok({ accounts: [] }), { account: ALL_ACCOUNTS }, undefined, 0)), 'Sin cuentas');
  const older = ok();
  Reflect.deleteProperty(older.status, 'accounts');
  assert.equal(keyText(limitsView(older, { account: ALL_ACCOUNTS }, undefined, 0)), 'Límites 5 h — Sem —');
});

// Máquina

test('a connected machine shows CPU and memory by default, one above the other', () => {
  const v = machineView(ok({ machines: [machine('dev-box', [], { load: { cpu: 37, mem: 75, temp: 60, disk: 40 } })] }), { host: 'dev-box' });
  assert.equal(v.background, COLORS.rest);
  assert.deepEqual(
    v.lines.map((l) => l.text),
    ['dev-box', 'CPU 37 %', 'Mem 75 %'],
  );
});

test('the owner picks one or two values, and a value above the panel threshold is set apart', () => {
  const view = ok({ machines: [machine('dev-box', [], { load: { cpu: 95, mem: 75, temp: 81, disk: 40 } })] });
  const two = machineView(view, { host: 'dev-box', first: 'temp', second: 'disk' });
  assert.equal(keyText(two), 'dev-box 81 °C Disco 40 %');
  assert.equal(lineColor(two, '°C'), COLORS.high);
  assert.equal(lineColor(two, 'Disco'), COLORS.text);
  const one = machineView(view, { host: 'dev-box', first: 'cpu', second: 'none' });
  assert.equal(keyText(one), 'dev-box CPU 95 %');
  assert.equal(lineColor(one, 'CPU'), COLORS.high);
});

test('a value the status does not give shows a dash', () => {
  const v = machineView(ok({ machines: [machine('dev-box', [], { load: { cpu: 10 } })] }), { host: 'dev-box', first: 'temp', second: 'cpu' });
  assert.equal(keyText(v), 'dev-box Temp — CPU 10 %');
});

test('a disconnected machine turns the key red', () => {
  const v = machineView(ok({ machines: [machine('mac', [], { status: 'error', error: 'timeout' })] }), { host: 'mac' });
  assert.equal(v.background, COLORS.down);
  assert.equal(keyText(v), 'mac Sin conexión');
});

test('a machine the hub is still connecting to says so, without values', () => {
  const v = machineView(ok({ machines: [machine('mac', [], { status: 'connecting', load: { cpu: 10 } })] }), { host: 'mac' });
  assert.equal(v.background, COLORS.rest);
  assert.equal(keyText(v), 'mac Conectando…');
});

test('a machine key with no machine chosen asks for one, and one the hub no longer has says so', () => {
  assert.equal(keyText(machineView(ok(), {})), 'Elige una máquina');
  assert.equal(keyText(machineView(ok(), { host: 'old-box' })), 'old-box Sin máquina');
});

// Clawd

test('Clawd works while a pane is busy, and its frame moves with the clock', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'api', 'busy')])] });
  const at = (now: number) => clawdView(view, undefined, now);
  assert.equal(at(0).clawd?.mood, 'working');
  assert.equal(at(0).background, COLORS.rest);
  assert.deepEqual(
    Array.from({ length: CLAWD_FRAMES + 1 }, (_, i) => at(i * FRAME_MS).clawd?.frame),
    [...Array.from({ length: CLAWD_FRAMES }, (_, i) => i), 0],
  );
});

test("Clawd calls when a pane waits, even beside busy ones, on the most urgent state's colour", () => {
  const v = clawdView(ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'a', 'busy'), pane('dev-box', 'shop', 'b', 'done'), pane('dev-box', 'shop', 'c', 'attention')])] }), undefined, 0);
  assert.equal(v.clawd?.mood, 'calling');
  assert.equal(v.background, COLORS.attention);
});

test('Clawd sleeps when no Claude does anything, and draws no text without a title', () => {
  const v = clawdView(ok(), undefined, 0);
  assert.equal(v.clawd?.mood, 'sleeping');
  assert.deepEqual(v.lines, []);
});

test("Clawd draws the owner's title under itself", () => {
  assert.equal(keyText(clawdView(ok(), ' Clawd ', 0)), 'Clawd');
});

// The owner's title

test("a machine key's title replaces the machine's name in every state that names it", () => {
  const up = ok({ machines: [machine('dev-box', [], { load: { cpu: 37, mem: 75 } })] });
  assert.deepEqual(
    machineView(up, { host: 'dev-box' }, 'Server').lines.map((l) => l.text),
    ['Server', 'CPU 37 %', 'Mem 75 %'],
  );
  const down = machineView(ok({ machines: [machine('mac', [], { status: 'error' })] }), { host: 'mac' }, 'Laptop');
  assert.equal(down.background, COLORS.down);
  assert.equal(keyText(down), 'Laptop Sin conexión');
  assert.equal(keyText(machineView(ok({ machines: [machine('mac', [], { status: 'connecting' })] }), { host: 'mac' }, 'Laptop')), 'Laptop Conectando…');
  assert.equal(keyText(machineView(ok(), { host: 'old-box' }, 'Laptop')), 'Laptop Sin máquina');
});

test("a tasks key's title replaces «Tareas»", () => {
  assert.equal(keyText(tasksView(ok({ tasks: { inbox: 3, doing: 2 } }), 'Cola')), 'Cola Inbox 3 Doing 2');
});

test("a single account's title replaces its alias", () => {
  assert.equal(keyText(limitsView(limitsStatus, { account: 'w' }, 'Trabajo')), 'Trabajo 5 h 83 % Sem 41 %');
});

test("the Claude key draws its title above the count, in the key's ink and in place of the state's icon, and the window name below", () => {
  const v = claudeView(ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'api', 'question')])] }), {}, 'Shop');
  assert.deepEqual(
    v.lines.map((l) => l.text),
    ['Shop', '1', 'api'],
  );
  assert.equal(v.lines[0]?.color, COLORS.ink);
  assert.equal(v.background, COLORS.question);
  assert.equal(v.icon, undefined);
  assert.deepEqual(
    claudeView(ok(), {}, 'Shop').lines.map((l) => l.text),
    ['Shop', '0'],
  );
});

test('an empty or blank title leaves the key its own label, and a title is trimmed', () => {
  const up = ok({ machines: [machine('dev-box', [], { load: { cpu: 37, mem: 75 } })], tasks: { inbox: 1, doing: 0 } });
  assert.equal(keyText(machineView(up, { host: 'dev-box' }, '')), 'dev-box CPU 37 % Mem 75 %');
  assert.equal(keyText(tasksView(up, '   ')), 'Tareas Inbox 1 Doing 0');
  assert.equal(keyText(tasksView(up, '  Cola ')), 'Cola Inbox 1 Doing 0');
  assert.equal(keyText(claudeView(up, {}, ' ')), '0');
});

// When the hub cannot be read

test('every key says why it shows no status', () => {
  const views: [PollView, string][] = [
    [{ kind: 'unset' }, 'Configura el hub'],
    [{ kind: 'unauthorized' }, 'Token no válido'],
    [{ kind: 'offline' }, 'Sin conexión'],
    [{ kind: 'connecting' }, 'Conectando…'],
  ];
  for (const [view, text] of views)
    for (const v of [claudeView(view, {}), tasksView(view), limitsView(view, { account: 'w' }), machineView(view, { host: 'dev-box' }), clawdView(view, 'Clawd', 0)]) {
      assert.equal(keyText(v), text);
      assert.equal(v.icon, undefined);
      assert.equal(v.clawd, undefined);
    }
});
