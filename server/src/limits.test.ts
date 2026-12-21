import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ClaudeAccount, HostInfo, RateLimits } from '../../shared/types.js';
import { accountLimits, limitLevel, shownUse } from '../../shared/limits.js';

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
