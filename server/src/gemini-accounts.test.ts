import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import type { AgentId } from '../../shared/agents.js';
import type { ActivityAccount, GeminiAccountsInfo, HostStatus, PaneInfo, PaneState } from '../../shared/types.js';
import type { TmuxExec } from './exec.js';
import { hub as usageHub, machine as usageMachine } from './fixtures/gemini-hub.js';
import { fakeExec, putLogin, stub, tokenDoc, tokenFile } from './fixtures/gemini-machine.js';
import { GeminiAccounts } from './gemini-accounts.js';
import { GeminiStore } from './gemini-store.js';
import { GeminiUsage } from './gemini-usage.js';
import type { HostMonitor } from './host.js';
import { UsageHistory } from './usage.js';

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
  /** The tmux commands the hub ran on the machine, as argument arrays. */
  tmux: string[][];
  /** What the machine's `agy` was called with, one call per line (`server stop`); empty when it never ran. */
  agyCalls: () => string[];
  /** The machine's panes as its next poll reports them (every pane in one window); tells the hub as a poll that changed something does. */
  setPanes(panes: PaneInfo[]): void;
  setStatus(status: HostStatus): void;
}

/** Installs an agy on the machine, where the switch's script finds it (~/.local/bin): it notes its arguments, and exits as asked. */
function withAgy(m: FakeMachine, exit = 0): FakeMachine {
  stub(join(m.home, '.local', 'bin'), 'agy', `echo "$*" >> "$HOME/agy.log"; exit ${exit}`);
  return m;
}

/** An agy or Claude Code pane in `state` (the kit marks the agent of a pane that holds a state). */
function pane(id: string, agent: AgentId | null, state: PaneState | null, extra: Partial<PaneInfo> = {}): PaneInfo {
  return { id, index: 0, active: false, command: agent ?? 'zsh', agent, ...(agent && state ? { agentMark: agent } : {}), path: '/work', title: '', icon: '', state, width: 80, height: 24, left: 0, top: 0, dead: false, inMode: false, ...extra };
}

/** A machine `id` whose scripts run for real in `dir/<id>` as HOME; `login` is what its agy is signed in with. */
function machine(dir: string, id: string, login?: string): FakeMachine {
  const home = join(dir, id);
  mkdirSync(home, { recursive: true });
  if (login) putLogin(home, login);
  const exec = fakeExec(home);
  const tmux: string[][] = [];
  exec.run = async (args: string[]) => {
    tmux.push(args);
    return '';
  };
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
    tmux,
    agyCalls: () => (existsSync(join(home, 'agy.log')) ? readFileSync(join(home, 'agy.log'), 'utf8').trim().split('\n') : []),
    setPanes(panes) {
      const windows = [{ id: '@1', index: 0, name: 'w', active: true, icon: '', state: null, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes }];
      (monitor.snapshot as { sessions: unknown }).sessions = [{ id: '$1', name: 's', created: 0, num: null, icon: '', attached: 0, windows }];
      events.emit('change');
    },
    setStatus(status) {
      (monitor.snapshot as { status: HostStatus }).status = status;
      events.emit('change');
    },
  };
}

/**
 * Records every look at a machine that is started, by a test or by the hub on its own. The function it gives
 * resolves once they have all ended, and starts none, so a look the hub did not start is still missing.
 */
function looks(accounts: GeminiAccounts): () => Promise<void> {
  const jobs: Promise<void>[] = [];
  const kept = (job: Promise<void>) => (jobs.push(job), job);
  const inspect = accounts.inspect.bind(accounts);
  const checkPending = accounts.checkPending.bind(accounts);
  accounts.inspect = (...args) => kept(inspect(...args));
  accounts.checkPending = (hostId) => kept(checkPending(hostId));
  return async () => {
    // A look may start another one, which is waited for too.
    for (let i = 0; i < jobs.length; i++) await jobs[i];
  };
}

function hub(dir: string, ...machines: FakeMachine[]) {
  const store = new GeminiStore(dir);
  const hosts = new Map(machines.map((m) => [m.id, m.monitor]));
  let now = 1_000_000;
  const accounts = new GeminiAccounts(store, hosts, () => now);
  const changes: GeminiAccountsInfo[] = [];
  accounts.on('change', (info: GeminiAccountsInfo) => changes.push(info));
  return { store, accounts, changes, hosts, idle: looks(accounts), tick: (ms: number) => (now += ms) };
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
  const { accounts, store, idle, tick } = hub(dir, dev);
  accounts.watch(dev.monitor);
  assert.equal(dev.runs(), 0);
  dev.setStatus('ok');
  await idle();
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
  const { accounts, idle } = hub(dir, dev);
  accounts.watch(dev.monitor);
  await idle();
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
  await accounts.inspect('dev-box');
  await accounts.inspect('mac');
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
  store.setPlan(ANA, 'Google AI Pro', 100);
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

test('the panel lists every machine agy is on: its kept account, the email of one the hub does not keep, or none when agy is not signed in', withDir(async (dir) => {
  const dev = withAgy(machine(dir, 'dev-box', tokenDoc('ana@example.com')));
  const mini = withAgy(machine(dir, 'mini'));
  const old = withAgy(machine(dir, 'old', tokenDoc('trabajo@example.com')));
  const bare = machine(dir, 'bare');
  const { accounts } = hub(dir, dev, mini, old, bare);
  for (const id of ['dev-box', 'mini', 'old', 'bare']) await accounts.inspect(id);
  // «old» is on an account the owner removes: its agy stays signed in, but the hub no longer keeps it.
  accounts.remove('agy:trabajo@example.com');
  assert.deepEqual(accounts.info().machines, [
    { id: 'dev-box', name: 'dev-box', account: ANA },
    { id: 'mini', name: 'mini' },
    { id: 'old', name: 'old', email: 'trabajo@example.com' },
  ]);
}));

test('a machine the hub has not inspected yet, but saw on an account, is listed; one without agy is not', withDir(async (dir) => {
  const dev = withAgy(machine(dir, 'dev-box', tokenDoc('ana@example.com')));
  const first = hub(dir, dev);
  await first.accounts.inspect('dev-box');
  const second = hub(dir, dev, machine(dir, 'bare'));
  assert.deepEqual(second.accounts.info().machines, [{ id: 'dev-box', name: 'dev-box', account: ANA }]);
}));

test('the accounts survive a restart of the hub', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', tokenDoc('ana@example.com'));
  const first = hub(dir, dev);
  await first.accounts.inspect('dev-box');
  first.accounts.rename(ANA, 'personal');
  const second = hub(dir, dev);
  assert.deepEqual(second.accounts.info().accounts.map((a) => [a.alias, a.activeOn]), [['personal', ['dev-box']]]);
}));

