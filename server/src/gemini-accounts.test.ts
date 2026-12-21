import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import type { GeminiAccountsInfo, HostStatus } from '../../shared/types.js';
import type { TmuxExec } from './exec.js';
import { fakeExec, putLogin, stub, tokenDoc, tokenFile } from './fixtures/gemini-machine.js';
import { GeminiAccounts } from './gemini-accounts.js';
import { GeminiStore } from './gemini-store.js';
import type { HostMonitor } from './host.js';

function withDir(fn: (dir: string) => void | Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-gemini-accounts-'));
    try {
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

interface FakeMachine {
  id: string;
  home: string;
  monitor: HostMonitor;
  /** The times the machine script ran. */
  runs: () => number;
  setStatus(status: HostStatus): void;
}

/** A machine `id` whose scripts run for real in `dir/<id>` as HOME; `login` is what its agy is signed in with. */
function machine(dir: string, id: string, login?: string): FakeMachine {
  const home = join(dir, id);
  mkdirSync(home, { recursive: true });
  if (login) putLogin(home, login);
  const exec = fakeExec(home);
  let runs = 0;
  const shell = exec.shell.bind(exec);
  exec.shell = (...args: Parameters<TmuxExec['shell']>) => {
    runs++;
    return shell(...args);
  };
  const events = new EventEmitter();
  const monitor = Object.assign(events, { id, name: id, exec, hostConfig: { local: false }, snapshot: { id, name: id, status: 'ok' as HostStatus, sessions: [] } }) as unknown as HostMonitor;
  return {
    id,
    home,
    monitor,
    runs: () => runs,
    setStatus(status) {
      (monitor.snapshot as { status: HostStatus }).status = status;
      events.emit('change');
    },
  };
}

function hub(dir: string, ...machines: FakeMachine[]) {
  const store = new GeminiStore(dir);
  const hosts = new Map(machines.map((m) => [m.id, m.monitor]));
  let now = 1_000_000;
  const accounts = new GeminiAccounts(store, hosts, () => now);
  const changes: GeminiAccountsInfo[] = [];
  accounts.on('change', (info: GeminiAccountsInfo) => changes.push(info));
  return { store, accounts, changes, hosts, tick: (ms: number) => (now += ms) };
}

const ANA = 'agy:ana@example.com';

// ---------------------------------------------------------------- inspecting a machine

test('inspecting a machine whose login is of an unknown email adopts the account and shows the machine on it', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { store, accounts, changes } = hub(dir, dev);
  await accounts.inspect('dev-box');
  assert.equal(store.get(ANA)?.alias, 'ana');
  assert.equal(store.get(ANA)?.token, tokenDoc('ana@example.com'));
  const info = accounts.info();
  assert.deepEqual(info.accounts.map((a) => [a.id, a.email, a.activeOn, a.pending, a.needsLogin]), [[ANA, 'ana@example.com', ['dev-box'], [], false]]);
  assert.equal(changes.length, 1);
}));

test('the panel gets no login, whatever the account', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { accounts } = hub(dir, dev);
  await accounts.inspect('dev-box');
  const text = JSON.stringify(accounts.info());
  assert.doesNotMatch(text, /fake-refresh|fake-access|token/);
}));

test('inspecting a machine whose login is of an email the owner removed does not adopt it', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('trabajo@example.com'));
  const { store, accounts } = hub(dir, dev);
  await accounts.inspect('dev-box');
  accounts.remove('agy:trabajo@example.com');
  await accounts.inspect('dev-box', true);
  assert.deepEqual(store.accounts, []);
  assert.deepEqual(accounts.info().accounts, []);
  assert.deepEqual([...accounts.removedEmails()], ['trabajo@example.com']);
  // The machine's agy stays signed in, as it was.
  assert.equal(JSON.parse(readFileSync(tokenFile(dev.home), 'utf8')).id_token_email, 'trabajo@example.com');
}));

test('inspecting a machine with no login shows it with no account', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const { store, accounts } = hub(dir, dev);
  await accounts.inspect('dev-box');
  assert.deepEqual(accounts.info().accounts, []);
  assert.equal(store.hostEmail('dev-box'), null);
  assert.equal(accounts.machine('dev-box')?.os, 'Linux');
}));

test('a machine that signed out of agy leaves its account, which stays', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { accounts } = hub(dir, dev);
  await accounts.inspect('dev-box');
  rmSync(tokenFile(dev.home));
  await accounts.inspect('dev-box', true);
  assert.deepEqual(accounts.info().accounts.map((a) => [a.id, a.activeOn]), [[ANA, []]]);
}));

