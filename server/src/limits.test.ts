import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GeminiQuotaReading } from '../../shared/gemini.js';
import type { ClaudeAccount, GeminiAccount, GeminiBuckets, HostInfo, RateLimits, UsageSample } from '../../shared/types.js';
import { accountLimits, currentGeminiAccount, geminiBucketRunsOutAt, geminiMeters, geminiReadings, groupByAgent, limitLevel, runsOutAt, shownUse } from '../../shared/limits.js';

const NOW = 1_700_000_000; // epoch seconds
const LATER = NOW + 3600;

function account(alias: string, email: string, over: Partial<ClaudeAccount> = {}): ClaudeAccount {
  return { id: `${alias}-uuid:org`, alias, email, activeOn: [], mislabelledOn: [], spare: 0, needsLogin: false, ...over };
}

function machine(id: string, limits: RateLimits[]): HostInfo {
  return { id, name: id, status: 'ok', sessions: [], limits };
}

function reading(email: string, five: number, seven: number, updatedAt: number, resetsAt = LATER): RateLimits {
  return { fiveHour: { pct: five, resetsAt }, sevenDay: { pct: seven, resetsAt: resetsAt + 86400 }, updatedAt, account: email };
}

test("a statusline reading fresher than the hub's gives the account's use, with its reset", () => {
  const work = account('work', 'ana@example.com', { plan: 'Max 5x', usage: { t: NOW - 600, fiveHour: { pct: 40, resetsAt: LATER }, sevenDay: { pct: 10, resetsAt: LATER + 86400 }, models: [] } });
  const [w] = accountLimits([work], [machine('dev-box', [reading('ana@example.com', 52, 12, NOW - 60, LATER + 60)])], NOW);
  assert.deepEqual(w, {
    id: 'work-uuid:org',
    agent: 'claude',
    alias: 'work',
    plan: 'Max 5x',
    fiveHour: { pct: 52, resetsAt: LATER + 60 },
    sevenDay: { pct: 12, resetsAt: LATER + 60 + 86400 },
  });
});

test("the hub's own reading wins when it is the fresher one", () => {
  const work = account('work', 'ana@example.com', { usage: { t: NOW - 30, fiveHour: { pct: 40, resetsAt: LATER }, models: [] } });
  const [w] = accountLimits([work], [machine('dev-box', [reading('ana@example.com', 52, 12, NOW - 600)])], NOW);
  assert.deepEqual(w.fiveHour, { pct: 40, resetsAt: LATER });
  assert.equal(w.sevenDay, undefined);
});

test('the freshest statusline reading among several machines counts', () => {
  const work = account('work', 'ana@example.com');
  const [w] = accountLimits([work], [machine('mac', [reading('ana@example.com', 35, 6, NOW - 20)]), machine('dev-box', [reading('ana@example.com', 30, 5, NOW - 300)])], NOW);
  assert.equal(w.fiveHour?.pct, 35);
});

test('an email two accounts share takes no statusline reading for either', () => {
  const a = account('team', 'ana@example.com', { id: 'a:org1', usage: { t: NOW - 600, fiveHour: { pct: 20, resetsAt: LATER }, models: [] } });
  const b = account('personal', 'ana@example.com', { id: 'a:org2' });
  const list = accountLimits([a, b], [machine('dev-box', [reading('ana@example.com', 90, 50, NOW - 10)])], NOW);
  assert.deepEqual(
    list.map((x) => [x.alias, x.fiveHour?.pct]),
    [
      ['personal', undefined],
      ['team', 20],
    ],
  );
});

test('a window whose reset already passed reads 0', () => {
  const work = account('work', 'ana@example.com', { usage: { t: NOW - 7200, fiveHour: { pct: 85, resetsAt: NOW - 100 }, models: [] } });
  const [w] = accountLimits([work], [], NOW);
  assert.deepEqual(w.fiveHour, { pct: 0, resetsAt: NOW - 100 });
});

test('the use is a whole percentage between 0 and 100', () => {
  const work = account('work', 'ana@example.com', { usage: { t: NOW - 60, fiveHour: { pct: 37.6, resetsAt: LATER }, sevenDay: { pct: 104, resetsAt: LATER }, models: [] } });
  const [w] = accountLimits([work], [], NOW);
  assert.equal(w.fiveHour?.pct, 38);
  assert.equal(w.sevenDay?.pct, 100);
});

