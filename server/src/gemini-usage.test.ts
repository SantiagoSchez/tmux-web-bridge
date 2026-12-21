import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { GeminiAccountsInfo } from '../../shared/types.js';
import { machine, hub, tokenDoc, withDir } from './fixtures/gemini-hub.js';
import { putLogin, tokenFile } from './fixtures/gemini-machine.js';
import { GeminiUsage } from './gemini-usage.js';
import { UsageHistory } from './usage.js';

// Reading a Gemini account's quota: agy's `/usage` runs on a machine of the hub, in a temporary home
// holding the account's login, through a fake agy on that machine's PATH (see fixtures/gemini-hub.ts).

const ANA = 'agy:ana@example.com';
const shown = (info: GeminiAccountsInfo) => info.accounts.find((a) => a.id === ANA);
const sec = (clock: { now: number }) => Math.floor(clock.now / 1000);

/** The quota of the agy-usage.json fixture, as the hub keeps it. */
const FIXTURE = {
  g5: { used: 0, reset: Date.parse('2026-12-21T05:53:14Z') / 1000 },
  gw: { used: 1, reset: Date.parse('2026-12-26T23:38:41Z') / 1000 },
  t5: { used: 0, reset: 0 },
  tw: { used: 0, reset: 0 },
};

/**
 * A hub keeping the account «ana», over `machines` (by default one Linux machine, `dev-box`; with `ownLogin` its
 * agy is signed in with another account, which the hub then keeps too); `dev` is the first machine.
 */
async function setup(dir: string, opts: { machines?: ReturnType<typeof machine>[]; ownLogin?: boolean } = {}) {
  const machines = opts.machines ?? [machine(dir, 'dev-box', opts.ownLogin ? { login: tokenDoc('personal@example.com', 'p') } : {})];
  const dev = machines[0];
  const h = await hub(dir, ...machines);
  h.store.addLogin(tokenDoc('ana@example.com'), 'ana');
  const history = new UsageHistory(dir);
  const reader = new GeminiUsage(h.accounts, history, () => h.clock.now);
  return { ...h, dev, history, reader };
}

test('reading runs /usage with --no-server in a temporary home holding the login and the marker, stores the four buckets and removes the home', withDir(async (dir) => {
  const { dev, store, reader, accounts, changes, clock } = await setup(dir, { ownLogin: true });
  await reader.read(ANA);
  const account = store.get(ANA)!;
  assert.deepEqual(account.buckets, FIXTURE);
  assert.equal(account.readAt, sec(clock));
  assert.equal(account.usageError, undefined);
  assert.equal(account.needsLogin, false);
  assert.deepEqual(shown(accounts.info())?.buckets, FIXTURE);
  assert.equal(shown(changes.at(-1)!)?.readAt, sec(clock));

  const args = dev.agy.note('usage-args')!.trim();
  assert.match(args, /--no-server/);
  assert.match(args, /-p \/usage --output-format json --print-timeout 20s/);
  const home = dev.agy.note('usage-home')!.trim();
  assert.notEqual(home, dev.home, 'agy ran in a home of its own, not the machine\'s');
  assert.equal(dev.agy.note('usage-pwd')!.trim(), home);
  assert.equal(dev.agy.note('usage-dbus'), '[]\n', 'no keyring to reach');
  assert.equal(dev.agy.note('usage-token'), tokenDoc('ana@example.com'), 'the account\'s own login, not the machine\'s');
  assert.equal(dev.agy.note('usage-marker')!.trim(), '600');
  assert.deepEqual(dev.leftovers(), []);
  assert.equal(JSON.parse(readFileSync(tokenFile(dev.home), 'utf8')).id_token_email, 'personal@example.com', 'the machine\'s own login is untouched');
}));

test('reading runs agy as a local session although the machine\'s shell is an SSH one, so agy reads the token file of the temporary home', withDir(async (dir) => {
  const { dev, reader } = await setup(dir);
  await reader.read(ANA);
  assert.equal(dev.agy.note('usage-ssh'), '[][][]\n', 'SSH_CONNECTION, SSH_CLIENT and SSH_TTY are unset for agy');
  assert.match(dev.agy.note('usage-args')!, /--no-server/, 'and agy did run');
}));

