import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, mock, test } from 'node:test';
import { AGENTS } from '../../shared/agents.js';
import type { HubStatus, StatusPane, StatusPaneState } from '../../shared/types.js';
import { AgentAction, LONG_PRESS_MS } from './actions/agent.js';
import { LimitsAction } from './actions/limits.js';
import { MachineAction } from './actions/machine.js';
import { ShortcutAction } from './actions/shortcut.js';
import type { StatusAction } from './actions/status-action.js';
import { TasksAction } from './actions/tasks.js';
import { Hub } from './hub.js';
import { ALL_ACCOUNTS, ROTATE_MS } from './keys.js';

// The actions with a real hub and poller against a loopback stand-in of the hub; only the
// Stream Deck key, the browser and the operating system's opener are fakes.

function pane(id: number, state: StatusPaneState): StatusPane {
  return { host: 'dev-box', hostName: 'dev-box', space: 'shop', spaceNum: 1, window: `@${id}`, windowIndex: id, windowName: `w${id}`, pane: `%${id}`, paneIndex: 0, agent: 'claude', palette: 1, state, link: `#/h/dev-box/w/${id}/p/${id}` };
}

let status: HubStatus;
/** The status requests the stand-in hub has answered. */
let requests = 0;
let server: Server;
let base: string;

before(async () => {
  server = createServer((_req, res) => {
    requests++;
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(status));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => new Promise<void>((resolve) => server.close(() => resolve())));

function withPanes(panes: StatusPane[]): HubStatus {
  return { at: 0, machines: [{ id: 'dev-box', name: 'dev-box', status: 'ok', panes }], counts: { question: 0, attention: 0, done: 0, busy: 0 }, tasks: { inbox: 0, doing: 0 }, accounts: [] };
}

/** A key on the Stream Deck: it records the alerts it shows, the images it is sent and when (the clock's time at each). */
function key(id = 'key-1') {
  const k = {
    id,
    alerts: 0,
    images: [] as string[],
    times: [] as number[],
    isKey: () => true,
    showAlert: async () => void k.alerts++,
    setImage: async (img: string) => {
      k.images.push(img);
      k.times.push(Date.now());
    },
  };
  return k;
}

interface SetUp {
  /** Whether the hub's address and token are set (they are by default). */
  configured?: boolean;
  openIn?: string;
  /** The operating system's opener fails, as with no app for web+twb. */
  systemFails?: boolean;
  /** The key's own settings. */
  settings?: Record<string, string>;
}

async function setUp<A extends StatusAction>(make: (hub: Hub) => A, { configured = true, openIn, systemFails = false, settings = {} }: SetUp = {}) {
  /** What the default browser opened (the SDK's openUrl), and what the operating system was asked to open. */
  const opened: string[] = [];
  const system: string[] = [];
  const openWithSystem = async (url: string) => {
    system.push(url);
    if (systemFails) throw new Error('No application knows how to open the URL');
  };
  const hub = new Hub({ openUrl: async (url) => void opened.push(url), openWithSystem });
  const action = make(hub);
  const k = key();
  const ev = { action: k, payload: { settings } } as never;
  hub.configure({ hubUrl: configured ? base : '', token: 'tok', openIn });
  action.onWillAppear(ev);
  await hub.poller.idle();
  return { hub, action, k, ev, opened, system };
}

async function press(action: StatusAction, ev: never, ms: number) {
  await action.onKeyDown?.(ev);
  mock.timers.tick(ms);
  await action.onKeyUp?.(ev);
  await new Promise((r) => setImmediate(r));
}

test('a short press opens the most urgent pane on the hub', async () => {
  status = withPanes([pane(12, 'question'), pane(4, 'done')]);
  const { action, ev, opened, hub } = await setUp((h) => new AgentAction(h));
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    await press(action, ev, 100);
    assert.deepEqual(opened, [`${base}/#/h/dev-box/w/12/p/12`]);
  } finally {
    mock.timers.reset();
    action.onWillDisappear(ev);
    await hub.poller.idle();
  }
});

test('with nothing waiting a press opens nothing and shows the alert', async () => {
  status = withPanes([pane(3, 'busy')]);
  const { action, ev, opened, k } = await setUp((h) => new AgentAction(h));
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    await press(action, ev, 100);
    await press(action, ev, LONG_PRESS_MS);
    assert.deepEqual(opened, []);
    assert.equal(k.alerts, 2);
  } finally {
    mock.timers.reset();
    action.onWillDisappear(ev);
  }
});

