import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import webpush from 'web-push';
import type { HostInfo, HostStatus, PaneState } from '../../shared/types.js';
import type { Config } from './config.js';
import { ConnectionRegistry } from './connections.js';
import { PushService, type PaneNotice, type QuietReason } from './push.js';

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
  const topics: (string | undefined)[] = [];
  t.mock.method(webpush, 'sendNotification', async (sub: { endpoint: string }, _body: string, options: { topic?: string }) => {
    sent.push(sub.endpoint);
    topics.push(options.topic);
    return { statusCode: 201, body: '', headers: {} };
  });
  const push = new PushService({ dataDir: dir, vapidSubject: 'mailto:twb@example.com' } as Config, () => quiet, new ConnectionRegistry(), () => undefined);
  push.subscribe(PHONE, {});
  const log = t.mock.method(console, 'log', () => {});
  const lines = () => log.mock.calls.map((c) => String(c.arguments[0])).filter((l) => l.startsWith('[push]'));
  return { push, sent, topics, lines };
}

test('inside the quiet schedule nothing is sent, and the log says why', async (t) => {
  const { push, sent, lines } = service(t, 'quiet hours');

  assert.equal(await push.send(payload), 0);
  assert.deepEqual(sent, []);
  assert.deepEqual(lines(), ['[push] ⚠️ copia nocturna: no se envía, es horario de descanso']);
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
  const push = new PushService({ dataDir: dir, vapidSubject: 'mailto:twb@example.com' } as Config, () => null, new ConnectionRegistry(), () => undefined, 200);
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

test("every push's topic is at most 32 characters of URL-safe base64 that decodes, whatever its tag", async (t) => {
  const { push, topics } = service(t, null);
  // `mac-mini:@0` without its symbols is nine characters, a length no base64 has: Apple refused it (BadWebPushTopic).
  const tags = [
    'mac-mini:@0',
    'mac-mini:@12',
    'dev-box:@0',
    'automation:1',
    'agent-7',
    'gemini-restart:mac-mini',
    'a-very-long-host-name-for-a-machine:@123',
  ];

  for (const tag of tags) await push.send({ ...payload, tag });

  assert.equal(topics.length, tags.length);
  for (const [i, tag] of tags.entries()) {
    const topic = topics[i] ?? '';
    assert.match(topic, /^[A-Za-z0-9_-]{1,32}$/, tag);
    assert.equal(Buffer.from(topic, 'base64url').toString('base64url'), topic, `${tag}: the topic decodes as URL-safe base64`);
  }
});

test('two notices of one window carry the same topic, so the newer one replaces the pending one', async (t) => {
  const { push, topics } = service(t, null);

  await push.send({ ...payload, tag: 'mac-mini:@0', body: 'Claude tiene una pregunta' });
  await push.send({ ...payload, tag: 'mac-mini:@0', body: 'Claude ha terminado' });

  assert.ok(topics[0], 'the push has a topic');
  assert.equal(topics[1], topics[0]);
});

test('two windows of a machine with a name longer than 32 characters carry different topics', async (t) => {
  const { push, topics } = service(t, null);
  const machine = 'a-very-long-host-name-for-a-machine';

  await push.send({ ...payload, tag: `${machine}:@0` });
  await push.send({ ...payload, tag: `${machine}:@1` });

  assert.equal(topics.length, 2);
  assert.notEqual(topics[0], topics[1]);
});

const ANDROID = 'https://fcm.googleapis.com/fcm/send/android';
const DESK = 'https://fcm.googleapis.com/fcm/send/desk';
const IPHONE = 'https://web.push.apple.com/iphone';
const question = { kind: 'pane', host: 'dev-box', serverPid: 100, pane: '%3', state: 'question' } as const;
const asks = { title: '🙋 dev-box', body: 'Claude tiene una pregunta', tag: 'dev-box:@1', url: '/' };
const failed = { title: '⚠️ copia nocturna', body: 'No se ha podido lanzar', tag: 'automation:1', url: '/' };

/** One Web Push request, as it left for the push service. */
interface Sent {
  endpoint: string;
  body: { close?: string; at?: number; body?: string };
  options: { TTL?: number; urgency?: string; topic?: string; timeout?: number };
}

/** The panes the notices of these tests are about. */
const PANES = ['%1', '%2', '%3', '%4', '%5', '%6'];

/**
 * A hub's push with these browsers subscribed, the push service (the network boundary) being
 * `answer`: it takes each request at once unless `answer` waits or throws.
 */
function hub(
  t: TestContext,
  endpoints: string[] = [ANDROID],
  { quiet = () => null as QuietReason | null, closeDelay = 20, retryDelays = [40, 80] }: { quiet?: () => QuietReason | null; closeDelay?: number | 'default'; retryDelays?: number[] | 'default' } = {},
) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-push-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const service = { answer: async (_sent: Sent): Promise<void> => {} };
  const sent: Sent[] = [];
  /** The requests the push service has answered, in the order it did. */
  const delivered: Sent[] = [];
  t.mock.method(webpush, 'sendNotification', async (sub: { endpoint: string }, body: string, options: Sent['options']) => {
    const request = { endpoint: sub.endpoint, body: JSON.parse(body), options };
    sent.push(request);
    await service.answer(request);
    delivered.push(request);
    return { statusCode: 201, body: '', headers: {} };
  });
  const log = t.mock.method(console, 'log', () => {});
  const config = { dataDir: dir, vapidSubject: 'mailto:twb@example.com' } as Config;
  const conns = new ConnectionRegistry();
  // What the hub reads of any machine: connected, each pane showing 💬, which a question and a permission request
  // wait on alike, until a test says otherwise. `removed`: the machine left the panel.
  const machines = { status: 'ok' as HostStatus, removed: false, marks: {} as Record<string, PaneState> };
  const machine = (id: string): HostInfo | undefined => {
    if (machines.removed) return undefined;
    const panes = PANES.map((pane) => ({ id: pane, state: machines.marks[pane] ?? 'question' }));
    return { id, name: id, status: machines.status, sessions: [{ id: '$1', windows: [{ id: '@1', panes }] }] } as unknown as HostInfo;
  };
  const start = () => new PushService(config, quiet, conns, machine, 15_000, closeDelay === 'default' ? undefined : closeDelay, retryDelays === 'default' ? undefined : retryDelays);
  const push = start();
  for (const endpoint of endpoints) push.subscribe({ endpoint, keys: { p256dh: 'p', auth: 'a' } }, {});
  const closes = () => sent.filter((s) => s.body.close !== undefined);
  /** A window of the app open on `device`, where you are working unless `present` says otherwise. */
  const window = (device: string, { endpoint, visible = false, present = true }: { endpoint?: string; visible?: boolean; present?: boolean }) => {
    const c = conns.add({});
    // The name Tailscale gives it, asked only for a connection with an address.
    c.device = device;
    conns.update(c.id, { visible, present });
    if (endpoint) conns.setPushEndpoint(c.id, endpoint);
  };
  /** You are working at the devices of these browsers, the app hidden on them: at none, with none. */
  const workingAt = (...browsers: string[]) => {
    for (const c of conns.list()) conns.remove(c.id);
    for (const endpoint of browsers) window('mac', { endpoint });
  };
  const lines = () => log.mock.calls.map((c) => String(c.arguments[0])).filter((l) => l.startsWith('[push]'));
  const to = () => sent.map((s) => s.endpoint);
  return { push, start, machines, service, sent, delivered, closes, open: () => push.openNotices().open, window, workingAt, lines, to };
}

/** Waits for what the closing push's delay brings. */
async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 400 && !done(); i++) await delay(5);
  assert.ok(done(), 'it did not happen');
}