test('the accounts come by alias, and none carries its email', () => {
  const list = accountLimits([account('zeta', 'z@example.com'), account('alpha', 'a@example.com')], [], NOW);
  assert.deepEqual(
    list.map((a) => a.alias),
    ['alpha', 'zeta'],
  );
  assert.ok(!JSON.stringify(list).includes('@example.com'));
});

test('a reading only a statusline knows of, with no hub account, is not listed', () => {
  assert.deepEqual(accountLimits([], [machine('dev-box', [reading('ghost@example.com', 10, 10, NOW)])], NOW), []);
});

test('shownUse keeps an unknown reset as it is, and limitLevel sets the panel thresholds', () => {
  assert.equal(shownUse({ pct: 61.2, resetsAt: 0 }, NOW), 61);
  assert.deepEqual([59, 60, 79, 80].map(limitLevel), ['low', 'mid', 'mid', 'high']);
});

// ---------------------------------------------------------------- Gemini accounts

function gemini(alias: string, email: string, over: Partial<GeminiAccount> = {}): GeminiAccount {
  return { id: `agy:${email}`, alias, email, activeOn: [], pending: [], needsLogin: false, ...over };
}

function buckets(g5: number, gw: number, t5 = 0, tw = 0, reset = LATER): GeminiBuckets {
  return { g5: { used: g5, reset }, gw: { used: gw, reset: reset + 86400 }, t5: { used: t5, reset }, tw: { used: tw, reset: reset + 86400 } };
}

function quota(email: string, updatedAt: number, b: GeminiBuckets): GeminiQuotaReading {
  return { email, updatedAt, buckets: b };
}

const geminiReading = (acc: GeminiAccount) => ({ acc, buckets: {}, readAt: 0 });

const quotaOn = (id: string, readings: GeminiQuotaReading[]): HostInfo => ({ id, name: id, status: 'ok', sessions: [], quota: readings });

test("a Gemini account's reading is the freshest of the hub's and the statuslines' under its email, bucket by bucket", () => {
  const personal = gemini('personal', 'ana@example.com', { buckets: buckets(40, 10, 5, 5), readAt: NOW - 480 });
  const [r] = geminiReadings([personal], [quotaOn('dev-box', [quota('ana@example.com', NOW - 30, { g5: { used: 47, reset: LATER + 60 }, gw: { used: 11, reset: LATER + 90000 } })])]);
  assert.equal(r.readAt, NOW - 30);
  // A statusline that reports only the Gemini buckets leaves the third-party ones to the hub's reading.
  assert.deepEqual(r.buckets, { g5: { used: 47, reset: LATER + 60 }, gw: { used: 11, reset: LATER + 90000 }, t5: { used: 5, reset: LATER }, tw: { used: 5, reset: LATER + 86400 } });
});

test("the Gemini row of an agy window is its machine's account, else the one its statusline's email names, in whatever capitals", () => {
  const ana = geminiReading(gemini('personal', 'ana@example.com', { activeOn: ['dev-box'] }));
  const bea = geminiReading(gemini('trabajo', 'bea@example.com'));
  const cai = geminiReading(gemini('otra', 'cai@example.com', { activeOn: ['dev-box'] }));
  assert.equal(currentGeminiAccount([ana, bea], { host: 'dev-box', agent: 'agy' }), 'agy:ana@example.com');
  assert.equal(currentGeminiAccount([ana, bea], { host: 'mac', agent: 'agy', account: 'bea@example.com' }), 'agy:bea@example.com');
  assert.equal(currentGeminiAccount([ana, bea], { host: 'mac', agent: 'agy', account: 'Bea@Example.COM' }), 'agy:bea@example.com');
  // Two accounts on the machine, or an email nobody keeps, or another agent: none.
  assert.equal(currentGeminiAccount([ana, cai], { host: 'dev-box', agent: 'agy' }), undefined);
  assert.equal(currentGeminiAccount([ana, bea], { host: 'mac', agent: 'agy', account: 'zoe@example.com' }), undefined);
  assert.equal(currentGeminiAccount([ana, bea], { host: 'dev-box', agent: 'claude' }), undefined);
});