test('the reading goes to the usage history under agy:<email>, never as a Claude account of the same email', withDir(async (dir) => {
  const { history, reader, clock } = await setup(dir);
  history.add({ account: 'ana@example.com', updatedAt: sec(clock), fiveHour: { pct: 77, resetsAt: 1 }, sevenDay: { pct: 5, resetsAt: 2 } });
  await reader.read(ANA);
  assert.deepEqual(
    history.list.map((s) => [s.account, s.five, s.seven]),
    [['ana@example.com', 77, 5], [ANA, 0, 1]],
  );
  assert.deepEqual(history.list.find((s) => s.account === ANA)?.buckets, FIXTURE);
}));

test('the login agy wrote back (its access token renewed) is kept, and the next run starts with it', withDir(async (dir) => {
  const { dev, store, reader } = await setup(dir, { ownLogin: true });
  dev.agy.setMode('rewrite');
  await reader.read(ANA);
  assert.match(store.get(ANA)!.token, /renewed-access/);
  assert.equal(JSON.parse(store.get(ANA)!.token).id_token_email, 'ana@example.com');
  await reader.read(ANA);
  assert.match(dev.agy.note('usage-token')!, /renewed-access/);
  assert.equal(JSON.parse(readFileSync(tokenFile(dev.home), 'utf8')).token.access_token, 'ya29.fake-access-p', 'not the machine\'s login');
}));

test('the login agy wrote back is kept for an account whose token names its email with capitals', withDir(async (dir) => {
  const { dev, store, reader } = await setup(dir, { ownLogin: true });
  store.addLogin(tokenDoc('Ana@Example.com'));
  dev.agy.setMode('rewrite');
  await reader.read(ANA);
  assert.match(store.get(ANA)!.token, /renewed-access/);
}));

test('a login renewed by agy never replaces one the owner added while the run lasted', withDir(async (dir) => {
  const { dev, store, reader } = await setup(dir);
  dev.agy.setMode('rewrite');
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  dev.monitor.exec.shell = async (...args: Parameters<typeof shell>) => {
    const out = await shell(...args);
    store.addLogin(tokenDoc('ana@example.com', 'again'));
    return out;
  };
  await reader.read(ANA);
  assert.equal(store.get(ANA)!.token, tokenDoc('ana@example.com', 'again'));
}));

/** One `/usage` per call of `read`, ten minutes apart as the reader's own pass would. */
async function readAgain(reader: GeminiUsage, clock: { now: number }) {
  clock.now += 11 * 60_000;
  await reader.read(ANA);
}

test('agy refusing a login three times in a row marks the account as needing a new login, and the first two only say agy could not renew it', withDir(async (dir) => {
  const { dev, store, reader, accounts, clock } = await setup(dir);
  await reader.read(ANA);
  const readAt = store.get(ANA)!.readAt;
  dev.agy.setMode('auth');

  await readAgain(reader, clock);
  assert.deepEqual([store.get(ANA)!.needsLogin, store.get(ANA)!.usageError], [false, 'agy no pudo renovar la sesión (1 de 3)']);
  assert.equal(shown(accounts.info())?.usageError, 'agy no pudo renovar la sesión (1 de 3)');
  await readAgain(reader, clock);
  assert.deepEqual([store.get(ANA)!.needsLogin, store.get(ANA)!.usageError], [false, 'agy no pudo renovar la sesión (2 de 3)']);
  await readAgain(reader, clock);

  const account = store.get(ANA)!;
  assert.equal(account.needsLogin, true);
  assert.match(account.usageError ?? '', /authentication failed/);
  assert.deepEqual(account.buckets, FIXTURE);
  assert.equal(account.readAt, readAt);
  assert.equal(shown(accounts.info())?.needsLogin, true);
  assert.deepEqual(dev.leftovers(), []);
}));