// ---------------------------------------------------------------- switching a machine's account

const TRABAJO = 'agy:trabajo@example.com';
const BEA = 'agy:bea@example.com';

/** The panes the hub asked the kit to reload on a machine, in order, each as `%id mode`. */
const reloads = (m: FakeMachine) =>
  m.tmux.flatMap((args) => {
    const found = /exec "\$s" reload (%\d+) (\w+)'/.exec(args.join(' '));
    return found ? [`${found[1]} ${found[2]}`] : [];
  });
/** Which login a machine's agy would read. */
const loginOf = (m: FakeMachine) => JSON.parse(readFileSync(tokenFile(m.home), 'utf8')).id_token_email as string;

/** Holds back the answer of the first of the machine's scripts that `picks`: it has run, and `release` lets the hub hear it. */
function hold(m: FakeMachine, picks: (script: string, input?: Buffer) => boolean) {
  let release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  let reach = () => {};
  const reached = new Promise<void>((r) => (reach = r));
  let holding = false;
  const shell = m.monitor.exec.shell.bind(m.monitor.exec);
  m.monitor.exec.shell = async (script, timeout, input) => {
    const held = !holding && picks(script, input);
    if (held) holding = true;
    const out = await shell(script, timeout, input);
    if (held) {
      reach();
      await gate;
    }
    return out;
  };
  return { reached, release };
}

/** The logins the hub writes on a machine from now on, the only scripts it gives an input. */
function writes(m: FakeMachine): () => number {
  let count = 0;
  const shell = m.monitor.exec.shell.bind(m.monitor.exec);
  m.monitor.exec.shell = (script, timeout, input) => {
    if (input) count++;
    return shell(script, timeout, input);
  };
  return () => count;
}
const reading = (script: string) => script.startsWith('MODE=inspect\n');
const stopping = (script: string) => /server stop/.test(script);

type Restartable = { host: string; waited: boolean; account: ActivityAccount };
type Switching = Awaited<ReturnType<typeof switching>>;

/** A machine `dev-box` on «ana» with an agy, and «trabajo» kept by the hub; `ready` collects what «Actividad» is told. */
async function switching(dir: string, panes: PaneInfo[] = []) {
  const dev = withAgy(machine(dir, 'dev-box', tokenDoc('ana@example.com')));
  dev.setPanes(panes);
  const h = hub(dir, dev);
  const ready: Restartable[] = [];
  h.accounts.on('restartable', (e: Restartable) => ready.push(e));
  await h.accounts.inspect('dev-box', true);
  h.store.addLogin(tokenDoc('trabajo@example.com'), 'trabajo');
  h.accounts.watch(dev.monitor);
  await h.idle();
  return { ...h, dev, ready };
}

const restartEntry = (from: string, to: string): ActivityAccount => ({ agent: 'agy', restart: true, from, to });
const pendingOf = (accounts: GeminiAccounts, id: string) => accounts.info().accounts.find((a) => a.id === id)?.pending;

test('a switch writes the login at once and restarts nothing: it stays pending, and «Actividad» hears at once that every agy pane is idle', withDir(async (dir) => {
  const { dev, accounts, store, changes, ready } = await switching(dir, [pane('%2', 'claude', 'idle'), pane('%4', 'agy', 'idle'), pane('%7', 'agy', 'done'), pane('%9', null, null)]);
  await accounts.switch(TRABAJO, 'dev-box');
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
  assert.deepEqual([dev.agyCalls(), dev.tmux], [[], []]);
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
  assert.deepEqual(accounts.info().accounts.map((a) => [a.id, a.activeOn, a.pending]), [[ANA, [], []], [TRABAJO, ['dev-box'], [{ host: 'dev-box', waiting: [] }]]]);
  assert.deepEqual(changes.at(-1)!.accounts.map((a) => a.pending), [[], [{ host: 'dev-box', waiting: [] }]]);
  assert.deepEqual(ready, [{ host: 'dev-box', waited: false, account: restartEntry('ana', 'trabajo') }]);

  // Polls, and the panes' states changing, say nothing more and restart nothing.
  dev.setPanes([pane('%4', 'agy', 'busy'), pane('%7', 'agy', 'idle')]);
  dev.setPanes([pane('%4', 'agy', 'idle'), pane('%7', 'agy', 'idle')]);
  await accounts.checkPending('dev-box');
  assert.equal(ready.length, 1);
  assert.deepEqual([dev.agyCalls(), dev.tmux], [[], []]);
}));

