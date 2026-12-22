import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import webpush from 'web-push';
import type { Config } from './config.js';
import { PushService, type QuietReason } from './push.js';

const PHONE = { endpoint: 'https://push.example/phone', keys: { p256dh: 'p', auth: 'a' } };
const payload = { title: '⚠️ copia nocturna', body: 'La automatización no se ha podido lanzar', tag: 'automation:1', url: '/' };

/**
 * A push service with one subscribed phone, in a temporary dataDir, whose Web Push
 * requests (the network boundary) are recorded instead of sent; `quiet` is why pushes are
 * held back right now (the mute or the quiet schedule), or null.
 */
function service(t: TestContext, quiet: QuietReason | null) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-push-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const sent: string[] = [];
  t.mock.method(webpush, 'sendNotification', async (sub: { endpoint: string }) => {
    sent.push(sub.endpoint);
    return { statusCode: 201, body: '', headers: {} };
  });
  const push = new PushService({ dataDir: dir, vapidSubject: 'mailto:twb@example.com' } as Config, () => quiet);
  push.subscribe(PHONE, {});
  const log = t.mock.method(console, 'log', () => {});
  const lines = () => log.mock.calls.map((c) => String(c.arguments[0])).filter((l) => l.startsWith('[push]'));
  return { push, sent, lines };
}

test('inside the quiet schedule nothing is sent, and the log says why', async (t) => {
  const { push, sent, lines } = service(t, 'quiet hours');

  assert.equal(await push.send(payload), 0);
  assert.deepEqual(sent, []);
  assert.deepEqual(lines(), ['[push] ⚠️ copia nocturna: no se envía, es horario de descanso']);
});

test('the test notification goes out even inside the quiet schedule', async (t) => {
  const { push, sent } = service(t, 'quiet hours');

  assert.equal(await push.send(payload, undefined, { evenWhenQuiet: true }), 1);
  assert.deepEqual(sent, [PHONE.endpoint]);
});

test('outside the quiet schedule every subscribed device gets the push', async (t) => {
  const { push, sent, lines } = service(t, null);

  assert.equal(await push.send(payload), 1);
  assert.deepEqual(sent, [PHONE.endpoint]);
  assert.deepEqual(lines(), []);
});

test('while muted nothing is sent, and the log says they are muted', async (t) => {
  const { push, sent, lines } = service(t, 'muted');

  assert.equal(await push.send(payload), 0);
  assert.deepEqual(sent, []);
  assert.deepEqual(lines(), ['[push] ⚠️ copia nocturna: no se envía, las notificaciones están silenciadas']);
});

test('a push service that takes the connection and never answers is given up at the time limit', async (t) => {
  // A real Web Push request, to a local server that accepts it and then says nothing.
  const held: Socket[] = [];
  const server = createServer((socket) => held.push(socket));
  await new Promise<void>((listening) => server.listen(0, '127.0.0.1', listening));
  const dir = mkdtempSync(join(tmpdir(), 'twb-push-'));
  t.after(() => {
    for (const socket of held) socket.destroy();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const browser = createECDH('prime256v1');
  browser.generateKeys();
  const endpoint = `https://127.0.0.1:${(server.address() as AddressInfo).port}/phone`;
  const push = new PushService({ dataDir: dir, vapidSubject: 'mailto:twb@example.com' } as Config, () => null, 200);
  push.subscribe({ endpoint, keys: { p256dh: browser.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') } }, {});
  t.mock.method(console, 'warn', () => {});

  assert.equal(await Promise.race([push.send(payload), delay(3000, 'still waiting', { ref: false })]), 0);
  assert.equal(held.length, 1, 'the service took the connection');
  assert.equal(push.has(endpoint), true, 'the browser stays subscribed');
});

test('unless told otherwise, a push waits 15 seconds for its service', async (t) => {
  const { push } = service(t, null);
  const sent = t.mock.method(webpush, 'sendNotification', async () => ({ statusCode: 201, body: '', headers: {} }));

  await push.send(payload);
  assert.equal((sent.mock.calls[0]!.arguments[2] as { timeout?: number }).timeout, 15_000);
});