/** Long enough for a closing push that had to go to have gone. */
const afterClosing = () => delay(120);

/** A push service request held until it is released, or failed. */
function held() {
  let release!: () => void;
  let fail!: (status?: number) => void;
  const answered = new Promise<void>((resolve, reject) => {
    release = resolve;
    fail = (statusCode) => reject(Object.assign(new Error('no answer'), { statusCode }));
  });
  return { answered, release, fail };
}

test('a notice that says what it is about carries its time and is listed as open by it', async (t) => {
  const { push, sent, open } = hub(t);

  await push.send(asks, { about: question });

  const at = sent[0]!.body.at!;
  assert.equal(typeof at, 'number');
  assert.deepEqual(open(), [at]);
  assert.ok(push.openNotices().at > at, 'the list is newer than the notice it names');
});

test('a notice without what it is about carries no time and is not listed', async (t) => {
  const { push, sent, open } = hub(t);
  await push.send(asks, { about: question });

  await push.send({ ...payload, tag: 'test' });

  assert.equal(sent[1]!.body.at, undefined);
  assert.deepEqual(open(), [sent[0]!.body.at]);
});

test('a notice is listed, and the change told, before any push service answers', async (t) => {
  const { push, service, sent, open } = hub(t);
  const slow = held();
  service.answer = () => slow.answered;
  const seen: number[][] = [];
  push.on('change', () => seen.push(open()));

  const sending = push.send(asks, { about: question });

  assert.equal(seen.length, 1);
  const listed = seen[0]!;
  slow.release();
  assert.equal(await sending, 1);
  assert.deepEqual(listed, [sent[0]!.body.at]);
});

test('a notice the mute holds back leaves no record, and the earlier one of its window as it was', async (t) => {
  let quiet: QuietReason | null = null;
  const { push, sent, open } = hub(t, [ANDROID], { quiet: () => quiet });
  await push.send(asks, { about: question });
  quiet = 'muted';

  await push.send(asks, { about: { kind: 'activity' } });
  await push.send(failed, { about: { kind: 'activity' } });

  quiet = null;
  push.settle((about) => about.kind === 'activity');
  assert.deepEqual(open(), [sent[0]!.body.at], 'it still depends on its pane');
});

