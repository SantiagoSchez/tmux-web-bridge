import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';
import type { HubStatus } from '../../shared/types.js';
import type { PollView } from './poll.js';
import { Poller, type PollerClock } from './poller.js';

const STATUS: HubStatus = { at: 1, machines: [], counts: { question: 0, attention: 0, done: 0, busy: 0 }, tasks: { inbox: 3, doing: 1 }, accounts: [] };

// A real hub stand-in on a loopback port: it records each request and answers as the test says.
let server: Server;
let base: string;
let requests: IncomingMessage[] = [];
let answer: (res: ServerResponse) => void;

before(async () => {
  server = createServer((req, res) => {
    requests.push(req);
    answer(res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => new Promise<void>((resolve) => server.close(() => resolve())));
beforeEach(() => {
  requests = [];
  answer = (res) => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(STATUS));
});

/** A timer the test fires by hand, and a clock it moves. */
function clock(): PollerClock & { fire(): void; running(): number; at: number } {
  const timers = new Set<() => void>();
  return {
    at: 1_000_000,
    now() {
      return this.at;
    },
    every(fn) {
      timers.add(fn);
      return () => timers.delete(fn);
    },
    fire() {
      for (const fn of timers) fn();
    },
    running() {
      return timers.size;
    },
  };
}

function poller(c: ReturnType<typeof clock>, timeoutMs = 2_000) {
  const views: PollView[] = [];
  const p = new Poller((v) => views.push(v), c, timeoutMs);
  return { p, views };
}

test('one request per tick, whatever the number of keys on screen, with the token', async () => {
  const c = clock();
  const { p, views } = poller(c);
  p.configure(base, 'tok-123');
  for (const key of ['a', 'b', 'c', 'd', 'e', 'f']) p.show(key);
  await p.idle();
  c.fire();
  await p.idle();
  c.fire();
  await p.idle();
  assert.equal(requests.length, 3); // the first at once, then one per tick
  assert.ok(requests.every((r) => r.url === '/api/status' && r.headers.authorization === 'Bearer tok-123'));
  assert.deepEqual(views.at(-1), { kind: 'ok', status: STATUS });
});

test('with no key on screen the plugin asks nothing', async () => {
  const c = clock();
  const { p } = poller(c);
  p.configure(base, 'tok');
  p.show('a');
  await p.idle();
  p.hide('a');
  assert.equal(c.running(), 0);
  c.fire();
  await p.idle();
  assert.equal(requests.length, 1);
});

test('a key that appears twice and disappears once still keeps the poll going', async () => {
  const c = clock();
  const { p } = poller(c);
  p.configure(base, 'tok');
  p.show('a');
  p.show('b');
  p.hide('a');
  assert.equal(c.running(), 1);
  await p.idle();
});

test('a slow answer skips the next tick', async () => {
  const c = clock();
  const { p } = poller(c);
  const held: ServerResponse[] = [];
  answer = (res) => held.push(res);
  p.configure(base, 'tok');
  p.show('a');
  c.fire();
  c.fire();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(requests.length, 1);
  for (const res of held) res.writeHead(200).end(JSON.stringify(STATUS));
  await p.idle();
});

test('a 401 makes the keys say the token is not valid', async () => {
  const c = clock();
  const { p, views } = poller(c);
  answer = (res) => res.writeHead(401).end('{"error":"Token no válido"}');
  p.configure(base, 'old');
  p.show('a');
  await p.idle();
  assert.deepEqual(views.at(-1), { kind: 'unauthorized' });
});

test('a hub that does not answer turns the keys offline after 5 s', async () => {
  const c = clock();
  const { p, views } = poller(c, 100);
  answer = () => {}; // never answers: the request times out
  p.configure(base, 'tok');
  p.show('a');
  await p.idle();
  assert.deepEqual(views.at(-1), { kind: 'connecting' });
  c.at += 5_000;
  c.fire();
  await p.idle();
  assert.deepEqual(views.at(-1), { kind: 'offline' });
});

test('without an address or a token the plugin asks nothing and the keys ask to set the hub', async () => {
  const c = clock();
  const { p, views } = poller(c);
  p.configure('', 'tok');
  p.show('a');
  c.fire();
  await p.idle();
  c.at += 6_000;
  c.fire();
  await p.idle();
  assert.equal(requests.length, 0);
  assert.deepEqual(views.at(-1), { kind: 'unset' });
});

test('an address with a path or a trailing slash still reaches the route', async () => {
  const c = clock();
  const { p } = poller(c);
  p.configure(`${base}/`, 'tok');
  p.show('a');
  await p.idle();
  assert.equal(requests[0]?.url, '/api/status');
});