test('a renewal that times out once and is followed by a reading never marks the account, and the reading is stored', withDir(async (dir) => {
  const { dev, store, reader, clock } = await setup(dir);
  dev.agy.setMode('auth');
  await readAgain(reader, clock);
  assert.equal(store.get(ANA)!.usageError, 'agy no pudo renovar la sesión (1 de 3)');
  dev.agy.setMode('ok');
  await readAgain(reader, clock);
  const account = store.get(ANA)!;
  assert.deepEqual([account.needsLogin, account.usageError, account.buckets, account.readAt], [false, undefined, FIXTURE, sec(clock)]);
}));

test('an answer that is not a refusal ends the streak: two refusals, a failure of another kind, and a refusal count from one again', withDir(async (dir) => {
  const { dev, store, reader, clock } = await setup(dir);
  dev.agy.setMode('auth');
  await readAgain(reader, clock);
  await readAgain(reader, clock);
  dev.agy.setMode('garbage');
  await readAgain(reader, clock);
  assert.match(store.get(ANA)!.usageError ?? '', /JSON/);
  dev.agy.setMode('auth');
  await readAgain(reader, clock);
  assert.deepEqual([store.get(ANA)!.needsLogin, store.get(ANA)!.usageError], [false, 'agy no pudo renovar la sesión (1 de 3)']);
}));

test('an account marked as needing a new login is still read, and a reading clears the mark and the error', withDir(async (dir) => {
  const { dev, store, reader, clock } = await setup(dir);
  dev.agy.setMode('auth');
  for (let i = 0; i < 3; i++) await readAgain(reader, clock);
  assert.equal(store.get(ANA)!.needsLogin, true);
  dev.agy.setMode('ok');
  // Not due yet: the 10 minutes apply to a marked account too.
  await reader.readDue();
  assert.equal(store.get(ANA)!.needsLogin, true);

  clock.now += 11 * 60_000;
  const readings: string[] = [];
  reader.on('reading', (id: string) => readings.push(id));
  await reader.readDue();
  assert.deepEqual(readings, [ANA]);
  const account = store.get(ANA)!;
  assert.deepEqual([account.needsLogin, account.usageError, account.buckets], [false, undefined, FIXTURE]);
}));

test('once a new login clears the mark, the streak starts again: one refusal says «1 de 3» and does not mark', withDir(async (dir) => {
  const { dev, store, reader, clock } = await setup(dir);
  dev.agy.setMode('auth');
  for (let i = 0; i < 3; i++) await readAgain(reader, clock);
  assert.equal(store.get(ANA)!.needsLogin, true);
  store.addLogin(tokenDoc('ana@example.com', 'again'));
  assert.equal(store.get(ANA)!.needsLogin, false);
  await readAgain(reader, clock);
  assert.deepEqual([store.get(ANA)!.needsLogin, store.get(ANA)!.usageError], [false, 'agy no pudo renovar la sesión (1 de 3)']);
}));

test('an account removed after two refusals and added again starts its streak from zero', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  dev.agy.setLoginToken(tokenDoc('ana@example.com'));
  const { store, accounts, reader, clock } = await setup(dir, { machines: [dev] });
  dev.agy.setMode('auth');
  await readAgain(reader, clock);
  await readAgain(reader, clock);
  assert.equal(store.get(ANA)!.usageError, 'agy no pudo renovar la sesión (2 de 3)');
  store.remove(ANA);
  await accounts.loginStart('dev-box');
  await accounts.loginFinish('good-code');
  // The login added the account again and its quota is read at once, in the background.
  for (let i = 0; i < 100 && !store.get(ANA)?.usageError; i++) await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual([store.get(ANA)!.needsLogin, store.get(ANA)!.usageError], [false, 'agy no pudo renovar la sesión (1 de 3)']);
}));

test('a marked account that agy still refuses stays marked with agy\'s message', withDir(async (dir) => {
  const { dev, store, reader, clock } = await setup(dir);
  dev.agy.setMode('auth');
  for (let i = 0; i < 4; i++) await readAgain(reader, clock);
  assert.equal(store.get(ANA)!.needsLogin, true);
  assert.match(store.get(ANA)!.usageError ?? '', /authentication failed/);
}));