test('a short press and three long ones open A, B, C and A again', async () => {
  status = withPanes([pane(1, 'question'), pane(2, 'attention'), pane(3, 'done')]);
  const { action, ev, opened } = await setUp((h) => new AgentAction(h));
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    await press(action, ev, LONG_PRESS_MS - 1);
    for (let i = 0; i < 3; i++) await press(action, ev, LONG_PRESS_MS);
    assert.deepEqual(
      opened.map((u) => u.slice(u.lastIndexOf('/') + 1)),
      ['1', '2', '3', '1'],
    );
  } finally {
    mock.timers.reset();
    action.onWillDisappear(ev);
  }
});

test('the key shows the status as soon as it is on screen', async () => {
  status = withPanes([pane(1, 'question')]);
  const { action, ev, k } = await setUp((h) => new AgentAction(h));
  action.onWillDisappear(ev);
  assert.ok(decodeURIComponent(k.images.at(-1) ?? '').includes('>w1<'));
});

test("an agent key at rest sleeps as the mascot its settings name: Antigravity's when chosen, Clawd's when saved before the setting existed", async () => {
  status = withPanes([]);
  for (const [settings, agent] of [[{ mascot: 'agy' }, 'agy'], [{}, 'claude']] as const) {
    const { action, ev, k } = await setUp((h) => new AgentAction(h), { settings });
    action.onWillDisappear(ev);
    const image = decodeURIComponent(k.images.at(-1) ?? '');
    assert.ok(image.includes(`data-mascot="${agent}" data-state="idle"`), `${agent}: ${image.slice(0, 400)}`);
  }
});

test('the settings of an agent key offer the mascot of every agent the panel knows, under its name', () => {
  const page = readFileSync(new URL('../static/dev.twb.status.sdPlugin/ui/agent.html', import.meta.url), 'utf8');
  const select = /<sdpi-select setting="mascot"[^>]*>(.*?)<\/sdpi-select>/s.exec(page)?.[1] ?? '';
  const options = [...select.matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)].map(([, id, label]) => ({ id: id!, label: label! }));
  assert.deepEqual(options.map((o) => o.id), AGENTS.map((a) => a.id));
  for (const [i, { name }] of AGENTS.entries()) assert.ok(options[i]!.label.includes(name), `${name}: ${options[i]!.label}`);
});

test("an agent key shows the agent of the pane the hub reports, Clawd's when an older hub names none", async () => {
  const antigravity = { ...pane(1, 'question'), agent: 'agy' as const };
  const { agent: _agent, ...older } = pane(2, 'question');
  for (const [panes, agent] of [[[antigravity], 'agy'], [[older as StatusPane], 'claude']] as const) {
    status = withPanes([...panes]);
    const { action, ev, k } = await setUp((h) => new AgentAction(h), { settings: { mascot: 'agy' } });
    action.onWillDisappear(ev);
    assert.ok(decodeURIComponent(k.images.at(-1) ?? '').includes(`data-mascot="${agent}" data-state="question"`), agent);
  }
});

test('the tasks key opens the board, and shows the alert while the hub is not set', async () => {
  status = withPanes([]);
  const set = await setUp((h) => new TasksAction(h));
  const unset = await setUp((h) => new TasksAction(h), { configured: false });
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    await press(set.action, set.ev, 0);
    assert.deepEqual(set.opened, [`${base}/#/tasks`]);
    await press(unset.action, unset.ev, 0);
    assert.deepEqual(unset.opened, []);
    assert.equal(unset.k.alerts, 1);
  } finally {
    mock.timers.reset();
    set.action.onWillDisappear(set.ev);
    unset.action.onWillDisappear(unset.ev);
  }
});

/** The title event the Stream Deck app sends when the owner edits a key's title or «Mostrar título». */
const titleEvent = (k: ReturnType<typeof key>, title: string, showTitle: boolean) => ({ action: k, payload: { title, settings: {}, titleParameters: { showTitle } } }) as never;
const drawnText = (k: ReturnType<typeof key>) => decodeURIComponent(k.images.at(-1) ?? '');

