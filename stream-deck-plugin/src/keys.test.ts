import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AgentId } from '../../shared/agents.js';
import type { HubStatus, StatusMachine, StatusPane, StatusPaneState } from '../../shared/types.js';
import type { PluginMachine, PluginStatus, PollView } from './poll.js';
import { MASCOT_FRAMES, MASCOT_STATES, MASCOTS, mascotPose, type MascotState } from '../../shared/mascots.js';
import { ALL_ACCOUNTS, agentView, COLORS, keyText, limitsView, machineView, nextRotation, shortcutLink, shortcutView, ROTATE_MS, rotationTurn, START_ROTATION, tasksView, titleShown, waitingPanes, type KeyView } from './keys.js';


let seq = 0;
function pane(host: string, space: string, windowName: string, state: StatusPaneState, agent: AgentId = 'claude'): StatusPane {
  seq++;
  return { host, hostName: host, space, spaceNum: 1, window: `@${seq}`, windowIndex: seq, windowName, pane: `%${seq}`, paneIndex: 0, agent, palette: 1, state, link: `#/h/${host}/w/${seq}/p/${seq}` };
}

function machine(id: string, panes: StatusPane[], over: Partial<StatusMachine> = {}): StatusMachine {
  return { id, name: id, status: 'ok', panes, ...over };
}

function ok(over: Partial<Omit<PluginStatus, 'machines'>> & { machines?: PluginMachine[] } = {}): PollView & { kind: 'ok' } {
  return { kind: 'ok', status: { at: 0, machines: [], counts: { question: 0, attention: 0, done: 0, busy: 0 }, tasks: { inbox: 0, doing: 0 }, accounts: [], ...over } };
}

const lineColor = (v: KeyView, text: string) => v.lines.find((l) => l.text.includes(text))?.color;

// Agente esperando

test('the agent key shows the most urgent waiting pane in its pose over that state colour, the count as a badge and its window name', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'web', 'done'), pane('dev-box', 'shop', 'tests', 'done')]), machine('mac', [pane('mac', 'blog', 'api', 'question')])] });
  const v = agentView(view, {}, 0);
  assert.equal(v.background, COLORS.question);
  assert.deepEqual(v.mascot, { agent: 'claude', state: 'question', frame: 0, palette: 1 });
  assert.equal(v.badge, '3');
  assert.equal(keyText(v), 'api');
  assert.equal(v.lines[0]?.color, COLORS.ink);
});

test("the mascot is the agent's of the most urgent pane, not of the others", () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'web', 'attention', 'agy'), pane('dev-box', 'shop', 'tests', 'done', 'claude')])] });
  const v = agentView(view, {}, 0);
  assert.equal(v.background, COLORS.attention);
  assert.deepEqual(v.mascot, { agent: 'agy', state: 'attention', frame: 0, palette: 1 });
  assert.equal(v.badge, '2');
  assert.equal(keyText(v), 'web');
});

test('panes at work do not count: the first busy pane agent works on the rest colour, with no count and no window name', () => {
  const v = agentView(ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'api', 'busy', 'agy'), pane('dev-box', 'shop', 'web', 'busy', 'claude')])] }), {}, 0);
  assert.equal(v.background, COLORS.rest);
  assert.deepEqual(v.mascot, { agent: 'agy', state: 'busy', frame: 0, palette: 1 });
  assert.equal(v.badge, undefined);
  assert.deepEqual(v.lines, []);
});

test("with nothing to do the key's default mascot sleeps, Clawd's unless the key says otherwise", () => {
  const none = ok();
  for (const [settings, agent] of [[{}, 'claude'], [{ mascot: 'claude' }, 'claude'], [{ mascot: 'agy' }, 'agy'], [{ mascot: 'copilot' }, 'copilot']] as const) {
    const v = agentView(none, settings, 0);
    assert.deepEqual(v.mascot, { agent, state: 'idle', frame: 0, palette: 1 });
    assert.equal(v.background, COLORS.rest);
    assert.equal(v.badge, undefined);
    assert.deepEqual(v.lines, []);
  }
});

test('a default mascot the plugin does not know is Clawd', () => {
  assert.equal(agentView(ok(), { mascot: 'gemini' }, 0).mascot?.agent, 'claude');
});

