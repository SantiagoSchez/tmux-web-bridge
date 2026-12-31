import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { DEFAULT_GEMINI_WARNING } from '../../shared/gemini.js';
import type { GeminiAccount, GeminiAccountsInfo, GeminiBuckets, GeminiWarningSettings, HostInfo, PushPayload } from '../../shared/types.js';
import { ActivityLog } from './activity.js';
import { GeminiLimitWatch, geminiRestartNotice, geminiWarningNotice, reportGeminiRestart } from './gemini-watch.js';
import type { NoticeAbout } from './push.js';

const NOW = 1_800_000_000; // epoch seconds
const FIVE_RESET = NOW + 3600;
const WEEK_RESET = NOW + 3 * 86_400;

function account(alias: string, over: Partial<GeminiAccount> = {}): GeminiAccount {
  const email = `${alias}@example.com`;
  return { id: `agy:${email}`, alias, email, activeOn: [], pending: [], needsLogin: false, ...over };
}

/** An account read by the hub: `g5` and `gw` as whole percentages, with the resets of their windows. */
function read(alias: string, g5: number, gw: number, over: Partial<GeminiAccount> = {}, resets = { five: FIVE_RESET, week: WEEK_RESET }): GeminiAccount {
  const buckets: GeminiBuckets = { g5: { used: g5, reset: resets.five }, gw: { used: gw, reset: resets.week }, t5: { used: 0, reset: resets.five }, tw: { used: 0, reset: resets.week } };
  return account(alias, { buckets, readAt: NOW - 120, ...over });
}

function machine(id: string, over: Partial<HostInfo> = {}): HostInfo {
  return { id, name: id === 'dev-box' ? 'Dev Box' : id, status: 'ok', sessions: [], ...over };
}

/** What a push depends on, and the entries of «Actividad» already there as it went. */
type Noticed = { about: NoticeAbout | undefined; entries: number };

/** A hub's watch over a real activity log in a temporary folder, with the push (a network boundary) recorded. */
function setup(t: TestContext, state: { accounts: GeminiAccount[]; hosts?: HostInfo[]; settings?: GeminiWarningSettings; now?: number }) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-gemini-watch-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const log = new ActivityLog(dir);
  const pushes: PushPayload[] = [];
  const noticed: Noticed[] = [];
  const watch = new GeminiLimitWatch({
    settings: () => state.settings ?? DEFAULT_GEMINI_WARNING,
    accounts: (): GeminiAccountsInfo => ({ accounts: state.accounts, machines: [], runners: [] }),
    hosts: () => state.hosts ?? [machine('dev-box')],
    activity: log,
    push: {
      send: async (p, _only, options) => {
        pushes.push(p);
        noticed.push({ about: options?.about, entries: log.list.length });
        return 1;
      },
    },
    now: () => state.now ?? NOW,
  });
  return { watch, log, pushes, noticed, state };
}

const warnings = (log: ActivityLog) => log.list.filter((e) => e.kind === 'account').map((e) => e.account!);

test('a machine whose Gemini 5-hour bucket reaches its threshold gets a warning in «Actividad» and a push, naming its account and the one with margin', async (t) => {
  const { watch, log, pushes } = setup(t, { accounts: [read('personal', 91, 10, { activeOn: ['dev-box'] }), read('trabajo', 20, 30)] });
  watch.check();
  const [event] = log.list;
  assert.equal(event.kind, 'account');
  assert.equal(event.host, 'dev-box');
  assert.equal(event.hostName, 'Dev Box');
  assert.deepEqual(event.account, { agent: 'agy', from: 'personal', limit: 'fiveHour', pct: 91, suggest: { id: 'agy:trabajo@example.com', alias: 'trabajo' } });
  assert.equal(pushes.length, 1);
  assert.match(pushes[0].title, /Dev Box/);
  assert.match(pushes[0].body, /personal/);
  assert.match(pushes[0].body, /91 %/);
  assert.match(pushes[0].body, /5 h/);
  assert.match(pushes[0].body, /trabajo/);
});