test("a shown title takes the key's label away, and the key never draws the title itself", async () => {
  status = withPanes([]);
  const { action, ev, k } = await setUp((h) => new TasksAction(h));
  try {
    assert.ok(drawnText(k).includes('>Agentes<'));
    action.onTitleParametersDidChange(titleEvent(k, 'Cola', true));
    assert.ok(!drawnText(k).includes('>Agentes<'));
    assert.ok(!drawnText(k).includes('Cola'));
    assert.ok(drawnText(k).includes('>En cola 0<'));
  } finally {
    action.onWillDisappear(ev);
  }
});

test('the label comes back with «Mostrar título» off or a blank title', async () => {
  status = withPanes([]);
  const { action, ev, k } = await setUp((h) => new TasksAction(h));
  try {
    action.onTitleParametersDidChange(titleEvent(k, 'Cola', true));
    action.onTitleParametersDidChange(titleEvent(k, 'Cola', false));
    assert.ok(drawnText(k).includes('>Agentes<'));
    action.onTitleParametersDidChange(titleEvent(k, 'Cola', true));
    action.onTitleParametersDidChange(titleEvent(k, '  ', true));
    assert.ok(drawnText(k).includes('>Agentes<'));
  } finally {
    action.onWillDisappear(ev);
  }
});

test('with «Abrir en» set to the installed app, a press opens the web+twb link of the place', async () => {
  status = withPanes([pane(12, 'question')]);
  const { action, ev, opened, system } = await setUp((h) => new AgentAction(h), { openIn: 'app' });
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    await press(action, ev, 100);
    assert.deepEqual(system, ['web+twb://panel/#/h/dev-box/w/12/p/12']);
    assert.deepEqual(opened, []);
  } finally {
    mock.timers.reset();
    action.onWillDisappear(ev);
  }
});

test('changing «Abrir en» alone keeps the keys showing the status', async () => {
  status = withPanes([]);
  const { hub, action, ev, opened, system } = await setUp((h) => new TasksAction(h));
  try {
    hub.configure({ hubUrl: base, token: 'tok', openIn: 'app' });
    assert.equal(hub.view.kind, 'ok');
    await action.onKeyDown(ev);
    assert.deepEqual(system, ['web+twb://panel/#/tasks']);
    assert.deepEqual(opened, []);
  } finally {
    action.onWillDisappear(ev);
  }
});

test('with «App instalada» and no app for the link, a press shows the alert', async () => {
  status = withPanes([]);
  const { action, ev, opened, system, k } = await setUp((h) => new TasksAction(h), { openIn: 'app', systemFails: true });
  try {
    await action.onKeyDown(ev);
    assert.deepEqual(system, ['web+twb://panel/#/tasks']);
    assert.deepEqual(opened, []);
    assert.equal(k.alerts, 1);
  } finally {
    action.onWillDisappear(ev);
  }
});

test('an unknown «Abrir en» opens the hub in the browser', async () => {
  status = withPanes([]);
  const { action, ev, opened, system } = await setUp((h) => new TasksAction(h), { openIn: 'elsewhere' });
  try {
    await action.onKeyDown(ev);
    assert.deepEqual(opened, [`${base}/#/tasks`]);
    assert.deepEqual(system, []);
  } finally {
    action.onWillDisappear(ev);
  }
});

/** Lets `ms` pass in steps of 1 ms, each request answered before the next step: a single tick moves the mocked clock to its end before the timers run. */
async function pass(hub: Hub, ms: number) {
  for (let t = 0; t < ms; t++) {
    mock.timers.tick(1);
    await hub.poller.idle();
  }
}

/**
 * The timeouts the actions set and that neither fired nor were cleared yet, once `mock.timers` is
 * enabled (the mocked clock has no way to say); `stop()` puts the clock's own functions back.
 * The ones `fetch` sets for itself are not the actions' and are left out.
 */
function watchTimeouts() {
  const pending = new Set<unknown>();
  const set = globalThis.setTimeout;
  const clear = globalThis.clearTimeout;
  globalThis.setTimeout = ((fn: (...a: unknown[]) => void, ms?: number, ...args: unknown[]) => {
    if (!/[\\/]src[\\/]actions[\\/]/.test(new Error().stack ?? '')) return set(fn, ms, ...args);
    const t = set(() => {
      pending.delete(t);
      fn();
    }, ms);
    pending.add(t);
    return t;
  }) as never;
  globalThis.clearTimeout = ((t: never) => {
    pending.delete(t);
    clear(t);
  }) as never;
  return {
    pending,
    stop() {
      globalThis.setTimeout = set;
      globalThis.clearTimeout = clear;
    },
  };
}

