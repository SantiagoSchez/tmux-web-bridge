import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { BoardTask, ExtTargets, TaskAddResult } from '../../shared/types.js';
import { startHub, type TestHub } from './fixtures/hub.js';

// The two routes that add a task of «Agentes», against a listening hub. Its queue is paused, so
// nothing is ever launched.

let hub: TestHub;

before(async () => {
  const settings = { tasks: { limits: { 'linux-box': 4 }, paused: true }, folders: { 'linux-box': [{ name: 'shop', path: '~/shop' }] } };
  const doing: BoardTask = { id: 'doing1', origin: { kind: 'own', title: 'En marcha' }, host: 'linux-box', target: { folder: '~/shop' }, prompt: 'x', skipPermissions: false, agent: 'claude', column: 'doing', addedAt: 1, warnings: [] };
  // Done with its window gone, which «Limpiar» of «Hechas» takes.
  const finished: BoardTask = { id: 'hecha1', origin: { kind: 'own', title: 'Hecha' }, host: 'linux-box', target: { folder: '~/shop' }, prompt: 'x', skipPermissions: false, agent: 'claude', column: 'done', addedAt: 1, doneAt: Date.now(), warnings: [] };
  // In Done, where the hub's machine, which has no tmux server, leaves it as it is.
  const session: BoardTask = { id: 'sesion1', origin: { kind: 'session', title: 'login' }, host: 'linux-box', target: { folder: '/home/yo/shop' }, prompt: '', skipPermissions: false, agent: 'claude', column: 'done', addedAt: 1, doneAt: Date.now(), window: { session: '$1', space: 'shop', window: '@1', windowName: 'login', pane: '%1', serverPid: 100 }, windowSeen: true, warnings: [] };
  // An agent that another one opened.
  const child: BoardTask = { ...session, id: 'hijo01', origin: { kind: 'session', title: 'tests' }, window: { ...session.window!, window: '@2', windowName: 'tests', pane: '%2' }, parent: { task: 'sesion1', host: 'linux-box', space: 'shop', windowName: 'login' } };
  hub = await startHub(settings, { tasks: [doing, session, child, finished] });
});
after(() => hub?.stop());

const newTask = (origin: unknown, prompt: string) => JSON.stringify({ origin, host: 'linux-box', target: { folder: '~/shop' }, prompt, run: 'queue' });

/** As the panel sends it: from the hub's own origin. */
const fromPanel = (body: string) => fetch(`${hub.url}/api/tasks`, { method: 'POST', headers: { 'content-type': 'application/json', origin: hub.url }, body });

