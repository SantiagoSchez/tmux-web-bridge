import assert from 'node:assert/strict';
import { test } from 'node:test';
import { folderGroups, folderKey } from '../../shared/launch.js';
import { launchPlace, proposedAgent, rememberAgent } from '../../shared/launch-agents.js';
import { choiceTarget, folderChoices, storedTaskLaunch, TEMP_KEY, targetKey } from '../../shared/launch-choices.js';
import type { ExtHostTargets } from '../../shared/types.js';

const host = (over: Partial<ExtHostTargets> = {}): ExtHostTargets => ({ id: 'dev-box', name: 'Dev box', status: 'ok', spaces: [], ...over });
const folders: ExtHostTargets['folders'] = [
  { name: 'api', path: '/home/ana/api', missing: false, children: [] },
  { name: 'src', path: '/home/ana/src', subfolders: true, missing: false, children: ['shop', 'blog'] },
  { name: 'gone', path: '/home/ana/gone', missing: true, children: [] },
];

test('without the temporary option the choices are the machine\'s folders, in the keys the extension stores', () => {
  const choices = folderChoices(host({ folders }), false);
  assert.deepEqual(
    choices.map((c) => [c.key, c.label, c.group, c.target]),
    [
      ['sub:/home/ana/src\nshop', 'shop', 'src (carpetas)', { folder: '/home/ana/src', sub: 'shop' }],
      ['sub:/home/ana/src\nblog', 'blog', 'src (carpetas)', { folder: '/home/ana/src', sub: 'blog' }],
      ['folder:/home/ana/api', 'api', 'Carpetas', { folder: '/home/ana/api' }],
    ],
  );
});

test('the choices are the folders of folderGroups, so the panel and the extension list the same ones', () => {
  const groups = folderGroups(host({ folders }), false);
  assert.deepEqual(
    folderChoices(host({ folders }), false).map((c) => [c.group, c.key]),
    groups.flatMap((g) => g.items.map((d) => [g.label, d.key])),
  );
});

test('the temporary folder comes first among the choices of a connected machine', () => {
  const choices = folderChoices(host({ folders }), true);
  assert.equal(choices.length, 4);
  assert.deepEqual([choices[0]!.key, choices[0]!.label, choices[0]!.group, choices[0]!.target], [TEMP_KEY, 'Carpeta temporal', undefined, { temp: true }]);
  assert.equal(choices[1]!.label, 'shop');
});

test('a connected machine with no folders still offers the temporary folder', () => {
  assert.deepEqual(folderChoices(host(), true).map((c) => c.label), ['Carpeta temporal']);
  assert.deepEqual(folderChoices(host({ folders: [], foldersError: 'sin acceso' }), true).map((c) => c.label), ['Carpeta temporal']);
});

test('a machine that is not connected, or not read yet, offers no temporary folder', () => {
  assert.deepEqual(folderChoices(host({ status: 'error' }), true), []);
  assert.deepEqual(folderChoices(undefined, true), []);
});

test('each choice has the key of its target', () => {
  for (const c of folderChoices(host({ folders }), true)) assert.equal(c.key, targetKey(c.target));
  assert.equal(targetKey({ temp: true }), TEMP_KEY);
  assert.equal(targetKey({ folder: '/a' }), folderKey({ folder: '/a' }));
  assert.equal(targetKey({ folder: '/a', sub: 'b' }), folderKey({ folder: '/a', sub: 'b' }));
  assert.notEqual(targetKey({ folder: '/a' }), targetKey({ folder: '/a', sub: 'b' }));
});

test('no folder\'s key looks like the temporary folder\'s', () => {
  assert.notEqual(TEMP_KEY, targetKey({ folder: 'temp' }));
  assert.notEqual(TEMP_KEY, targetKey({ folder: 'temp', sub: 'x' }));
});

test('the target of a key is the choice\'s, and the temporary one only where it is offered', () => {
  const h = host({ folders });
  assert.deepEqual(choiceTarget(h, TEMP_KEY, true), { temp: true });
  assert.equal(choiceTarget(h, TEMP_KEY, false), undefined);
  assert.equal(choiceTarget(host({ status: 'error' }), TEMP_KEY, true), undefined);
  assert.equal(choiceTarget(undefined, TEMP_KEY, true), undefined);
  assert.deepEqual(choiceTarget(h, 'folder:/home/ana/api', false), { folder: '/home/ana/api' });
  assert.deepEqual(choiceTarget(h, 'sub:/home/ana/src\nshop', true), { folder: '/home/ana/src', sub: 'shop' });
  // A folder the machine lost, an unknown key and no key stand for nothing.
  assert.equal(choiceTarget(h, 'folder:/home/ana/gone', true), undefined);
  assert.equal(choiceTarget(h, '', true), undefined);
  for (const c of folderChoices(h, true)) assert.deepEqual(choiceTarget(h, c.key, true), c.target);
});

test('a remembered choice from before the temporary folder still reads', () => {
  assert.deepEqual(storedTaskLaunch({ host: 'dev-box', target: { folder: '/home/ana/api' }, base: 'develop' }), { host: 'dev-box', target: { folder: '/home/ana/api' }, base: 'develop' });
  assert.deepEqual(storedTaskLaunch({ host: 'dev-box', target: { folder: '/home/ana/src', sub: 'shop' } }), { host: 'dev-box', target: { folder: '/home/ana/src', sub: 'shop' } });
});

test('a remembered temporary folder reads back', () => {
  assert.deepEqual(storedTaskLaunch({ host: 'dev-box', target: { temp: true } }), { host: 'dev-box', target: { temp: true } });
});

test('a remembered choice that is no choice reads as none', () => {
  for (const bad of [undefined, null, 'x', {}, { host: 'dev-box' }, { host: 'dev-box', target: {} }, { host: 'dev-box', target: { folder: 3 } }, { host: 'dev-box', target: { temp: false } }, { target: { temp: true } }]) {
    assert.equal(storedTaskLaunch(bad), undefined, JSON.stringify(bad));
  }
});

test('a remembered base that is not text is dropped, not the choice', () => {
  assert.deepEqual(storedTaskLaunch({ host: 'dev-box', target: { temp: true }, base: 7 }), { host: 'dev-box', target: { temp: true } });
});

test('a temporary launch has no place: its agent is remembered per machine', () => {
  assert.equal(launchPlace({ temp: true }), undefined);
  assert.deepEqual(launchPlace({ folder: '/home/ana/api' }), { folder: '/home/ana/api' });
  let memory = rememberAgent({}, 'dev-box', launchPlace({ temp: true }), 'agy');
  assert.deepEqual(memory, { 'dev-box': 'agy' });
  assert.equal(proposedAgent(memory, 'claude', 'dev-box', launchPlace({ temp: true })), 'agy');
  memory = rememberAgent(memory, 'dev-box', launchPlace({ folder: '/home/ana/api' }), 'claude');
  assert.equal(proposedAgent(memory, 'claude', 'dev-box', launchPlace({ temp: true })), 'claude');
});

test('a folder ending in spaces is not said to be open for the space of its sibling without them', () => {
  const folders = [{ name: 'p', path: '~/p', subfolders: true, missing: false, children: ['end', 'end  '] }];
  const [group] = folderGroups({ spaces: [{ id: '$1', name: 'end', windows: 1 }], folders } as unknown as Parameters<typeof folderGroups>[0]);
  assert.deepEqual(group.items.map((i) => i.label), ['end · abierto', 'end  ']);
});
