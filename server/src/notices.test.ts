import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolvedNotices } from '../../shared/notices.js';

const times = (shown: { at?: number }[]) => shown.map((n) => n.at);

test('a shown notice the list leaves out is resolved, and one still open is not', () => {
  const shown = [{ at: 100 }, { at: 101 }];

  assert.deepEqual(times(resolvedNotices(shown, [101], 200)), [100]);
});

test('a notice newer than the list is not resolved by it', () => {
  const shown = [{ at: 100 }, { at: 201 }];

  assert.deepEqual(times(resolvedNotices(shown, [], 200)), [100]);
});

test('a notification without a time, as the test one, is never resolved', () => {
  const shown = [{}, { at: 100 }];

  assert.deepEqual(times(resolvedNotices(shown, [], 200)), [100]);
});
