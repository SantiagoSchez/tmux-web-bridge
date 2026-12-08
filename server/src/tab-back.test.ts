import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backTarget, linkFrom, type LinkedTab } from '../../shared/window-tabs.js';

// «Ficheros cambiados» from the header, a diff from it, the file from the diff.
const chain: LinkedTab[] = [{ id: 'changes' }, { id: 'diff', from: { tab: 'changes' } }, { id: 'file', from: { tab: 'diff' } }];

test('back from a tab goes to the tab it was opened from, one step per tab down to the terminal', () => {
  assert.deepEqual(backTarget(chain, 'file'), { to: { tab: 'diff' }, steps: 3 });
  assert.deepEqual(backTarget(chain, 'diff'), { to: { tab: 'changes' }, steps: 2 });
  assert.deepEqual(backTarget(chain, 'changes'), { to: null, steps: 1 });
});

test('back from a tab whose opener was closed goes to the terminal', () => {
  const left = chain.filter((t) => t.id !== 'diff');
  assert.deepEqual(backTarget(left, 'file'), { to: null, steps: 1 });
});

test('a drawer at the end of the chain is one more step back, and the place to go back to', () => {
  const tabs: LinkedTab[] = [{ id: 'readme', from: { drawer: 'pads' } }, { id: 'explorer', from: { tab: 'readme' } }];
  assert.deepEqual(backTarget(tabs, 'readme'), { to: { drawer: 'pads' }, steps: 2 });
  assert.deepEqual(backTarget(tabs, 'explorer'), { to: { tab: 'readme' }, steps: 3 });
});

test('a tab opened again takes its new opener, unless that would lead back to itself', () => {
  assert.deepEqual(linkFrom(chain, 'changes', { tab: 'file' }), undefined);
  assert.deepEqual(linkFrom(chain, 'diff', { tab: 'diff' }), { tab: 'changes' });
  assert.deepEqual(linkFrom(chain, 'file', { drawer: 'pads' }), { drawer: 'pads' });
  assert.deepEqual(linkFrom(chain, 'file', undefined), undefined);
  const other: LinkedTab[] = [...chain, { id: 'notes' }];
  assert.deepEqual(linkFrom(other, 'changes', { tab: 'notes' }), { tab: 'notes' });
});

test('a tab not in the list counts no step', () => {
  assert.deepEqual(backTarget(chain, 'gone'), { to: null, steps: 0 });
});