test("the hub's own Gemini reading wins when it is the fresher one, and the freshest statusline among machines counts", () => {
  const personal = gemini('personal', 'ana@example.com', { buckets: buckets(40, 10), readAt: NOW - 20 });
  const hosts = [quotaOn('mac', [quota('ana@example.com', NOW - 600, buckets(90, 50))]), quotaOn('dev-box', [quota('ana@example.com', NOW - 900, buckets(95, 60))])];
  assert.equal(geminiReadings([personal], hosts)[0].buckets.g5?.used, 40);
  const [fresher] = geminiReadings([{ ...personal, readAt: NOW - 3600 }], hosts);
  assert.equal(fresher.buckets.g5?.used, 90);
  assert.equal(fresher.readAt, NOW - 600);
});

test("a bucket only the older reading has stays, whichever source is the fresher one", () => {
  // The hub read only the Gemini buckets (agy gave no third-party ones) a moment ago; a statusline had all four a while before.
  const personal = gemini('personal', 'ana@example.com', { buckets: { g5: { used: 40, reset: LATER }, gw: { used: 10, reset: LATER + 86400 } }, readAt: NOW - 20 });
  const [r] = geminiReadings([personal], [quotaOn('dev-box', [quota('ana@example.com', NOW - 600, buckets(90, 50, 7, 8, LATER + 5))])]);
  assert.equal(r.readAt, NOW - 20);
  assert.deepEqual(r.buckets, { g5: { used: 40, reset: LATER }, gw: { used: 10, reset: LATER + 86400 }, t5: { used: 7, reset: LATER + 5 }, tw: { used: 8, reset: LATER + 86405 } });
});

test('a statusline reading under the email of a removed account counts for no account, and a Claude reading of the same email is no Gemini reading', () => {
  // «trabajo» was removed: no account holds its email, so its readings belong to nobody, whichever machine publishes them.
  const personal = gemini('personal', 'ana@example.com', { buckets: buckets(10, 10), readAt: NOW - 600 });
  const removed = quota('removed@example.com', NOW - 5, buckets(99, 99));
  const readings = geminiReadings([personal], [quotaOn('dev-box', [removed])]);
  assert.deepEqual(
    readings.map((r) => [r.acc.alias, r.buckets.g5?.used]),
    [['personal', 10]],
  );
  const claudeLimits: RateLimits = reading('ana@example.com', 99, 99, NOW - 5);
  assert.equal(geminiReadings([personal], [machine('dev-box', [claudeLimits])])[0].buckets.g5?.used, 10);
});

test('a machine that publishes no quota (an older kit, or unreachable for more than a minute) leaves the hub reading', () => {
  const personal = gemini('personal', 'ana@example.com', { buckets: buckets(40, 10), readAt: NOW - 600 });
  assert.equal(geminiReadings([personal], [{ id: 'dev-box', name: 'dev-box', status: 'error', sessions: [], quota: [] }])[0].buckets.g5?.used, 40);
  assert.equal(geminiReadings([personal], [machine('old-kit', [])])[0].buckets.g5?.used, 40);
});

test('an account the hub never read has no buckets and a read time of 0', () => {
  assert.deepEqual(geminiReadings([gemini('trabajo', 'w@example.com')], []).map((r) => [r.buckets, r.readAt]), [[{}, 0]]);
});

// ---------------------------------------------------------------- a Gemini row's meters

test("a Gemini row has four meters in the strip's order, each with its name, its use and its reset", () => {
  const meters = geminiMeters(buckets(91, 40, 0, 0), NOW);
  assert.deepEqual(
    meters.map((m) => [m.key, m.name, m.use, m.level]),
    [
      ['g5', 'Gemini 5 h', 91, 'high'],
      ['gw', 'Gemini semana', 40, 'low'],
      ['t5', 'Claude y GPT 5 h', 0, 'low'],
      ['tw', 'Claude y GPT semana', 0, 'low'],
    ],
  );
  assert.equal(meters[0].reset, LATER);
});

test('a Gemini bucket with no reading has no use, and one whose reset passed reads 0', () => {
  const meters = geminiMeters({ g5: { used: 80, reset: NOW - 60 }, gw: { used: 30, reset: 0 } }, NOW);
  assert.equal(meters[0].use, 0, 'started over since it was read');
  assert.equal(meters[1].use, 30, 'an unknown reset keeps the use');
  assert.equal(meters[2].use, undefined);
  assert.equal(meters[3].use, undefined);
  assert.equal(meters[2].level, 'low');
  assert.deepEqual(
    geminiMeters({}, NOW).map((m) => m.use),
    [undefined, undefined, undefined, undefined],
  );
});

// ---------------------------------------------------------------- grouping by agent

