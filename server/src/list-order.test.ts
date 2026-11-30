import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveItem } from '../../shared/list-order.js';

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