test('a notice no browser accepted is not left open', async (t) => {
  const { push, service, open } = hub(t);
  t.mock.method(console, 'warn', () => {});
  const slow = held();
  service.answer = () => slow.answered;

  const sending = push.send(asks, { about: question });
  assert.equal(open().length, 1);
  slow.fail(500);

  assert.equal(await sending, 0);
  assert.deepEqual(open(), []);
});

test('a resolved notice is closed with a push only to the Google browsers that got it', async (t) => {
  const { push, sent, closes, open, workingAt } = hub(t, [ANDROID, DESK, IPHONE]);
  workingAt(ANDROID, IPHONE);
  await push.send(asks, { about: question });
  const at = sent[0]!.body.at!;

  push.settle((about) => about.kind === 'pane' && about.pane === '%3');
  assert.deepEqual(open(), [], 'the list leaves it out at once');
  await until(() => closes().length > 0);
  await afterClosing();

  assert.deepEqual(closes().map((s) => s.endpoint), [ANDROID]);
  assert.deepEqual(closes()[0]!.body, { close: 'dev-box:@1', at });
});

test('the closing push takes the place of its notice in the push service, without hurry, for a day', async (t) => {
  const { push, sent, closes } = hub(t);
  await push.send(asks, { about: question });

  push.settle(() => true);
  await until(() => closes().length > 0);

  // Pins the request's headers: they are the contract with the push service.
  const { TTL, urgency, topic, timeout } = closes()[0]!.options;
  assert.deepEqual({ TTL, urgency, topic, timeout }, { TTL: 86_400, urgency: 'normal', topic: sent[0]!.options.topic, timeout: 15_000 });
});

test('unless told otherwise, the closing push waits 2 seconds', async (t) => {
  const { push, closes } = hub(t, [ANDROID], { closeDelay: 'default' });
  await push.send(asks, { about: question });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const queued = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  };

  push.settle(() => true);
  t.mock.timers.tick(1999);
  await queued();
  assert.equal(closes().length, 0);
  t.mock.timers.tick(1);
  await queued();
  assert.equal(closes().length, 1);
});

test('a closing push still to go does not keep the process alive', async (t) => {
  const { push } = hub(t, [ANDROID], { closeDelay: 60_000 });
  await push.send(asks, { about: question });
  const timers = () => process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
  const before = timers();

  push.settle(() => true);

  assert.deepEqual(push.openNotices().open, []);
  assert.equal(timers(), before);
});

test('a new notice of the tag inside the wait replaces the old one, and no closing push goes out', async (t) => {
  const { push, service, sent, closes, open } = hub(t);
  await push.send(asks, { about: question });
  push.settle(() => true);
  const slow = held();
  service.answer = () => slow.answered;

  const second = push.send(asks, { about: question });
  await afterClosing();
  slow.release();
  await second;
  await afterClosing();

  assert.equal(sent.length, 2);
  assert.deepEqual(closes(), []);
  assert.deepEqual(open(), [sent[1]!.body.at]);
});

test("the window's next notice goes only to the computer: the question leaves the phone, and the finished turn stays", async (t) => {
  const { push, machines, sent, closes, open, workingAt } = hub(t, [ANDROID, DESK]);
  await push.send(asks, { about: question });
  const asked = sent[0]!.body.at;

  push.settle((about) => about.kind === 'pane' && about.state === 'question');
  workingAt(DESK);
  machines.marks['%3'] = 'done';
  await push.send({ ...asks, body: 'Claude ha terminado' }, { about: { ...question, state: 'done' } });
  await until(() => closes().length > 0);
  await afterClosing();

  assert.deepEqual(closes().map((s) => [s.endpoint, s.body.at]), [[ANDROID, asked]]);
  assert.deepEqual(open(), [sent[2]!.body.at]);
});

test('the question is closed on the phone also when the next notice is recorded before the answer is seen', async (t) => {
  const { push, machines, sent, closes, open, workingAt } = hub(t, [ANDROID, DESK]);
  await push.send(asks, { about: question });
  workingAt(DESK);
  machines.marks['%3'] = 'done';
  await push.send(asks, { about: { ...question, state: 'done' } });

  push.settle((about) => about.kind === 'pane' && about.state === 'question');
  await until(() => closes().length > 0);
  await afterClosing();

  assert.deepEqual(closes().map((s) => [s.endpoint, s.body.at]), [[ANDROID, sent[0]!.body.at]]);
  assert.deepEqual(open(), [sent[2]!.body.at]);
});

test('a newer notice no browser takes leaves the resolved one of its tag to be closed', async (t) => {
  const { push, service, sent, closes, open } = hub(t);
  t.mock.method(console, 'warn', () => {});
  await push.send(asks, { about: question });
  push.settle(() => true);
  const slow = held();
  service.answer = (request) => (request.body.close === undefined ? slow.answered : Promise.resolve());

  const second = push.send(asks, { about: question });
  slow.fail(500);
  await second;
  await until(() => closes().length > 0);

  assert.equal(closes()[0]!.body.at, sent[0]!.body.at);
  assert.deepEqual(open(), []);
});