test('the push opens «Actividad»', async (t) => {
  const { watch, pushes } = setup(t, { accounts: [read('personal', 95, 10, { activeOn: ['dev-box'] })] });
  watch.check();
  assert.equal(pushes[0].url, '/#/activity');
});

test('it warns once per machine, bucket and window, and again when the bucket starts over and passes the threshold again', (t) => {
  const { watch, log, state } = setup(t, { accounts: [read('personal', 91, 10, { activeOn: ['dev-box'] })] });
  watch.check();
  state.accounts = [read('personal', 96, 10, { activeOn: ['dev-box'] })];
  watch.check();
  assert.equal(warnings(log).length, 1, 'the same window, now at 96 %');
  // A few seconds of difference between the hub's reset time and a statusline's is the same window.
  state.accounts = [read('personal', 97, 10, { activeOn: ['dev-box'] }, { five: FIVE_RESET + 4, week: WEEK_RESET })];
  watch.check();
  assert.equal(warnings(log).length, 1);
  // The window ended: the bucket reads 0 %, then a new window passes the threshold.
  state.now = FIVE_RESET + 60;
  watch.check();
  state.now = FIVE_RESET + 7200;
  state.accounts = [read('personal', 92, 10, { activeOn: ['dev-box'], readAt: state.now - 60 }, { five: FIVE_RESET + 5 * 3600, week: WEEK_RESET })];
  watch.check();
  assert.equal(warnings(log).length, 2);
});

test('a bucket with no reset time warns once, and again once it went back below its threshold', (t) => {
  const noReset = (g5: number) => [read('personal', g5, 10, { activeOn: ['dev-box'] }, { five: 0, week: WEEK_RESET })];
  const { watch, log, state } = setup(t, { accounts: noReset(92) });
  watch.check();
  state.accounts = noReset(97);
  watch.check();
  assert.equal(warnings(log).length, 1);
  state.accounts = noReset(0);
  watch.check();
  state.accounts = noReset(91);
  watch.check();
  assert.equal(warnings(log).length, 2);
});

test('each machine on the account is warned apart, and a machine not on a Gemini account is not', (t) => {
  const { watch, log } = setup(t, {
    accounts: [read('personal', 93, 10, { activeOn: ['dev-box', 'mac'] })],
    hosts: [machine('dev-box'), machine('mac'), machine('linux-box')],
  });
  watch.check();
  watch.check();
  assert.deepEqual(log.list.map((e) => e.host).sort(), ['dev-box', 'mac']);
});

test('the Gemini weekly bucket warns at its own threshold: 95 % by default', (t) => {
  const { watch, log, state } = setup(t, { accounts: [read('personal', 10, 94, { activeOn: ['dev-box'] })] });
  watch.check();
  assert.deepEqual(warnings(log), []);
  state.accounts = [read('personal', 10, 96, { activeOn: ['dev-box'] })];
  watch.check();
  assert.deepEqual(warnings(log), [{ agent: 'agy', from: 'personal', limit: 'sevenDay', pct: 96 }]);
});

test('the 5-hour threshold is 90 % by default, and the thresholds are the settings read at each check', (t) => {
  const { watch, log, state } = setup(t, { accounts: [read('personal', 89, 10, { activeOn: ['dev-box'] })] });
  watch.check();
  assert.deepEqual(warnings(log), []);
  state.settings = { fiveHour: 85, sevenDay: 95 };
  watch.check();
  assert.equal(warnings(log).length, 1);
  assert.equal(warnings(log)[0].pct, 89);
});

test('the Claude and GPT buckets never warn', (t) => {
  const personal = read('personal', 10, 10, { activeOn: ['dev-box'] });
  personal.buckets = { ...personal.buckets, t5: { used: 99, reset: FIVE_RESET }, tw: { used: 100, reset: WEEK_RESET } };
  const { watch, log, pushes } = setup(t, { accounts: [personal] });
  watch.check();
  assert.deepEqual(warnings(log), []);
  assert.deepEqual(pushes, []);
});