/** As the browser extension or a mail client sends it: with an access token. */
const fromToken = (body: string) => fetch(`${hub.url}/api/ext/tasks`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${hub.token}` }, body });

const board = async () => ((await (await fetch(`${hub.url}/api/tasks`)).json()) as BoardTask[]).filter((t) => t.column === 'inbox');

test('the panel adds a task written by hand, named after its text', async () => {
  const res = await fromPanel(newTask({ kind: 'own' }, 'Quita los avisos del build\n\nEn los tres paquetes'));
  const body = (await res.json()) as TaskAddResult;
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.deepEqual(body.task.origin, { kind: 'own', title: 'Quita los avisos del build' });
  assert.deepEqual((await board()).map((t) => t.id), [body.task.id]);
});

test('an access token cannot add a task written by hand: 400, and the board is unchanged', async () => {
  const before = await board();
  const res = await fromToken(newTask({ kind: 'own' }, 'Pasa los tests'));
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'Las tareas escritas a mano solo se añaden desde el panel' });
  assert.deepEqual(await board(), before);
});

test('an access token still adds a task on something outside twb', async () => {
  const email = { kind: 'mail', account: 'yo@example.com', messageId: 'abc@mail.example.com', title: 'Factura de diciembre', url: 'https://mail.example.com/m/abc' };
  const res = await fromToken(newTask(email, 'Revisa el correo'));
  assert.equal(res.status, 200, await res.clone().text());
  assert.equal(((await res.json()) as TaskAddResult).task.origin.kind, 'mail');
});

test('both routes of the targets give each machine its tasks in course and its limit', async () => {
  for (const res of [await fetch(`${hub.url}/api/ext/targets`, { headers: { authorization: `Bearer ${hub.token}` } }), await fetch(`${hub.url}/api/targets`)]) {
    assert.equal(res.status, 200, await res.clone().text());
    const { hosts } = (await res.json()) as ExtTargets;
    assert.deepEqual(hosts.map((h) => [h.id, h.running, h.limit]), [['linux-box', 1, 4]]);
  }
});

const everyTask = async () => (await (await fetch(`${hub.url}/api/tasks`)).json()) as BoardTask[];

test('no client adds, edits or launches a session: 400, and the board is unchanged', async () => {
  const before = await everyTask();
  const post = (path: string, method: string, body: string) => fetch(`${hub.url}${path}`, { method, headers: { 'content-type': 'application/json', origin: hub.url }, body });
  const added = newTask({ kind: 'session', title: 'login' }, 'x');
  for (const res of [await fromPanel(added), await fromToken(added)]) {
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'No se reconoce la tarea' });
  }
  const edit = JSON.stringify({ host: 'linux-box', target: { folder: '~/shop' }, prompt: 'otra cosa' });
  for (const res of [await post('/api/tasks/sesion1', 'PATCH', edit), await post('/api/tasks/sesion1/run', 'POST', '{}')]) {
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: 'Un agente abierto fuera del tablero no se edita ni se lanza' });
  }
  assert.deepEqual(await everyTask(), before);
});

const separate = (id: string, headers: Record<string, string>) => fetch(`${hub.url}/api/tasks/${id}/separate`, { method: 'POST', headers });

test("«Separar» takes a card out of its family from the panel's session, never with a token", async () => {
  const before = await everyTask();
  assert.equal(before.find((t) => t.id === 'hijo01')!.parent?.task, 'sesion1');
  for (const token of [hub.token, hub.agentToken]) {
    // Even from the panel's own origin: what refuses it is that it carries a token.
    const res = await separate('hijo01', { authorization: `Bearer ${token}`, origin: hub.url });
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), { error: 'Solo se puede desde el panel' });
  }
  assert.deepEqual(await everyTask(), before);

  const res = await separate('hijo01', { origin: hub.url });
  assert.equal(res.status, 200, await res.clone().text());
  const card = (await res.json()) as BoardTask;
  assert.deepEqual([card.id, card.parent, card.separated], ['hijo01', undefined, true]);
  assert.equal((await everyTask()).find((t) => t.id === 'hijo01')!.separated, true);

  assert.equal((await separate('hijo01', { origin: hub.url })).status, 409);
  assert.equal((await separate('no-such', { origin: hub.url })).status, 404);
});

/** Whether the hub lets a socket of the panel's open with these headers. */
const socket = (headers: Record<string, string>) =>
  new Promise<'open' | 'refused'>((resolve) => {
    const ws = new WebSocket(`${hub.url.replace('http', 'ws')}/ws`, { headers } as unknown as string[]);
    ws.addEventListener('open', () => {
      resolve('open');
      ws.close();
    });
    ws.addEventListener('error', () => resolve('refused'));
  });

test("what is the owner's to decide on a card or on what an agent asks is done from the panel, never with a token", async () => {
  const before = await everyTask();
  const send = (method: string, path: string, headers: Record<string, string>) =>
    fetch(`${hub.url}${path}`, {
      method,
      headers: { ...headers, ...(method === 'DELETE' || method === 'GET' ? {} : { 'content-type': 'application/json' }) },
      ...(method === 'DELETE' || method === 'GET' ? {} : { body: JSON.stringify({ decision: 'accept' }) }),
    });
  const routes = (task: string) => [
    ['PATCH', `/api/tasks/${task}`],
    ['POST', `/api/tasks/${task}/run`],
    ['DELETE', `/api/tasks/${task}`],
    ['POST', '/api/agent-messages/999/decide'],
    ['POST', '/api/tasks/clear-done'],
    ['GET', `/api/tasks/${task}/messages`],
  ] as const;
  for (const token of [hub.token, hub.agentToken]) {
    // With the owner's identity and from the panel's own origin: what refuses it is the token.
    const headers = { authorization: `Bearer ${token}`, origin: hub.url };
    for (const [method, path] of routes('doing1')) {
      const res = await send(method, path, headers);
      assert.equal(res.status, 401, `${method} ${path}`);
      assert.deepEqual(await res.json(), { error: 'Solo se puede desde el panel' });
    }
    assert.equal(await socket(headers), 'refused');
  }
  assert.deepEqual(await everyTask(), before);

  for (const [method, path] of routes('no-such')) assert.notEqual((await send(method, path, { origin: hub.url })).status, 401, `${method} ${path}`);
  assert.equal(await socket({ origin: hub.url }), 'open');
});

const clearDone = (body: unknown) => fetch(`${hub.url}/api/tasks/clear-done`, { method: 'POST', headers: { 'content-type': 'application/json', origin: hub.url }, body: JSON.stringify(body) });

test('the panel clears the done tasks it names and is told how many went: 400 without the list', async () => {
  const before = await everyTask();
  const without = await clearDone({});
  assert.equal(without.status, 400);
  assert.deepEqual(await without.json(), { error: 'Falta la lista de las tareas que quitar' });
  assert.deepEqual(await everyTask(), before);

  const res = await clearDone({ ids: ['hecha1', 'no-such'] });
  assert.equal(res.status, 200, await res.clone().text());
  assert.deepEqual(await res.json(), { removed: 1, open: 0, offline: 0 });
  assert.deepEqual((await everyTask()).map((t) => t.id), before.map((t) => t.id).filter((id) => id !== 'hecha1'));
});