test('the mute and the quiet schedule do not hold the closing push back', async (t) => {
  let quiet: QuietReason | null = null;
  const { push, closes } = hub(t, [ANDROID], { quiet: () => quiet });
  await push.send(asks, { about: question });
  quiet = 'quiet hours';

  push.settle(() => true);

  await until(() => closes().length === 1);
});

test("a push service that hangs delays only its own browser's next notice of that tag", async (t) => {
  const { push, service, sent } = hub(t, [ANDROID, DESK]);
  const slow = held();
  service.answer = (request) => (request.endpoint === ANDROID && request.body.body === 'primera' ? slow.answered : Promise.resolve());
  const got = (endpoint: string) => sent.filter((s) => s.endpoint === endpoint).map((s) => s.body.body);

  let done = 0;
  const first = push.send({ ...asks, body: 'primera' }).finally(() => done++);
  const second = push.send({ ...asks, body: 'segunda' }).finally(() => done++);
  await push.send({ ...asks, tag: 'dev-box:@2', body: 'otra ventana' });
  await delay(20);
  assert.deepEqual(got(DESK), ['primera', 'otra ventana', 'segunda']);
  assert.deepEqual(got(ANDROID), ['primera', 'otra ventana']);
  assert.equal(done, 0, 'a send ends once every browser answered');

  slow.release();
  assert.deepEqual(await Promise.all([first, second]), [2, 2]);
  assert.deepEqual(got(ANDROID), ['primera', 'otra ventana', 'segunda']);
});

test('a browser that unsubscribes while its push waits its turn gets nothing', async (t) => {
  const { push, service, sent } = hub(t);
  const slow = held();
  service.answer = () => slow.answered;
  const first = push.send(asks);
  const second = push.send(asks);
  await delay(20);

  push.unsubscribe(ANDROID);
  slow.release();

  assert.deepEqual(await Promise.all([first, second]), [1, 0]);
  assert.equal(sent.length, 1);
});

test('a closing push still on its way goes before the newer notice of its tag', async (t) => {
  const { push, service, sent, delivered, closes, open } = hub(t);
  await push.send(asks, { about: question });
  const slow = held();
  service.answer = (request) => (request.body.close === undefined ? Promise.resolve() : slow.answered);
  push.settle(() => true);
  await until(() => closes().length === 1);

  const second = push.send(asks, { about: question });
  await delay(20);
  assert.equal(delivered.length, 1, 'the newer one waits');
  slow.release();
  await second;

  assert.deepEqual(delivered.map((s) => s.body.close !== undefined), [false, true, false]);
  assert.deepEqual(open(), [sent[2]!.body.at]);
});

test('a browser that accepts a notice already resolved still gets the closing push, after it, and holds no other', async (t) => {
  const { push, service, delivered, closes } = hub(t, [ANDROID, DESK]);
  const slow = held();
  service.answer = (request) => (request.endpoint === ANDROID && request.body.close === undefined ? slow.answered : Promise.resolve());
  const sending = push.send(asks, { about: question });

  push.settle(() => true);
  await until(() => closes().length > 0);
  await afterClosing();
  assert.deepEqual(closes().map((s) => s.endpoint), [DESK], 'the phone waits for the notice itself');
  slow.release();
  assert.equal(await sending, 2);
  await until(() => closes().length === 2);

  const phone = delivered.filter((s) => s.endpoint === ANDROID);
  assert.deepEqual(phone.map((s) => s.body.close !== undefined), [false, true]);
});

test("a pane's notice already resolved when it is recorded goes out and closes", async (t) => {
  const { push, machines, sent, closes, open } = hub(t);
  // Answered while its notice was prepared: the pane works again.
  machines.marks['%3'] = 'busy';

  assert.equal(await push.send(asks, { about: question }), 1);
  assert.deepEqual(open(), []);
  await until(() => closes().length === 1);

  assert.equal(sent.length, 2);
  assert.deepEqual(closes()[0]!.body, { close: 'dev-box:@1', at: sent[0]!.body.at });
});

test('only a pane\'s notice is asked whether it is resolved when recorded', async (t) => {
  const { push, machines, open } = hub(t);
  // A pane's notice of a machine that left the panel is resolved.
  machines.removed = true;

  await push.send(failed, { about: { kind: 'activity' } });

  assert.equal(open().length, 1);
});

test('after a restart the open notices are still listed, and closed once resolved', async (t) => {
  const { push, start, sent, closes } = hub(t);
  await push.send(asks, { about: question });

  const restarted = start();

  assert.deepEqual(restarted.openNotices().open, [sent[0]!.body.at]);
  restarted.settle(() => true);
  await until(() => closes().length === 1);
});