test('with no other Gemini account below both thresholds the warning names none, and says so in the push', (t) => {
  const { watch, log, pushes } = setup(t, {
    accounts: [read('personal', 10, 96, { activeOn: ['dev-box'] }), read('trabajo', 20, 97), read('casa', 91, 10)],
  });
  watch.check();
  assert.deepEqual(warnings(log), [{ agent: 'agy', from: 'personal', limit: 'sevenDay', pct: 96 }]);
  assert.match(pushes[0].body, /ninguna/i);
});

test('the account to go to is the one with most margin below both thresholds, never one that needs a login or was never read', (t) => {
  const { watch, log } = setup(t, {
    accounts: [
      read('personal', 91, 10, { activeOn: ['dev-box'] }),
      read('casa', 50, 20), // 40 points below its tightest threshold (the 5-hour one)
      read('trabajo', 20, 60), // 35 points (the weekly one)
      read('viejo', 5, 5, { needsLogin: true }),
      account('nueva'),
    ],
  });
  watch.check();
  assert.deepEqual(warnings(log)[0].suggest, { id: 'agy:casa@example.com', alias: 'casa' });
});

test("a machine's account uses the freshest reading: a statusline of it that passed the threshold warns before the hub's next reading", (t) => {
  const live: HostInfo = machine('dev-box', { quota: [{ email: 'personal@example.com', updatedAt: NOW - 20, buckets: { g5: { used: 92, reset: FIVE_RESET } } }] });
  const { watch, log } = setup(t, { accounts: [read('personal', 40, 10, { activeOn: ['dev-box'] })], hosts: [live] });
  watch.check();
  assert.deepEqual(warnings(log), [{ agent: 'agy', from: 'personal', limit: 'fiveHour', pct: 92 }]);
});

test("a bucket whose reset passed since it was read is at 0 % and does not warn, and a machine that does not answer is not warned about", (t) => {
  const stale = read('personal', 95, 10, { activeOn: ['dev-box'], readAt: NOW - 20_000 }, { five: NOW - 100, week: WEEK_RESET });
  const { watch, log, state } = setup(t, { accounts: [stale] });
  watch.check();
  assert.deepEqual(warnings(log), []);
  state.accounts = [read('personal', 95, 10, { activeOn: ['dev-box'] })];
  state.hosts = [machine('dev-box', { status: 'error' })];
  watch.check();
  assert.deepEqual(warnings(log), []);
});

test('a failing push does not stop the warning from reaching «Actividad»', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'twb-gemini-watch-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const log = new ActivityLog(dir);
  const error = t.mock.method(console, 'warn', () => {});
  const watch = new GeminiLimitWatch({
    settings: () => DEFAULT_GEMINI_WARNING,
    accounts: () => ({ accounts: [read('personal', 95, 10, { activeOn: ['dev-box'] })], machines: [], runners: [] }),
    hosts: () => [machine('dev-box')],
    activity: log,
    push: { send: () => Promise.reject(new Error('sin red')) },
    now: () => NOW,
  });
  watch.check();
  await new Promise((r) => setImmediate(r));
  assert.equal(warnings(log).length, 1);
  assert.equal(error.mock.calls.length, 1);
});

test("the notice says the machine, the account, the bucket and its use, and the account with margin if any", () => {
  const withMargin = geminiWarningNotice('Dev Box', { agent: 'agy', from: 'personal', limit: 'sevenDay', pct: 96, suggest: { id: 'agy:trabajo@example.com', alias: 'trabajo' } });
  assert.match(withMargin.title, /Dev Box/);
  assert.match(withMargin.body, /personal.*96 %.*semanal.*trabajo/s);
  const none = geminiWarningNotice('Dev Box', { agent: 'agy', from: 'personal', limit: 'fiveHour', pct: 91 });
  assert.match(none.body, /91 %.*5 h/s);
  assert.doesNotMatch(none.body, /trabajo/);
});

// ---------------------------------------------------------------- the switch whose agy can be restarted