test('a machine whose agy signed in with another account is shown on it at once, and the panel is told', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { accounts, changes } = hub(dir, dev);
  await accounts.inspect('dev-box');
  putLogin(dev.home, tokenDoc('trabajo@example.com'));
  const before = changes.length;
  await accounts.inspect('dev-box', true);
  assert.equal(changes.length, before + 1);
  assert.deepEqual(changes.at(-1)!.accounts.map((a) => [a.id, a.activeOn]), [[ANA, []], ['agy:trabajo@example.com', ['dev-box']]]);
  // Nothing new, nothing sent.
  await accounts.inspect('dev-box', true);
  assert.equal(changes.length, before + 1);
}));

test('two machines on one account show it once, with both', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const mac = machine(dir, 'mac', tokenDoc('ana@example.com'));
  const { accounts } = hub(dir, dev, mac);
  await Promise.all([accounts.inspect('dev-box'), accounts.inspect('mac')]);
  assert.deepEqual(accounts.info().accounts.map((a) => [a.id, a.activeOn]), [[ANA, ['dev-box', 'mac']]]);
}));

test('a machine of the hub that the panel no longer has is not shown on an account', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { accounts, hosts } = hub(dir, dev);
  await accounts.inspect('dev-box');
  hosts.delete('dev-box');
  assert.deepEqual(accounts.info().accounts[0].activeOn, []);
}));

test('forgetting a machine leaves its account and tells the panel', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { store, accounts, hosts, changes } = hub(dir, dev);
  await accounts.inspect('dev-box');
  hosts.delete('dev-box');
  const before = changes.length;
  accounts.forget('dev-box');
  assert.equal(store.hostEmail('dev-box'), null);
  assert.equal(accounts.machine('dev-box'), undefined);
  assert.equal(changes.length, before + 1);
}));

test('the machines say whether agy is installed there, and the runners are those that have it', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const none = machine(dir, 'old-box');
  stub(join(dev.home, '.local', 'bin'), 'agy', 'exit 0');
  const { accounts } = hub(dir, dev, none);
  await Promise.all([accounts.inspect('dev-box'), accounts.inspect('old-box')]);
  assert.deepEqual(accounts.machines(), [
    { id: 'dev-box', os: 'Linux', agy: join(dev.home, '.local', 'bin', 'agy') },
    { id: 'old-box', os: 'Linux', agy: null },
  ]);
  assert.deepEqual(accounts.info().runners, [{ id: 'dev-box', name: 'dev-box' }]);
}));

test('a machine that cannot be read keeps what the hub knew of it, and the hub says so in Spanish without the login', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { store, accounts } = hub(dir, dev);
  await accounts.inspect('dev-box');
  dev.monitor.exec.shell = async () => {
    throw new Error('ssh: connect to host dev-box port 22: Connection refused');
  };
  const warn = mock.method(console, 'warn', () => {});
  try {
    await accounts.inspect('dev-box', true);
    assert.match(String(warn.mock.calls[0].arguments[0]), /\[gemini\] dev-box: no se pudo leer su login de agy/);
    assert.doesNotMatch(warn.mock.calls.map((c) => c.arguments.join(' ')).join('\n'), /fake-refresh|fake-access/);
  } finally {
    warn.mock.restore();
  }
  assert.equal(store.hostEmail('dev-box'), 'ana@example.com');
  assert.equal(accounts.machine('dev-box')?.os, 'Linux');
}));

test('an unknown machine is not inspected', withDir(async (dir) => {
  const { accounts } = hub(dir);
  await accounts.inspect('nobody');
  assert.deepEqual(accounts.info().accounts, []);
}));

// ---------------------------------------------------------------- when machines are inspected

test('a machine is not read again within a minute unless asked to, and never twice at once', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { accounts, tick } = hub(dir, dev);
  await Promise.all([accounts.inspect('dev-box'), accounts.inspect('dev-box', true)]);
  assert.equal(dev.runs(), 1);
  await accounts.inspect('dev-box');
  assert.equal(dev.runs(), 1);
  await accounts.inspect('dev-box', true);
  assert.equal(dev.runs(), 2);
  tick(61_000);
  await accounts.inspect('dev-box');
  assert.equal(dev.runs(), 3);
}));

test('a machine is read when it connects, and every 5 minutes after that while it stays connected', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  dev.setStatus('connecting');
  const { accounts, store, tick } = hub(dir, dev);
  accounts.watch(dev.monitor);
  assert.equal(dev.runs(), 0);
  dev.setStatus('ok');
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(dev.runs(), 1);
  assert.equal(store.hostEmail('dev-box'), 'ana@example.com');

  // Nothing is due yet; a poll that changes nothing does not read it.
  tick(4 * 60_000);
  await accounts.inspectDue();
  assert.equal(dev.runs(), 1);
  tick(61_000);
  await accounts.inspectDue();
  assert.equal(dev.runs(), 2);

  // A machine that is not connected is not read.
  tick(6 * 60_000);
  dev.setStatus('error');
  await accounts.inspectDue();
  assert.equal(dev.runs(), 2);
}));