test('a browser whose push service says it is gone at the closing push is unsubscribed', async (t) => {
  const { push, service, closes } = hub(t);
  await push.send(asks, { about: question });
  service.answer = async () => {
    throw Object.assign(new Error('gone'), { statusCode: 410 });
  };

  push.settle(() => true);
  await until(() => closes().length === 1);
  await delay(20);

  assert.equal(push.has(ANDROID), false);
});

test('a browser that says the notice is gone gets no closing push, and the others do', async (t) => {
  const { push, sent, closes, open } = hub(t, [ANDROID, DESK]);
  await push.send(asks, { about: question });

  push.gone(ANDROID, 'dev-box:@1', sent[0]!.body.at!);
  assert.deepEqual(open(), [sent[0]!.body.at], 'what it depends on is still waiting');
  push.settle(() => true);
  await until(() => closes().length > 0);
  await afterClosing();

  assert.deepEqual(closes().map((s) => s.endpoint), [DESK]);
});

test('a browser that says it once the notice is resolved, before the closing push, gets none', async (t) => {
  const { push, sent, closes } = hub(t, [ANDROID, DESK]);
  await push.send(asks, { about: question });
  push.settle(() => true);

  push.gone(ANDROID, 'dev-box:@1', sent[0]!.body.at!);
  await until(() => closes().length > 0);
  await afterClosing();

  assert.deepEqual(closes().map((s) => s.endpoint), [DESK]);
});

test('a browser that got a newer notice of the tag is not taken out by word about the older one', async (t) => {
  const { push, sent, closes } = hub(t);
  await push.send(asks, { about: question });
  await push.send(asks, { about: question });

  push.gone(ANDROID, 'dev-box:@1', sent[0]!.body.at!);
  push.settle(() => true);

  await until(() => closes().length === 1);
});

test('a notice every browser says is gone is no longer open', async (t) => {
  const { push, sent, open } = hub(t);
  await push.send(asks, { about: question });
  let changes = 0;
  push.on('change', () => changes++);

  push.gone(ANDROID, 'dev-box:@1', sent[0]!.body.at!);

  assert.deepEqual(open(), []);
  assert.equal(changes, 1);
});

test('a browser that unsubscribes leaves every open notice', async (t) => {
  const { push, sent, closes, open, workingAt } = hub(t, [ANDROID, DESK]);
  await push.send(asks, { about: question });
  workingAt(ANDROID);
  await push.send(failed, { about: { kind: 'activity' } });

  push.unsubscribe(ANDROID);

  assert.deepEqual(open(), [sent[0]!.body.at]);
  push.settle(() => true);
  await until(() => closes().length > 0);
  assert.deepEqual(closes().map((s) => s.endpoint), [DESK]);
});

test('a browser its push service no longer knows leaves every open notice', async (t) => {
  const { push, service, open } = hub(t);
  await push.send(failed, { about: { kind: 'activity' } });
  service.answer = async () => {
    throw Object.assign(new Error('gone'), { statusCode: 410 });
  };

  await push.send(asks, { about: question });

  assert.deepEqual(open(), []);
});

const BETA = 'https://jmt17.google.com/fcm/send/beta';

test("a browser of Chrome's Beta, Dev and Canary channels gets the closing push too", async (t) => {
  const { push, closes } = hub(t, [BETA]);
  await push.send(asks, { about: question });

  push.settle(() => true);

  await until(() => closes().length === 1);
  assert.equal(closes()[0]!.endpoint, BETA);
});

test("a push host that only looks like Google's gets no closing push", async (t) => {
  const lookalikes = ['https://fcm.googleapis.com.push.example/a', 'https://eu-fcm.googleapis.com/a', 'https://xjmt17.google.com/a', 'https://mail.google.com/a'];
  const { push, closes } = hub(t, [ANDROID, ...lookalikes]);
  await push.send(asks, { about: question });

  push.settle(() => true);
  await until(() => closes().length > 0);
  await afterClosing();

  assert.deepEqual(closes().map((s) => s.endpoint), [ANDROID]);
});

/** The push service fails each closing push with the next of `failures` (a status, or none when nothing came back), then takes it. */
function failing(service: { answer: (sent: Sent) => Promise<void> }, ...failures: (number | undefined)[]) {
  service.answer = async (request) => {
    if (request.body.close === undefined || !failures.length) return;
    const statusCode = failures.shift();
    throw Object.assign(new Error(statusCode ? 'Received unexpected response code' : 'Socket timeout'), { statusCode });
  };
}

/** Longer than both waits between tries. */
const afterRetries = () => delay(250);

