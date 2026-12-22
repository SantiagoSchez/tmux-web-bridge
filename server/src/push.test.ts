import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import webpush from 'web-push';
import type { Config } from './config.js';
import { PushService, pushTopic, type QuietReason } from './push.js';

test("a push's topic is 32 characters of URL-safe base64 that Apple decodes, one per tag", () => {
  // A host id of eight characters (`mac-mini`) gave `mac-mini0`, nine characters no base64 decodes: Apple refused it (BadWebPushTopic).
  for (const tag of ['mac-mini:@0', 'dev:@0', 'mac-mini:@12', 'x', 'a-very-long-host-name-for-a-machine:@123']) {
    const topic = pushTopic(tag);
    assert.match(topic, /^[A-Za-z0-9_-]{32}$/, tag);
    assert.equal(Buffer.from(topic, 'base64url').toString('base64url'), topic, tag);
    assert.equal(pushTopic(tag), topic, `${tag}: the same tag, the same topic`);
  }
  assert.notEqual(pushTopic('mac-mini:@0'), pushTopic('mac-mini:@1'));
});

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