for (const state of ['busy', 'question', 'attention'] as const) {
  test(`an agy pane in ${state} keeps the switch pending, naming it; «Actividad» hears once it is idle, with a push for the wait, and nothing is restarted`, withDir(async (dir) => {
    const { dev, accounts, store, changes, ready, idle } = await switching(dir, [pane('%4', 'agy', state), pane('%7', 'agy', 'idle'), pane('%2', 'claude', 'busy')]);
    await accounts.switch(TRABAJO, 'dev-box');
    // The login is already there, for an agy started by hand.
    assert.equal(loginOf(dev), 'trabajo@example.com');
    assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
    assert.deepEqual(pendingOf(accounts, TRABAJO), [{ host: 'dev-box', waiting: ['%4'] }]);
    assert.deepEqual(changes.at(-1)!.accounts.find((a) => a.id === TRABAJO)?.pending, [{ host: 'dev-box', waiting: ['%4'] }]);
    assert.deepEqual([dev.agyCalls(), dev.tmux, ready], [[], [], []]);

    // Polls that leave it as it was say nothing.
    dev.setPanes([pane('%4', 'agy', state), pane('%7', 'agy', 'busy')]);
    await accounts.checkPending('dev-box');
    assert.deepEqual(pendingOf(accounts, TRABAJO), [{ host: 'dev-box', waiting: ['%4', '%7'] }]);
    assert.deepEqual([dev.agyCalls(), dev.tmux, ready], [[], [], []]);

    // The poll that finds them idle says it, once, as one that had to wait.
    dev.setPanes([pane('%4', 'agy', 'done'), pane('%7', 'agy', 'idle')]);
    await idle();
    assert.deepEqual(ready, [{ host: 'dev-box', waited: true, account: restartEntry('ana', 'trabajo') }]);
    assert.deepEqual(pendingOf(accounts, TRABAJO), [{ host: 'dev-box', waiting: [] }]);
    assert.deepEqual([dev.agyCalls(), dev.tmux], [[], []]);

    // Working and finishing again before the owner restarts it adds no second entry.
    dev.setPanes([pane('%4', 'agy', state), pane('%7', 'agy', 'idle')]);
    dev.setPanes([pane('%4', 'agy', 'idle'), pane('%7', 'agy', 'idle')]);
    await accounts.checkPending('dev-box');
    assert.equal(ready.length, 1);
    assert.deepEqual([dev.agyCalls(), dev.tmux], [[], []]);
  }));
}

test('a machine with no agy pane completes the switch at once: the login is written, nothing is stopped, nothing is pending and «Actividad» says nothing', withDir(async (dir) => {
  const { dev, accounts, store, ready } = await switching(dir, [pane('%2', 'claude', 'busy'), pane('%3', null, null)]);
  await accounts.switch(TRABAJO, 'dev-box');
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
  assert.equal(store.pending('dev-box'), null);
  assert.deepEqual(accounts.info().accounts.map((a) => [a.id, a.activeOn, a.pending]), [[ANA, [], []], [TRABAJO, ['dev-box'], []]]);
  assert.deepEqual([dev.agyCalls(), dev.tmux, ready], [[], [], []]);
}));

test('closing the last agy pane by hand clears the pending switch: the login stays and nothing is restarted or said', withDir(async (dir) => {
  const { dev, accounts, store, ready, idle } = await switching(dir, [pane('%4', 'agy', 'busy'), pane('%2', 'claude', 'idle')]);
  await accounts.switch(TRABAJO, 'dev-box');
  dev.setPanes([pane('%4', 'agy', 'busy'), pane('%7', 'agy', 'idle'), pane('%2', 'claude', 'idle')]);
  await accounts.checkPending('dev-box');
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
  dev.setPanes([pane('%4', 'agy', 'idle', { dead: true }), pane('%2', 'claude', 'idle')]);
  dev.setPanes([pane('%2', 'claude', 'idle')]);
  await idle();
  assert.equal(store.pending('dev-box'), null);
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.deepEqual(pendingOf(accounts, TRABAJO), []);
  assert.deepEqual([dev.agyCalls(), dev.tmux, ready], [[], [], []]);
}));

test('while a switch is pending, the login is written again whenever the machine reads as another account (an agy on the old one renews its token and writes it back)', withDir(async (dir) => {
  const { dev, accounts, store, ready, idle, tick } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  // The agy still running on «ana» renews its access token and writes that login over the switch's.
  putLogin(dev.home, tokenDoc('ana@example.com', 'renewed'));
  await accounts.inspect('dev-box', true);
  await idle();
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
  assert.deepEqual([dev.agyCalls(), dev.tmux, ready], [[], [], []]);

  // A poll alone writes it too, when the hub already reads the machine on the old account; never more than once a minute.
  tick(61_000);
  store.observe('dev-box', { email: 'ana@example.com', document: tokenDoc('ana@example.com', 'renewed') });
  putLogin(dev.home, tokenDoc('ana@example.com', 'renewed'));
  dev.setPanes([pane('%4', 'agy', 'busy')]);
  await idle();
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');

  // Once it reads as «trabajo», polls write nothing.
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
  const runs = dev.runs();
  dev.setPanes([pane('%4', 'agy', 'busy')]);
  await accounts.checkPending('dev-box');
  assert.equal(dev.runs(), runs);
}));

