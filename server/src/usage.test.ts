import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { GeminiBuckets, RateLimits } from '../../shared/types.js';
import { UsageHistory } from './usage.js';

function withDir(fn: (dir: string) => void): () => void {
  return () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-usage-'));
    try {
      fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

const claude = (account: string, updatedAt: number, five: number): RateLimits => ({ account, updatedAt, fiveHour: { pct: five, resetsAt: updatedAt + 3600 }, sevenDay: { pct: 10, resetsAt: updatedAt + 86400 } });
const buckets = (g5: number, gw: number): GeminiBuckets => ({ g5: { used: g5, reset: 5000 }, gw: { used: gw, reset: 9000 }, t5: { used: 0, reset: 0 }, tw: { used: 0, reset: 0 } });

test('a Gemini reading is a sample under agy:<email> with its four buckets, the 5-hour and weekly Gemini ones as five and seven', withDir((dir) => {
  const history = new UsageHistory(dir);
  assert.equal(history.addGemini('agy:ana@example.com', buckets(40, 12), 1000), true);
  assert.deepEqual(history.list, [{ account: 'agy:ana@example.com', t: 1000, five: 40, fiveReset: 5000, seven: 12, sevenReset: 9000, buckets: buckets(40, 12) }]);
}));

test('a Gemini reading that is not newer, or changes nothing, is not kept again', withDir((dir) => {
  const history = new UsageHistory(dir);
  history.addGemini('agy:ana@example.com', buckets(40, 12), 1000);
  assert.equal(history.addGemini('agy:ana@example.com', buckets(55, 12), 1000), false);
  assert.equal(history.addGemini('agy:ana@example.com', buckets(40, 12), 1600), false);
  assert.equal(history.addGemini('agy:ana@example.com', buckets(41, 12), 1600), true);
  assert.deepEqual(history.list.map((s) => [s.t, s.five]), [[1000, 40], [1600, 41]]);
}));

test('a Gemini account never matches a Claude account of the same email, in either direction', withDir((dir) => {
  const history = new UsageHistory(dir);
  assert.equal(history.add(claude('ana@example.com', 1000, 70)), true);
  // Same time and same numbers as the Claude sample would be a duplicate if the keys were not apart.
  assert.equal(history.addGemini('agy:ana@example.com', buckets(70, 10), 1000), true);
  assert.equal(history.add(claude('ana@example.com', 1600, 71)), true);
  assert.deepEqual(history.list.filter((s) => s.account === 'ana@example.com').map((s) => [s.t, s.five, s.buckets]), [[1000, 70, undefined], [1600, 71, undefined]]);
  assert.deepEqual(history.list.filter((s) => s.account === 'agy:ana@example.com').map((s) => [s.t, s.five]), [[1000, 70]]);
}));

test('Gemini samples survive a restart and are dropped once older than the forecast needs', withDir((dir) => {
  const history = new UsageHistory(dir);
  history.addGemini('agy:ana@example.com', buckets(40, 12), 1000);
  history.addGemini('agy:ana@example.com', buckets(41, 12), 1000 + 8 * 3600);
  const again = new UsageHistory(dir);
  assert.deepEqual(again.list.map((s) => s.t), [1000 + 8 * 3600]);
  assert.deepEqual(again.list[0].buckets, buckets(41, 12));
}));