/** How late a timer may fire after the moment its frame changes (the margin the action adds, and a step of `pass`). */
const LATE_MS = 10;

/** The times a key was sent an image from the time `from` on, and the images. */
const sentSince = (k: ReturnType<typeof key>, from: number) => ({ times: k.times.filter((_, i) => i >= from), images: k.images.slice(from) });

test('an agent key at work changes its image at the start of each 160 ms frame, in order, none skipped or repeated', async () => {
  status = withPanes([pane(1, 'busy')]);
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 0 });
  const { hub, action, ev, k } = await setUp((h) => new AgentAction(h));
  try {
    const first = k.images.length - 1;
    await pass(hub, 160 * 12 + LATE_MS);
    const { times, images } = sentSince(k, first);
    assert.equal(times.length, 13, 'one image per frame, the first included');
    times.forEach((t, i) => {
      assert.ok(t >= 160 * i && t - 160 * i < LATE_MS, `image ${i} was sent at ${t} ms`);
    });
    for (let i = 1; i < times.length; i++) assert.ok(Math.abs(times[i]! - times[i - 1]! - 160) < LATE_MS, `frame ${i} lasted ${times[i]! - times[i - 1]!} ms`);
    // Four different frames, over and over.
    assert.equal(new Set(images.slice(0, 4)).size, 4);
    images.forEach((img, i) => assert.equal(img, images[i % 4]));
  } finally {
    action.onWillDisappear(ev);
    mock.timers.reset();
  }
});

test('a sleeping agent key changes its frame every second, a calling one every 120 ms', async () => {
  for (const [panes, frame] of [[[], 1_000], [[pane(1, 'attention')], 120]] as const) {
    status = withPanes([...panes]);
    mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 0 });
    const { hub, action, ev, k } = await setUp((h) => new AgentAction(h));
    try {
      const first = k.images.length - 1;
      await pass(hub, frame * 5 + LATE_MS);
      const { times } = sentSince(k, first);
      assert.equal(times.length, 6, `${frame} ms frames`);
      for (let i = 1; i < times.length; i++) assert.ok(Math.abs(times[i]! - times[i - 1]! - frame) < LATE_MS, `${frame} ms frame lasted ${times[i]! - times[i - 1]!} ms`);
    } finally {
      action.onWillDisappear(ev);
      mock.timers.reset();
    }
  }
});

test('two agent keys in different poses each change at their own frames, and a key is sent an image only when it changes', async () => {
  status = withPanes([{ ...pane(1, 'question'), space: 'a' }, { ...pane(2, 'busy'), space: 'b' }]);
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 0 });
  const { hub, action, ev, k: question } = await setUp((h) => new AgentAction(h), { settings: { space: 'a' } });
  const busy = key('key-2');
  const busyEv = { action: busy, payload: { settings: { space: 'b' } } } as never;
  action.onWillAppear(busyEv);
  try {
    const [q0, b0] = [question.images.length - 1, busy.images.length - 1];
    // 1440 ms: eight frames of 180 ms for the question, nine of 160 ms for the work.
    await pass(hub, 1_440 + LATE_MS);
    for (const [k, from, frame, changes] of [[question, q0, 180, 8], [busy, b0, 160, 9]] as const) {
      const { times, images } = sentSince(k, from);
      assert.equal(times.length, changes + 1, `${frame} ms frames`);
      times.forEach((t, i) => assert.ok(t >= frame * i && t - frame * i < LATE_MS, `${frame} ms frame ${i} was sent at ${t} ms`));
      for (let i = 1; i < images.length; i++) assert.notEqual(images[i], images[i - 1]);
    }
  } finally {
    action.onWillDisappear(ev);
    action.onWillDisappear(busyEv);
    mock.timers.reset();
  }
});