test('a machine that keeps reading on another account is not written on at every poll: once a minute at most', withDir(async (dir) => {
  const { dev, accounts, store, tick } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  const stale = () => store.observe('dev-box', { email: 'ana@example.com', document: tokenDoc('ana@example.com', 'renewed') });
  stale();
  await accounts.checkPending('dev-box');
  const runs = dev.runs();
  stale();
  await accounts.checkPending('dev-box');
  assert.equal(dev.runs(), runs);
  tick(61_000);
  stale();
  await accounts.checkPending('dev-box');
  assert.ok(dev.runs() > runs);
}));

test('a machine read on another account whose last agy pane closed gets its login written again before the switch completes', withDir(async (dir) => {
  const { dev, accounts, store, idle } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  putLogin(dev.home, tokenDoc('ana@example.com', 'renewed'));
  await accounts.inspect('dev-box', true);
  dev.setPanes([]);
  await idle();
  assert.equal(store.pending('dev-box'), null);
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
}));

test('a switch while the hub is still reading the machine: the older reading is discarded and the login is written once', withDir(async (dir) => {
  const dev = withAgy(machine(dir, 'dev-box', tokenDoc('ana@example.com')));
  dev.setPanes([pane('%4', 'agy', 'busy')]);
  const { store, accounts, idle, tick } = hub(dir, dev);
  store.addLogin(tokenDoc('trabajo@example.com'), 'trabajo');
  const written = writes(dev);
  const old = hold(dev, reading);
  accounts.watch(dev.monitor);
  await old.reached;
  const write = hold(dev, (_, input) => !!input);
  const switching = accounts.switch(TRABAJO, 'dev-box');
  await write.reached;
  write.release();
  old.release();
  await switching;
  await idle();
  assert.equal(written(), 1);
  assert.deepEqual(accounts.info().accounts.map((a) => [a.id, a.activeOn]), [[TRABAJO, ['dev-box']]]);
  assert.equal(accounts.machine('dev-box')?.os, 'Linux');

  // The old agy renews its login within the minute: the discarded reading has not used up the rewrite.
  tick(30_000);
  putLogin(dev.home, tokenDoc('ana@example.com', 'renewed'));
  await accounts.inspect('dev-box', true);
  await idle();
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.equal(written(), 2);
}));

test('a switch whose write fails after reaching the machine: the reading that began before it is discarded too', withDir(async (dir) => {
  const dev = withAgy(machine(dir, 'dev-box', tokenDoc('ana@example.com')));
  const { store, accounts, idle } = hub(dir, dev);
  store.addLogin(tokenDoc('trabajo@example.com'), 'trabajo');
  const old = hold(dev, reading);
  accounts.watch(dev.monitor);
  await old.reached;
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  dev.monitor.exec.shell = async (script, timeout, input) => {
    const out = await shell(script, timeout, input);
    if (input) throw new Error('ssh: connection reset');
    return out;
  };
  await assert.rejects(accounts.switch(TRABAJO, 'dev-box'), /No se pudo cambiar dev-box a trabajo/);
  old.release();
  await idle();
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.equal(store.get(ANA), undefined);
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
}));

test('a switch whose write fails while the machine is being read: the machine is read again, and its account shows', withDir(async (dir) => {
  const dev = withAgy(machine(dir, 'dev-box', tokenDoc('ana@example.com')));
  const { store, accounts, idle } = hub(dir, dev);
  store.addLogin(tokenDoc('trabajo@example.com'), 'trabajo');
  const old = hold(dev, reading);
  accounts.watch(dev.monitor);
  await old.reached;
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  dev.monitor.exec.shell = (script, timeout, input) => (input ? Promise.reject(new Error('ssh: connection reset')) : shell(script, timeout, input));
  // The error does not wait for the reading that is still running.
  await assert.rejects(accounts.switch(TRABAJO, 'dev-box'), /No se pudo cambiar dev-box a trabajo/);
  old.release();
  await idle();
  assert.equal(store.hostEmail('dev-box'), 'ana@example.com');
}));

test('a pane that changes before the switch has read its login back makes the hub write nothing more', withDir(async (dir) => {
  const { dev, accounts, store, idle } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  const written = writes(dev);
  const back = hold(dev, reading);
  const switched = accounts.switch(TRABAJO, 'dev-box');
  await back.reached;
  dev.setPanes([pane('%4', 'agy', 'idle')]);
  back.release();
  await switched;
  await idle();
  assert.equal(written(), 1);
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
}));

test('of two switches that overlap, the first to end does not let a look at the machine act on the other', withDir(async (dir) => {
  const { dev, accounts, store, idle } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  store.addLogin(tokenDoc('bea@example.com'), 'bea');
  const written = writes(dev);
  const back = hold(dev, reading);
  const first = accounts.switch(TRABAJO, 'dev-box');
  await back.reached;
  const write = hold(dev, (_, input) => !!input);
  const second = accounts.switch(BEA, 'dev-box');
  await write.reached;
  back.release();
  await first;
  // «bea»'s login is on the machine, which the hub has not heard yet: the pending switch is still «trabajo»'s.
  store.observe('dev-box', { email: 'ana@example.com', document: tokenDoc('ana@example.com') });
  dev.setPanes([pane('%4', 'agy', 'idle')]);
  write.release();
  await second;
  await idle();
  assert.equal(written(), 2);
  assert.equal(loginOf(dev), 'bea@example.com');
  assert.equal(store.pending('dev-box')?.email, 'bea@example.com');
}));

