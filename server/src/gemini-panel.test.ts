import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import type { GeminiQuotaReading } from '../../shared/gemini.js';
import type { ClientMessage, GeminiAccountsInfo, HostInfo, PaneInfo, ServerMessage } from '../../shared/types.js';
import { machine, hub, tokenDoc, withDir } from './fixtures/gemini-hub.js';
import { tokenFile } from './fixtures/gemini-machine.js';
import { AgyAccountWatch, feedGeminiQuota, geminiAccountsMessage, handleGeminiMessage, relayGeminiAccounts } from './gemini-panel.js';
import { GeminiStore } from './gemini-store.js';
import { UsageHistory } from './usage.js';

// What index.ts does with the Gemini accounts for the panel: the WebSocket operations, the snapshot every
// client gets and the readings agy's statusline publishes. The machines are the fake ones of
// fixtures/gemini-hub.ts (real scripts, a fake agy); nothing here reaches Google or this machine's agy.

const ANA = 'agy:ana@example.com';
const TRABAJO = 'agy:trabajo@example.com';

type GeminiMessage = Extract<ClientMessage, { t: 'gemini' }>;
type Result = Extract<ServerMessage, { t: 'result' }>;

/** Sends `msg` as a client would and returns the answers it got back. */
async function ask(accounts: Parameters<typeof handleGeminiMessage>[0], msg: GeminiMessage): Promise<Result[]> {
  const sent: ServerMessage[] = [];
  await handleGeminiMessage(accounts, msg, (m) => sent.push(m));
  return sent.filter((m): m is Result => m.t === 'result');
}

/** A machine's pane with agy in it, reporting `account` through its statusline. */
function agyPane(id: string, account?: string): PaneInfo {
  return { id, index: 0, active: false, command: 'agy', agent: 'agy', agentMark: 'agy', path: '/work', title: '', icon: '', state: 'idle', width: 80, height: 24, left: 0, top: 0, dead: false, inMode: false, ...(account ? { account } : {}) };
}

function info(id: string, over: Partial<HostInfo> = {}): HostInfo {
  return { id, name: id, status: 'ok', sessions: [], ...over };
}

function withPanes(id: string, panes: PaneInfo[]): HostInfo {
  const windows = [{ id: '@1', index: 0, name: 'w', active: true, icon: '', state: null, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes }];
  return info(id, { sessions: [{ id: '$1', name: 's', created: 0, num: null, icon: '', attached: 0, windows }] });
}

// ---------------------------------------------------------------- the operations

test('loginStart reaches the runner: the answer is ok and the open login carries agy\'s link', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const { accounts } = await hub(dir, dev);
  const answers = await ask(accounts, { t: 'gemini', req: 7, op: 'loginStart', host: 'dev-box' });
  assert.deepEqual(answers, [{ t: 'result', id: 7, ok: true, data: null }]);
  assert.deepEqual(accounts.info().login, { host: 'dev-box', url: 'https://accounts.example.test/auth?n=1' });
  await accounts.loginCancel();
}));

test('loginFinish keeps the account agy gave and answers with it; a refused code answers null and leaves agy\'s error and a new link', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  dev.agy.setLoginToken(tokenDoc('ana@example.com'));
  const { accounts, store } = await hub(dir, dev);
  const log = mock.method(console, 'log', () => {});
  try {
    await ask(accounts, { t: 'gemini', req: 1, op: 'loginStart', host: 'dev-box' });
    assert.deepEqual(await ask(accounts, { t: 'gemini', req: 2, op: 'loginFinish', code: 'wrong-code' }), [{ t: 'result', id: 2, ok: true, data: null }]);
    assert.match(accounts.info().login?.error ?? '', /Malformed auth code/);
    assert.equal(accounts.info().login?.url, 'https://accounts.example.test/auth?n=2');
    assert.equal(store.get(ANA), undefined);

    assert.deepEqual(await ask(accounts, { t: 'gemini', req: 3, op: 'loginFinish', code: 'good-code' }), [{ t: 'result', id: 3, ok: true, data: { id: ANA, alias: 'ana', email: 'ana@example.com' } }]);
    assert.equal(store.get(ANA)?.token, tokenDoc('ana@example.com'));
    assert.equal(accounts.info().login, undefined);
  } finally {
    log.mock.restore();
  }
}));

test('loginCancel closes the open login', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box');
  const { accounts } = await hub(dir, dev);
  await ask(accounts, { t: 'gemini', req: 1, op: 'loginStart', host: 'dev-box' });
  assert.deepEqual(await ask(accounts, { t: 'gemini', req: 2, op: 'loginCancel' }), [{ t: 'result', id: 2, ok: true, data: null }]);
  assert.equal(accounts.info().login, undefined);
}));