test('the accounts group by agent, Claude Code first, and show the names only when two agents have accounts', () => {
  const rows = [
    { agent: 'agy' as const, alias: 'personal' },
    { agent: 'claude' as const, alias: 'work' },
    { agent: 'claude' as const, alias: 'home' },
  ];
  assert.deepEqual(groupByAgent(rows), [
    { agent: 'claude', name: 'Claude Code', items: [rows[1], rows[2]] },
    { agent: 'agy', name: 'Antigravity', items: [rows[0]] },
  ]);
});

test('with accounts of one agent only the group has no name, whichever agent it is', () => {
  const claude = [{ agent: 'claude' as const, alias: 'work' }];
  const agy = [{ agent: 'agy' as const, alias: 'personal' }];
  assert.deepEqual(groupByAgent(claude), [{ agent: 'claude', name: null, items: claude }]);
  assert.deepEqual(groupByAgent(agy), [{ agent: 'agy', name: null, items: agy }]);
  assert.deepEqual(groupByAgent([]), []);
});

// ---------------------------------------------------------------- the forecast

function sample(t: number, five: number, seven: number, over: Partial<UsageSample> = {}): UsageSample {
  return { t, five, fiveReset: LATER, seven, sevenReset: LATER + 86400, ...over };
}

test("Claude's 5-hour limit runs out at the pace of the last 30 minutes, and a limit that lasts to its reset gives none", () => {
  const samples = [sample(NOW - 1800, 60, 10), sample(NOW - 900, 68, 10)];
  assert.equal(runsOutAt(samples, 'five', 75, LATER, NOW), NOW + 3000);
  assert.equal(runsOutAt(samples, 'five', 61, LATER, NOW), null);
  assert.equal(runsOutAt(samples, 'five', 100, LATER, NOW), null);
});

const gSample = (t: number, b: GeminiBuckets): UsageSample => ({ account: 'agy:ana@example.com', t, five: b.g5?.used ?? 0, fiveReset: b.g5?.reset ?? 0, seven: b.gw?.used ?? 0, sevenReset: b.gw?.reset ?? 0, buckets: b });

test("a Gemini 5-hour bucket's forecast uses the readings of the last 30 minutes, not the earlier ones", () => {
  const fast = [gSample(NOW - 1800, buckets(60, 10)), gSample(NOW - 900, buckets(68, 10))];
  assert.equal(geminiBucketRunsOutAt(fast, 'g5', 75, LATER, NOW), NOW + 3000);
  // 10 % three hours ago: the pace over the whole span would run out before the reset, the last 30 minutes' does not.
  const later = NOW + 7200;
  const slow = [gSample(NOW - 3 * 3600, buckets(10, 10, 0, 0, later)), gSample(NOW - 1800, buckets(74, 10, 0, 0, later)), gSample(NOW - 900, buckets(74, 10, 0, 0, later))];
  assert.equal(geminiBucketRunsOutAt(slow, 'g5', 75, later, NOW), null);
});

test("a Gemini weekly bucket's forecast uses the readings of the last 6 hours", () => {
  const reset = NOW + 86400;
  const week = (used: number): GeminiBuckets => ({ gw: { used, reset } });
  const fast = [gSample(NOW - 6 * 3600, week(30)), gSample(NOW - 3 * 3600, week(40))];
  assert.equal(geminiBucketRunsOutAt(fast, 'gw', 50, reset, NOW), NOW + 54000);
  // 10 % twelve hours ago: the pace over that span would run out before the reset, the last 6 hours' does not.
  const slow = [gSample(NOW - 12 * 3600, week(10)), gSample(NOW - 6 * 3600, week(50)), gSample(NOW - 3600, week(51))];
  assert.equal(geminiBucketRunsOutAt(slow, 'gw', 52, reset, NOW), null);
});

test('each Gemini bucket has its own forecast, and a Claude sample is no reading of one', () => {
  const t5Fast = [gSample(NOW - 1800, buckets(10, 10, 50)), gSample(NOW - 600, buckets(10, 10, 70))];
  assert.equal(geminiBucketRunsOutAt(t5Fast, 't5', 80, LATER, NOW), NOW + 1200);
  assert.equal(geminiBucketRunsOutAt(t5Fast, 'g5', 10, LATER, NOW), null, 'the Gemini bucket did not move');
  assert.equal(geminiBucketRunsOutAt([sample(NOW - 1800, 10, 10), sample(NOW - 900, 60, 10)], 'g5', 75, LATER, NOW), null, 'samples with no buckets');
});