test('a switch whose write fails still looks at what happened meanwhile: the last agy closed, so the switch before it is complete', withDir(async (dir) => {
  const { dev, accounts, store, idle } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  store.addLogin(tokenDoc('bea@example.com'), 'bea');
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  dev.monitor.exec.shell = async (script, timeout, input) => {
    if (!input) return shell(script, timeout, input);
    dev.setPanes([]);
    throw new Error('ssh: connection reset');
  };
  await assert.rejects(accounts.switch(BEA, 'dev-box'), /No se pudo cambiar dev-box a bea/);
  await idle();
  assert.equal(store.pending('dev-box'), null);
}));

test('a rewrite that fails has the machine read again, and is not tried again within the minute', withDir(async (dir) => {
  const { dev, accounts, store, idle } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  let tried = 0;
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  // It stops failing after a few, so that a hub that kept trying ends the test with the count.
  dev.monitor.exec.shell = (script, timeout, input) => (input && ++tried <= 5 ? Promise.reject(new Error('ssh: connection reset')) : shell(script, timeout, input));
  putLogin(dev.home, tokenDoc('ana@example.com', 'renewed'));
  const read = dev.runs();
  await accounts.inspect('dev-box', true);
  await idle();
  // The look that found the old account, and the one after the write that failed.
  assert.deepEqual([tried, dev.runs() - read], [1, 2]);
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
}));

// A hub that kept the older reading would adopt the account it read, though the machine is on another by now.
for (const [how, run] of [
  ['writes the login again', async (h: Switching) => {
    h.store.observe('dev-box', { email: 'ana@example.com', document: tokenDoc('ana@example.com') });
    await h.accounts.checkPending('dev-box');
  }],
  ['restarts agy', (h: Switching) => h.accounts.restartAgy('dev-box')],
] as const) {
  test(`a reading older than the login the hub ${how} with is discarded`, withDir(async (dir) => {
    const h = await switching(dir, [pane('%4', 'agy', 'busy')]);
    await h.accounts.switch(TRABAJO, 'dev-box');
    h.tick(61_000);
    putLogin(h.dev.home, tokenDoc('bea@example.com'));
    const old = hold(h.dev, reading);
    const older = h.accounts.inspect('dev-box', true);
    await old.reached;
    const write = hold(h.dev, (_, input) => !!input);
    const done = run(h);
    await write.reached;
    write.release();
    old.release();
    await Promise.all([older, done]);
    await h.idle();
    assert.equal(h.store.get(BEA), undefined);
    assert.equal(h.store.hostEmail('dev-box'), 'trabajo@example.com');
    assert.equal(loginOf(h.dev), 'trabajo@example.com');
  }));
}

test('the last agy closes while the machine is on the old account and the rewrite is held back: the switch waits for the login to be written', withDir(async (dir) => {
  const { dev, accounts, store, idle, tick } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  putLogin(dev.home, tokenDoc('ana@example.com', 'renewed'));
  await accounts.inspect('dev-box', true);
  await idle();
  // Less than a minute after that rewrite, the agy writes its login again and is closed.
  putLogin(dev.home, tokenDoc('ana@example.com', 'again'));
  await accounts.inspect('dev-box', true);
  dev.setPanes([]);
  await idle();
  assert.equal(loginOf(dev), 'ana@example.com');
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');

  tick(5 * 60_000);
  await accounts.inspectDue();
  await idle();
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.equal(store.pending('dev-box'), null);
}));

test('a switch of a machine with no agy pane whose login cannot be read leaves nothing pending', withDir(async (dir) => {
  const { dev, accounts, store, idle } = await switching(dir);
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  dev.monitor.exec.shell = async (script, timeout, input) => {
    const out = await shell(script, timeout, input);
    // Whatever was written is not what agy reads back.
    if (input) putLogin(dev.home, 'no es un login\n');
    return out;
  };
  const warn = mock.method(console, 'warn', () => {});
  try {
    await accounts.switch(TRABAJO, 'dev-box');
    await idle();
    assert.match(warn.mock.calls.map((c) => String(c.arguments[0])).join('\n'), /\[gemini\] dev-box: el login de agy de la máquina no se puede leer/);
  } finally {
    warn.mock.restore();
  }
  assert.equal(store.hostEmail('dev-box'), null);
  assert.equal(store.pending('dev-box'), null);
}));

test('«Reiniciar agy» writes the pending login again, stops the agy server and then reloads each agy pane on its conversation in auto mode, and no other, and clears the switch', withDir(async (dir) => {
  const { dev, accounts, store, changes } = await switching(dir, [pane('%2', 'claude', 'idle'), pane('%4', 'agy', 'busy'), pane('%7', 'agy', 'done'), pane('%9', null, null)]);
  await accounts.switch(TRABAJO, 'dev-box');
  // The machine's login is another one by the time the owner taps.
  putLogin(dev.home, tokenDoc('ana@example.com', 'renewed'));
  const atStop: string[] = [];
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  dev.monitor.exec.shell = (...args: Parameters<TmuxExec['shell']>) => {
    if (/server stop/.test(args[0])) atStop.push(loginOf(dev));
    return shell(...args);
  };
  await accounts.restartAgy('dev-box');
  assert.deepEqual(atStop, ['trabajo@example.com']);
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.deepEqual(dev.agyCalls(), ['server stop']);
  assert.deepEqual(reloads(dev), ['%4 auto', '%7 auto']);
  assert.equal(store.pending('dev-box'), null);
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
  assert.deepEqual(accounts.info().accounts.map((a) => [a.id, a.activeOn, a.pending]), [[ANA, [], []], [TRABAJO, ['dev-box'], []]]);
  assert.deepEqual(changes.at(-1)!.accounts.map((a) => a.pending), [[], []]);
}));