test('a closing push that may pass is tried again until it is taken', async (t) => {
  t.mock.method(console, 'warn', () => {});
  for (const failure of [503, 500, 429, undefined]) {
    const { push, service, closes } = hub(t);
    await push.send(asks, { about: question });
    failing(service, failure);

    push.settle(() => true);
    await until(() => closes().length === 2);
    await afterRetries();

    assert.equal(closes().length, 2, `${failure}`);
    assert.deepEqual(closes()[1]!.body, closes()[0]!.body);
    assert.deepEqual(closes()[1]!.options, closes()[0]!.options);
    t.mock.restoreAll();
    t.mock.method(console, 'warn', () => {});
  }
});

test('after its third failure a closing push is given up, with a line in the log for each', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const { push, service, closes } = hub(t);
  await push.send(asks, { about: question });
  failing(service, 503, 503, 503, 503);

  push.settle(() => true);
  await until(() => closes().length === 3);
  await afterRetries();

  assert.equal(closes().length, 3);
  assert.equal(warn.mock.callCount(), 3);
});

test('a notice that fails to go out is not tried again', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { push, service, sent } = hub(t);
  service.answer = () => Promise.reject(Object.assign(new Error('Received unexpected response code'), { statusCode: 503 }));

  assert.equal(await push.send(asks, { about: question }), 0);
  await afterRetries();

  assert.equal(sent.length, 1);
});

test('a closing push the service refuses is not tried again', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { push, service, closes } = hub(t);
  await push.send(asks, { about: question });
  failing(service, 403);

  push.settle(() => true);
  await until(() => closes().length === 1);
  await afterRetries();

  assert.equal(closes().length, 1);
  assert.equal(push.has(ANDROID), true);
});

test('a closing push for a browser the service no longer knows unsubscribes it and is not tried again', async (t) => {
  for (const status of [404, 410]) {
    const { push, service, closes } = hub(t);
    await push.send(asks, { about: question });
    failing(service, status);

    push.settle(() => true);
    await until(() => closes().length === 1);
    await afterRetries();

    assert.equal(closes().length, 1, `${status}`);
    assert.equal(push.has(ANDROID), false, `${status}`);
    t.mock.restoreAll();
  }
});

test('a newer notice taken before the retry, or word that the old one is gone, stops it', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { push, service, sent, closes, workingAt } = hub(t, [ANDROID, DESK]);
  await push.send(asks, { about: question });
  failing(service, 503, 503);

  push.settle(() => true);
  await until(() => closes().length === 2);
  workingAt(ANDROID);
  await push.send(asks, { about: question });
  push.gone(DESK, 'dev-box:@1', sent[0]!.body.at!);
  await afterRetries();

  assert.equal(closes().length, 2);
});

test('a notice of the tag does not wait for a retry, and one on its way goes before it', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { push, service, sent, delivered, closes } = hub(t, [ANDROID], { retryDelays: [60] });
  await push.send(asks, { about: question });
  failing(service, 503);
  push.settle(() => true);
  await until(() => closes().length === 1);
  const slow = held();
  service.answer = (request) => (request.body.close === undefined ? slow.answered : Promise.resolve());

  const second = push.send(asks, { about: question });
  await delay(5);
  assert.equal(sent.length, 3, 'it went out at once');
  assert.equal(delivered.length, 1);
  await afterRetries();
  assert.equal(closes().length, 1, 'the retry waits behind the newer notice');
  slow.release();
  await second;
  await afterRetries();

  assert.equal(closes().length, 1, 'which took its place');
});

test('unless told otherwise, a closing push is tried again after 1 minute and then after 10', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { push, service, closes } = hub(t, [ANDROID], { retryDelays: 'default' });
  await push.send(asks, { about: question });
  failing(service, 503, 503, 503);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const after = async (ms: number) => {
    t.mock.timers.tick(ms);
    for (let i = 0; i < 20; i++) await Promise.resolve();
    return closes().length;
  };

  push.settle(() => true);
  assert.equal(await after(20), 1);
  assert.equal(await after(59_999), 1);
  assert.equal(await after(1), 2);
  assert.equal(await after(599_999), 2);
  assert.equal(await after(1), 3);
});

test('a retry still to go does not keep the process alive', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const { push, service, closes } = hub(t, [ANDROID], { closeDelay: 0, retryDelays: [60_000] });
  await push.send(asks, { about: question });
  failing(service, 503);
  const timers = () => process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
  const before = timers();

  push.settle(() => true);
  await until(() => closes().length === 1);
  await delay(20);

  assert.equal(timers(), before);
});

test('the panes with a permission notice open are those of the machine, on that tmux server or an unknown one', async (t) => {
  const { push, closes } = hub(t);
  const about = (pane: string, extra: Partial<PaneNotice> = {}): PaneNotice => ({ kind: 'pane', host: 'mac', serverPid: 100, pane, state: 'attention', ...extra });
  const open = (about: PaneNotice) => push.send({ ...asks, tag: `${about.host}:${about.pane}` }, { about });
  await open(about('%1'));
  await open(about('%2', { serverPid: null }));
  await open(about('%3', { serverPid: 200 }));
  await open(about('%4', { host: 'dev-box' }));
  await open(about('%5', { state: 'question' }));
  await open(about('%6'));
  push.settle((a) => a.kind === 'pane' && a.pane === '%6');

  assert.deepEqual(push.askingPanes('mac', 100), ['%1', '%2']);
  assert.deepEqual(push.askingPanes('mac', undefined), ['%1', '%2', '%3']);
  // Its closing push leaves before the next test takes the push service over.
  await until(() => closes().length === 1);
});

