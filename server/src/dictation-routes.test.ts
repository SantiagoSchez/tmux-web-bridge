import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { AccessToken, DictateServerMessage, ExtTargets } from '../../shared/types.js';
import { startHub, type TestHub } from './fixtures/hub.js';

// The dictation's websockets and what hands out their permit, against a listening hub.

const REVOKED = 'El token de acceso de este programa ya no vale: revísalo en twb, en Ajustes › Tokens de acceso';
const LIMIT = { timeout: 20_000 };

/** Hears with no model; `off` has dictation switched off. */
let hub: TestHub;
let off: TestHub;

before(async () => {
  hub = await startHub({ dictation: true, dictationCleanup: 'none', dictationButton: 'toggle' }, { voice: true });
  off = await startHub({ dictation: false });
});
after(async () => {
  await hub?.stop();
  await off?.stop();
});

const targets = async (h: TestHub, token = h.token) =>
  (await (await fetch(`${h.url}/api/ext/targets`, { headers: { authorization: `Bearer ${token}` } })).json()) as ExtTargets;

/** A token made as the panel makes one. */
async function makeToken(h: TestHub, name: string, access: 'read' | 'write') {
  const res = await fetch(`${h.url}/api/tokens`, { method: 'POST', headers: { 'content-type': 'application/json', origin: h.url }, body: JSON.stringify({ name, access }) });
  return (await res.json()) as { token: string; entry: AccessToken };
}

/** A dictation socket as a browser opens it: what it was told, whether it opened, and its end. */
function open(h: TestHub, path: string, o: { protocols?: string[]; origin?: string | null; headers?: Record<string, string> } = {}) {
  const origin = o.origin === undefined ? h.url : o.origin;
  // Node's WebSocket takes headers, which the DOM types do not declare.
  const Socket = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => WebSocket;
  const ws = new Socket(`${h.url.replace('http', 'ws')}${path}`, { protocols: o.protocols ?? [], headers: { ...o.headers, ...(origin === null ? {} : { origin }) } });
  const got: DictateServerMessage[] = [];
  ws.onmessage = (e) => got.push(JSON.parse(String(e.data)) as DictateServerMessage);
  const opened = new Promise<boolean>((resolve) => {
    ws.addEventListener('open', () => resolve(true));
    ws.addEventListener('error', () => resolve(false));
  });
  const closed = new Promise<void>((resolve) => ws.addEventListener('close', () => resolve()));
  return { ws, got, opened, closed };
}

const permitted = (permit: string) => ({ protocols: ['twb-dictate', permit] });

/** One block of audio, then stop; what the socket was told until the hub closed it. */
async function dictated(socket: ReturnType<typeof open>): Promise<DictateServerMessage[]> {
  assert.equal(await socket.opened, true);
  socket.ws.send(Int16Array.of(7, 7));
  socket.ws.send(JSON.stringify({ t: 'stop' }));
  await socket.closed;
  return socket.got;
}

const HEARD: DictateServerMessage[] = [{ t: 'phrase', text: 'oído 7' }, { t: 'done', text: 'oído 7' }];

test('the targets of a client offer to dictate with a read and write token, and those of the panel never do', LIMIT, async () => {
  const offered = (await targets(hub)).dictation!;
  assert.match(offered.permit, /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual({ button: offered.button, shortcut: offered.shortcut }, { button: 'toggle', shortcut: 'ctrl+shift+Space' });
  const read = await makeToken(hub, 'Solo lectura', 'read');
  assert.equal('dictation' in (await targets(hub, read.token)), false);
  assert.equal('dictation' in ((await (await fetch(`${hub.url}/api/targets`)).json()) as ExtTargets), false);
  assert.equal('dictation' in (await targets(off)), false);
});

test('the panel dictates into a text with no machine or pane, and into a pane only with a valid one', LIMIT, async () => {
  assert.deepEqual(await dictated(open(hub, '/ws/dictate?to=text')), HEARD);
  assert.deepEqual(await dictated(open(hub, '/ws/dictate?to=text&host=nada&pane=x')), HEARD);
  for (const query of ['', '?host=linux-box', '?host=linux-box&pane=x', '?to=pane&host=nada&pane=%251']) {
    const socket = open(hub, `/ws/dictate${query}`);
    await socket.closed;
    assert.deepEqual(socket.got, [{ t: 'error', error: 'Petición inválida' }], query);
  }
});

test('the permit dictates into a text, and the hub answers the subprotocol with its name and never the permit', LIMIT, async () => {
  const { permit } = (await targets(hub)).dictation!;
  for (const protocols of [['twb-dictate', permit], [permit, 'twb-dictate']]) {
    const socket = open(hub, '/ws/ext/dictate', { protocols });
    assert.equal(await socket.opened, true);
    assert.equal(socket.ws.protocol, 'twb-dictate');
    assert.deepEqual(await dictated(socket), HEARD);
  }
});

test('another origin, or none, is refused before the socket opens, even with a good permit', LIMIT, async () => {
  const { permit } = (await targets(hub)).dictation!;
  for (const origin of ['https://tracker.example.com', 'null', null]) {
    const socket = open(hub, '/ws/ext/dictate', { ...permitted(permit), origin });
    assert.equal(await socket.opened, false, String(origin));
  }
});

test('an invented permit, or none, is told that the token no longer works, even with an identity of Tailscale', LIMIT, async () => {
  for (const o of [permitted('A'.repeat(43)), {}, { protocols: ['twb-dictate'] }]) {
    const socket = open(hub, '/ws/ext/dictate', { ...o, headers: { 'tailscale-user-login': 'yo@example.com' } });
    await socket.closed;
    assert.deepEqual(socket.got, [{ t: 'error', error: REVOKED }]);
  }
});

test('revoking the token closes what its permit opened, says why, and leaves the others', LIMIT, async () => {
  const made = await makeToken(hub, 'Cliente de correo', 'write');
  const { permit } = (await targets(hub, made.token)).dictation!;
  const mine = open(hub, '/ws/ext/dictate', permitted(permit));
  const other = open(hub, '/ws/ext/dictate', permitted((await targets(hub)).dictation!.permit));
  const panel = open(hub, '/ws/dictate?to=text');
  assert.deepEqual(await Promise.all([mine.opened, other.opened, panel.opened]), [true, true, true]);

  const revoked = await fetch(`${hub.url}/api/tokens/${made.entry.id}/revoke`, { method: 'POST', headers: { origin: hub.url } });
  assert.equal(revoked.status, 200);
  await mine.closed;
  assert.deepEqual(mine.got, [{ t: 'error', error: REVOKED }]);
  assert.deepEqual(await dictated(other), HEARD);
  assert.deepEqual(await dictated(panel), HEARD);

  const again = open(hub, '/ws/ext/dictate', permitted(permit));
  await again.closed;
  assert.deepEqual(again.got, [{ t: 'error', error: REVOKED }]);
});

test('a hub that cannot transcribe says why when the socket opens', LIMIT, async () => {
  const made = await makeToken(off, 'Cliente de correo', 'write');
  // Dictation off offers no permit: one a client kept from before it was switched off.
  const permit = createHmac('sha256', createHash('sha256').update(made.token).digest()).update('twb-dictate').digest('base64url');
  for (const socket of [open(off, '/ws/ext/dictate', permitted(permit)), open(off, '/ws/dictate?to=text')]) {
    await socket.closed;
    assert.deepEqual(socket.got, [{ t: 'error', error: 'El dictado está desactivado (Ajustes → Dictado)' }]);
  }
});
