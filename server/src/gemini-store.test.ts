import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { AccountStore } from './account-store.js';
import { claudeBackend } from './claude-backend.js';
import { tokenDoc } from './fixtures/gemini-machine.js';
import { GeminiStore, geminiAccountId } from './gemini-store.js';

function withDir(fn: (dir: string) => void | Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-gemini-store-'));
    try {
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

const login = (email: string, n = 'a', expiry?: string) => ({ email, document: tokenDoc(email, n, expiry) });
const ANA = 'agy:ana@example.com';

test('an account is known by its email, apart from a Claude account of the same address', () => {
  assert.equal(geminiAccountId('Ana@Example.com'), ANA);
});

test('the accounts are kept in gemini-accounts.json, readable only by the hub, and leave accounts.json untouched', withDir((dir) => {
  const claude = new AccountStore(dir, claudeBackend());
  claude.observe('mac', { oauthAccount: { accountUuid: 'a', organizationUuid: 'o', emailAddress: 'ana@example.com' }, cred: { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600_000, scopes: [] } });
  const before = readFileSync(join(dir, 'accounts.json'), 'utf8');

  const store = new GeminiStore(dir);
  store.addLogin(tokenDoc('ana@example.com'));
  store.observe('dev-box', login('trabajo@example.com'));

  assert.equal(readFileSync(join(dir, 'accounts.json'), 'utf8'), before);
  const file = join(dir, 'gemini-accounts.json');
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(
    JSON.parse(readFileSync(file, 'utf8')).accounts.map((a: { id: string }) => a.id),
    [ANA, 'agy:trabajo@example.com'],
  );
  // The same address on Claude and on Gemini are two accounts of two stores.
  assert.equal(claude.accounts.length, 1);
  assert.equal(store.accounts.length, 2);
}));

test('a store with no file starts empty and writes none until something changes', withDir((dir) => {
  const store = new GeminiStore(dir);
  assert.deepEqual(store.accounts, []);
  assert.equal(store.hostEmail('dev-box'), null);
  assert.equal(existsSync(join(dir, 'gemini-accounts.json')), false);
}));

test('a machine seen with no login writes no file; the file comes with the first account or login, and keeps what was seen before', withDir((dir) => {
  const store = new GeminiStore(dir);
  assert.equal(store.observe('dev-box', null), true);
  assert.equal(existsSync(join(dir, 'gemini-accounts.json')), false);
  store.observe('mac', login('ana@example.com'));
  assert.equal(JSON.parse(readFileSync(join(dir, 'gemini-accounts.json'), 'utf8')).hosts['dev-box'].email, null);
}));

test('the accounts, their logins, the machines and the removed emails survive a restart', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com'));
  store.observe('mac', login('bea@example.com'));
  store.rename(ANA, 'personal');
  store.setPending('dev-box', 'bea@example.com', 1234);
  store.remove('agy:bea@example.com');

  const again = new GeminiStore(dir);
  assert.deepEqual(again.accounts.map((a) => [a.id, a.alias, a.token]), [[ANA, 'personal', tokenDoc('ana@example.com')]]);
  assert.equal(again.hostEmail('dev-box'), 'ana@example.com');
  assert.equal(again.hostEmail('mac'), 'bea@example.com');
  assert.deepEqual([...again.removedEmails()], ['bea@example.com']);
  // The switch to the removed account went with it; one to a kept account stays.
  assert.equal(again.pending('dev-box'), null);
  store.setPending('mac', 'ana@example.com', 1234);
  assert.deepEqual(new GeminiStore(dir).pending('mac'), { email: 'ana@example.com', since: 1234 });
}));

test('an unreadable file stops the hub instead of dropping every login', withDir((dir) => {
  writeFileSync(join(dir, 'gemini-accounts.json'), '{oops');
  assert.throws(() => new GeminiStore(dir), /No se puede leer/);
}));

test('a file with fewer fields than today loads with the rest empty', withDir((dir) => {
  writeFileSync(join(dir, 'gemini-accounts.json'), JSON.stringify({ accounts: [] }));
  const store = new GeminiStore(dir);
  assert.equal(store.hostEmail('x'), null);
  assert.deepEqual([...store.removedEmails()], []);
}));

// ---------------------------------------------------------------- what machines show

