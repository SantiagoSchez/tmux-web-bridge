import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bySpaceOrder, moveItem, reindexed } from '../../shared/list-order.js';

const ids = ['a', 'b', 'c', 'd'];

test('an item moved up lands before the one now at the index', () => {
  assert.deepEqual(moveItem(ids, 'c', 0), ['c', 'a', 'b', 'd']);
  assert.deepEqual(moveItem(ids, 'd', 1), ['a', 'd', 'b', 'c']);
});

test('an item moved down lands before the one now at the index, and the length means last', () => {
  assert.deepEqual(moveItem(ids, 'a', 3), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moveItem(ids, 'a', 4), ['b', 'c', 'd', 'a']);
  assert.deepEqual(moveItem(ids, 'b', 99), ['a', 'c', 'd', 'b']);
});

test('dropping an item in its own place, right after it or for an unknown id leaves the list as it was', () => {
  assert.equal(moveItem(ids, 'b', 1), null);
  assert.equal(moveItem(ids, 'b', 2), null);
  assert.equal(moveItem(ids, 'x', 0), null);
  assert.deepEqual(ids, ['a', 'b', 'c', 'd']);
});

test('spaces sort by their number, then by session id as a number; spaces without one go last', () => {
  const spaces = [
    { id: '$10', num: undefined },
    { id: '$2', num: 3 },
    { id: '$9', num: undefined },
    { id: '$7', num: 1 },
    { id: '$4', num: 3 },
  ];
  assert.deepEqual(
    [...spaces].sort(bySpaceOrder).map((s) => s.id),
    ['$7', '$2', '$4', '$9', '$10'],
  );
});

test("reindexed puts the windows in the order asked for on the space's own indices, keeping the rest of each window", () => {
  const windows = [
    { id: '@4', index: 1, name: 'claude' },
    { id: '@9', index: 3, name: 'server' },
    { id: '@2', index: 7, name: 'logs' },
  ];
  assert.deepEqual(reindexed(windows, ['@2', '@4', '@9']), [
    { id: '@2', index: 1, name: 'logs' },
    { id: '@4', index: 3, name: 'claude' },
    { id: '@9', index: 7, name: 'server' },
  ]);
});

test('reindexed skips an id the space does not have', () => {
  const windows = [
    { id: '@4', index: 1 },
    { id: '@9', index: 3 },
  ];
  assert.deepEqual(reindexed(windows, ['@9', '@5', '@4']), [
    { id: '@9', index: 1 },
    { id: '@4', index: 3 },
  ]);
});
