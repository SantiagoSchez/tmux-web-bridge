import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mock, test } from 'node:test';
import { machine, hub, tokenDoc, withDir } from './fixtures/gemini-hub.js';
import { tokenFile } from './fixtures/gemini-machine.js';

// Adding an account: agy's own login runs on a machine of the hub, in a temporary home, through a fake
// agy on that machine's PATH (see fixtures/gemini-hub.ts). Nothing here reaches Google or this machine's agy.

const ANA = 'agy:ana@example.com';
/** Waits for what a machine's script leaves behind to be gone: the script removes its home when it ends. */
async function until(check: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 25));
  assert.ok(check(), 'the machine still holds a temporary home');
}

// ---------------------------------------------------------------- who can run agy

test('the runners are the hub\'s own machine first, then the connected Linux machines with agy in the panel\'s order, never a Mac', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const mac = machine(dir, 'mac', { os: 'Darwin' });
  const old = machine(dir, 'old-box', { agy: false });
  const down = machine(dir, 'down-box');
  const own = machine(dir, 'own', { local: true });
  const other = machine(dir, 'other-box');
  const { accounts } = await hub(dir, dev, mac, old, down, own, other);
  down.setStatus('error');
  assert.deepEqual(accounts.info().runners, [
    { id: 'own', name: 'own name' },
    { id: 'dev-box', name: 'dev-box name' },
    { id: 'other-box', name: 'other-box name' },
  ]);
}));

test('no runner is offered when no connected Linux machine has agy', withDir(async (dir) => {
  const { accounts } = await hub(dir, machine(dir, 'mac', { os: 'Darwin' }), machine(dir, 'old-box', { agy: false }));
  assert.deepEqual(accounts.info().runners, []);
  await assert.rejects(accounts.loginStart('mac'), /Linux/);
  await assert.rejects(accounts.loginStart('old-box'), /Linux/);
  assert.equal(accounts.info().login, undefined);
}));

test('the panel is told when a machine connects or disconnects, since the runners are the connected ones', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const { accounts, changes } = await hub(dir, dev);
  accounts.watch(dev.monitor);
  const before = changes.length;
  dev.setStatus('error');
  assert.equal(changes.length, before + 1);
  assert.deepEqual(changes.at(-1)?.runners, []);
}));

// ---------------------------------------------------------------- the login

test('a login gives agy\'s link, refuses a wrong code, accepts another and keeps the account, leaving no temporary home', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', { login: tokenDoc('personal@example.com', 'p') });
  dev.agy.setLoginToken(tokenDoc('ana@example.com'));
  const { store, accounts, changes } = await hub(dir, dev);
  const added: string[] = [];
  accounts.on('added', (id: string) => added.push(id));
  const log = mock.method(console, 'log', () => {});
  try {
    await accounts.loginStart('dev-box');
    assert.deepEqual(accounts.info().login, { host: 'dev-box', url: 'https://accounts.example.test/auth?n=1' });
    // agy runs in a temporary home and with no keyring to reach, so it cannot touch the machine's own login.
    assert.notEqual(dev.agy.note('login-home')!.trim(), dev.home);
    assert.equal(dev.agy.note('login-dbus'), '[]\n');

    // A wrong code: agy's refusal is shown, nothing is kept, and the owner can try again with the new link agy gives.
    assert.equal(await accounts.loginFinish('wrong-code'), null);
    assert.match(accounts.info().login?.error ?? '', /Malformed auth code/);
    assert.equal(accounts.info().login?.url, 'https://accounts.example.test/auth?n=2');
    assert.equal(store.get(ANA), undefined);
    await until(() => dev.leftovers().length === 1); // the refused run's home is gone; the new run waits in its own

    // The right code.
    const done = await accounts.loginFinish('good-code');
    assert.deepEqual(done, { id: ANA, alias: 'ana', email: 'ana@example.com' });
    assert.equal(store.get(ANA)?.token, tokenDoc('ana@example.com'));
    assert.equal(accounts.info().login, undefined);
    assert.equal(changes.at(-1)?.login, undefined);
    assert.deepEqual(added, [ANA]);
    await until(() => dev.leftovers().length === 0);

    // The machine's own agy stays on its own account.
    assert.equal(JSON.parse(readFileSync(tokenFile(dev.home), 'utf8')).id_token_email, 'personal@example.com');
    // Neither the code nor the login went to the log.
    assert.doesNotMatch(log.mock.calls.map((c) => c.arguments.join(' ')).join('\n'), /good-code|wrong-code|fake-refresh|fake-access/);
  } finally {
    log.mock.restore();
    await accounts.loginCancel();
  }
}));

test('a login of an account the hub keeps, marked as needing one, keeps its alias and clears the need', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  dev.agy.setLoginToken(tokenDoc('ana@example.com', 'new'));
  const { store, accounts } = await hub(dir, dev);
  store.addLogin(tokenDoc('ana@example.com', 'old'), 'personal');
  store.markNeedsLogin(ANA, 'agy refused the login');
  await accounts.loginStart('dev-box');
  await accounts.loginFinish('good-code');
  assert.equal(store.get(ANA)?.alias, 'personal');
  assert.equal(store.get(ANA)?.needsLogin, false);
  assert.equal(store.get(ANA)?.token, tokenDoc('ana@example.com', 'new'));
}));

test('an abandoned login ends after 15 minutes and its temporary home is removed', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const { store, accounts, timers, changes } = await hub(dir, dev);
  await accounts.loginStart('dev-box');
  assert.equal(dev.leftovers().length, 1, 'agy is waiting for the code in a temporary home');
  assert.deepEqual(timers.waiting(), [15 * 60_000]);
  await timers.fire();
  assert.equal(accounts.info().login, undefined);
  assert.equal(changes.at(-1)?.login, undefined);
  await until(() => dev.leftovers().length === 0);
  assert.equal(store.get(ANA), undefined);
  await assert.rejects(accounts.loginFinish('good-code'), /sesión/);
}));

test('cancelling a login ends it, removes its home and leaves no timer behind', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const { accounts, timers } = await hub(dir, dev);
  await accounts.loginStart('dev-box');
  await accounts.loginCancel();
  assert.equal(accounts.info().login, undefined);
  assert.deepEqual(dev.leftovers(), []);
  assert.deepEqual(timers.waiting(), []);
}));

test('only one login at a time: starting another ends the open one and removes its home', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const other = machine(dir, 'other-box');
  const { accounts } = await hub(dir, dev, other);
  await accounts.loginStart('dev-box');
  await accounts.loginStart('other-box');
  assert.equal(accounts.info().login?.host, 'other-box');
  await until(() => dev.leftovers().length === 0);
  assert.equal(other.leftovers().length, 1);
  await accounts.loginCancel();
}));

test('a code with nobody asking, or an empty one, is refused', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const { accounts } = await hub(dir, dev);
  await assert.rejects(accounts.loginFinish('good-code'), /sesión/);
  await accounts.loginStart('dev-box');
  await assert.rejects(accounts.loginFinish('  \n'), /código/);
  await accounts.loginCancel();
}));

test('a login that agy cannot even start says so and stays open to be closed', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const { accounts } = await hub(dir, dev);
  dev.monitor.exec.spawnShell = () => {
    throw new Error('ssh: connect to host dev-box port 22: Connection refused');
  };
  await accounts.loginStart('dev-box');
  assert.match(accounts.info().login?.error ?? '', /Connection refused/);
  assert.equal(accounts.info().login?.url, undefined);
  await accounts.loginCancel();
  assert.equal(accounts.info().login, undefined);
}));
