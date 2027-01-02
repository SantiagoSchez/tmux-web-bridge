import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Automation, AutomationInfo, ServerMessage } from '../../shared/types.js';
import { startHub, type TestHub } from './fixtures/hub.js';

// The routes of the automations and their message on /ws, against a listening hub: what each route
// refuses and with which status, and that a panel is sent the list as it connects and on each change.

let hub: TestHub;

const nightly = { name: 'Nocturna', host: 'linux-box', target: { folder: '~/shop' }, prompt: 'Sube las dependencias', worktree: false, skipPermissions: false, schedule: { kind: 'days' as const, days: [1], time: '03:00' } };
const AN_HOUR_AGO = Date.now() - 3_600_000;
const stored = (id: string, over: Partial<Automation> = {}) => ({ ...nightly, id, agent: 'claude', enabled: true, ...over });
const once = { kind: 'once' as const, at: AN_HOUR_AGO };

before(async () => {
  const runs = { hecha: [{ at: AN_HOUR_AGO, status: 'launched', host: 'linux-box' }] };
  const files = { 'automations.json': { version: 2, list: [stored('hecha', { schedule: once }), stored('pasada', { schedule: once, enabled: false })], runs } };
  hub = await startHub({ folders: { 'linux-box': [{ name: 'shop', path: '~/shop' }] } }, { files });
});
after(() => hub?.stop());

/** As the panel sends it: from the hub's own origin. */
const post = (path: string, body: unknown = {}, origin = hub.url) => fetch(`${hub.url}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify(body) });
const answer = async (res: Response) => [res.status, ((await res.json()) as { error?: string }).error] as const;

/** A panel connected to the hub: the lists it is sent, and waiting for one of them. */
async function panel() {
  // Node's own WebSocket takes headers, which the DOM's type does not know of.
  const ws = new WebSocket(`${hub.url.replace('http', 'ws')}/ws`, { headers: { origin: hub.url } } as unknown as string[]);
  const got: AutomationInfo[][] = [];
  let arrived = () => {};
  ws.addEventListener('message', ({ data }) => {
    const message = JSON.parse(String(data)) as ServerMessage;
    if (message.t !== 'automations') return;
    got.push(message.list);
    arrived();
  });
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let read = 0;
  const next = async () => {
    if (got.length <= read) {
      await new Promise<void>((resolve, reject) => {
        const late = setTimeout(() => reject(new Error('no «automations» message')), 5000);
        arrived = () => {
          clearTimeout(late);
          resolve();
        };
      });
    }
    return got[read++]!;
  };
  return { next, close: () => ws.close() };
}

test('a panel is sent the automations as it connects, and again after each change', async () => {
  const ws = await panel();
  try {
    assert.deepEqual((await ws.next()).map((a) => a.id), ['hecha', 'pasada']);

    const created = await post('/api/automations', nightly);
    assert.equal(created.status, 200, await created.clone().text());
    const { id } = (await created.json()) as AutomationInfo;
    const added = (await ws.next()).find((a) => a.id === id)!;
    assert.deepEqual([added.name, added.enabled, added.runs], ['Nocturna', true, []]);

    const paused = await post(`/api/automations/${id}/enabled`, { enabled: false });
    assert.equal(paused.status, 200, await paused.clone().text());
    const answered = (await paused.json()) as AutomationInfo;
    assert.deepEqual([answered.enabled, answered.nextRun, answered.prompt], [false, null, nightly.prompt]);
    assert.equal((await ws.next()).find((a) => a.id === id)!.enabled, false);

    assert.equal((await post(`/api/automations/${id}/enabled`, { enabled: true })).status, 200);
    assert.equal((await ws.next()).find((a) => a.id === id)!.enabled, true);

    assert.equal((await post(`/api/automations/${id}/delete`)).status, 200);
    assert.deepEqual((await ws.next()).map((a) => a.id), ['hecha', 'pasada']);
  } finally {
    ws.close();
  }
});

test('each refusal of a route answers its status and why', async () => {
  const gone = [404, 'Esa automatización ya no existe'];
  const done = [409, 'Esa automatización ya se ha ejecutado'];
  assert.deepEqual(await answer(await post('/api/automations', {})), [400, 'Falta el nombre']);
  assert.deepEqual(await answer(await post('/api/automations', { ...nightly, id: 'nada' })), gone);
  assert.deepEqual(await answer(await post('/api/automations', stored('hecha'))), done);
  assert.deepEqual(await answer(await post('/api/automations/nada/enabled', { enabled: true })), gone);
  assert.deepEqual(await answer(await post('/api/automations/hecha/enabled', { enabled: false })), done);
  assert.deepEqual(await answer(await post('/api/automations/pasada/enabled', { enabled: true })), [400, 'Esa hora ya ha pasado']);
  assert.deepEqual(await answer(await post('/api/automations/pasada/enabled', { enabled: 'sí' })), [400, 'Petición inválida']);
  assert.deepEqual(await answer(await post('/api/automations/pasada/enabled', null)), [400, 'Petición inválida']);
  assert.deepEqual(await answer(await post('/api/automations/nada/run')), gone);
  assert.deepEqual(await answer(await post('/api/automations/hecha/run')), done);
  assert.deepEqual(await answer(await post('/api/automations/nada/delete')), gone);
});

test("no route of the automations is for a token, though it is one the hub made: running one types into an agent for the owner", async () => {
  const list = async () => (await fetch(`${hub.url}/api/automations`)).json();
  const before = await list();
  for (const token of [hub.token, hub.agentToken]) {
    const authorization = `Bearer ${token}`;
    const got = await fetch(`${hub.url}/api/automations`, { headers: { authorization } });
    assert.deepEqual(await answer(got), [401, 'Solo se puede desde el panel']);
    for (const [path, body] of [['', nightly], ['/pasada/enabled', { enabled: false }], ['/pasada/delete', {}], ['/pasada/run', {}]] as const) {
      const res = await fetch(`${hub.url}/api/automations${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: hub.url, authorization }, body: JSON.stringify(body) });
      assert.deepEqual(await answer(res), [401, 'Solo se puede desde el panel'], path);
    }
  }
  assert.deepEqual(await list(), before);
});