test('each reload asks the kit for auto mode through the machine\'s tmux', withDir(async (dir) => {
  const { dev, accounts } = await switching(dir, [pane('%4', 'agy', 'idle')]);
  await accounts.switch(TRABAJO, 'dev-box');
  await accounts.restartAgy('dev-box');
  assert.equal(dev.tmux.length, 1);
  assert.equal(dev.tmux[0][0], 'if-shell');
  assert.match(dev.tmux[0][1], /tmux-window-title\.sh/);
  assert.match(dev.tmux[0][2], /^run-shell -b '.*reload %4 auto'$/);
}));

test('«Reiniciar agy» with no switch pending, or on an entry already restarted, restarts nothing and says so', withDir(async (dir) => {
  const { dev, accounts } = await switching(dir, [pane('%4', 'agy', 'idle')]);
  await assert.rejects(accounts.restartAgy('dev-box'), /dev-box no tiene ningún cambio pendiente/);
  await accounts.switch(TRABAJO, 'dev-box');
  await accounts.restartAgy('dev-box');
  const calls = [dev.agyCalls(), reloads(dev)];
  await assert.rejects(accounts.restartAgy('dev-box'), /dev-box no tiene ningún cambio pendiente/);
  assert.deepEqual([dev.agyCalls(), reloads(dev)], calls);
  await assert.rejects(accounts.restartAgy('nowhere'), /Máquina desconocida/);
}));

test('«Reiniciar agy» on a machine that is not connected is refused with nothing written, and the switch stays', withDir(async (dir) => {
  const { dev, accounts, store } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  dev.setStatus('error');
  await assert.rejects(accounts.restartAgy('dev-box'), /dev-box no está conectada/);
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
  assert.deepEqual([dev.agyCalls(), dev.tmux], [[], []]);
}));

test('a second switch while one is pending writes the new login and retargets the switch, which keeps the account the agy still runs on and gets its own entry', withDir(async (dir) => {
  const { dev, accounts, store, ready } = await switching(dir, [pane('%4', 'agy', 'idle')]);
  store.addLogin(tokenDoc('bea@example.com'), 'bea');
  await accounts.switch(TRABAJO, 'dev-box');
  await accounts.switch(BEA, 'dev-box');
  assert.equal(loginOf(dev), 'bea@example.com');
  assert.equal(store.pending('dev-box')?.email, 'bea@example.com');
  assert.deepEqual(accounts.info().accounts.map((a) => [a.id, a.pending]), [[ANA, []], [TRABAJO, []], [BEA, [{ host: 'dev-box', waiting: [] }]]]);
  assert.deepEqual(
    ready.map((e) => [e.account.from, e.account.to]),
    [['ana', 'trabajo'], ['ana', 'bea']],
  );
  assert.deepEqual([dev.agyCalls(), dev.tmux], [[], []]);
  await accounts.restartAgy('dev-box');
  assert.deepEqual(reloads(dev), ['%4 auto']);
  assert.equal(loginOf(dev), 'bea@example.com');
  assert.equal(store.pending('dev-box'), null);
}));

test('the account a switch says the machine came from is the alias that account has by then', withDir(async (dir) => {
  const { dev, accounts, ready, idle } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  accounts.rename(ANA, 'personal');
  dev.setPanes([pane('%4', 'agy', 'idle')]);
  await idle();
  assert.deepEqual(ready[0].account, restartEntry('personal', 'trabajo'));
}));

test('a machine whose agy had no login says no account it came from', withDir(async (dir) => {
  const bare = withAgy(machine(dir, 'bare'));
  bare.setPanes([pane('%4', 'agy', 'idle')]);
  const { accounts, store } = hub(dir, bare);
  const ready: Restartable[] = [];
  accounts.on('restartable', (e: Restartable) => ready.push(e));
  await accounts.inspect('bare', true);
  store.addLogin(tokenDoc('trabajo@example.com'), 'trabajo');
  await accounts.switch(TRABAJO, 'bare');
  assert.deepEqual(ready.map((e) => e.account), [restartEntry('', 'trabajo')]);
}));

test('switching back to the account the machine is on, with nothing pending, writes and restarts nothing', withDir(async (dir) => {
  const { dev, accounts } = await switching(dir, [pane('%4', 'agy', 'idle')]);
  await accounts.switch(ANA, 'dev-box');
  assert.deepEqual([dev.agyCalls(), dev.tmux], [[], []]);
}));

test('switching back to the account the machine is on while another switch is pending keeps it pending on that account', withDir(async (dir) => {
  const { dev, accounts, store } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  await accounts.switch(ANA, 'dev-box');
  assert.equal(loginOf(dev), 'ana@example.com');
  assert.equal(store.pending('dev-box')?.email, 'ana@example.com');
}));

