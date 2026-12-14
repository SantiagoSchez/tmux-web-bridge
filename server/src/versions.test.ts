import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newer } from '../../shared/versions.js';

test('a higher major, minor or patch is newer', () => {
  assert.equal(newer('2.0.0', '1.9.9'), true);
  assert.equal(newer('1.43.0', '1.42.9'), true);
  assert.equal(newer('1.42.3', '1.42.2'), true);
});

test('the same version and a lower one are not newer', () => {
  assert.equal(newer('1.42.2', '1.42.2'), false);
  assert.equal(newer('1.42.1', '1.42.2'), false);
  assert.equal(newer('1.9.0', '1.10.0'), false);
});

test('a missing part counts as 0', () => {
  assert.equal(newer('1.2', '1.2.0'), false);
  assert.equal(newer('1.2.1', '1.2'), true);
});