test('a hub restarted with an account marked as needing a new login keeps it marked with agy\'s message, with no count of refusals', withDir(async (dir) => {
  const { dev, store, reader, accounts, history, clock } = await setup(dir);
  dev.agy.setMode('auth');
  for (let i = 0; i < 3; i++) await readAgain(reader, clock);
  const answer = store.get(ANA)!.usageError;
  assert.equal(store.get(ANA)!.needsLogin, true);

  const restarted = new GeminiUsage(accounts, history, () => clock.now);
  await readAgain(restarted, clock);
  assert.equal(store.get(ANA)!.needsLogin, true);
  assert.equal(store.get(ANA)!.usageError, answer);
  assert.doesNotMatch(store.get(ANA)!.usageError ?? '', /de 3/);
  assert.doesNotMatch(shown(accounts.info())?.usageError ?? '', /de 3/);
}));

test('a machine signing in again to an account that needed a login brings the account back and reads its quota at once', withDir(async (dir) => {
  const { dev, store, reader, accounts, clock } = await setup(dir);
  dev.agy.setMode('auth');
  for (let i = 0; i < 3; i++) await readAgain(reader, clock);
  assert.equal(store.get(ANA)!.needsLogin, true);
  // Well inside the 10 minutes since the last try: only the new login can bring a reading now.
  clock.now += 60_000;
  dev.agy.setMode('ok');
  const read = new Promise<string>((resolve) => reader.once('reading', resolve));
  // A login signed in now expires later than the dead one the hub holds.
  const signedAgain = tokenDoc('ana@example.com', 'again', '2026-12-21T05:00:00Z');
  putLogin(dev.home, signedAgain);
  await accounts.inspect('dev-box', true);
  assert.equal(await read, ANA);
  const account = store.get(ANA)!;
  assert.deepEqual([account.needsLogin, account.usageError, account.buckets], [false, undefined, FIXTURE]);
  assert.equal(account.token, signedAgain, 'the hub keeps the machine\'s new login');
  assert.equal(dev.agy.note('usage-token'), signedAgain, 'and the quota was read with it, not with the dead one');
}));

test('a machine\'s renewed copy of the login of a marked account clears the mark, is kept, and the quota is read at once', withDir(async (dir) => {
  const { dev, store, reader, accounts, clock } = await setup(dir);
  dev.agy.setMode('auth');
  for (let i = 0; i < 3; i++) await readAgain(reader, clock);
  assert.equal(store.get(ANA)!.needsLogin, true);
  // Inside the 10 minutes since the last try: only the machine's copy can bring a reading now.
  clock.now += 60_000;
  dev.agy.setMode('ok');
  const renewed = tokenDoc('ana@example.com', 'a', '2026-12-21T05:00:00Z');
  const read = new Promise<string>((resolve) => reader.once('reading', resolve));
  putLogin(dev.home, renewed);
  await accounts.inspect('dev-box', true);
  assert.equal(await read, ANA);
  assert.deepEqual([store.get(ANA)!.needsLogin, store.get(ANA)!.buckets], [false, FIXTURE]);
  assert.equal(store.get(ANA)!.token, renewed);
}));

test('a machine signing in with another account leaves an account that needs a login as it is, and reads nothing', withDir(async (dir) => {
  const { dev, store, reader, accounts, clock } = await setup(dir);
  dev.agy.setMode('auth');
  for (let i = 0; i < 3; i++) await readAgain(reader, clock);
  const runs = dev.agy.note('usage-args');
  putLogin(dev.home, tokenDoc('bea@example.com'));
  await accounts.inspect('dev-box', true);
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual([store.get(ANA)!.needsLogin, dev.agy.note('usage-args')], [true, runs]);
}));

test('an answer that is not agy\'s keeps the last reading and says what happened, without marking the login', withDir(async (dir) => {
  const { dev, store, reader } = await setup(dir);
  await reader.read(ANA);
  dev.agy.setMode('garbage');
  await reader.read(ANA);
  const account = store.get(ANA)!;
  assert.equal(account.needsLogin, false);
  assert.match(account.usageError ?? '', /JSON/);
  assert.deepEqual(account.buckets, FIXTURE);
  assert.deepEqual(dev.leftovers(), []);
}));

