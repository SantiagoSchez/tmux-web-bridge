import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { BoardTask, TaskAddResult } from '../../shared/types.js';
import { startHub, type TestHub } from './fixtures/hub.js';

// The two routes that add a task of «Tareas», against a listening hub. Its queue is paused, so
// nothing is ever launched.

let hub: TestHub;

before(async () => {
  hub = await startHub({ tasks: { maxRunning: 3, maxPerMachine: 2, paused: true }, folders: { 'linux-box': [{ name: 'shop', path: '~/shop' }] } });
});
after(() => hub?.stop());

const newTask = (origin: unknown, prompt: string) => JSON.stringify({ origin, host: 'linux-box', target: { folder: '~/shop' }, prompt, run: 'queue' });

/** As the panel sends it: from the hub's own origin. */
const fromPanel = (body: string) => fetch(`${hub.url}/api/tasks`, { method: 'POST', headers: { 'content-type': 'application/json', origin: hub.url }, body });

/** As the browser extension or a mail client sends it: with an access token. */
const fromToken = (body: string) => fetch(`${hub.url}/api/ext/tasks`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${hub.token}` }, body });

const board = async () => (await (await fetch(`${hub.url}/api/tasks`)).json()) as BoardTask[];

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