test('switch writes the account\'s login on the machine, rename renames and remove forgets the account', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', { login: tokenDoc('ana@example.com') });
  const { accounts, store } = await hub(dir, dev);
  store.addLogin(tokenDoc('trabajo@example.com'));
  const log = mock.method(console, 'log', () => {});
  try {
    assert.deepEqual(await ask(accounts, { t: 'gemini', req: 1, op: 'switch', id: TRABAJO, host: 'dev-box' }), [{ t: 'result', id: 1, ok: true, data: null }]);
    assert.equal(JSON.parse(readFileSync(tokenFile(dev.home), 'utf8')).id_token_email, 'trabajo@example.com');
    assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');

    assert.deepEqual(await ask(accounts, { t: 'gemini', req: 2, op: 'rename', id: TRABAJO, alias: 'oficina' }), [{ t: 'result', id: 2, ok: true, data: null }]);
    assert.equal(store.get(TRABAJO)?.alias, 'oficina');

    assert.deepEqual(await ask(accounts, { t: 'gemini', req: 3, op: 'remove', id: ANA }), [{ t: 'result', id: 3, ok: true, data: null }]);
    assert.equal(store.get(ANA), undefined);
    assert.deepEqual([...accounts.removedEmails()], ['ana@example.com']);
  } finally {
    log.mock.restore();
  }
}));

test('restart carries out the machine\'s pending switch: its login written again, the switch cleared; with none pending it answers an error and writes nothing', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', { login: tokenDoc('ana@example.com') });
  const { accounts, store } = await hub(dir, dev);
  store.addLogin(tokenDoc('trabajo@example.com'));
  const none = await ask(accounts, { t: 'gemini', req: 1, op: 'restart', host: 'dev-box' });
  assert.deepEqual(none, [{ t: 'result', id: 1, ok: false, error: 'dev-box name no tiene ningún cambio pendiente' }]);
  assert.equal(JSON.parse(readFileSync(tokenFile(dev.home), 'utf8')).id_token_email, 'ana@example.com');

  store.setPending('dev-box', 'trabajo@example.com', 1, 'ana@example.com');
  const log = mock.method(console, 'log', () => {});
  try {
    assert.deepEqual(await ask(accounts, { t: 'gemini', req: 2, op: 'restart', host: 'dev-box' }), [{ t: 'result', id: 2, ok: true, data: null }]);
  } finally {
    log.mock.restore();
  }
  assert.equal(JSON.parse(readFileSync(tokenFile(dev.home), 'utf8')).id_token_email, 'trabajo@example.com');
  assert.equal(store.pending('dev-box'), null);
  assert.equal(store.hostEmail('dev-box'), 'trabajo@example.com');
  assert.deepEqual(await ask(accounts, { t: 'gemini', req: 3, op: 'restart', host: 'ghost' }), [{ t: 'result', id: 3, ok: false, error: 'Máquina desconocida' }]);
}));

test('an unknown account or machine, or a machine that cannot add an account, answers an error and changes nothing', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', { login: tokenDoc('ana@example.com') });
  const mac = machine(dir, 'mac', { os: 'Darwin' });
  const { accounts, store } = await hub(dir, dev, mac);
  const before = JSON.stringify(accounts.info());
  const error = async (msg: GeminiMessage) => {
    const [answer] = await ask(accounts, msg);
    assert.equal(answer.ok, false, JSON.stringify(msg));
    assert.equal(answer.id, msg.req);
    return answer.error;
  };
  assert.equal(await error({ t: 'gemini', req: 1, op: 'switch', id: 'agy:nadie@example.com', host: 'dev-box' }), 'Cuenta desconocida');
  assert.equal(await error({ t: 'gemini', req: 2, op: 'switch', id: ANA, host: 'ghost' }), 'Máquina desconocida');
  assert.equal(await error({ t: 'gemini', req: 3, op: 'rename', id: 'agy:nadie@example.com', alias: 'x' }), 'Cuenta desconocida');
  assert.equal(await error({ t: 'gemini', req: 4, op: 'remove', id: 'agy:nadie@example.com' }), 'Cuenta desconocida');
  assert.match((await error({ t: 'gemini', req: 5, op: 'loginStart', host: 'mac' })) ?? '', /Linux/);
  assert.match((await error({ t: 'gemini', req: 6, op: 'loginStart', host: 'ghost' })) ?? '', /Linux/);
  assert.match((await error({ t: 'gemini', req: 7, op: 'loginFinish', code: 'good-code' })) ?? '', /No hay ningún inicio de sesión/);
  assert.equal(await error({ t: 'gemini', req: 8, op: 'rename', id: ANA, alias: '   ' }), 'Escribe un nombre');
  assert.equal(JSON.stringify(accounts.info()), before);
  assert.equal(store.hostEmail('dev-box'), 'ana@example.com');
}));

