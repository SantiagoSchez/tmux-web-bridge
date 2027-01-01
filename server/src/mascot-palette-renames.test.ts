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

test('the names of the other machines are those of their last connected snapshots, not the machine\'s own', () => {
  const renames = new SpaceRenames();
  renames.see(info('dev-box', [space('$1', 'web')]));
  renames.see(info('mac', [space('$1', 'tienda'), space('$2', 'blog')]));
  renames.see(info('linux-box', [space('$1', 'shop'), space('$2', 'blog')]));
  assert.deepEqual([...renames.elsewhere('dev-box')].sort(), ['blog', 'shop', 'tienda']);
  assert.deepEqual([...renames.elsewhere('mac')].sort(), ['blog', 'shop', 'web']);
  renames.see(info('mac', [space('$1', 'notas')]));
  assert.deepEqual([...renames.elsewhere('dev-box')].sort(), ['blog', 'notas', 'shop']);
});

test('a machine that is disconnected still counts with the names it had', () => {
  const renames = new SpaceRenames();
  renames.see(info('mac', [space('$1', 'tienda')]));
  renames.see(info('mac', [], 'error'));
  assert.deepEqual([...renames.elsewhere('dev-box')], ['tienda']);
});

test('a machine that left the hub counts no more', () => {
  const renames = new SpaceRenames();
  renames.see(info('mac', [space('$1', 'tienda')]));
  renames.forget('mac');
  assert.deepEqual([...renames.elsewhere('dev-box')], []);
});

test('a choice of a name of 1 to 256 characters and a palette of 1 to 20 is given, of no machine', () => {
  assert.deepEqual(spacePaletteChoice({ session: 'web', palette: 7 }), { session: 'web', palette: 7 });
  assert.deepEqual(spacePaletteChoice({ session: 'x', palette: 1 }), { session: 'x', palette: 1 });
  const long = 'x'.repeat(256);
  assert.deepEqual(spacePaletteChoice({ session: long, palette: 20 }), { session: long, palette: 20 });
  // What a panel left open from before the update still sends.
  const old: Record<string, unknown> = { host: 'dev-box', session: 'web', palette: 7 };
  assert.deepEqual(spacePaletteChoice(old), { session: 'web', palette: 7 });
});

test('a choice with a bad name or a bad palette is refused', () => {
  const bad: Record<string, unknown>[] = [
    { session: '', palette: 7 },
    { session: 'x'.repeat(257), palette: 7 },
    { session: 5, palette: 7 },
    { palette: 7 },
    { session: 'web', palette: 0 },
    { session: 'web', palette: 21 },
    { session: 'web', palette: 2.5 },
    { session: 'web', palette: '7' },
    { session: 'web' },
  ];
  for (const msg of bad) assert.equal(spacePaletteChoice(msg), null, JSON.stringify(msg));
});
