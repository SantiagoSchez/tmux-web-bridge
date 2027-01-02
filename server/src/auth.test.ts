import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import { createHash } from 'node:crypto';
import { accessNeeded, accessVerdict, bearerScope, fromAnotherSite, presentedPermit, SessionStore } from './auth.js';

// ---------------------------------------------------------------- sessions alive

const DAY = 86_400_000;
const id = (token: string) => createHash('sha256').update(token).digest('hex');

/** A store of 2-day sessions in a temporary folder, on a clock the test moves (its saves never run). */
function store(t: { after: (fn: () => void) => void }) {
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1_000_000 });
  const dir = mkdtempSync(join(tmpdir(), 'twb-auth-'));
  t.after(() => {
    mock.timers.reset();
    rmSync(dir, { recursive: true, force: true });
  });
  return new SessionStore(dir, 2);
}

test('a session is alive from its login until it is closed', (t) => {
  const sessions = store(t);
  const token = sessions.create({ ip: '100.64.0.7' });
  assert.equal(sessions.alive(id(token)), true);
  assert.equal(sessions.alive(id('otro')), false);
  sessions.revoke(id(token));
  assert.equal(sessions.alive(id(token)), false);
});

test('a session unused past its days is no longer alive, and asking does not keep it', (t) => {
  const sessions = store(t);
  const token = sessions.create({});
  mock.timers.setTime(1_000_000 + 2 * DAY - 1);
  assert.equal(sessions.alive(id(token)), true);
  mock.timers.setTime(1_000_000 + 2 * DAY + 1);
  assert.equal(sessions.alive(id(token)), false);
  assert.equal(sessions.check(token), null);
});

// ---------------------------------------------------------------- requests from another site

test('a request from an opaque origin, another site or another subdomain comes from another site', () => {
  assert.equal(fromAnotherSite({ origin: 'null' }, []), true);
  assert.equal(fromAnotherSite({ origin: 'null', 'sec-fetch-site': 'same-origin' }, []), true);
  assert.equal(fromAnotherSite({ 'sec-fetch-site': 'cross-site' }, []), true);
  assert.equal(fromAnotherSite({ 'sec-fetch-site': 'cross-site', origin: 'https://otro.example' }, ['http://localhost:5173']), true);
  assert.equal(fromAnotherSite({ 'sec-fetch-site': 'same-site' }, []), true);
  assert.equal(fromAnotherSite({ 'sec-fetch-site': 'same-site', origin: 'https://otro.hub.example' }, []), true);
});

test('the panel, the address bar and an allowed origin do not', () => {
  assert.equal(fromAnotherSite({ 'sec-fetch-site': 'same-origin', origin: 'https://hub.example' }, []), false);
  assert.equal(fromAnotherSite({ 'sec-fetch-site': 'same-site', origin: 'https://dev.hub.example' }, ['https://dev.hub.example']), false);
  assert.equal(fromAnotherSite({ 'sec-fetch-site': 'none' }, []), false);
  assert.equal(fromAnotherSite({}, []), false);
  assert.equal(fromAnotherSite({ 'sec-fetch-site': 'cross-site', origin: 'http://localhost:5173' }, ['http://localhost:5173']), false);
});

// ---------------------------------------------------------------- bearer tokens

test('the status route is governed by the access tokens, and nothing near it', () => {
  assert.equal(bearerScope('/api/status', '/api/status'), 'access');
  assert.equal(bearerScope(undefined, '/api/status'), 'access');
  assert.equal(bearerScope(undefined, '/api/status?x=1'), 'access');
  assert.equal(bearerScope(undefined, '/api/statusx'), null);
  assert.equal(bearerScope(undefined, '/api/status/more'), null);
  assert.equal(bearerScope('/api/tokens', '/api/tokens'), null);
  assert.equal(bearerScope('/api/tokens/:id/revoke', '/api/tokens/4/revoke'), null);
});

test("a machine's agent token governs /api/agents/ and nothing else, not the owner's decisions", () => {
  assert.equal(bearerScope('/api/agents', '/api/agents'), 'agent');
  assert.equal(bearerScope('/api/agents/messages', '/api/agents/messages'), 'agent');
  assert.equal(bearerScope('/api/agents/messages/:id/reply', '/api/agents/messages/4/reply'), 'agent');
  assert.equal(bearerScope(undefined, '/api/agents/old'), 'agent');
  assert.equal(bearerScope(undefined, '/api/agents?x=1'), 'agent');
  assert.equal(bearerScope('/api/agent-messages/:id/decide', '/api/agent-messages/4/decide'), null);
  assert.equal(bearerScope(undefined, '/api/agentsx'), null);
  assert.equal(bearerScope('/*', '/api/agents'), null);
});