test('a machine already connected when the hub starts to watch it is read at once', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { accounts } = hub(dir, dev);
  accounts.watch(dev.monitor);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(dev.runs(), 1);
}));

// ---------------------------------------------------------------- removing, adding, renaming

test('removing an account forgets its login, tells the panel, and the machines on it stay signed in', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('trabajo@example.com'));
  const { store, accounts, changes } = hub(dir, dev);
  await accounts.inspect('dev-box');
  accounts.remove('agy:trabajo@example.com');
  assert.deepEqual(accounts.info().accounts, []);
  assert.equal(changes.at(-1)?.accounts.length, 0);
  assert.equal(store.get('agy:trabajo@example.com'), undefined);
  assert.equal(JSON.parse(readFileSync(tokenFile(dev.home), 'utf8')).id_token_email, 'trabajo@example.com');
  assert.throws(() => accounts.remove('agy:trabajo@example.com'), /Cuenta desconocida/);
}));

test('adding the removed account again (a new login) brings it back, and the machine is shown on it again', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('trabajo@example.com'));
  const { accounts } = hub(dir, dev);
  await accounts.inspect('dev-box');
  accounts.remove('agy:trabajo@example.com');
  const added = accounts.addLogin(tokenDoc('trabajo@example.com', 'b'));
  assert.deepEqual([added.id, added.alias], ['agy:trabajo@example.com', 'trabajo']);
  assert.deepEqual([...accounts.removedEmails()], []);
  assert.deepEqual(accounts.info().accounts.map((a) => [a.id, a.activeOn]), [['agy:trabajo@example.com', ['dev-box']]]);
}));

test('a new login of an account that needs one takes it and clears the mark, keeping the alias', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const { store, accounts } = hub(dir, dev);
  await accounts.inspect('dev-box');
  accounts.rename(ANA, 'personal');
  store.markNeedsLogin(ANA, 'revocado');
  assert.equal(accounts.info().accounts[0].needsLogin, true);
  accounts.addLogin(tokenDoc('ana@example.com', 'b'));
  const [acc] = accounts.info().accounts;
  assert.deepEqual([acc.alias, acc.needsLogin, acc.usageError], ['personal', false, undefined]);
  assert.equal(store.get(ANA)?.token, tokenDoc('ana@example.com', 'b'));
}));

test('renaming tells the panel, and a name another account has is refused', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const mac = machine(dir, 'mac', tokenDoc('bea@example.com'));
  const { accounts, changes } = hub(dir, dev, mac);
  await Promise.all([accounts.inspect('dev-box'), accounts.inspect('mac')]);
  const before = changes.length;
  accounts.rename(ANA, 'personal');
  assert.equal(changes.length, before + 1);
  assert.deepEqual(accounts.info().accounts.map((a) => a.alias), ['personal', 'bea']);
  assert.throws(() => accounts.rename('agy:bea@example.com', 'personal'), /Ya hay una cuenta llamada personal/);
}));

test('an account shows its plan, its last reading with its time, and the pending switches to it', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const mac = machine(dir, 'mac');
  const { store, accounts } = hub(dir, dev, mac);
  await accounts.inspect('dev-box');
  store.setPlan(ANA, 'Google AI Pro');
  store.setReading(ANA, { g5: { used: 4, reset: 99 } }, 1234);
  store.setUsageError(ANA, 'agy no contesta');
  store.observe('mac', { email: 'bea@example.com', document: tokenDoc('bea@example.com') });
  store.setPending('mac', 'ana@example.com', 5);
  accounts.setWaiting('mac', ['%4']);
  const [ana] = accounts.info().accounts;
  assert.deepEqual(ana, {
    id: ANA,
    alias: 'ana',
    email: 'ana@example.com',
    plan: 'Google AI Pro',
    buckets: { g5: { used: 4, reset: 99 } },
    readAt: 1234,
    usageError: 'agy no contesta',
    activeOn: ['dev-box'],
    pending: [{ host: 'mac', waiting: ['%4'] }],
    needsLogin: false,
  });
}));

test('the accounts survive a restart of the hub', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const first = hub(dir, dev);
  await first.accounts.inspect('dev-box');
  first.accounts.rename(ANA, 'personal');
  const second = hub(dir, dev);
  assert.deepEqual(second.accounts.info().accounts.map((a) => [a.alias, a.activeOn]), [['personal', ['dev-box']]]);
}));
