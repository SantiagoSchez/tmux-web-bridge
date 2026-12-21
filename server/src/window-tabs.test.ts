import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backTarget, dropFrom, linkFrom, stepTab, withoutTabs, type LinkedTab } from '../../shared/window-tabs.js';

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

test('leaving a window forgets where its tabs were opened from', () => {
  assert.deepEqual(dropFrom(chain), [{ id: 'changes' }, { id: 'diff' }, { id: 'file' }]);
  assert.deepEqual(backTarget(dropFrom(chain), 'file'), { to: null, steps: 1 });
});

// A window with a file, a change's graph and a diff, opened in that order.
const mixed: (LinkedTab & { kind: string })[] = [
  { id: 'file', kind: 'file' },
  { id: 'graph', kind: 'change' },
  { id: 'diff', kind: 'diff' },
];
const isChange = (t: { kind: string }) => t.kind === 'change';

test('dropping tabs keeps the others, in order', () => {
  assert.deepEqual(withoutTabs(mixed, 'file', isChange), { tabs: [mixed[0], mixed[2]], shown: 'file' });
});

test('dropping the tab shown shows the nearest remaining tab to its left', () => {
  assert.deepEqual(withoutTabs(mixed, 'graph', isChange), { tabs: [mixed[0], mixed[2]], shown: 'file' });
  const two = [mixed[0], mixed[1], { id: 'graph2', kind: 'change' }, mixed[2]];
  assert.deepEqual(withoutTabs(two, 'graph2', isChange).shown, 'file');
});

test('dropping the shown tab with none to its left shows the terminal', () => {
  const tabs = [mixed[1], mixed[2]];
  assert.deepEqual(withoutTabs(tabs, 'graph', isChange), { tabs: [mixed[2]], shown: null });
  assert.deepEqual(withoutTabs([mixed[1]], 'graph', isChange), { tabs: [], shown: null });
});

test('the terminal stays shown when tabs are dropped, and nothing to drop changes nothing', () => {
  assert.deepEqual(withoutTabs(mixed, null, isChange).shown, null);
  assert.deepEqual(withoutTabs([mixed[0], mixed[2]], 'diff', isChange), { tabs: [mixed[0], mixed[2]], shown: 'diff' });
});