test('a machine whose login is of an email the hub does not keep brings the account in, alias from the address', withDir((dir) => {
  const store = new GeminiStore(dir);
  const doc = tokenDoc('ana@example.com');
  assert.equal(store.observe('dev-box', { email: 'ana@example.com', document: doc }), true);
  const acc = store.get(ANA)!;
  assert.equal(acc.alias, 'ana');
  assert.equal(acc.email, 'ana@example.com');
  assert.equal(acc.token, doc);
  assert.equal(acc.needsLogin, false);
  assert.equal(store.hostEmail('dev-box'), 'ana@example.com');
  // Looked at again with nothing new: nothing changes.
  assert.equal(store.observe('dev-box', { email: 'ana@example.com', document: doc }), false);
}));

test('two machines on one account share its one login', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com'));
  store.observe('mac', login('ana@example.com'));
  assert.equal(store.accounts.length, 1);
  assert.deepEqual(store.machinesOn(ANA), ['dev-box', 'mac']);
}));

test('two accounts with the same local part get different aliases', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('a', login('ana@one.example'));
  store.observe('b', login('ana@two.example'));
  assert.deepEqual(store.accounts.map((a) => a.alias), ['ana', 'ana-2']);
}));

test('a machine with no login shows no account, and one that signed out leaves the one it was on', withDir((dir) => {
  const store = new GeminiStore(dir);
  assert.equal(store.observe('dev-box', null), true); // the machine is seen for the first time
  assert.equal(store.observe('dev-box', null), false);
  assert.equal(store.hostEmail('dev-box'), null);
  store.observe('dev-box', login('ana@example.com'));
  assert.equal(store.observe('dev-box', null), true);
  assert.equal(store.hostEmail('dev-box'), null);
  assert.deepEqual(store.machinesOn(ANA), []);
  // The account stays: only the machine left it.
  assert.equal(store.accounts.length, 1);
}));

test('a login of an email the owner removed is not adopted, but the machine is still shown on it', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('trabajo@example.com'));
  store.remove('agy:trabajo@example.com');
  assert.equal(store.observe('dev-box', login('trabajo@example.com')), false);
  assert.deepEqual(store.accounts, []);
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
}));

test('the machine of a removed account keeps its email; a machine seen on another account moves off it', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('trabajo@example.com'));
  store.observe('mac', login('trabajo@example.com'));
  store.remove('agy:trabajo@example.com');
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
  store.observe('mac', login('ana@example.com'));
  assert.equal(store.hostEmail('mac'), 'ana@example.com');
}));

// ---------------------------------------------------------------- removing

test('removing an account forgets its login and keeps its email among the removed ones, once and in any case', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('trabajo@example.com'));
  store.remove('agy:trabajo@example.com');
  assert.equal(store.get('agy:trabajo@example.com'), undefined);
  assert.ok(!readFileSync(join(dir, 'gemini-accounts.json'), 'utf8').includes('fake-refresh'));
  assert.deepEqual([...store.removedEmails()], ['trabajo@example.com']);
  store.remove('agy:trabajo@example.com');
  assert.deepEqual([...store.removedEmails()], ['trabajo@example.com']);
}));

test('removing an account drops the switches that were going to it', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com'));
  store.observe('mac', login('trabajo@example.com'));
  store.setPending('dev-box', 'trabajo@example.com', 10);
  store.setPending('mac', 'ana@example.com', 20);
  store.remove('agy:trabajo@example.com');
  assert.equal(store.pending('dev-box'), null);
  assert.deepEqual(store.pending('mac'), { email: 'ana@example.com', since: 20 });
}));

test('adding the removed account again (a new login) keeps it again and forgets its removal', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('trabajo@example.com'));
  store.remove('agy:trabajo@example.com');
  const acc = store.addLogin(tokenDoc('trabajo@example.com', 'b'));
  assert.equal(acc.id, 'agy:trabajo@example.com');
  assert.deepEqual([...store.removedEmails()], []);
  // And the machine on it is adopted again as it is looked at.
  assert.equal(store.observe('dev-box', login('trabajo@example.com', 'b')), false);
  assert.deepEqual(store.machinesOn(acc.id), ['dev-box']);
}));

test('removing an account that is not there changes nothing', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.remove('agy:nobody@example.com');
  assert.deepEqual([...store.removedEmails()], []);
}));

// ---------------------------------------------------------------- a new login