// ---------------------------------------------------------------- where a notice goes

const entry = { kind: 'activity' } as const;

test('working at the computer with the app hidden, a notice goes only to it, and the log names the device', async (t) => {
  const { push, window, to, lines } = hub(t, [DESK, ANDROID]);
  window('mac', { endpoint: DESK });
  window('phone', { endpoint: ANDROID, present: false });

  assert.equal(await push.send(asks, { about: question }), 1);

  assert.deepEqual(to(), [DESK]);
  assert.deepEqual(lines(), ['[push] 🙋 dev-box: solo a mac, donde estás']);
});

test('a notice for two computers where you are working goes to both, and not to the phone, and the log names both', async (t) => {
  const { push, window, to, lines } = hub(t, [DESK, IPHONE, ANDROID]);
  window('mac', { endpoint: DESK });
  window('linux-box', { endpoint: IPHONE });

  await push.send(failed, { about: entry });

  assert.deepEqual(to(), [DESK, IPHONE]);
  assert.deepEqual(lines(), ['[push] ⚠️ copia nocturna: solo a mac y linux-box, donde estás']);
});

test('the log names once a device where you are working in two browsers', async (t) => {
  const { push, window, lines } = hub(t, [DESK, IPHONE]);
  window('mac', { endpoint: DESK });
  window('mac', { endpoint: IPHONE });

  await push.send(failed, { about: entry });

  assert.deepEqual(lines(), ['[push] ⚠️ copia nocturna: solo a mac, donde estás']);
});

test('with the app on screen where you are working, a notice it shows is pushed nowhere, leaves no record, and the log says where', async (t) => {
  const { push, window, to, open, lines } = hub(t, [DESK, ANDROID]);
  window('mac', { endpoint: DESK, visible: true });

  assert.equal(await push.send(failed, { about: entry }), 0);

  assert.deepEqual(to(), []);
  assert.deepEqual(open(), []);
  assert.deepEqual(lines(), ['[push] ⚠️ copia nocturna: no se envía, tienes twb a la vista en mac']);
});

test('with the app on screen there, a notice it does not show goes to that device', async (t) => {
  const { push, window, to } = hub(t, [DESK, ANDROID]);
  window('mac', { endpoint: DESK, visible: true });

  assert.equal(await push.send(asks), 1);

  assert.deepEqual(to(), [DESK]);
});

test('held() answers why a notice does not leave, the mute and the quiet schedule before where you are', (t) => {
  let quiet: QuietReason | null = 'quiet hours';
  const { push, window, workingAt, lines } = hub(t, [DESK], { quiet: () => quiet });
  window('mac', { endpoint: DESK, visible: true });

  assert.equal(push.held('copia', entry), 'quiet hours');
  quiet = 'muted';
  assert.equal(push.held('copia'), 'muted');
  quiet = null;
  assert.equal(push.held('copia', entry), 'present');
  assert.equal(push.held('copia'), null);
  workingAt();
  assert.equal(push.held('copia', entry), null);

  assert.deepEqual(lines(), [
    '[push] copia: no se envía, es horario de descanso',
    '[push] copia: no se envía, las notificaciones están silenciadas',
    '[push] copia: no se envía, tienes twb a la vista en mac',
  ]);
});

/** The push service no longer knows the browser at `endpoint`, and takes what the others are sent. */
function gone410(service: { answer: (sent: Sent) => Promise<void> }, endpoint: string) {
  service.answer = async (request) => {
    if (request.endpoint === endpoint) throw Object.assign(new Error('gone'), { statusCode: 410 });
  };
}

test('a notice the device you are at does not take goes to every device, under one record', async (t) => {
  const { push, service, sent, closes, to, open, workingAt, lines } = hub(t, [DESK, ANDROID]);
  workingAt(DESK);
  gone410(service, DESK);

  assert.equal(await push.send(asks, { about: question }), 1);

  assert.deepEqual(to(), [DESK, ANDROID]);
  assert.equal(sent[1]!.body.at, sent[0]!.body.at);
  assert.deepEqual(open(), [sent[0]!.body.at]);
  assert.deepEqual(lines(), ['[push] 🙋 dev-box: solo a mac, donde estás', '[push] 🙋 dev-box: no ha llegado al dispositivo donde estás, se envía a todos']);
  // The phone took it under that record, so it closes there once resolved.
  push.settle(() => true);
  await until(() => closes().length === 1);
  assert.deepEqual(closes().map((s) => [s.endpoint, s.body.at]), [[ANDROID, sent[0]!.body.at]]);
});

