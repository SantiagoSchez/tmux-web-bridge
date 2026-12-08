import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stepTab } from '../../shared/window-tabs.js';

const ids = ['a', 'b', 'c'];

test('the next tab goes from the window\'s own tab through the others and round', () => {
  assert.equal(stepTab(ids, null, 1), 'a');
  assert.equal(stepTab(ids, 'a', 1), 'b');
  assert.equal(stepTab(ids, 'c', 1), null);
});

test('the previous tab goes the other way round', () => {
  assert.equal(stepTab(ids, null, -1), 'c');
  assert.equal(stepTab(ids, 'a', -1), null);
  assert.equal(stepTab(ids, 'b', -1), 'a');
});

test('a shown tab no longer in the list counts as the window\'s own, and no tabs stay on it', () => {
  assert.equal(stepTab(ids, 'gone', 1), 'a');
  assert.equal(stepTab([], null, 1), null);
  assert.equal(stepTab([], null, -1), null);
});