test('the default mascot is for rest only: a busy pane shows its own agent, a waiting one too', () => {
  const busy = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'a', 'busy', 'claude')])] });
  assert.equal(agentView(busy, { mascot: 'agy' }, 0).mascot?.agent, 'claude');
  const waiting = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'a', 'done', 'claude')])] });
  assert.equal(agentView(waiting, { mascot: 'agy' }, 0).mascot?.agent, 'claude');
});

test('a pane of a hub that does not name its agent is Claude Code', () => {
  const { agent: _agent, ...old } = pane('dev-box', 'shop', 'api', 'question');
  const v = agentView(ok({ machines: [{ id: 'dev-box', name: 'dev-box', status: 'ok', panes: [old] }] }), { mascot: 'agy' }, 0);
  assert.deepEqual(v.mascot, { agent: 'claude', state: 'question', frame: 0, palette: 1 });
  const { agent: _other, ...oldBusy } = pane('dev-box', 'shop', 'api', 'busy');
  assert.equal(agentView(ok({ machines: [{ id: 'dev-box', name: 'dev-box', status: 'ok', panes: [oldBusy] }] }), { mascot: 'agy' }, 0).mascot?.agent, 'claude');
});

/** A key that shows `state`'s pose of the agent: a pane in that state, or none at all for the sleeping one. */
function keyIn(state: MascotState, agent: AgentId = 'claude'): PollView {
  const panes = state === 'idle' ? [] : [pane('dev-box', 'shop', 'api', state, agent)];
  return ok({ machines: [machine('dev-box', panes)] });
}

/** The frame the key shows at each time of `times`, its sleeping mascot being `mascot`'s. */
const framesAt = (view: PollView, times: number[], mascot: AgentId): (number | undefined)[] => times.map((t) => agentView(view, { mascot }, t).mascot?.frame);

test("the mascot's frame moves with the clock at its pose's tempo, a quarter of it per frame, and loops", () => {
  for (const agent of Object.keys(MASCOTS) as AgentId[])
    for (const state of MASCOT_STATES) {
      const frame = mascotPose(agent, state).tempo / MASCOT_FRAMES;
      // The middle of each frame's turn, over one cycle and back to the first frame.
      const times = Array.from({ length: MASCOT_FRAMES + 1 }, (_, i) => (i + 0.5) * frame);
      assert.deepEqual(framesAt(keyIn(state, agent), times, agent), [...Array.from({ length: MASCOT_FRAMES }, (_, i) => i), 0], `${agent} ${state}`);
    }
});

test("an agent key says when its frame changes next: the next multiple of the pose's frame after now", () => {
  // busy: 160 ms a frame; attention: 120; question: 180; sleeping Clawd: 1000.
  const at = (state: MascotState, now: number) => agentView(keyIn(state), {}, now).nextFrameAt;
  assert.equal(at('busy', 0), 160);
  assert.equal(at('busy', 159), 160);
  assert.equal(at('busy', 170), 320);
  assert.equal(at('attention', 50), 120);
  assert.equal(at('question', 400), 540);
  assert.equal(at('idle', 1_000), 2_000);
});

test('the moment a key says its frame changes is the moment the mascot moves to another frame', () => {
  for (const state of MASCOT_STATES)
    for (const now of [0, 1, 99, 120, 333, 1_234]) {
      const view = keyIn(state);
      const next = agentView(view, {}, now).nextFrameAt!;
      assert.ok(next > now, `${state} at ${now}: ${next}`);
      assert.notEqual(agentView(view, {}, next - 1).mascot?.frame, agentView(view, {}, next).mascot?.frame, `${state} at ${now}`);
    }
});

test('a key with no mascot has no frame to change', () => {
  assert.equal(tasksView(ok()).nextFrameAt, undefined);
  assert.equal(agentView({ kind: 'connecting' } as PollView, {}, 0).nextFrameAt, undefined);
});