test('an operation that is not one, or one with the wrong kinds of fields, answers an error without reaching the accounts', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', { login: tokenDoc('ana@example.com') });
  const { accounts, store } = await hub(dir, dev);
  for (const bad of [
    { t: 'gemini', req: 1, op: 'delete', id: ANA },
    { t: 'gemini', req: 2, op: 'remove', id: 42 },
    { t: 'gemini', req: 3, op: 'rename', id: ANA, alias: null },
    { t: 'gemini', req: 4, op: 'switch', id: ANA },
    { t: 'gemini', req: 5, op: 'loginStart' },
    { t: 'gemini', req: 6, op: 'loginFinish', code: { not: 'text' } },
    { t: 'gemini', req: 7, op: 'restart' },
    { t: 'gemini', req: 8, op: 'restart', host: 5 },
  ]) {
    const [answer] = await ask(accounts, bad as unknown as GeminiMessage);
    assert.deepEqual([answer.ok, answer.id, answer.error], [false, bad.req, 'Petición inválida'], JSON.stringify(bad));
  }
  assert.ok(store.get(ANA));
}));

// ---------------------------------------------------------------- what every client gets

test('a client gets the Gemini accounts on connect, and every client gets them again on each change', withDir(async (dir) => {
  const dev = machine(dir, 'dev-box', { login: tokenDoc('ana@example.com') });
  const { accounts } = await hub(dir, dev);
  const clients = [[], []] as ServerMessage[][];
  const broadcast = (m: ServerMessage) => clients.forEach((c) => c.push(m));
  relayGeminiAccounts(accounts, broadcast);
  mock.method(console, 'log', () => {});

  // A client that connects now gets the snapshot of the moment.
  const connected: ServerMessage = geminiAccountsMessage(accounts);
  assert.deepEqual(connected, { t: 'geminiAccounts', info: accounts.info() });
  assert.deepEqual((connected as { info: GeminiAccountsInfo }).info.accounts.map((a) => a.id), [ANA]);

  accounts.rename(ANA, 'personal');
  for (const c of clients) {
    assert.equal(c.length, 1);
    assert.equal(c[0].t, 'geminiAccounts');
    assert.deepEqual((c[0] as { info: GeminiAccountsInfo }).info.accounts.map((a) => a.alias), ['personal']);
  }
  await accounts.inspect('dev-box', true);
  accounts.remove(ANA);
  assert.deepEqual(clients[0], clients[1]);
  assert.deepEqual((clients[0].at(-1) as { info: GeminiAccountsInfo }).info.accounts, []);
  mock.restoreAll();
}));

// ---------------------------------------------------------------- the statusline's readings

const QUOTA = (email: string, updatedAt: number, g5 = 40, plan?: string): GeminiQuotaReading => ({ email, updatedAt, buckets: { g5: { used: g5, reset: updatedAt + 3600 }, gw: { used: 10, reset: updatedAt + 86_400 } }, ...(plan && { plan }) });
const noop = () => {};

test('a machine\'s agy statusline readings of a kept account go into the usage history under agy:<email>; the others do not', withDir(async (dir) => {
  mkdirSync(join(dir, 'data'), { recursive: true });
  const store = new GeminiStore(join(dir, 'data'));
  const history = new UsageHistory(join(dir, 'data'));
  store.addLogin(tokenDoc('ana@example.com'));
  store.addLogin(tokenDoc('trabajo@example.com'));
  store.remove(TRABAJO);

  const reading = info('dev-box', { quota: [QUOTA('ana@example.com', 1000), QUOTA('trabajo@example.com', 1000), QUOTA('nadie@example.com', 1000)] });
  assert.equal(feedGeminiQuota(reading, store, history, noop), true);
  assert.deepEqual(
    history.list.map((s) => [s.account, s.t, s.five, s.seven, s.buckets?.g5?.used]),
    [[ANA, 1000, 40, 10, 40]],
  );

  // The same reading again, or an older one, adds nothing; a newer one does.
  assert.equal(feedGeminiQuota(reading, store, history, noop), false);
  assert.equal(feedGeminiQuota(info('mac', { quota: [QUOTA('ana@example.com', 900, 5)] }), store, history, noop), false);
  assert.equal(feedGeminiQuota(info('mac', { quota: [QUOTA('ana@example.com', 1200, 55)] }), store, history, noop), true);
  assert.deepEqual(history.list.map((s) => [s.t, s.five]), [[1000, 40], [1200, 55]]);
  assert.equal(feedGeminiQuota(info('dev-box'), store, history, noop), false);
}));