test('the access tokens govern /api/ext/ and nothing else', () => {
  assert.equal(bearerScope('/api/ext/tasks', '/api/ext/tasks'), 'access');
  assert.equal(bearerScope(undefined, '/api/ext/old'), 'access');
  assert.equal(bearerScope(undefined, '/api/ext/old?x=1'), 'access');
  // With the panel built, an unknown GET falls to the static files' wildcard route.
  assert.equal(bearerScope('/*', '/api/ext/old'), 'access');
  assert.equal(bearerScope(undefined, '/api/ext'), null);
  assert.equal(bearerScope('/api/tokens', '/api/tokens'), null);
  assert.equal(bearerScope('/api/tokens/:id/revoke', '/api/tokens/4/revoke'), null);
  assert.equal(bearerScope('/api/previews', '/api/previews?since=0'), null);
  assert.equal(bearerScope('/*', '/api/status'), null);
});

test('a read needs read access, anything that changes state needs write', () => {
  for (const method of ['GET', 'HEAD', 'get']) assert.equal(accessNeeded(method, '/api/ext/ping'), 'read');
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) assert.equal(accessNeeded(method, '/api/ext/tasks'), 'write');
});

test('the branches route needs write although it is a GET: it runs git fetch on the machine', () => {
  assert.equal(accessNeeded('GET', '/api/ext/branches'), 'write');
  assert.equal(accessNeeded('get', '/api/ext/branches'), 'write');
  assert.equal(accessNeeded('GET', '/api/ext/branches/other'), 'read');
  assert.equal(accessNeeded('GET', '/api/ext/ping'), 'read');
  assert.equal(accessNeeded('GET', '/api/status'), 'read');
});

const entry = (access: 'read' | 'write') => ({ id: 'a1', name: 'Cliente', access, createdAt: 1 });

test('a request without an active token is refused with 401, whatever its method', () => {
  for (const method of ['GET', 'POST']) {
    assert.deepEqual(accessVerdict(null, method, '/api/ext/tasks'), { ok: false, status: 401, body: { error: 'Token inválido o revocado' } });
  }
});

test('a read-only token is refused with 403 read-only on a write and opens a read', () => {
  assert.deepEqual(accessVerdict(entry('read'), 'GET', '/api/ext/ping'), { ok: true });
  assert.deepEqual(accessVerdict(entry('read'), 'HEAD', '/api/ext/ping'), { ok: true });
  for (const method of ['POST', 'PUT', 'DELETE']) {
    assert.deepEqual(accessVerdict(entry('read'), method, '/api/ext/tasks'), { ok: false, status: 403, body: { error: 'Este token es de solo lectura', code: 'read-only' } });
  }
});

test('a read-only token is refused with 403 read-only on the branches route, a read-write one opens it', () => {
  assert.deepEqual(accessVerdict(entry('read'), 'GET', '/api/ext/branches'), { ok: false, status: 403, body: { error: 'Este token es de solo lectura', code: 'read-only' } });
  assert.deepEqual(accessVerdict(entry('write'), 'GET', '/api/ext/branches'), { ok: true });
  assert.deepEqual(accessVerdict(null, 'GET', '/api/ext/branches'), { ok: false, status: 401, body: { error: 'Token inválido o revocado' } });
});

test('a read-write token opens every method', () => {
  for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'DELETE']) assert.deepEqual(accessVerdict(entry('write'), method, '/api/ext/tasks'), { ok: true });
});

// ---------------------------------------------------------------- the shared dialog's dictation

test("a permit to dictate governs the dialog's dictation and no other route", () => {
  assert.equal(bearerScope('/ws/ext/dictate', '/ws/ext/dictate'), 'dictation');
  assert.equal(bearerScope(undefined, '/ws/ext/dictate?x=1'), 'dictation');
  for (const route of ['/ws', '/ws/term', '/ws/dictate', '/ws/ext/dictatex', '/ws/ext/dictate/more', '/ws/ext']) assert.equal(bearerScope(route, route), null);
  assert.equal(bearerScope('/*', '/ws/ext/dictate'), null);
});

test('the permit is the subprotocol that goes with twb-dictate', () => {
  assert.equal(presentedPermit('twb-dictate, abc_-123'), 'abc_-123');
  assert.equal(presentedPermit('twb-dictate,abc'), 'abc');
  assert.equal(presentedPermit('abc, twb-dictate'), 'abc');
  for (const header of [undefined, '', 'twb-dictate', 'abc', 'abc, def', 'twb-dictate, abc, def', 'twb-dictate, twb-dictate']) {
    assert.equal(presentedPermit(header), null, String(header));
  }
});
