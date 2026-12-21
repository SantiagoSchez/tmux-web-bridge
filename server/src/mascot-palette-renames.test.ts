import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HostInfo, SessionInfo } from '../../shared/types.js';
import { renamedSpaces, SpaceRenames, spacePaletteChoice } from './mascot-palette-renames.js';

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

function info(id: string, sessions: SessionInfo[], status: HostInfo['status'] = 'ok'): HostInfo {
  return { id, name: id, status, sessions };
}

test('a machine\'s first snapshot gives no rename', () => {
  assert.deepEqual(new SpaceRenames().see(info('dev-box', [space('$1', 'web')])), []);
});

test('the renames between two connected snapshots of a machine are given', () => {
  const renames = new SpaceRenames();
  renames.see(info('dev-box', [space('$1', 'web'), space('$2', 'blog')]));
  assert.deepEqual(renames.see(info('dev-box', [space('$1', 'tienda'), space('$2', 'blog')])), [{ from: 'web', to: 'tienda' }]);
  assert.deepEqual(renames.see(info('dev-box', [space('$1', 'tienda'), space('$2', 'blog')])), []);
});

test('a snapshot that is not connected gives no rename and does not replace the last connected one', () => {
  const renames = new SpaceRenames();
  renames.see(info('dev-box', [space('$1', 'web')]));
  assert.deepEqual(renames.see(info('dev-box', [], 'error')), []);
  assert.deepEqual(renames.see(info('dev-box', [space('$1', 'other')], 'connecting')), []);
  assert.deepEqual(renames.see(info('dev-box', [space('$1', 'tienda')])), [{ from: 'web', to: 'tienda' }]);
});

test('a rename made while the machine was disconnected is found when it reconnects', () => {
  const renames = new SpaceRenames();
  renames.see(info('dev-box', [space('$1', 'web')]));
  renames.see(info('dev-box', [], 'error'));
  assert.deepEqual(renames.see(info('dev-box', [space('$1', 'tienda')])), [{ from: 'web', to: 'tienda' }]);
});

test('each machine keeps its own last snapshot', () => {
  const renames = new SpaceRenames();
  renames.see(info('dev-box', [space('$1', 'web')]));
  assert.deepEqual(renames.see(info('mac', [space('$1', 'tienda')])), []);
  assert.deepEqual(renames.see(info('mac', [space('$1', 'blog')])), [{ from: 'tienda', to: 'blog' }]);
  assert.deepEqual(renames.see(info('dev-box', [space('$1', 'web')])), []);
});

test('a machine that is forgotten starts again with no last snapshot', () => {
  const renames = new SpaceRenames();
  renames.see(info('dev-box', [space('$1', 'web')]));
  renames.forget('dev-box');
  assert.deepEqual(renames.see(info('dev-box', [space('$1', 'tienda')])), []);
});

const known = (id: string) => id === 'dev-box';

test('a choice of a known machine, a name of 1 to 256 characters and a palette of 1 to 20 is given', () => {
  assert.deepEqual(spacePaletteChoice({ host: 'dev-box', session: 'web', palette: 7 }, known), { host: 'dev-box', session: 'web', palette: 7 });
  assert.deepEqual(spacePaletteChoice({ host: 'dev-box', session: 'x', palette: 1 }, known), { host: 'dev-box', session: 'x', palette: 1 });
  const long = 'x'.repeat(256);
  assert.deepEqual(spacePaletteChoice({ host: 'dev-box', session: long, palette: 20 }, known), { host: 'dev-box', session: long, palette: 20 });
});

test('a choice that names an unknown machine, a bad name or a bad palette is refused', () => {
  const bad: Record<string, unknown>[] = [
    { host: 'mac', session: 'web', palette: 7 },
    { host: 3, session: 'web', palette: 7 },
    { session: 'web', palette: 7 },
    { host: 'dev-box', session: '', palette: 7 },
    { host: 'dev-box', session: 'x'.repeat(257), palette: 7 },
    { host: 'dev-box', session: 5, palette: 7 },
    { host: 'dev-box', palette: 7 },
    { host: 'dev-box', session: 'web', palette: 0 },
    { host: 'dev-box', session: 'web', palette: 21 },
    { host: 'dev-box', session: 'web', palette: 2.5 },
    { host: 'dev-box', session: 'web', palette: '7' },
    { host: 'dev-box', session: 'web' },
  ];
  for (const msg of bad) assert.equal(spacePaletteChoice(msg, known), null, JSON.stringify(msg));
});
