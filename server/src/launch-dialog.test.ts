import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentMemory, dialogDictation, keptMemory, launchMemory, placeMemory, rememberAgent, rememberedAgent, rememberedKey, rememberPlace, savedPlace, taskRequest } from '../../shared/launch-dialog.js';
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

test('what a client kept is read field by field: a damaged or missing one is as if never kept', () => {
  const place = { host: 'mac', folder: 'folder:~/dotfiles', name: 'dotfiles', base: 'develop' };
  const agents = { 'mac\tfolder:~/dotfiles': 'agy' };
  assert.deepEqual(launchMemory({ place, agents, worktree: true, skipPermissions: true, more: 1 }), { place, agents, worktree: true, skipPermissions: true });
  const nothing = { agents: {}, worktree: false, skipPermissions: false };
  for (const raw of [undefined, null, 'x', 7, {}, { place: 3, agents: 'x', worktree: 'yes', skipPermissions: 1 }]) assert.deepEqual(launchMemory(raw), nothing, JSON.stringify(raw));
  // A folder that is not text is no folder to propose.
  assert.equal(rememberedKey(launchMemory({ place: { host: 'mac', folder: 7 } }).place!), '');
});

test('what is kept after a task: its place, the agent of that folder and both boxes', () => {
  const prev = { place: { host: 'mac', folder: 'folder:~/old', name: 'old', base: 'main' }, agents: { 'mac\tfolder:~/old': 'agy' as const }, worktree: true, skipPermissions: true };
  const choice = { host: 'linux-box', target: { folder: '~/code', sub: 'api' }, name: 'api', agent: 'copilot' as const, worktree: false, skipPermissions: false };
  assert.deepEqual(keptMemory(prev, choice), {
    place: { host: 'linux-box', folder: 'sub:~/code\napi', name: 'api', base: 'main' },
    agents: { 'mac\tfolder:~/old': 'agy', 'linux-box\tsub:~/code\napi': 'copilot' },
    worktree: false,
    skipPermissions: false,
  });
  assert.equal(keptMemory(prev, { ...choice, worktree: true, base: 'develop' }).place!.base, 'develop');
});

test('a task in a temporary folder keeps the worktree box of before, which it had no say in', () => {
  const prev = { agents: {}, worktree: true, skipPermissions: false };
  const kept = keptMemory(prev, { host: 'mac', target: { temp: true }, name: 'Carpeta temporal', agent: 'claude', worktree: false, skipPermissions: true });
  assert.deepEqual(kept, { place: { host: 'mac', folder: '', name: 'Carpeta temporal', temp: true }, agents: { [`mac\t${TEMP_KEY}`]: 'claude' }, worktree: true, skipPermissions: true });
});

test('a kept place is where its machine opens it: a folder, one inside another or the temporary one', () => {
  assert.deepEqual(savedPlace({ host: 'mac', folder: 'folder:~/dotfiles' }), { host: 'mac', target: { folder: '~/dotfiles' } });
  assert.deepEqual(savedPlace({ host: 'mac', folder: 'sub:~/code\napi' }), { host: 'mac', target: { folder: '~/code', sub: 'api' } });
  assert.deepEqual(savedPlace({ host: 'mac', folder: '', temp: true }), { host: 'mac', target: { temp: true } });
  assert.equal(savedPlace({ host: 'mac', folder: '' }), undefined);
  assert.equal(savedPlace(undefined), undefined);
});

test('the dictation of the targets is read with its permit, its recording mode and its shortcut', () => {
  const given = { permit: 'aB3-_x', button: 'toggle', shortcut: 'ctrl+alt+KeyD' };
  assert.deepEqual(dialogDictation(given), given);
  assert.deepEqual(dialogDictation({ ...given, button: 'hold', later: { added: true } }), { ...given, button: 'hold' });
});

test('a recording mode or a shortcut of another hub version that does not read leaves the dictation with the usual ones', () => {
  for (const button of ['auto', 7, undefined]) assert.equal(dialogDictation({ permit: 'p', button, shortcut: 'ctrl+alt+KeyD' })?.button, 'hold', String(button));
  for (const shortcut of [7, null, undefined, { code: 'Space' }]) assert.equal(dialogDictation({ permit: 'p', button: 'toggle', shortcut })?.shortcut, '', JSON.stringify(shortcut));
});

test('no dictation without a permit a websocket takes as a subprotocol', () => {
  for (const permit of ['', 'two words', 'a,b', 'a/b', 'a=', 'ñ', 7, undefined]) assert.equal(dialogDictation({ permit, button: 'hold', shortcut: '' }), undefined, JSON.stringify(permit));
  for (const raw of [undefined, null, 'permit', 7]) assert.equal(dialogDictation(raw), undefined, JSON.stringify(raw));
});