test('a new login of a kept account replaces its login, keeps its alias and clears needsLogin', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com'));
  store.rename(ANA, 'personal');
  store.markNeedsLogin(ANA, 'agy no acepta el login');
  assert.equal(store.get(ANA)!.needsLogin, true);

  const fresh = tokenDoc('ana@example.com', 'b');
  const acc = store.addLogin(fresh);
  assert.equal(acc.alias, 'personal');
  assert.equal(acc.token, fresh);
  assert.equal(acc.needsLogin, false);
  assert.equal(acc.usageError, undefined);
  assert.equal(store.accounts.length, 1);
}));

test('a new login takes the alias the owner gave it, only when the account is new', withDir((dir) => {
  const store = new GeminiStore(dir);
  assert.equal(store.addLogin(tokenDoc('ana@example.com'), 'casa').alias, 'casa');
  assert.equal(store.addLogin(tokenDoc('ana@example.com', 'b'), 'otra').alias, 'casa');
}));

test('a document that is not agy login is refused', withDir((dir) => {
  const store = new GeminiStore(dir);
  assert.throws(() => store.addLogin('{"id_token_email": "ana@example.com"}'), /login de agy/);
  assert.deepEqual(store.accounts, []);
}));

test('a login a machine renewed (same refresh token, later expiry) is kept; an older copy is not', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com', 'a', '2026-12-21T01:00:00Z'));
  const later = tokenDoc('ana@example.com', 'a', '2026-12-21T02:00:00Z');
  assert.equal(store.observe('dev-box', { email: 'ana@example.com', document: later }), true);
  assert.equal(store.get(ANA)!.token, later);
  assert.equal(store.observe('mac', login('ana@example.com', 'a', '2026-12-21T01:00:00Z')), true); // the mac is new on it
  assert.equal(store.get(ANA)!.token, later);
}));

test('a machine\'s copy of the login with the same refresh token and a later expiry clears needsLogin and is kept', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com', 'a', '2026-12-21T01:00:00Z'));
  store.markNeedsLogin(ANA, 'agy no pudo renovar la sesión');
  const renewed = tokenDoc('ana@example.com', 'a', '2026-12-21T02:00:00Z');
  assert.equal(store.observe('dev-box', { email: 'ana@example.com', document: renewed }), true);
  assert.deepEqual([store.get(ANA)!.needsLogin, store.get(ANA)!.usageError, store.get(ANA)!.token], [false, undefined, renewed]);
}));

test('a machine\'s copy of the login that is not later than the hub\'s leaves needsLogin as it is', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com', 'a', '2026-12-21T02:00:00Z'));
  store.markNeedsLogin(ANA, 'revocado');
  store.observe('mac', login('ana@example.com', 'a', '2026-12-21T01:00:00Z'));
  store.observe('dev-box', login('ana@example.com', 'a', '2026-12-21T02:00:00Z'));
  assert.deepEqual([store.get(ANA)!.needsLogin, store.get(ANA)!.usageError], [true, 'revocado']);
}));

test('a login with another refresh token clears needsLogin and replaces the login', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com', 'a', '2026-12-21T01:00:00Z'));
  store.markNeedsLogin(ANA, 'revocado');
  // The owner signed in again by hand on the machine: another refresh token.
  const signedAgain = tokenDoc('ana@example.com', 'b', '2026-12-21T03:00:00Z');
  store.observe('dev-box', { email: 'ana@example.com', document: signedAgain });
  assert.equal(store.get(ANA)!.needsLogin, false);
  assert.equal(store.get(ANA)!.token, signedAgain);
}));

test('two logins of one account on two machines: the hub keeps the one that expires later, in either order and again and again', withDir((dir) => {
  const fresh = tokenDoc('ana@example.com', 'b', '2026-12-21T09:00:00Z');
  const old = tokenDoc('ana@example.com', 'a', '2026-11-30T09:00:00Z');
  for (const order of [['dev-box', 'mac'], ['mac', 'dev-box']]) {
    mkdirSync(join(dir, order.join('-')));
    const store = new GeminiStore(join(dir, order.join('-')));
    const docs: Record<string, string> = { 'dev-box': fresh, mac: old };
    for (let round = 0; round < 3; round++) {
      for (const host of order) store.observe(host, { email: 'ana@example.com', document: docs[host]! });
      assert.equal(store.get(ANA)!.token, fresh);
    }
    assert.deepEqual(store.machinesOn(ANA).sort(), ['dev-box', 'mac']);
  }
}));

