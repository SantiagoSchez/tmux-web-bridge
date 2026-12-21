import assert from 'node:assert/strict';
import { test } from 'node:test';
import { launchPlace, proposedAgent, rememberAgent } from '../../shared/launch-agents.js';
import { folderChoices, storedTaskLaunch, TEMP_KEY, targetKey } from '../../shared/launch-choices.js';
import type { ExtHostTargets } from '../../shared/types.js';

const host = (over: Partial<ExtHostTargets> = {}): ExtHostTargets => ({ id: 'dev-box', name: 'Dev box', status: 'ok', spaces: [], ...over });
const folders: ExtHostTargets['folders'] = [
  { name: 'api', path: '/home/ana/api', missing: false, children: [] },
  { name: 'src', path: '/home/ana/src', subfolders: true, missing: false, children: ['shop', 'blog'] },
  { name: 'gone', path: '/home/ana/gone', missing: true, children: [] },
];

test('without the temporary option the choices are the machine\'s folders, as before', () => {
  const choices = folderChoices(host({ folders }), false);
  assert.deepEqual(
    choices.map((c) => [c.label, c.group, c.target]),
    [
      ['api', 'Carpetas', { folder: '/home/ana/api' }],
      ['shop', 'src (carpetas)', { folder: '/home/ana/src', sub: 'shop' }],
      ['blog', 'src (carpetas)', { folder: '/home/ana/src', sub: 'blog' }],
    ],
  );
});

test('the temporary folder comes first among the choices of a connected machine', () => {
  const choices = folderChoices(host({ folders }), true);
  assert.equal(choices.length, 4);
  assert.deepEqual([choices[0]!.key, choices[0]!.label, choices[0]!.target], [TEMP_KEY, 'Carpeta temporal', { temp: true }]);
  assert.equal(choices[1]!.label, 'api');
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
  assert.notEqual(targetKey({ folder: '/a' }), targetKey({ folder: '/a', sub: 'b' }));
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