test('the plan of the freshest statusline reading of a kept account is kept, and the panel is told when it changes', withDir(async (dir) => {
  mkdirSync(join(dir, 'data'), { recursive: true });
  const store = new GeminiStore(join(dir, 'data'));
  const history = new UsageHistory(join(dir, 'data'));
  store.addLogin(tokenDoc('ana@example.com'));
  store.addLogin(tokenDoc('trabajo@example.com'));
  store.remove(TRABAJO);
  let told = 0;
  const feed = (i: HostInfo) => feedGeminiQuota(i, store, history, () => told++);

  feed(info('dev-box', { quota: [QUOTA('ana@example.com', 1000, 40, 'Google AI Pro'), QUOTA('trabajo@example.com', 1000, 40, 'Google AI Ultra'), QUOTA('nadie@example.com', 1000, 40, 'Google AI Ultra')] }));
  assert.deepEqual([store.get(ANA)!.plan, store.get(TRABAJO)?.plan, told], ['Google AI Pro', undefined, 1]);

  // The same plan again tells nobody; another machine's older reading never takes the plan back.
  feed(info('dev-box', { quota: [QUOTA('ana@example.com', 1100, 41, 'Google AI Pro')] }));
  feed(info('mac', { quota: [QUOTA('ana@example.com', 900, 5, 'Google AI Free')] }));
  assert.deepEqual([store.get(ANA)!.plan, told], ['Google AI Pro', 1]);

  // A reading with no plan (a kit before it, or agy gave none) leaves the plan alone; a fresher one with another plan replaces it.
  feed(info('mac', { quota: [QUOTA('ana@example.com', 1300, 50)] }));
  assert.equal(store.get(ANA)!.plan, 'Google AI Pro');
  feed(info('mac', { quota: [QUOTA('ana@example.com', 1400, 50, 'Google AI Ultra')] }));
  assert.deepEqual([store.get(ANA)!.plan, told], ['Google AI Ultra', 2]);
}));

test('a removed account that is added again takes its statusline readings again', withDir(async (dir) => {
  mkdirSync(join(dir, 'data'), { recursive: true });
  const store = new GeminiStore(join(dir, 'data'));
  const history = new UsageHistory(join(dir, 'data'));
  store.addLogin(tokenDoc('ana@example.com'));
  store.remove(ANA);
  assert.equal(feedGeminiQuota(info('dev-box', { quota: [QUOTA('ana@example.com', 1000)] }), store, history, noop), false);
  store.addLogin(tokenDoc('ana@example.com'));
  assert.equal(feedGeminiQuota(info('dev-box', { quota: [QUOTA('ana@example.com', 1000)] }), store, history, noop), true);
}));

// ---------------------------------------------------------------- a pane that reports another account

test('an agy pane reporting an email other than the machine\'s asks for a look at the machine, once per difference', withDir(async (dir) => {
  mkdirSync(join(dir, 'data'), { recursive: true });
  const store = new GeminiStore(join(dir, 'data'));
  store.observe('dev-box', { email: 'ana@example.com', document: tokenDoc('ana@example.com') });
  const watch = new AgyAccountWatch();

  // The pane agrees with the machine's login, or reports nothing: no look.
  assert.equal(watch.differs(withPanes('dev-box', [agyPane('%1', 'ana@example.com'), agyPane('%2')]), store), false);
  // Another email: a look, and not again on every poll while the pane keeps saying it.
  const other = withPanes('dev-box', [agyPane('%1', 'trabajo@example.com')]);
  assert.equal(watch.differs(other, store), true);
  assert.equal(watch.differs(other, store), false);
  // Back in agreement and then different again: a new look.
  assert.equal(watch.differs(withPanes('dev-box', [agyPane('%1', 'ana@example.com')]), store), false);
  assert.equal(watch.differs(other, store), true);
  // A different email is a different difference.
  assert.equal(watch.differs(withPanes('dev-box', [agyPane('%1', 'otra@example.com')]), store), true);
}));

test('only live agy panes count: a Claude Code pane\'s account, or a dead agy pane\'s, asks for nothing; a machine the hub has not read does', withDir(async (dir) => {
  mkdirSync(join(dir, 'data'), { recursive: true });
  const store = new GeminiStore(join(dir, 'data'));
  const watch = new AgyAccountWatch();
  const claude: PaneInfo = { ...agyPane('%1', 'trabajo@example.com'), agent: 'claude', agentMark: 'claude', command: 'claude' };
  const dead: PaneInfo = { ...agyPane('%2', 'trabajo@example.com'), dead: true };
  assert.equal(watch.differs(withPanes('dev-box', [claude, dead]), store), false);
  // No login of the machine known yet: any email an agy pane reports is news.
  assert.equal(watch.differs(withPanes('dev-box', [agyPane('%3', 'trabajo@example.com')]), store), true);
  watch.forget('dev-box');
  assert.equal(watch.differs(withPanes('dev-box', [agyPane('%3', 'trabajo@example.com')]), store), true);
}));