test('a calling key passes its four frames in about half a second, a sleeping one in about four', () => {
  /** The first millisecond at which the key shows its last frame. */
  const lastFrameAt = (view: PollView): number => {
    for (let t = 0; t < 10_000; t++) if (agentView(view, {}, t).mascot?.frame === MASCOT_FRAMES - 1) return t;
    return Infinity;
  };
  const calling = lastFrameAt(keyIn('attention'));
  const asleep = lastFrameAt(keyIn('idle'));
  assert.ok(calling > 0 && calling < 500, `a calling key shows its last frame at ${calling} ms`);
  assert.ok(asleep > 2500 && asleep < 4000, `a sleeping key shows its last frame at ${asleep} ms`);
});

test("a pane that waits shows its pose even beside busy ones, on the most urgent state's colour", () => {
  const v = agentView(ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'a', 'busy'), pane('dev-box', 'shop', 'b', 'done'), pane('dev-box', 'shop', 'c', 'attention')])] }), {}, 0);
  assert.equal(v.mascot?.state, 'attention');
  assert.equal(v.background, COLORS.attention);
  assert.equal(v.badge, '2');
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

test("the mascot of a waiting pane is drawn in its space's palette, the one of a pane at work in its own, and a default mascot asleep in palette 1", () => {
  const waiting = { ...pane('dev-box', 'shop', 'web', 'question'), palette: 12 };
  const other = { ...pane('dev-box', 'blog', 'api', 'done'), palette: 5 };
  assert.equal(agentView(ok({ machines: [machine('dev-box', [other, waiting])] }), {}, 0).mascot?.palette, 12);
  const busy = { ...pane('dev-box', 'shop', 'web', 'busy', 'agy'), palette: 3 };
  assert.equal(agentView(ok({ machines: [machine('dev-box', [busy])] }), {}, 0).mascot?.palette, 3);
  assert.equal(agentView(ok(), { mascot: 'agy' }, 0).mascot?.palette, 1);
});

test('a pane of a hub that gives no palette is drawn in palette 1', () => {
  const { palette: _, ...old } = pane('dev-box', 'shop', 'web', 'attention');
  const { palette: __, ...oldBusy } = pane('dev-box', 'shop', 'web', 'busy');
  assert.equal(agentView(ok({ machines: [machine('dev-box', [old] as StatusPane[])] }), {}, 0).mascot?.palette, 1);
  assert.equal(agentView(ok({ machines: [machine('dev-box', [oldBusy] as StatusPane[])] }), {}, 0).mascot?.palette, 1);
});

test('a key filtered by a space counts only the panes of spaces with that name', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'checkout', 'question')]), machine('mac', [pane('mac', 'blog', 'posts', 'attention')])] });
  const v = agentView(view, { space: 'shop' }, 0);
  assert.equal(v.badge, '1');
  assert.equal(keyText(v), 'checkout');
  assert.equal(v.background, COLORS.question);
});

test('the key follows only the busy panes its filter keeps', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'blog', 'posts', 'busy')]), machine('mac', [pane('mac', 'shop', 'cart', 'busy', 'agy')])] });
  assert.deepEqual(agentView(view, { space: 'shop' }, 0).mascot, { agent: 'agy', state: 'busy', frame: 0, palette: 1 });
  assert.equal(agentView(view, { space: 'shop', host: 'dev-box' }, 0).mascot?.state, 'idle');
  assert.equal(agentView(view, { host: 'dev-box' }, 0).mascot?.agent, 'claude');
  assert.equal(agentView(view, { host: 'dev-box' }, 0).mascot?.state, 'busy');
});

test('a key filtered by a machine, or by a machine and a space, counts only those', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'a', 'question'), pane('dev-box', 'blog', 'b', 'done')]), machine('mac', [pane('mac', 'shop', 'c', 'attention')])] });
  assert.equal(agentView(view, { host: 'mac' }, 0).badge, '1');
  assert.equal(keyText(agentView(view, { host: 'mac' }, 0)), 'c');
  assert.equal(keyText(agentView(view, { host: 'dev-box', space: 'blog' }, 0)), 'b');
});

test('a filter whose machine no longer exists leaves the key with nothing waiting', () => {
  const view = ok({ machines: [machine('dev-box', [pane('dev-box', 'shop', 'a', 'question')])] });
  const v = agentView(view, { host: 'gone', mascot: 'agy' }, 0);
  assert.equal(v.badge, undefined);
  assert.deepEqual(v.mascot, { agent: 'agy', state: 'idle', frame: 0, palette: 1 });
});

// Agentes

