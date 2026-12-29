import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentMemory, placeMemory, rememberAgent, rememberedAgent, rememberedKey, rememberPlace, taskRequest } from '../../shared/launch-dialog.js';
import { TEMP_KEY } from '../../shared/launch-choices.js';

test('the memory of a place keeps the machine, the folder, its name and the base, and no space', () => {
  const first = rememberPlace(undefined, { host: 'mac', folder: 'folder:~/dotfiles', name: 'dotfiles', worktree: true, base: 'develop' });
  assert.deepEqual(first, { host: 'mac', folder: 'folder:~/dotfiles', name: 'dotfiles', base: 'develop' });
  // A task without a worktree keeps the base for the next one.
  const next = rememberPlace(first, { host: 'linux-box', folder: 'sub:~/Proyectos\ntwb', name: 'twb', worktree: false, base: 'main' });
  assert.deepEqual(next, { host: 'linux-box', folder: 'sub:~/Proyectos\ntwb', name: 'twb', base: 'develop' });
});

test('a temporary folder is remembered beside an empty folder, and proposed again by its key', () => {
  const temp = rememberPlace(undefined, { host: 'linux-box', folder: '', name: 'Carpeta temporal', temp: true, worktree: false });
  assert.deepEqual(temp, { host: 'linux-box', folder: '', name: 'Carpeta temporal', temp: true });
  assert.equal(rememberedKey(temp), TEMP_KEY);
  assert.equal(rememberedKey({ host: 'mac', folder: 'folder:~/dotfiles' }), 'folder:~/dotfiles');
  assert.equal(rememberedKey({ host: 'mac', folder: '' }), '');
  // The base of an earlier worktree task survives a temporary one, and a folder after it drops the temporary mark.
  const withBase = rememberPlace({ host: 'mac', folder: 'folder:~/dotfiles', base: 'develop' }, { host: 'mac', folder: '', name: 'Carpeta temporal', temp: true, worktree: false });
  assert.deepEqual(withBase, { host: 'mac', folder: '', name: 'Carpeta temporal', temp: true, base: 'develop' });
  assert.deepEqual(rememberPlace(withBase, { host: 'mac', folder: 'folder:~/dotfiles', name: 'dotfiles', worktree: false }), { host: 'mac', folder: 'folder:~/dotfiles', name: 'dotfiles', base: 'develop' });
});

test('the folder\'s name saved reads back, and one that is not text is dropped', () => {
  assert.deepEqual(placeMemory({ host: 'mac', folder: 'folder:~/shop', name: 'shop' }), { host: 'mac', folder: 'folder:~/shop', name: 'shop' });
  for (const name of [7, '', null, {}]) assert.deepEqual(placeMemory({ host: 'mac', folder: 'folder:~/shop', name }), { host: 'mac', folder: 'folder:~/shop' }, JSON.stringify(name));
});

test('the saved memory of a temporary folder reads back, and one of before (no temp) reads as now', () => {
  assert.deepEqual(placeMemory({ host: 'mac', folder: '', temp: true, base: 'main' }), { host: 'mac', folder: '', temp: true, base: 'main' });
  assert.deepEqual(placeMemory({ host: 'mac', folder: 'folder:~/dotfiles' }), { host: 'mac', folder: 'folder:~/dotfiles' });
  assert.deepEqual(placeMemory({ host: 'mac', folder: 'folder:~/dotfiles', temp: 'yes' }), { host: 'mac', folder: 'folder:~/dotfiles' });
});

test('the request of a temporary choice has no worktree and no base, even with both filled in', () => {
  const choice = { host: 'mac', prompt: 'Haz esto', skipPermissions: false, agent: 'claude' as const, run: 'queue' as const, worktree: 'feat-x', base: 'main' };
  assert.deepEqual(taskRequest({ ...choice, target: { temp: true } }), { host: 'mac', target: { temp: true }, prompt: 'Haz esto', skipPermissions: false, agent: 'claude', run: 'queue' });
  assert.deepEqual(taskRequest({ ...choice, target: { folder: '~/dotfiles' } }), { host: 'mac', target: { folder: '~/dotfiles' }, prompt: 'Haz esto', skipPermissions: false, agent: 'claude', run: 'queue', worktree: 'feat-x', base: 'main' });
  assert.equal('worktree' in taskRequest({ ...choice, target: { temp: true } }), false);
});

test('a memory of before, with an open space, still reads: its folder, or none when it was a space alone', () => {
  assert.deepEqual(placeMemory({ host: 'mac', destination: 'folder:~/dotfiles', space: 'space:twb', base: 'develop' }), { host: 'mac', folder: 'folder:~/dotfiles', base: 'develop' });
  assert.deepEqual(placeMemory({ host: 'mac', destination: 'space:twb' }), { host: 'mac', folder: '' });
  assert.deepEqual(placeMemory({ host: 'mac', folder: 'sub:~/Proyectos\ntwb' }), { host: 'mac', folder: 'sub:~/Proyectos\ntwb' });
  assert.equal(placeMemory({ folder: 'folder:~/x' }), undefined);
  assert.equal(placeMemory('mac'), undefined);
});

test('a task added remembers its agent for its machine and folder, and keeps the others', () => {
  const first = rememberAgent({}, 'linux-box', 'folder:~/shop', 'agy');
  assert.deepEqual(first, { 'linux-box\tfolder:~/shop': 'agy' });
  assert.deepEqual(rememberAgent(first, 'mac', 'sub:~/Proyectos\ntwb', 'claude'), { 'linux-box\tfolder:~/shop': 'agy', 'mac\tsub:~/Proyectos\ntwb': 'claude' });
  assert.deepEqual(rememberAgent(first, 'linux-box', 'folder:~/shop', 'claude'), { 'linux-box\tfolder:~/shop': 'claude' });
  // The saved memory is not edited in place.
  assert.deepEqual(first, { 'linux-box\tfolder:~/shop': 'agy' });
});

test('the agent remembered for a machine\'s folder is that of the same machine and folder, and none where nothing was added', () => {
  const agents = rememberAgent(rememberAgent({}, 'linux-box', 'folder:~/shop', 'agy'), 'mac', 'folder:~/shop', 'claude');
  assert.equal(rememberedAgent(agents, 'linux-box', 'folder:~/shop'), 'agy');
  assert.equal(rememberedAgent(agents, 'mac', 'folder:~/shop'), 'claude');
  assert.equal(rememberedAgent(agents, 'linux-box', 'folder:~/api'), undefined);
  assert.equal(rememberedAgent(agents, 'other', 'folder:~/shop'), undefined);
});

test('the agents memory as saved: a memory of before has none, an agent this version does not know is dropped', () => {
  assert.deepEqual(agentMemory(undefined), {});
  assert.deepEqual(agentMemory('agy'), {});
  assert.deepEqual(agentMemory({ 'a\tb': 'agy', 'c\td': 'gemini', 'e\tf': 3, 'g\th': 'claude' }), { 'a\tb': 'agy', 'g\th': 'claude' });
});