test('an older login with another refresh token leaves needsLogin, usageError and the token as they are, and observe reports no change', withDir((dir) => {
  const store = new GeminiStore(dir);
  const fresh = tokenDoc('ana@example.com', 'b', '2026-12-21T09:00:00Z');
  store.observe('dev-box', { email: 'ana@example.com', document: fresh });
  store.setUsageError(ANA, 'agy no pudo renovar la sesión (1 de 3)');
  store.observe('mac', login('ana@example.com', 'a', '2026-11-30T09:00:00Z')); // the mac is new on it
  assert.equal(store.observe('mac', login('ana@example.com', 'a', '2026-11-30T09:00:00Z')), false);
  assert.deepEqual([store.get(ANA)!.token, store.get(ANA)!.needsLogin, store.get(ANA)!.usageError], [fresh, false, 'agy no pudo renovar la sesión (1 de 3)']);
  assert.equal(store.hostEmail('mac'), 'ana@example.com');
}));

test('a login with another refresh token that expires at the same moment changes nothing', withDir((dir) => {
  const store = new GeminiStore(dir);
  const mine = tokenDoc('ana@example.com', 'a', '2026-12-21T09:00:00Z');
  store.observe('dev-box', { email: 'ana@example.com', document: mine });
  store.setUsageError(ANA, 'lento');
  store.observe('mac', login('ana@example.com', 'b', '2026-12-21T09:00:00Z'));
  assert.deepEqual([store.get(ANA)!.token, store.get(ANA)!.usageError], [mine, 'lento']);
}));

test('an account marked as needing a login keeps its login and its mark when another machine\'s login with another refresh token expires earlier', withDir((dir) => {
  const store = new GeminiStore(dir);
  const mine = tokenDoc('ana@example.com', 'a', '2026-12-21T09:00:00Z');
  store.observe('dev-box', { email: 'ana@example.com', document: mine });
  store.markNeedsLogin(ANA, 'revocado');
  const older = tokenDoc('ana@example.com', 'b', '2026-11-30T09:00:00Z');
  store.observe('mac', { email: 'ana@example.com', document: older }); // the mac is new on it
  assert.equal(store.observe('mac', { email: 'ana@example.com', document: older }), false);
  assert.deepEqual([store.get(ANA)!.token, store.get(ANA)!.needsLogin, store.get(ANA)!.usageError], [mine, true, 'revocado']);
}));

test('two logins agy can renew neither: the account stays marked and keeps the later login, looked at again and again', withDir((dir) => {
  const store = new GeminiStore(dir);
  const later = tokenDoc('ana@example.com', 'b', '2026-12-21T09:00:00Z');
  const older = tokenDoc('ana@example.com', 'a', '2026-11-30T09:00:00Z');
  store.observe('dev-box', { email: 'ana@example.com', document: later });
  store.markNeedsLogin(ANA, 'revocado');
  for (let round = 0; round < 4; round++) {
    store.observe('mac', { email: 'ana@example.com', document: older });
    store.observe('dev-box', { email: 'ana@example.com', document: later });
    assert.deepEqual([store.get(ANA)!.token, store.get(ANA)!.needsLogin, store.get(ANA)!.usageError], [later, true, 'revocado']);
  }
}));

// ---------------------------------------------------------------- the rest of an account

test('renaming trims the alias, refuses an empty one and one another account has', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('a', login('ana@example.com'));
  store.observe('b', login('bea@example.com'));
  store.rename(ANA, '  casa  ');
  assert.equal(store.get(ANA)!.alias, 'casa');
  assert.throws(() => store.rename(ANA, '  '), /Escribe un nombre/);
  assert.throws(() => store.rename('agy:bea@example.com', 'casa'), /Ya hay una cuenta llamada casa/);
  assert.throws(() => store.rename('agy:nobody@example.com', 'x'), /Cuenta desconocida/);
}));