test('an agent key asks the hub nothing more than the poll, and once the last key leaves nothing is drawn nor kept running', async () => {
  status = withPanes([pane(1, 'busy')]);
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 0 });
  const { pending, stop } = watchTimeouts();
  const { hub, action, ev, k } = await setUp((h) => new AgentAction(h));
  try {
    const asked = requests;
    await pass(hub, 4_000);
    assert.equal(pending.size, 1, 'one timeout while the key is on screen');
    assert.ok(requests - asked <= 5, `${requests - asked} requests in four seconds`);
    action.onWillDisappear(ev);
    // Checked before any time passes: a timer left behind would fire once on the empty key set and die.
    assert.equal(pending.size, 0, 'no timeout left as the last key leaves');
    const left = k.images.length;
    const askedAfter = requests;
    // A timer left running would fire on the mocked clock and bring the next frame's image.
    await pass(hub, 4_000);
    assert.equal(k.images.length, left);
    assert.equal(requests, askedAfter);
    assert.equal(pending.size, 0, 'no timeout left');
  } finally {
    action.onWillDisappear(ev);
    stop();
    mock.timers.reset();
  }
});

function withAccounts(): HubStatus {
  return { ...withPanes([]), accounts: [{ id: 'w', alias: 'work', agent: 'claude' }, { id: 'p', alias: 'personal', agent: 'claude' }] };
}

test('a press on a «Todas» key shows the next account at once, opens nothing, and the turn goes on 5 seconds later', async () => {
  status = withAccounts();
  mock.timers.enable({ apis: ['Date'], now: 0 });
  const settings = { account: ALL_ACCOUNTS };
  const { action, ev, k, opened, system } = await setUp((h) => new LimitsAction(h), { settings });
  try {
    assert.ok(drawnText(k).includes('>work<'));
    mock.timers.tick(2_000);
    await action.onKeyDown(ev);
    assert.ok(drawnText(k).includes('>personal<'));
    assert.deepEqual([opened, system, k.alerts], [[], [], 0]);
    // The key is redrawn at each answer; a settings event redraws it here without waiting for one.
    mock.timers.tick(ROTATE_MS - 1);
    action.onDidReceiveSettings({ action: k, payload: { settings } } as never);
    assert.ok(drawnText(k).includes('>personal<'));
    mock.timers.tick(1);
    action.onDidReceiveSettings({ action: k, payload: { settings } } as never);
    assert.ok(drawnText(k).includes('>work<'));
  } finally {
    action.onWillDisappear(ev);
    mock.timers.reset();
  }
});

test('a press on a «Todas» key with no account shows the alert, and one on a single account opens the panel', async () => {
  status = withPanes([]);
  const all = await setUp((h) => new LimitsAction(h), { settings: { account: ALL_ACCOUNTS } });
  status = withAccounts();
  const one = await setUp((h) => new LimitsAction(h), { settings: { account: 'w' } });
  try {
    await all.action.onKeyDown(all.ev);
    assert.equal(all.k.alerts, 1);
    assert.deepEqual(all.opened, []);
    await one.action.onKeyDown(one.ev);
    assert.deepEqual(one.opened, [`${base}/#/`]);
  } finally {
    all.action.onWillDisappear(all.ev);
    one.action.onWillDisappear(one.ev);
  }
});

test("a press on a machine key opens its first window, and the panel when the hub gives none", async () => {
  status = { ...withPanes([]), machines: [{ id: 'dev-box', name: 'dev-box', status: 'ok', panes: [], link: '#/h/dev-box/w/1' }, { id: 'mac', name: 'mac', status: 'error', panes: [] }] };
  const up = await setUp((h) => new MachineAction(h), { settings: { host: 'dev-box' } });
  const down = await setUp((h) => new MachineAction(h), { settings: { host: 'mac' } });
  try {
    await up.action.onKeyDown(up.ev);
    assert.deepEqual(up.opened, [`${base}/#/h/dev-box/w/1`]);
    await down.action.onKeyDown(down.ev);
    assert.deepEqual(down.opened, [`${base}/#/`]);
  } finally {
    up.action.onWillDisappear(up.ev);
    down.action.onWillDisappear(down.ev);
  }
});