test('with no connected Linux machine with agy, each account keeps its last reading with its time and says why', withDir(async (dir) => {
  const { dev, store, reader, accounts, clock, changes } = await setup(dir);
  await reader.read(ANA);
  const readAt = store.get(ANA)!.readAt;
  dev.setStatus('error');
  clock.now += 11 * 60_000;
  await reader.read(ANA);
  const account = store.get(ANA)!;
  assert.deepEqual(account.buckets, FIXTURE);
  assert.equal(account.readAt, readAt);
  assert.match(account.usageError ?? '', /máquina Linux conectada con agy/);
  assert.equal(account.needsLogin, false);
  assert.equal(shown(accounts.info())?.usageError, account.usageError);
  // Saying it again, with nothing new, tells the panel nothing.
  const sent = changes.length;
  await reader.read(ANA);
  assert.equal(changes.length, sent);
}));

test('a runner that fails is skipped for the next one, the hub\'s own machine first', withDir(async (dir) => {
  const own = machine(dir, 'own', { local: true });
  const dev = machine(dir, 'dev-box');
  const { store, reader } = await setup(dir, { machines: [dev, own] });
  own.monitor.exec.shell = async () => {
    throw new Error('ssh: connect to host own port 22: Connection refused');
  };
  await reader.read(ANA);
  assert.deepEqual(store.get(ANA)!.buckets, FIXTURE);
  assert.equal(own.agy.note('usage-args'), null);
  assert.match(dev.agy.note('usage-args')!, /--no-server/);
}));

test('the hub\'s own machine reads first when it can', withDir(async (dir) => {
  const own = machine(dir, 'own', { local: true });
  const dev = machine(dir, 'dev-box');
  const { reader } = await setup(dir, { machines: [dev, own] });
  await reader.read(ANA);
  assert.match(own.agy.note('usage-args')!, /--no-server/);
  assert.equal(dev.agy.note('usage-args'), null);
}));

test('an account is read every 10 minutes, one at a time, and the readings are announced', withDir(async (dir) => {
  const { dev, store, reader, clock } = await setup(dir);
  store.addLogin(tokenDoc('bea@example.com'), 'bea');
  const readings: string[] = [];
  reader.on('reading', (id: string) => readings.push(id));
  await reader.readDue();
  assert.deepEqual(readings, [ANA, 'agy:bea@example.com']);
  const first = store.get(ANA)!.readAt;
  clock.now += 9 * 60_000;
  await reader.readDue();
  assert.equal(store.get(ANA)!.readAt, first, 'not due yet');
  clock.now += 2 * 60_000;
  await reader.readDue();
  assert.equal(store.get(ANA)!.readAt, sec(clock));
  assert.deepEqual(readings, [ANA, 'agy:bea@example.com', ANA, 'agy:bea@example.com']);
  assert.deepEqual(dev.leftovers(), []);
}));

test('right after a login the new account\'s quota is read', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  dev.agy.setLoginToken(tokenDoc('ana@example.com'));
  const { store, accounts, reader, history } = await setup(dir, { machines: [dev] });
  store.remove(ANA);
  const read = new Promise<string>((resolve) => reader.once('reading', resolve));
  await accounts.loginStart('dev-box');
  await accounts.loginFinish('good-code');
  assert.equal(await read, ANA);
  assert.deepEqual(store.get(ANA)!.buckets, FIXTURE);
  assert.deepEqual(history.list.map((s) => s.account), [ANA]);
}));

test('a reading of an account removed meanwhile is dropped', withDir(async (dir) => {
  const { dev, store, reader, history } = await setup(dir);
  const shell = dev.monitor.exec.shell.bind(dev.monitor.exec);
  dev.monitor.exec.shell = async (...args: Parameters<typeof shell>) => {
    const out = await shell(...args);
    store.remove(ANA);
    return out;
  };
  await reader.read(ANA);
  assert.deepEqual(store.accounts, []);
  assert.deepEqual(history.list, []);
}));

test('the quota is not asked of an account the hub does not keep', withDir(async (dir) => {
  const { reader, dev } = await setup(dir);
  await assert.rejects(reader.read('agy:nobody@example.com'), /desconocida/);
  assert.equal(dev.agy.note('usage-args'), null);
}));

