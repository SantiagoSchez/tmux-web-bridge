import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SessionInfo } from '../../shared/types.js';
import { renamedSpaces } from './mascot-palette-renames.js';

function space(id: string, name: string, created = 100): SessionInfo {
  return { id, name, created, num: null, icon: '', attached: 0, windows: [] };
}

test('a space with the same id and creation time and another name is a rename', () => {
  const before = [space('$1', 'web'), space('$2', 'blog')];
  const after = [space('$1', 'tienda'), space('$2', 'blog')];
  assert.deepEqual(renamedSpaces(before, after), [{ from: 'web', to: 'tienda' }]);
});

test('spaces whose names did not change are not listed', () => {
  assert.deepEqual(renamedSpaces([space('$1', 'web')], [space('$1', 'web')]), []);
});

test('a space whose creation time differs is another one, from a later tmux server', () => {
  assert.deepEqual(renamedSpaces([space('$1', 'web', 100)], [space('$1', 'tienda', 200)]), []);
});

test('a new space and a removed one are not renames', () => {
  assert.deepEqual(renamedSpaces([space('$1', 'web')], [space('$2', 'tienda')]), []);
  assert.deepEqual(renamedSpaces([space('$1', 'web')], []), []);
  assert.deepEqual(renamedSpaces([], [space('$1', 'web')]), []);
});

test('several renames in one step are all listed', () => {
  const before = [space('$1', 'a'), space('$2', 'b')];
  const after = [space('$1', 'b'), space('$2', 'c')];
  assert.deepEqual(renamedSpaces(before, after), [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }]);
});