test('a pending switch survives a restart of the hub, and the entry it already made is not made again', withDir(async (dir) => {
  const first = await switching(dir, [pane('%4', 'agy', 'question')]);
  await first.accounts.switch(TRABAJO, 'dev-box');
  first.dev.setPanes([pane('%4', 'agy', 'idle')]);
  await first.idle();
  assert.equal(first.ready.length, 1);

  // The hub starts again over the same data folder.
  first.dev.monitor.removeAllListeners('change');
  const second = hub(dir, first.dev);
  const again: Restartable[] = [];
  second.accounts.on('restartable', (e: Restartable) => again.push(e));
  assert.equal(second.store.pending('dev-box')?.email, 'trabajo@example.com');
  assert.deepEqual(second.accounts.info().accounts.find((a) => a.id === TRABAJO)?.pending, [{ host: 'dev-box', waiting: [] }]);
  second.accounts.watch(first.dev.monitor);
  first.dev.setPanes([pane('%4', 'agy', 'busy')]);
  first.dev.setPanes([pane('%4', 'agy', 'idle')]);
  await second.idle();
  assert.deepEqual(again, []);
  assert.deepEqual([first.dev.agyCalls(), first.dev.tmux], [[], []]);
}));

test('a switch that waited for a working pane still says so, to «Actividad» once the pane is idle, after a restart of the hub in between', withDir(async (dir) => {
  const first = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await first.accounts.switch(TRABAJO, 'dev-box');
  assert.equal(first.store.pending('dev-box')?.waited, true);
  first.dev.monitor.removeAllListeners('change');
  first.dev.setPanes([pane('%4', 'agy', 'idle')]);
  const second = hub(dir, first.dev);
  const heard: Restartable[] = [];
  second.accounts.on('restartable', (e: Restartable) => heard.push(e));
  second.accounts.watch(first.dev.monitor);
  await second.idle();
  assert.equal(heard.length, 1);
  assert.equal(heard[0].waited, true);
}));

test('a machine that disconnects while a switch is pending restarts nothing and keeps it, and «Actividad» hears when it is back with the panes idle', withDir(async (dir) => {
  const { dev, accounts, store, ready, idle } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  // Disconnected, the hub's tree of the machine is empty: not a machine with no agy pane.
  (dev.monitor.snapshot as { sessions: unknown }).sessions = [];
  dev.setStatus('error');
  await accounts.checkPending('dev-box');
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
  assert.deepEqual([dev.agyCalls(), dev.tmux, ready], [[], [], []]);
  assert.deepEqual(pendingOf(accounts, TRABAJO), [{ host: 'dev-box', waiting: ['%4'] }]);

  // Connected again: the poll that says so brings the tree with it, and its panes are idle.
  (dev.monitor.snapshot as { status: HostStatus }).status = 'ok';
  dev.setPanes([pane('%4', 'agy', 'idle')]);
  await idle();
  assert.equal(ready.length, 1);
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
  assert.deepEqual([dev.agyCalls(), dev.tmux], [[], []]);
}));

test('a machine that cannot be reached when «Reiniciar agy» starts keeps the switch pending and restarts nothing, and the owner can try again', withDir(async (dir) => {
  const { dev, accounts, store } = await switching(dir, [pane('%4', 'agy', 'idle')]);
  await accounts.switch(TRABAJO, 'dev-box');
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  let down = true;
  dev.monitor.exec.shell = (...args: Parameters<TmuxExec['shell']>) => (down && /server stop/.test(args[0]) ? Promise.reject(new Error('ssh: connection reset')) : shell(...args));
  const warn = mock.method(console, 'warn', () => {});
  try {
    await assert.rejects(accounts.restartAgy('dev-box'), /No se pudo reiniciar el agy de dev-box: ssh: connection reset/);
    assert.match(String(warn.mock.calls.at(-1)!.arguments[0]), /\[gemini\] dev-box: no se pudo reiniciar agy/);
  } finally {
    warn.mock.restore();
  }
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
  assert.deepEqual(dev.tmux, []);
  down = false;
  await accounts.restartAgy('dev-box');
  assert.equal(store.pending('dev-box'), null);
  assert.deepEqual(reloads(dev), ['%4 auto']);
}));

test('a pane that fails to reload does not stop the others, and the switch is done', withDir(async (dir) => {
  const { dev, accounts, store } = await switching(dir, [pane('%4', 'agy', 'idle'), pane('%7', 'agy', 'idle')]);
  await accounts.switch(TRABAJO, 'dev-box');
  const run = dev.monitor.exec.run.bind(dev.monitor.exec);
  dev.monitor.exec.run = (args: string[], t?: number) => (args.join(' ').includes('reload %4 ') ? Promise.reject(new Error('no such pane')) : run(args, t));
  const warn = mock.method(console, 'warn', () => {});
  try {
    await accounts.restartAgy('dev-box');
    assert.match(warn.mock.calls.map((c) => String(c.arguments[0])).join('\n'), /\[gemini\] dev-box: no se pudo reiniciar %4/);
  } finally {
    warn.mock.restore();
  }
  assert.deepEqual(reloads(dev), ['%7 auto']);
  assert.equal(store.pending('dev-box'), null);
}));

test('two taps on «Reiniciar agy» at once restart once: the second is told one is running', withDir(async (dir) => {
  const { dev, accounts } = await switching(dir, [pane('%4', 'agy', 'idle')]);
  await accounts.switch(TRABAJO, 'dev-box');
  const stop = hold(dev, stopping);
  const first = accounts.restartAgy('dev-box');
  await stop.reached;
  await assert.rejects(accounts.restartAgy('dev-box'), /Ya se está reiniciando el agy de dev-box/);
  stop.release();
  await first;
  assert.deepEqual(dev.agyCalls(), ['server stop']);
  assert.deepEqual(reloads(dev), ['%4 auto']);
}));

