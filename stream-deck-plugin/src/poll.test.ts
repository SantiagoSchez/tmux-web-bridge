import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HubStatus } from '../../shared/types.js';
import { nextPoll, OFFLINE_AFTER_MS, startPoll } from './poll.js';

const T0 = 1_000_000;
const status = (at: number): HubStatus => ({ at, machines: [], counts: { question: 0, attention: 0, done: 0, busy: 0 }, tasks: { inbox: 0, doing: 0 }, accounts: [] });

test('without an address or a token the keys ask to set the hub', () => {
  assert.equal(startPoll(false, T0).view.kind, 'unset');
});

test('set up, the keys wait for the first answer, then show it', () => {
  const p = startPoll(true, T0);
  assert.equal(p.view.kind, 'connecting');
  const ok = nextPoll(p, { t: 'answer', status: status(T0 + 900) }, T0 + 900);
  assert.deepEqual(ok.view, { kind: 'ok', status: status(T0 + 900) });
});

test('a 401 says the token is not valid at once', () => {
  const ok = nextPoll(startPoll(true, T0), { t: 'answer', status: status(T0) }, T0);
  assert.equal(nextPoll(ok, { t: 'unauthorized' }, T0 + 1000).view.kind, 'unauthorized');
});

test('a failed request keeps the last status until 5 s go by without a good answer', () => {
  let p = nextPoll(startPoll(true, T0), { t: 'answer', status: status(T0) }, T0);
  p = nextPoll(p, { t: 'failed' }, T0 + OFFLINE_AFTER_MS - 1);
  assert.deepEqual(p.view, { kind: 'ok', status: status(T0) });
  p = nextPoll(p, { t: 'failed' }, T0 + OFFLINE_AFTER_MS);
  assert.equal(p.view.kind, 'offline');
});

test('a hub that never answers is offline 5 s after the keys were set up', () => {
  let p = startPoll(true, T0);
  p = nextPoll(p, { t: 'failed' }, T0 + 2000);
  assert.equal(p.view.kind, 'connecting');
  p = nextPoll(p, { t: 'failed' }, T0 + OFFLINE_AFTER_MS);
  assert.equal(p.view.kind, 'offline');
});

test('the status comes back at the next good answer', () => {
  let p = nextPoll(startPoll(true, T0), { t: 'failed' }, T0 + OFFLINE_AFTER_MS);
  p = nextPoll(p, { t: 'answer', status: status(T0 + 9000) }, T0 + 9000);
  assert.equal(p.view.kind, 'ok');
  // and the 5 s count again from that answer
  assert.equal(nextPoll(p, { t: 'failed' }, T0 + 9000 + OFFLINE_AFTER_MS - 1).view.kind, 'ok');
});

test('a revoked token stays the reason while the hub keeps refusing it', () => {
  let p = nextPoll(startPoll(true, T0), { t: 'unauthorized' }, T0);
  p = nextPoll(p, { t: 'failed' }, T0 + OFFLINE_AFTER_MS + 1000);
  assert.equal(p.view.kind, 'unauthorized');
});