/** An «Actividad» log in a temporary folder and a recorded push (a network boundary), for `reportGeminiRestart`. */
function restartSetup(t: TestContext, send: (p: PushPayload) => Promise<number> = async () => 1) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-gemini-restart-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const log = new ActivityLog(dir);
  const pushes: PushPayload[] = [];
  const noticed: Noticed[] = [];
  const deps = {
    activity: log,
    push: {
      send: (p: PushPayload, _only?: readonly string[], options?: { about?: NoticeAbout }) => {
        pushes.push(p);
        noticed.push({ about: options?.about, entries: log.list.length });
        return send(p);
      },
    },
  };
  return { deps, log, pushes, noticed };
}

const ENTRY = { agent: 'agy', restart: true, from: 'personal', to: 'trabajo' } as const;

test('a switch whose agy can be restarted is one entry of «Actividad» for its machine, with «Reiniciar agy» and no limit', (t) => {
  const { deps, log, pushes } = restartSetup(t);
  reportGeminiRestart(deps, { id: 'dev-box', name: 'Dev Box' }, { host: 'dev-box', waited: false, account: ENTRY });
  const [event] = log.list;
  assert.equal(event.kind, 'account');
  assert.equal(event.host, 'dev-box');
  assert.equal(event.hostName, 'Dev Box');
  assert.deepEqual(event.account, ENTRY);
  // Nobody waited for a working pane: the owner is at the machine, and no push says it.
  assert.deepEqual(pushes, []);
});

test('a switch that waited for a working agy pane also pushes, opening «Actividad», naming the machine and the account', async (t) => {
  const { deps, log, pushes } = restartSetup(t);
  reportGeminiRestart(deps, { id: 'dev-box', name: 'Dev Box' }, { host: 'dev-box', waited: true, account: ENTRY });
  assert.equal(log.list.length, 1);
  assert.equal(pushes.length, 1);
  assert.equal(pushes[0].url, '/#/activity');
  assert.equal(pushes[0].tag, 'gemini-restart:dev-box');
  assert.match(pushes[0].title, /Dev Box/);
  assert.match(pushes[0].title, /trabajo/);
  assert.match(pushes[0].body, /Dev Box/);
  assert.match(pushes[0].body, /Reiniciar agy/);
});

test('a failing push does not stop the entry of a switch that can be restarted', async (t) => {
  const { deps, log } = restartSetup(t, () => Promise.reject(new Error('sin red')));
  const warn = t.mock.method(console, 'warn', () => {});
  reportGeminiRestart(deps, { id: 'dev-box', name: 'Dev Box' }, { host: 'dev-box', waited: true, account: ENTRY });
  await new Promise((r) => setImmediate(r));
  assert.equal(log.list.length, 1);
  assert.equal(warn.mock.calls.length, 1);
});

test('the restart notice says the machine, the account it can restart on and where the owner taps', () => {
  const notice = geminiRestartNotice('Dev Box', ENTRY);
  assert.match(notice.title, /Dev Box.*trabajo/);
  assert.match(notice.body, /trabajo/);
  assert.match(notice.body, /«Actividad»/);
  assert.match(notice.body, /«Reiniciar agy»/);
  assert.match(notice.body, /ningún agente de agy está trabajando/);
  // The account it came from, when the machine had none, is not named.
  assert.doesNotMatch(geminiRestartNotice('Dev Box', { ...ENTRY, from: '' }).body, /sigue con/);
  assert.match(notice.body, /sigue con personal/);
});

test('the push of a Gemini warning closes once «Actividad» is opened, and its entry is there before it', (t) => {
  const { watch, noticed } = setup(t, { accounts: [read('personal', 91, 10, { activeOn: ['dev-box'] })] });
  watch.check();
  assert.deepEqual(noticed, [{ about: { kind: 'activity' }, entries: 1 }]);
});

test('the push of a switch that can be restarted closes once «Actividad» is opened, and its entry is there before it', (t) => {
  const { deps, noticed } = restartSetup(t);
  reportGeminiRestart(deps, { id: 'dev-box', name: 'Dev Box' }, { host: 'dev-box', waited: true, account: ENTRY });
  assert.deepEqual(noticed, [{ about: { kind: 'activity' }, entries: 1 }]);
});