test('a switch made while the machine\'s agy is being restarted stays pending, and the restart that was running does not clear it nor does another follow by itself', withDir(async (dir) => {
  const { dev, accounts, store, ready, idle } = await switching(dir, [pane('%4', 'agy', 'idle')]);
  store.addLogin(tokenDoc('bea@example.com'), 'bea');
  await accounts.switch(TRABAJO, 'dev-box');
  const stop = hold(dev, stopping);
  const first = accounts.restartAgy('dev-box');
  await stop.reached;
  await accounts.switch(BEA, 'dev-box');
  assert.equal(store.pending('dev-box')?.email, 'bea@example.com');
  stop.release();
  await first;
  await idle();
  assert.equal(store.pending('dev-box')?.email, 'bea@example.com');
  assert.equal(loginOf(dev), 'bea@example.com');
  assert.deepEqual(dev.agyCalls(), ['server stop']);
  // The switch to «bea» is restarted when the owner asks, and it was told apart from the first.
  assert.deepEqual(ready.map((e) => e.account.to), ['trabajo', 'bea']);
  await accounts.restartAgy('dev-box');
  assert.equal(store.pending('dev-box'), null);
  assert.deepEqual(dev.agyCalls(), ['server stop', 'server stop']);
}));

test('removing the account a switch waits for drops the pending switch', withDir(async (dir) => {
  const { accounts, store } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  accounts.remove(TRABAJO);
  assert.equal(store.pending('dev-box'), null);
  await assert.rejects(accounts.restartAgy('dev-box'), /no tiene ningún cambio pendiente/);
}));

test('a switch to an unknown account or machine, to an account that needs a login, or on a machine not connected is refused with nothing written', withDir(async (dir) => {
  const { dev, accounts, store } = await switching(dir, [pane('%4', 'agy', 'idle')]);
  await assert.rejects(accounts.switch('agy:nadie@example.com', 'dev-box'), /Cuenta desconocida/);
  await assert.rejects(accounts.switch(TRABAJO, 'nowhere'), /Máquina desconocida/);
  store.markNeedsLogin(TRABAJO, 'revocado');
  await assert.rejects(accounts.switch(TRABAJO, 'dev-box'), /trabajo necesita iniciar sesión otra vez/);
  store.addLogin(tokenDoc('trabajo@example.com', 'b'));
  dev.setStatus('error');
  await assert.rejects(accounts.switch(TRABAJO, 'dev-box'), /dev-box no está conectada/);
  assert.equal(loginOf(dev), 'ana@example.com');
  assert.equal(store.pending('dev-box'), null);
  assert.deepEqual([dev.agyCalls(), dev.tmux], [[], []]);
}));

test('a switch whose write fails changes nothing and says so in Spanish', withDir(async (dir) => {
  const { dev, accounts, store } = await switching(dir, [pane('%4', 'agy', 'busy')]);
  await accounts.switch(TRABAJO, 'dev-box');
  store.addLogin(tokenDoc('bea@example.com'), 'bea');
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  dev.monitor.exec.shell = (...args: Parameters<TmuxExec['shell']>) => (args[2] ? Promise.reject(new Error('ssh: connection reset')) : shell(...args));
  await assert.rejects(accounts.switch(BEA, 'dev-box'), (err: Error) => /^No se pudo cambiar dev-box a bea: ssh: connection reset$/.test(err.message));
  assert.equal(loginOf(dev), 'trabajo@example.com');
  assert.equal(store.pending('dev-box')?.email, 'trabajo@example.com');
}));

test('the hub never switches an account on its own: an account at its limit, polls, readings and inspections change no machine', withDir(async (dir) => {
  const dev = usageMachine(dir, 'dev-box', { login: tokenDoc('ana@example.com') });
  const sent: string[][] = [];
  dev.monitor.exec.run = async (args: string[]) => {
    sent.push(args);
    return '';
  };
  const h = await usageHub(dir, dev);
  const idle = looks(h.accounts);
  h.accounts.watch(dev.monitor);
  h.store.addLogin(tokenDoc('trabajo@example.com'), 'trabajo');
  // «ana», the machine's account, is at its limit and «trabajo» has room; an agy pane is idle.
  const full = { g5: { used: 100, reset: 2_000_000_000 }, gw: { used: 100, reset: 2_000_000_000 } };
  h.store.setReading(ANA, full, 1);
  h.store.setReading(TRABAJO, { g5: { used: 10, reset: 2_000_000_000 } }, 1);
  (dev.monitor.snapshot as { sessions: unknown }).sessions = [{ id: '$1', name: 's', created: 0, num: null, icon: '', attached: 0, windows: [{ id: '@1', panes: [pane('%4', 'agy', 'idle')] }] }];
  const usage = new GeminiUsage(h.accounts, new UsageHistory(dir), () => h.clock.now);
  await usage.read(ANA);
  await usage.read(TRABAJO);
  await usage.readDue();
  dev.monitor.emit('change');
  dev.setStatus('connecting');
  dev.setStatus('ok');
  await h.accounts.inspectDue();
  await h.accounts.inspect('dev-box', true);
  await idle();
  assert.equal(JSON.parse(readFileSync(tokenFile(dev.home), 'utf8')).id_token_email, 'ana@example.com');
  assert.equal(h.store.hostEmail('dev-box'), 'ana@example.com');
  assert.equal(h.store.pending('dev-box'), null);
  assert.deepEqual(sent, []);
}));