test('the tasks key shows the queued tasks and those under way', () => {
  assert.equal(keyText(tasksView(ok({ tasks: { inbox: 3, doing: 2 } }))), 'Agentes En cola 3 En marcha 2');
});

// Límites de las cuentas

const limitsStatus = ok({
  accounts: [
    { id: 'w', alias: 'work', agent: 'claude', fiveHour: { pct: 83, resetsAt: 1 }, sevenDay: { pct: 41, resetsAt: 2 } },
    { id: 'p', alias: 'personal', agent: 'claude', sevenDay: { pct: 65, resetsAt: 2 } },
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
  const at = (now: number) => keyText(limitsView(limitsStatus, { account: ALL_ACCOUNTS }, false, rotationTurn(START_ROTATION, now)));
  assert.equal(at(0), 'work 5 h 83 % Sem 41 %');
  assert.equal(at(ROTATE_MS - 1), 'work 5 h 83 % Sem 41 %');
  assert.equal(at(ROTATE_MS), 'personal 5 h — Sem 65 %');
  assert.equal(at(2 * ROTATE_MS), 'work 5 h 83 % Sem 41 %');
});

test('a press moves the turn to the next account at once, which then stays its full time', () => {
  const pressed = nextRotation(START_ROTATION, 3_000);
  assert.equal(rotationTurn(pressed, 3_000), 1);
  assert.equal(rotationTurn(pressed, 3_000 + ROTATE_MS - 1), 1);
  assert.equal(rotationTurn(pressed, 3_000 + ROTATE_MS), 2);
  // After the clock moved the turn on, a press goes one past where the key is.
  assert.equal(rotationTurn(nextRotation(START_ROTATION, ROTATE_MS + 10), ROTATE_MS + 10), 2);
});

test("a Gemini account's key shows its Gemini uses, alone and among the accounts in turn", () => {
  const mixed = ok({
    accounts: [
      { id: 'w', alias: 'work', agent: 'claude', fiveHour: { pct: 10, resetsAt: 1 }, sevenDay: { pct: 20, resetsAt: 2 } },
      { id: 'agy:0123456789abcdef', alias: 'personal', agent: 'agy', fiveHour: { pct: 91, resetsAt: 1 }, sevenDay: { pct: 40, resetsAt: 2 } },
    ],
  });
  const v = limitsView(mixed, { account: 'agy:0123456789abcdef' });
  assert.equal(keyText(v), 'personal 5 h 91 % Sem 40 %');
  assert.equal(lineColor(v, '5 h'), COLORS.high);
  assert.equal(lineColor(v, 'Sem'), COLORS.low);
  assert.equal(keyText(limitsView(mixed, { account: ALL_ACCOUNTS }, false, 1)), 'personal 5 h 91 % Sem 40 %');
  const noBuckets = ok({ accounts: [{ id: 'agy:0123456789abcdef', alias: 'personal', agent: 'agy' }] });
  assert.equal(keyText(limitsView(noBuckets, { account: 'agy:0123456789abcdef' })), 'personal 5 h — Sem —');
});

test("an older hub's accounts, which name no agent, show their uses as before", () => {
  const older: PluginStatus = { ...ok().status, accounts: [{ id: 'w', alias: 'work', fiveHour: { pct: 83, resetsAt: 1 }, sevenDay: { pct: 41, resetsAt: 2 } }] };
  assert.equal(keyText(limitsView({ kind: 'ok', status: older }, { account: 'w' })), 'work 5 h 83 % Sem 41 %');
});

test('«Todas» takes in an account the hub adds while it rotates', () => {
  const one = ok({ accounts: [{ id: 'w', alias: 'work', agent: 'claude' }] });
  assert.equal(keyText(limitsView(one, { account: ALL_ACCOUNTS }, false, 1)), 'work 5 h — Sem —');
  const two = ok({ accounts: [{ id: 'w', alias: 'work', agent: 'claude' }, { id: 'p', alias: 'personal', agent: 'claude' }] });
  assert.equal(keyText(limitsView(two, { account: ALL_ACCOUNTS }, false, 1)), 'personal 5 h — Sem —');
});

test('«Todas» keeps the alias under a shown title, says when there is no account, and an older hub shows dashes', () => {
  assert.equal(keyText(limitsView(limitsStatus, { account: ALL_ACCOUNTS }, true, 0)), 'work 5 h 83 % Sem 41 %');
  assert.equal(keyText(limitsView(ok({ accounts: [] }), { account: ALL_ACCOUNTS }, false, 0)), 'Sin cuentas');
  const older = ok();
  Reflect.deleteProperty(older.status, 'accounts');
  assert.equal(keyText(limitsView(older, { account: ALL_ACCOUNTS }, false, 0)), 'Límites 5 h — Sem —');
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

// The owner's title

test('a title is shown when it is not blank and «Mostrar título» is on', () => {
  assert.equal(titleShown('Server', true), true);
  assert.equal(titleShown('  Server ', true), true);
  assert.equal(titleShown('Server', false), false);
  assert.equal(titleShown('', true), false);
  assert.equal(titleShown('   ', true), false);
});

test("a machine key with a shown title leaves out the machine's name in every state that names it, and keeps its values", () => {
  const up = ok({ machines: [machine('dev-box', [], { load: { cpu: 37, mem: 75 } })] });
  assert.deepEqual(
    machineView(up, { host: 'dev-box' }, true).lines.map((l) => l.text),
    ['CPU 37 %', 'Mem 75 %'],
  );
  const down = machineView(ok({ machines: [machine('mac', [], { status: 'error' })] }), { host: 'mac' }, true);
  assert.equal(down.background, COLORS.down);
  assert.equal(keyText(down), 'Sin conexión');
  assert.equal(keyText(machineView(ok({ machines: [machine('mac', [], { status: 'connecting' })] }), { host: 'mac' }, true)), 'Conectando…');
  assert.equal(keyText(machineView(ok(), { host: 'old-box' }, true)), 'Sin máquina');
});

test('a tasks key with a shown title leaves out «Agentes», and a single account its alias', () => {
  assert.equal(keyText(tasksView(ok({ tasks: { inbox: 3, doing: 2 } }), true)), 'En cola 3 En marcha 2');
  assert.equal(keyText(limitsView(limitsStatus, { account: 'w' }, true)), '5 h 83 % Sem 41 %');
});

test('without a shown title every key keeps its own label', () => {
  const up = ok({ machines: [machine('dev-box', [], { load: { cpu: 37, mem: 75 } })], tasks: { inbox: 1, doing: 0 } });
  assert.equal(keyText(machineView(up, { host: 'dev-box' }, false)), 'dev-box CPU 37 % Mem 75 %');
  assert.equal(keyText(tasksView(up, false)), 'Agentes En cola 1 En marcha 0');
  assert.equal(keyText(limitsView(limitsStatus, { account: 'w' }, false)), 'work 5 h 83 % Sem 41 %');
});

// Atajo

const FOLDERS = [{ name: 'shop', path: '~/shop' }, { name: 'work', path: '~/work', subfolders: true as const }];
const withFolders = (over: Partial<StatusMachine> = {}) => ok({ machines: [machine('dev-box', [], { name: 'Dev box', folders: FOLDERS, ...over })] });

test("a shortcut key shows its folder's name and its machine's below", () => {
  const v = shortcutView(withFolders(), { host: 'dev-box', folder: '~/shop' });
  assert.equal(keyText(v), 'shop Dev box');
  assert.equal(v.background, COLORS.rest);
  assert.equal(shortcutLink(withFolders(), { host: 'dev-box', folder: '~/shop' }), '#/h/dev-box/open?folder=~%2Fshop');
});

test('a shortcut to a folder with subfolders shows and opens the subfolder, and asks for one while none is set', () => {
  assert.equal(keyText(shortcutView(withFolders(), { host: 'dev-box', folder: '~/work/*', sub: 'api' })), 'api Dev box');
  assert.equal(shortcutLink(withFolders(), { host: 'dev-box', folder: '~/work/*', sub: 'api' }), '#/h/dev-box/open?folder=~%2Fwork&sub=api');
  assert.equal(keyText(shortcutView(withFolders(), { host: 'dev-box', folder: '~/work/*' })), 'work Escribe la subcarpeta');
  assert.equal(shortcutLink(withFolders(), { host: 'dev-box', folder: '~/work/*' }), null);
});

test('a subfolder set on a folder without subfolders is ignored', () => {
  assert.equal(keyText(shortcutView(withFolders(), { host: 'dev-box', folder: '~/shop', sub: 'api' })), 'shop Dev box');
  assert.equal(shortcutLink(withFolders(), { host: 'dev-box', folder: '~/shop', sub: 'api' }), '#/h/dev-box/open?folder=~%2Fshop');
});

test('a shortcut whose machine went down turns red and opens nothing, and one connecting says so', () => {
  const down = withFolders({ status: 'error' });
  const v = shortcutView(down, { host: 'dev-box', folder: '~/shop' });
  assert.equal(v.background, COLORS.down);
  assert.equal(keyText(v), 'shop Sin conexión');
  assert.equal(shortcutLink(down, { host: 'dev-box', folder: '~/shop' }), null);
  const connecting = withFolders({ status: 'connecting' });
  assert.equal(keyText(shortcutView(connecting, { host: 'dev-box', folder: '~/shop' })), 'shop Conectando…');
  assert.equal(shortcutLink(connecting, { host: 'dev-box', folder: '~/shop' }), null);
});

test('a shortcut asks for its machine and its folder, and says when the hub no longer has either', () => {
  assert.equal(keyText(shortcutView(withFolders(), {})), 'Elige una máquina');
  assert.equal(keyText(shortcutView(withFolders(), { host: 'dev-box' })), 'Elige una carpeta');
  assert.equal(keyText(shortcutView(withFolders(), { host: 'old-box', folder: '~/shop' })), 'shop Sin máquina');
  assert.equal(keyText(shortcutView(withFolders(), { host: 'dev-box', folder: '~/old' })), 'old Sin carpeta');
  assert.equal(shortcutLink(withFolders(), { host: 'old-box', folder: '~/shop' }), null);
  assert.equal(shortcutLink(withFolders(), { host: 'dev-box', folder: '~/old' }), null);
});

test('a hub that gives no folders leaves the shortcut without its folder', () => {
  const older = withFolders({ folders: undefined });
  assert.equal(keyText(shortcutView(older, { host: 'dev-box', folder: '~/shop' })), 'shop Sin carpeta');
  assert.equal(shortcutLink(older, { host: 'dev-box', folder: '~/shop' }), null);
});

test("a shortcut key with a shown title leaves out its folder's name and keeps its machine's", () => {
  assert.equal(keyText(shortcutView(withFolders(), { host: 'dev-box', folder: '~/shop' }, true)), 'Dev box');
  assert.equal(keyText(shortcutView(withFolders({ status: 'error' }), { host: 'dev-box', folder: '~/shop' }, true)), 'Sin conexión');
});

test('a path added on its own and with subfolders: each key shows and opens its own entry', () => {
  const twice = withFolders({ folders: [{ name: 'work', path: '~/work' }, { name: 'work', path: '~/work', subfolders: true }] });
  assert.equal(keyText(shortcutView(twice, { host: 'dev-box', folder: '~/work/*', sub: 'api' })), 'api Dev box');
  assert.equal(shortcutLink(twice, { host: 'dev-box', folder: '~/work/*', sub: 'api' }), '#/h/dev-box/open?folder=~%2Fwork&sub=api');
  assert.equal(keyText(shortcutView(twice, { host: 'dev-box', folder: '~/work' })), 'work Dev box');
  assert.equal(shortcutLink(twice, { host: 'dev-box', folder: '~/work', sub: 'api' }), '#/h/dev-box/open?folder=~%2Fwork');
});

test('a subfolder name the panel would refuse opens nothing', () => {
  for (const sub of ['api/v2', '.git']) {
    assert.equal(keyText(shortcutView(withFolders(), { host: 'dev-box', folder: '~/work/*', sub })), 'work Subcarpeta no válida', sub);
    assert.equal(shortcutLink(withFolders(), { host: 'dev-box', folder: '~/work/*', sub }), null, sub);
  }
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
    for (const v of [agentView(view, {}, 0), tasksView(view), limitsView(view, { account: 'w' }), machineView(view, { host: 'dev-box' })]) {
      assert.equal(keyText(v), text);
      assert.equal(v.badge, undefined);
      assert.equal(v.mascot, undefined);
    }
});
