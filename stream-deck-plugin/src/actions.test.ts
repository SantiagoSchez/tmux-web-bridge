import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, mock, test } from 'node:test';
import type { HubStatus, StatusPane, StatusPaneState } from '../../shared/types.js';
import { ClaudeAction, LONG_PRESS_MS } from './actions/claude.js';
import { ClawdAction } from './actions/clawd.js';
import type { StatusAction } from './actions/status-action.js';
import { TasksAction } from './actions/tasks.js';
import { Hub } from './hub.js';
import { FRAME_MS } from './keys.js';

// The actions with a real hub and poller against a loopback stand-in of the hub; only the
// Stream Deck key, the browser and the operating system's opener are fakes.

function pane(id: number, state: StatusPaneState): StatusPane {
  return { host: 'dev-box', hostName: 'dev-box', space: 'shop', spaceNum: 1, window: `@${id}`, windowIndex: id, windowName: `w${id}`, pane: `%${id}`, paneIndex: 0, state, link: `#/h/dev-box/w/${id}/p/${id}` };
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

/** A key on the Stream Deck: it records the alerts it shows. */
function key(id = 'key-1') {
  const k = { id, alerts: 0, images: [] as string[], isKey: () => true, showAlert: async () => void k.alerts++, setImage: async (img: string) => void k.images.push(img) };
  return k;
}

async function setUp<A extends StatusAction>(make: (hub: Hub) => A, configured = true, openIn?: string, systemFails = false) {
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
  const ev = { action: k, payload: { settings: {} } } as never;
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
  const { action, ev, opened, hub } = await setUp((h) => new ClaudeAction(h));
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
  const { action, ev, opened, k } = await setUp((h) => new ClaudeAction(h));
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
  const { action, ev, opened } = await setUp((h) => new ClaudeAction(h));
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
  const { action, ev, k } = await setUp((h) => new ClaudeAction(h));
  action.onWillDisappear(ev);
  assert.ok(decodeURIComponent(k.images.at(-1) ?? '').includes('>w1<'));
});

test('the tasks key opens the board, and shows the alert while the hub is not set', async () => {
  status = withPanes([]);
  const set = await setUp((h) => new TasksAction(h));
  const unset = await setUp((h) => new TasksAction(h), false);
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

test("the owner's title redraws the key, and an empty one brings back its label", async () => {
  status = withPanes([]);
  const { action, ev, k } = await setUp((h) => new TasksAction(h));
  const title = (t: string) => ({ action: k, payload: { title: t, settings: {}, titleParameters: { showTitle: false } } }) as never;
  try {
    await action.onTitleParametersDidChange(title('Cola'));
    assert.ok(decodeURIComponent(k.images.at(-1) ?? '').includes('>Cola<'));
    await action.onTitleParametersDidChange(title(''));
    assert.ok(decodeURIComponent(k.images.at(-1) ?? '').includes('>Tareas<'));
  } finally {
    action.onWillDisappear(ev);
  }
});

test('with «Abrir en» set to the installed app, a press opens the web+twb link of the place', async () => {
  status = withPanes([pane(12, 'question')]);
  const { action, ev, opened, system } = await setUp((h) => new ClaudeAction(h), true, 'app');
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
  const { action, ev, opened, system, k } = await setUp((h) => new TasksAction(h), true, 'app', true);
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
  const { action, ev, opened, system } = await setUp((h) => new TasksAction(h), true, 'elsewhere');
  try {
    await action.onKeyDown(ev);
    assert.deepEqual(opened, [`${base}/#/tasks`]);
    assert.deepEqual(system, []);
  } finally {
    action.onWillDisappear(ev);
  }
});

test('a Clawd key animates while it is on screen, asks the hub nothing more, and stops when it leaves', async () => {
  status = withPanes([pane(1, 'busy')]);
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: 0 });
  try {
    const { hub, action, ev, k } = await setUp((h) => new ClawdAction(h));
    const drawn = k.images.length;
    const asked = requests;
    // One frame at a time, each request answered before the next frame: a single tick moves the
    // mocked clock to its end before the timers run, and unanswered requests would pile into one.
    const frame = async () => {
      mock.timers.tick(FRAME_MS);
      await hub.poller.idle();
    };
    await frame();
    assert.equal(k.images.length, drawn + 1);
    assert.notEqual(k.images.at(-1), k.images.at(-2));
    for (let i = 0; i < 3; i++) await frame();
    assert.ok(k.images.length >= drawn + 3);
    assert.ok(requests - asked <= 1, `${requests - asked} requests in a second`);
    action.onWillDisappear(ev);
    const left = k.images.length;
    for (let i = 0; i < 8; i++) await frame();
    assert.equal(k.images.length, left);
  } finally {
    mock.timers.reset();
  }
});

test('a press on a Clawd key opens the panel', async () => {
  status = withPanes([]);
  const { action, ev, opened } = await setUp((h) => new ClawdAction(h));
  try {
    await action.onKeyDown(ev);
    assert.deepEqual(opened, [`${base}/#/`]);
  } finally {
    action.onWillDisappear(ev);
  }
});

test('a key keeps its title after leaving the screen and coming back', async () => {
  status = withPanes([]);
  const { hub, action, ev, k } = await setUp((h) => new TasksAction(h));
  try {
    await action.onTitleParametersDidChange({ action: k, payload: { title: 'Cola', settings: {}, titleParameters: { showTitle: false } } } as never);
    action.onWillDisappear(ev);
    action.onWillAppear(ev);
    await hub.poller.idle();
    assert.ok(decodeURIComponent(k.images.at(-1) ?? '').includes('>Cola<'));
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
  const action = new ClaudeAction(hub);
  const k = key();
  const ev = { action: k, payload: { settings: {} } } as never;
  hub.configure({ hubUrl: base, token: 'tok' });
  action.onWillAppear(ev);
  await hub.poller.idle();
  action.onWillDisappear(ev);
  assert.ok(errors.length > 0 && errors.every((e) => (e as Error).message === 'boom'));
  assert.ok(decodeURIComponent(k.images.at(-1) ?? '').includes('>w1<'));
});