test('one the app does not show, not taken by the device you are at, goes to every device too', async (t) => {
  const { push, service, to, workingAt, lines } = hub(t, [DESK, ANDROID]);
  workingAt(DESK);
  gone410(service, DESK);

  assert.equal(await push.send(asks), 1);

  assert.deepEqual(to(), [DESK, ANDROID]);
  assert.deepEqual(lines(), ['[push] 🙋 dev-box: solo a mac, donde estás', '[push] 🙋 dev-box: no ha llegado al dispositivo donde estás, se envía a todos']);
});

test('a notice resolved while it was on its way to the device you are at goes to no other', async (t) => {
  const { push, service, to, open, workingAt, lines } = hub(t, [DESK, ANDROID]);
  t.mock.method(console, 'warn', () => {});
  workingAt(DESK);
  const slow = held();
  service.answer = () => slow.answered;

  const sending = push.send(asks, { about: question });
  push.settle(() => true);
  slow.fail(500);

  assert.equal(await sending, 0);
  await afterClosing();
  assert.deepEqual(to(), [DESK]);
  assert.deepEqual(open(), []);
  assert.deepEqual(lines(), ['[push] 🙋 dev-box: solo a mac, donde estás']);
});

/** What holds back a notice still waiting for the service of the device you are at, and what the log then says. */
const MEANWHILE: { what: string; reason: string; happens: (h: ReturnType<typeof hub>, quiet: (now: QuietReason) => void) => void }[] = [
  { what: 'the mute', reason: 'las notificaciones están silenciadas', happens: (_h, quiet) => quiet('muted') },
  { what: 'the quiet schedule', reason: 'es horario de descanso', happens: (_h, quiet) => quiet('quiet hours') },
  { what: 'the app coming into view', reason: 'tienes twb a la vista en mac', happens: (h) => h.window('mac', { endpoint: DESK, visible: true }) },
];

for (const { what, reason, happens } of MEANWHILE) {
  test(`with ${what} meanwhile, a notice the device you are at does not take goes to no other`, async (t) => {
    let quiet: QuietReason | null = null;
    const h = hub(t, [DESK, ANDROID], { quiet: () => quiet });
    t.mock.method(console, 'warn', () => {});
    h.workingAt(DESK);
    const slow = held();
    h.service.answer = (request) => (request.endpoint === DESK ? slow.answered : Promise.resolve());

    const sending = h.push.send(asks, { about: question });
    happens(h, (now) => (quiet = now));
    slow.fail(500);

    assert.equal(await sending, 0);
    assert.deepEqual(h.to(), [DESK]);
    assert.deepEqual(h.open(), []);
    assert.deepEqual(h.lines(), ['[push] 🙋 dev-box: solo a mac, donde estás', `[push] 🙋 dev-box: no se envía, ${reason}`]);
  });
}

test('one the app does not show, not taken by the device you are at, goes to every device with the app in view meanwhile', async (t) => {
  const { push, service, to, window, workingAt } = hub(t, [DESK, ANDROID]);
  t.mock.method(console, 'warn', () => {});
  workingAt(DESK);
  const slow = held();
  service.answer = (request) => (request.endpoint === DESK ? slow.answered : Promise.resolve());

  const sending = push.send(asks);
  window('mac', { endpoint: DESK, visible: true });
  slow.fail(500);

  assert.equal(await sending, 1);
  assert.deepEqual(to(), [DESK, DESK, ANDROID]);
});

test('a pane notice whose machine has lost its connection meanwhile goes to every device, also with the app in view by then', async (t) => {
  const { push, machines, service, to, window, workingAt } = hub(t, [DESK, ANDROID]);
  t.mock.method(console, 'warn', () => {});
  workingAt(DESK);
  const slow = held();
  service.answer = (request) => (request.endpoint === DESK ? slow.answered : Promise.resolve());

  const sending = push.send(asks, { about: question });
  window('mac', { endpoint: DESK, visible: true });
  machines.status = 'error';
  slow.fail(500);

  assert.equal(await sending, 1);
  assert.deepEqual(to(), [DESK, DESK, ANDROID]);
});

test('the test notification goes to the browser that asks, or to every one, whatever the mute and where you are', async (t) => {
  const { push, window, to, lines } = hub(t, [DESK, ANDROID], { quiet: () => 'muted' });
  window('mac', { endpoint: DESK, visible: true });

  assert.equal(await push.test(payload, ANDROID), 1);
  assert.deepEqual(to(), [ANDROID]);
  assert.equal(await push.test(payload), 2);

  assert.deepEqual(to(), [ANDROID, DESK, ANDROID]);
  assert.deepEqual(lines(), []);
});

test('a test notification its browser does not take reaches no other', async (t) => {
  const { push, service, to } = hub(t, [DESK, ANDROID]);
  gone410(service, DESK);

  assert.equal(await push.test(payload, DESK), 0);

  assert.deepEqual(to(), [DESK]);
});