test("a press on a shortcut key opens its folder's link, and shows the alert while its machine is down or the folder is gone", async () => {
  const folders = [{ name: 'shop', path: '~/shop' }];
  status = { ...withPanes([]), machines: [{ id: 'dev-box', name: 'dev-box', status: 'ok', panes: [], folders }, { id: 'mac', name: 'mac', status: 'error', panes: [], folders }] };
  const up = await setUp((h) => new ShortcutAction(h), { settings: { host: 'dev-box', folder: '~/shop' } });
  const down = await setUp((h) => new ShortcutAction(h), { settings: { host: 'mac', folder: '~/shop' } });
  const gone = await setUp((h) => new ShortcutAction(h), { settings: { host: 'dev-box', folder: '~/old' } });
  try {
    await up.action.onKeyDown(up.ev);
    assert.deepEqual(up.opened, [`${base}/#/h/dev-box/open?folder=~%2Fshop`]);
    for (const k of [down, gone]) {
      await k.action.onKeyDown(k.ev);
      assert.deepEqual(k.opened, []);
      assert.equal(k.k.alerts, 1);
    }
  } finally {
    for (const k of [up, down, gone]) k.action.onWillDisappear(k.ev);
  }
});

test('a key keeps leaving out its label after leaving the screen and coming back', async () => {
  status = withPanes([]);
  const { hub, action, ev, k } = await setUp((h) => new TasksAction(h));
  try {
    action.onTitleParametersDidChange(titleEvent(k, 'Cola', true));
    action.onWillDisappear(ev);
    action.onWillAppear(ev);
    await hub.poller.idle();
    assert.ok(drawnText(k).includes('>En cola 0<'));
    assert.ok(!drawnText(k).includes('>Agentes<'));
  } finally {
    action.onWillDisappear(ev);
  }
});

test('a key whose drawing throws is reported, and the other keys still redraw', async () => {
  status = withPanes([pane(1, 'question')]);
  const errors: unknown[] = [];
  const hub = new Hub({ openUrl: async () => {}, onError: (err) => void errors.push(err) });
  hub.onChange(() => {
    throw new Error('boom');
  });
  const action = new AgentAction(hub);
  const k = key();
  const ev = { action: k, payload: { settings: {} } } as never;
  hub.configure({ hubUrl: base, token: 'tok' });
  action.onWillAppear(ev);
  await hub.poller.idle();
  action.onWillDisappear(ev);
  assert.ok(errors.length > 0 && errors.every((e) => (e as Error).message === 'boom'));
  assert.ok(decodeURIComponent(k.images.at(-1) ?? '').includes('>w1<'));
});

test('a key placed as «Límites de Claude» keeps its UUID and settings, and the action is now named «Límites de las cuentas»', async () => {
  const manifest = JSON.parse(readFileSync(new URL('../static/dev.twb.status.sdPlugin/manifest.json', import.meta.url), 'utf8')) as { Actions: { UUID: string; Name: string }[] };
  assert.equal(manifest.Actions.find((a) => a.UUID === 'dev.twb.status.limits')?.Name, 'Límites de las cuentas');
  assert.equal(new LimitsAction(new Hub({ openUrl: async () => {} })).manifestId, 'dev.twb.status.limits');
  // The settings of a key placed before the rename (an account chosen) still decide what it shows.
  status = { ...withPanes([]), accounts: [{ id: 'agy:0123456789abcdef', alias: 'personal', agent: 'agy', fiveHour: { pct: 91, resetsAt: 1 }, sevenDay: { pct: 40, resetsAt: 2 } }] };
  const { action, ev, k } = await setUp((h) => new LimitsAction(h), { settings: { account: 'agy:0123456789abcdef' } });
  try {
    const drawn = drawnText(k);
    assert.ok(drawn.includes('>personal<') && drawn.includes('5 h 91 %') && drawn.includes('Sem 40 %'));
  } finally {
    action.onWillDisappear(ev);
  }
});

test("each action's id is a UUID of the manifest, and the agent key keeps the id of «Agente esperando»", () => {
  const manifest = JSON.parse(readFileSync(new URL('../static/dev.twb.status.sdPlugin/manifest.json', import.meta.url), 'utf8')) as { Actions: { UUID: string }[] };
  const hub = new Hub({ openUrl: async () => {} });
  const ids = [new AgentAction(hub), new TasksAction(hub), new LimitsAction(hub), new MachineAction(hub), new ShortcutAction(hub)].map((a) => a.manifestId);
  assert.equal(new AgentAction(hub).manifestId, 'dev.twb.status.claude');
  assert.deepEqual([...ids].sort(), manifest.Actions.map((a) => a.UUID).sort());
});