test('a reading keeps its buckets and time, and clears the error and the need of a new login', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('a', login('ana@example.com'));
  store.setUsageError(ANA, 'agy no contesta');
  assert.equal(store.get(ANA)!.usageError, 'agy no contesta');
  assert.equal(store.get(ANA)!.needsLogin, false);
  store.markNeedsLogin(ANA, 'revocado');
  assert.equal(store.get(ANA)!.usageError, 'revocado');
  const buckets = { g5: { used: 10, reset: 100 }, gw: { used: 20, reset: 200 } };
  store.setReading(ANA, buckets, 1000);
  const acc = store.get(ANA)!;
  assert.deepEqual([acc.buckets, acc.readAt, acc.usageError, acc.needsLogin], [buckets, 1000, undefined, false]);
  // A failed reading keeps the last one with its time.
  store.setUsageError(ANA, 'agy no contesta');
  assert.deepEqual([store.get(ANA)!.buckets, store.get(ANA)!.readAt], [buckets, 1000]);
}));

test('the document agy wrote back after a reading, and the plan its status line reported, are kept', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('a', login('ana@example.com'));
  const renewed = tokenDoc('ana@example.com', 'a', '2026-12-21T09:00:00Z');
  store.updateToken(ANA, renewed);
  store.setPlan(ANA, 'Google AI Pro', 100);
  const again = new GeminiStore(dir).get(ANA)!;
  assert.equal(again.token, renewed);
  assert.equal(again.plan, 'Google AI Pro');
}));

test('setPlan keeps the plan of the freshest reading, says whether it changed, and survives a restart', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('a', login('ana@example.com'));
  assert.equal(store.setPlan(ANA, 'Google AI Pro', 100), true);
  assert.equal(store.setPlan(ANA, 'Google AI Pro', 200), false);
  assert.equal(store.setPlan(ANA, 'Google AI Free', 150), false);
  assert.equal(store.get(ANA)!.plan, 'Google AI Pro');
  assert.equal(store.setPlan(ANA, 'Google AI Ultra', 300), true);
  assert.equal(store.setPlan('agy:nadie@example.com', 'x', 400), false);
  assert.equal(new GeminiStore(dir).get(ANA)!.plan, 'Google AI Ultra');
  assert.equal(store.setPlan(ANA, 'Google AI Pro', 250), false);
}));

test('a machine forgotten by the hub is no longer on any account, and its pending switch goes', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com'));
  store.setPending('dev-box', 'ana@example.com', 5);
  store.forgetHost('dev-box');
  assert.equal(store.hostEmail('dev-box'), null);
  assert.equal(store.pending('dev-box'), null);
  assert.deepEqual(store.machinesOn(ANA), []);
}));

test('a pending switch is set, replaced and cleared per machine, without touching the email the machine shows', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com'));
  store.setPending('dev-box', 'trabajo@example.com', 1);
  store.setPending('dev-box', 'casa@example.com', 2);
  assert.deepEqual(store.pending('dev-box'), { email: 'casa@example.com', since: 2 });
  assert.equal(store.hostEmail('dev-box'), 'ana@example.com');
  store.setPending('dev-box', null);
  assert.equal(store.pending('dev-box'), null);
}));

test('a pending switch keeps the account the machine was on, and whether it waited for a working pane and its «Actividad» entry was made, across a restart of the hub', withDir((dir) => {
  const store = new GeminiStore(dir);
  store.observe('dev-box', login('ana@example.com'));
  store.setPending('dev-box', 'trabajo@example.com', 1, 'ana@example.com');
  assert.deepEqual(store.pending('dev-box'), { email: 'trabajo@example.com', since: 1, from: 'ana@example.com' });
  store.markPending('dev-box', 'waited');
  store.markPending('dev-box', 'ready');
  const again = new GeminiStore(dir);
  assert.deepEqual(again.pending('dev-box'), { email: 'trabajo@example.com', since: 1, from: 'ana@example.com', waited: true, ready: true });
  // A new switch starts over: its own entry, its own wait.
  again.setPending('dev-box', 'casa@example.com', 2, 'ana@example.com');
  assert.deepEqual(again.pending('dev-box'), { email: 'casa@example.com', since: 2, from: 'ana@example.com' });
  // A machine that had no login says so; marking a machine with no switch does nothing.
  again.setPending('dev-box', 'casa@example.com', 3, null);
  assert.deepEqual(again.pending('dev-box'), { email: 'casa@example.com', since: 3, from: null });
  again.setPending('dev-box', null);
  again.markPending('dev-box', 'ready');
  assert.equal(again.pending('dev-box'), null);
}));
