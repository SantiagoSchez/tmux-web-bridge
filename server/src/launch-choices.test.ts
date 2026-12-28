import assert from 'node:assert/strict';
import { test } from 'node:test';
import { optionText } from '../../shared/dropdown.js';
import { folderKey, spaceName } from '../../shared/launch.js';
import { launchPlace, proposedAgent, rememberAgent } from '../../shared/launch-agents.js';
import { folderNotes, launchFolders, leastLoaded, missingFolders, machineFor, placeOn, rememberedFolder, rowOf, storedTaskLaunch, TEMP_KEY, targetKey, chooseFolder, NO_CHOICE, rememberedBase, savedFolders, startingChoice, worktreeBaseKey, isSavedFolder, launchBase, type LaunchFolder } from '../../shared/launch-choices.js';
import type { ExtHostTargets } from '../../shared/types.js';
import { pickSavedBase } from '../../shared/worktree.js';

const host = (over: Partial<ExtHostTargets> = {}): ExtHostTargets => ({ id: 'dev-box', name: 'Dev box', status: 'ok', spaces: [], ...over });
test('a target has one key: the temporary folder\'s, or its folder\'s, which the extension stores', () => {
  assert.equal(targetKey({ temp: true }), TEMP_KEY);
  assert.equal(targetKey({ folder: '/a' }), folderKey({ folder: '/a' }));
  assert.equal(targetKey({ folder: '/a', sub: 'b' }), folderKey({ folder: '/a', sub: 'b' }));
  assert.notEqual(targetKey({ folder: '/a' }), targetKey({ folder: '/a', sub: 'b' }));
});

test('no folder\'s key looks like the temporary folder\'s', () => {
  assert.notEqual(TEMP_KEY, targetKey({ folder: 'temp' }));
  assert.notEqual(TEMP_KEY, targetKey({ folder: 'temp', sub: 'x' }));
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

test('a folder ending in spaces does not take the space of its sibling without them', () => {
  assert.deepEqual(['end', 'end  '].map(spaceName), ['end', 'end  ']);
});

// ---------------------------------------------------------------- the folder, then the machine

type Folder = NonNullable<ExtHostTargets['folders']>[number];
const loose = (name: string, path: string, over: Partial<Folder> = {}): Folder => ({ name, path, missing: false, children: [], ...over });
const holding = (path: string, ...children: string[]): Folder => ({ name: path.split('/').pop()!, path, subfolders: true, missing: false, children });
const machine = (id: string, ...list: Folder[]) => host({ id, name: id, folders: list });
const offline = (id: string) => host({ id, name: id, status: 'error' });
const shown = (rows: LaunchFolder[]) => rows.map((r) => [r.group, optionText(r)]);
const rowLabelled = (rows: LaunchFolder[], label: string, group?: string) => {
  const row = rows.find((r) => optionText(r) === label && (group === undefined || r.group === group));
  assert.ok(row, `no row «${label}» in ${JSON.stringify(shown(rows))}`);
  return row;
};
const hostsOf = (row: LaunchFolder) => row.places.map((p) => p.host);

test('a folder of two machines is one row that says how many have it, and one of a single machine says which', () => {
  const rows = launchFolders([machine('linux-box', holding('/home/dev/projects', 'shop')), machine('mac', holding('/Users/dev/projects', 'blog', 'shop'))], false);
  // The machine or the count is the row's detail, apart from its name.
  assert.deepEqual(
    rows.map((r) => [r.group, r.label, r.detail]),
    [
      ['projects', 'blog', 'mac'],
      ['projects', 'shop', '2 máquinas'],
    ],
  );
});

test('a twin\'s path is part of its name, the machine apart; with one machine, or in the temporary folder, there is no detail', () => {
  const twins = launchFolders([machine('linux-box', loose('Shop', '/srv/Shop'), loose('shop', '/home/dev/shop')), machine('mac')], true);
  assert.deepEqual(
    twins.map((r) => [r.label, r.detail]),
    [
      ['Carpeta temporal', undefined],
      ['Shop · /srv/Shop', 'linux-box'],
      ['shop · /home/dev/shop', 'linux-box'],
    ],
  );
  assert.equal(launchFolders([machine('linux-box', loose('api', '/home/dev/api'))], false)[0]!.detail, undefined);
});

test('a folder kept in different places on two machines is one row, for both', () => {
  const rows = launchFolders([machine('linux-box', holding('/home/dev/projects', 'shop')), machine('mac', loose('shop', '/Users/dev/shop'))], false);
  assert.deepEqual(shown(rows), [['projects', 'shop · 2 máquinas']]);
  assert.deepEqual(
    rows[0]!.places.map((p) => [p.host, p.target]),
    [
      ['linux-box', { folder: '/home/dev/projects', sub: 'shop' }],
      ['mac', { folder: '/Users/dev/shop' }],
    ],
  );
});

test('two folders of one name on one machine show under their own headings, each with its own target', () => {
  const rows = launchFolders([machine('linux-box', holding('/home/dev/projects', 'shop'), holding('/home/dev/old', 'shop'))], false);
  assert.deepEqual(shown(rows), [
    ['projects', 'shop'],
    ['old', 'shop'],
  ]);
  assert.notEqual(rows[0]!.key, rows[1]!.key);
  assert.deepEqual(rows.map((r) => r.places.map((p) => p.target)), [[{ folder: '/home/dev/projects', sub: 'shop' }], [{ folder: '/home/dev/old', sub: 'shop' }]]);
});

test('with one connected machine the rows show the folders\' names with no machine beside them', () => {
  const rows = launchFolders([machine('linux-box', holding('/home/dev/projects', 'shop'), loose('api', '/home/dev/api')), offline('mac')], false);
  assert.deepEqual(shown(rows), [
    ['projects', 'shop'],
    ['Sueltas', 'api'],
  ]);
});

test('the machines of a row are those that have the folder, in the panel\'s order', () => {
  const rows = launchFolders([machine('linux-box', loose('shop', '/home/dev/shop')), machine('mac', loose('shop', '/Users/dev/shop')), machine('dev-box', loose('api', '/srv/api'))], false);
  assert.deepEqual(hostsOf(rowLabelled(rows, 'shop · 2 máquinas')), ['linux-box', 'mac']);
});

test('each machine of a row says where it keeps the folder, and what it takes to open it there', () => {
  const rows = launchFolders([machine('linux-box', loose('shop', '/home/dev/shop')), machine('mac', holding('/Users/dev/code', 'shop'))], false);
  assert.deepEqual(rows[0]!.places, [
    { host: 'linux-box', hostName: 'linux-box', connected: true, target: { folder: '/home/dev/shop' }, path: '/home/dev/shop' },
    { host: 'mac', hostName: 'mac', connected: true, target: { folder: '/Users/dev/code', sub: 'shop' }, path: '/Users/dev/code/shop' },
  ]);
});

test('a row names a machine as the panel does, not by its id', () => {
  const rows = launchFolders([machine('linux-box', loose('shop', '/home/dev/shop')), host({ id: 'm-2', name: 'Mac mini', folders: [loose('blog', '/Users/dev/blog')] })], false);
  assert.deepEqual(rows.map((r) => [r.label, r.detail]), [['shop', 'linux-box'], ['blog', 'Mac mini']]);
});

test('a folder gone from the disk is left out, also of the machines of its row, and so is a heading with nothing under it', () => {
  const linux = machine('linux-box', loose('api', '/home/dev/api'), loose('shop', '/home/dev/shop', { missing: true }), holding('/home/dev/empty'), { ...holding('/home/dev/gone', 'x'), missing: true });
  const rows = launchFolders([linux, machine('mac', loose('shop', '/Users/dev/shop'))], false);
  assert.deepEqual(shown(rows), [
    ['Sueltas', 'api · linux-box'],
    ['Sueltas', 'shop · mac'],
  ]);
});

test('the temporary folder is one row, first, with no heading and no machine named, on every connected machine', () => {
  const rows = launchFolders([machine('linux-box', loose('api', '/home/dev/api')), machine('mac'), offline('dev-box')], true);
  assert.deepEqual([rows[0]!.key, rows[0]!.label, rows[0]!.group], [TEMP_KEY, 'Carpeta temporal', undefined]);
  assert.deepEqual(
    rows[0]!.places.map((p) => [p.host, p.target, p.path]),
    [
      ['linux-box', { temp: true }, ''],
      ['mac', { temp: true }, ''],
    ],
  );
  assert.equal(rows.length, 2);
});

test('a connected machine whose folders could not be read still offers the temporary folder', () => {
  const unread = host({ id: 'linux-box', name: 'linux-box', foldersError: 'sin acceso' });
  assert.deepEqual(launchFolders([unread], true).map((r) => [r.key, hostsOf(r)]), [[TEMP_KEY, ['linux-box']]]);
});

test('there is no temporary row unless the form asks for it and a machine is connected', () => {
  assert.deepEqual(launchFolders([machine('linux-box', loose('api', '/home/dev/api'))], false).map((r) => r.label), ['api']);
  assert.deepEqual(launchFolders([offline('mac')], true), []);
});

test('two folders under one heading whose names differ only in case are told apart by their paths', () => {
  const linux = machine('linux-box', loose('Shop', '/srv/Shop'), loose('shop', '/home/dev/shop'), loose('api', '/home/dev/api'));
  assert.deepEqual(launchFolders([linux], false).map((r) => r.label), ['Shop · /srv/Shop', 'shop · /home/dev/shop', 'api']);
});

test('a row keeps its key each time the list is built, and no two rows share one', () => {
  const hosts = [machine('linux-box', loose('api', '/home/dev/api'), holding('/home/dev/projects', 'api', 'shop')), machine('mac', loose('api', '/Users/dev/api'))];
  const keys = launchFolders(hosts, true).map((r) => r.key);
  assert.deepEqual(launchFolders(hosts, true).map((r) => r.key), keys);
  assert.equal(new Set(keys).size, 4);
});

// ---------------------------------------------------------------- the machine proposed

/** The loads of the machines named, as `[running, limit]`; any other has no known load. */
const loads = (known: Record<string, [number, number]>) => (id: string) => (known[id] ? { running: known[id][0], limit: known[id][1] } : undefined);
/** The row of a folder every one of these machines has, in this order. */
const shopOn = (...ids: string[]) => launchFolders(ids.map((id) => machine(id, loose('shop', `/home/${id}/shop`))), false)[0]!;

test('the least loaded machine is the one with the smallest share of its limit in course', () => {
  assert.equal(leastLoaded(shopOn('linux-box', 'mac'), loads({ 'linux-box': [3, 10], mac: [2, 4] })), 'linux-box');
  assert.equal(leastLoaded(shopOn('linux-box', 'mac'), loads({ 'linux-box': [2, 2], mac: [3, 10] })), 'mac');
});

test('between equal shares the machine with fewer tasks in course is proposed', () => {
  assert.equal(leastLoaded(shopOn('linux-box', 'mac'), loads({ 'linux-box': [2, 4], mac: [1, 2] })), 'mac');
});

test('machines equally loaded keep the panel\'s order', () => {
  assert.equal(leastLoaded(shopOn('linux-box', 'mac'), loads({ 'linux-box': [0, 10], mac: [0, 10] })), 'linux-box');
  assert.equal(leastLoaded(shopOn('mac', 'linux-box'), loads({ 'linux-box': [0, 10], mac: [0, 10] })), 'mac');
});

test('a machine whose load is not known comes after those whose load is', () => {
  assert.equal(leastLoaded(shopOn('linux-box', 'mac'), loads({ mac: [9, 4] })), 'mac');
});

test('with a hub that gives no loads the first machine in the panel\'s order is proposed', () => {
  assert.equal(leastLoaded(shopOn('linux-box', 'mac'), loads({})), 'linux-box');
});

test('a machine over its limit is proposed when it is the only one with the folder', () => {
  assert.equal(machineFor(shopOn('mac'), '', false, loads({ mac: [5, 4] })).host, 'mac');
});

test('a machine chosen by hand stays when the next folder has it, though another is less loaded', () => {
  const load = loads({ 'linux-box': [0, 10], mac: [8, 10] });
  assert.deepEqual(machineFor(shopOn('linux-box', 'mac'), 'mac', true, load), { host: 'mac', byHand: true });
});

test('a machine chosen by hand that lacks the folder gives way to the least loaded, which is not by hand', () => {
  const load = loads({ 'linux-box': [5, 10], 'dev-box': [1, 10], mac: [0, 10] });
  assert.deepEqual(machineFor(shopOn('linux-box', 'dev-box'), 'mac', true, load), { host: 'dev-box', byHand: false });
});

test('a machine that was only proposed is not kept for the next folder', () => {
  const load = loads({ 'linux-box': [0, 10], mac: [8, 10] });
  assert.deepEqual(machineFor(shopOn('linux-box', 'mac'), 'mac', false, load), { host: 'linux-box', byHand: false });
});

test('the target of a form is the place of its row on its machine, and none without a row or on another machine', () => {
  const row = shopOn('linux-box', 'mac');
  assert.deepEqual(placeOn(row, 'mac')?.target, { folder: '/home/mac/shop' });
  assert.equal(placeOn(row, 'dev-box'), undefined);
  assert.equal(placeOn(undefined, 'mac'), undefined);
});

// ---------------------------------------------------------------- the folder remembered

const projects = (id: string, ...names: string[]) => machine(id, ...names.map((n) => holding(`/home/${id}/${n}`, 'shop')));

test('the row of a machine and a target is the one where that machine opens it', () => {
  const rows = launchFolders([projects('linux-box', 'projects', 'old'), machine('mac', loose('shop', '/Users/dev/shop'))], true);
  assert.equal(rowOf(rows, 'linux-box', { folder: '/home/linux-box/old', sub: 'shop' })?.group, 'old');
  assert.equal(rowOf(rows, 'mac', { temp: true })?.key, TEMP_KEY);
  assert.equal(rowOf(rows, 'mac', { folder: '/home/linux-box/old', sub: 'shop' }), undefined);
});

test('a remembered folder is the row of the machine it was used on, among others of its name', () => {
  const rows = launchFolders([projects('linux-box', 'projects', 'old')], false);
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: { folder: '/home/linux-box/old', sub: 'shop' }, name: 'shop' })?.group, 'old');
});

test('a folder remembered on a machine without connection is found on another, which is proposed', () => {
  const rows = launchFolders([offline('linux-box'), machine('mac', loose('shop', '/Users/dev/shop'))], false);
  const row = rememberedFolder(rows, { host: 'linux-box', target: { folder: '/home/dev/shop' }, name: 'shop' });
  assert.equal(row?.label, 'shop');
  assert.equal(machineFor(row!, '', false, loads({})).host, 'mac');
});

test('a folder remembered by an earlier version, with no name, is found by the last part of its path', () => {
  const rows = launchFolders([offline('linux-box'), machine('mac', loose('api', '/Users/dev/api'), loose('shop', '/Users/dev/code/shop'))], false);
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: { folder: '/home/dev/shop' } })?.name, 'shop');
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: { folder: '/home/dev/projects', sub: 'api' } })?.name, 'api');
});

test('the name remembered finds a folder that is called otherwise than its path, whatever its case', () => {
  const rows = launchFolders([machine('mac', loose('shop', '/Users/dev/shop'), loose('Tienda', '/Users/dev/t'))], false);
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: { folder: '/home/dev/shop' }, name: 'tienda' })?.name, 'Tienda');
});

test('of several rows of the remembered name, the one under the heading the folder was in comes first', () => {
  const rows = launchFolders([projects('mac', 'old', 'projects')], false);
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: { folder: '/home/linux-box/projects', sub: 'shop' }, name: 'shop' })?.group, 'projects');
});

test('the memory of the extension is looked up by the key of its folder', () => {
  const rows = launchFolders([projects('linux-box', 'projects')], true);
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: 'sub:/home/linux-box/projects\nshop' })?.name, 'shop');
  assert.equal(rememberedFolder(rows, { host: 'mac', target: 'folder:/Users/dev/shop' })?.name, 'shop');
  assert.equal(rememberedFolder(rows, { host: 'mac', target: TEMP_KEY })?.key, TEMP_KEY);
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: '' }), undefined);
});

test('a remembered folder that no connected machine has leaves no folder chosen', () => {
  const rows = launchFolders([machine('mac', loose('api', '/Users/dev/api'))], true);
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: { folder: '/home/dev/shop' }, name: 'shop' }), undefined);
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: { folder: '/home/dev/Carpeta temporal' } }), undefined);
});

test('a remembered temporary folder is found on any connected machine', () => {
  const rows = launchFolders([offline('linux-box'), machine('mac')], true);
  assert.equal(rememberedFolder(rows, { host: 'linux-box', target: { temp: true } })?.key, TEMP_KEY);
});

test('a remembered choice keeps the folder\'s name, and drops one that is not text', () => {
  const target = { folder: '/home/ana/api' };
  assert.deepEqual(storedTaskLaunch({ host: 'dev-box', target, name: 'api' }), { host: 'dev-box', target, name: 'api' });
  for (const name of [7, '', null, {}]) assert.deepEqual(storedTaskLaunch({ host: 'dev-box', target, name }), { host: 'dev-box', target }, JSON.stringify(name));
});

// ---------------------------------------------------------------- what is being edited keeps its place

const SAVED_SHOP = { host: 'mac', target: { folder: '/Users/dev/shop' } };

test('a saved folder of a machine without connection is added to the row of its name, chosen by hand', () => {
  const rows = launchFolders([machine('linux-box', holding('/home/dev/projects', 'shop')), offline('mac')], false, SAVED_SHOP);
  assert.deepEqual(shown(rows), [['projects', 'shop']]);
  const row = rowOf(rows, 'mac', SAVED_SHOP.target)!;
  assert.deepEqual(row.places[1], { host: 'mac', hostName: 'mac', connected: false, target: SAVED_SHOP.target, path: '/Users/dev/shop' });
  assert.deepEqual(machineFor(row, 'mac', true, loads({ 'linux-box': [0, 10], mac: [5, 10] })), { host: 'mac', byHand: true });
});

test('a machine without connection is not proposed while a connected one has the folder', () => {
  const rows = launchFolders([offline('mac'), machine('linux-box', loose('shop', '/home/dev/shop'))], false, SAVED_SHOP);
  assert.deepEqual(hostsOf(rows[0]!), ['mac', 'linux-box']);
  assert.equal(leastLoaded(rows[0]!, loads({ mac: [0, 10], 'linux-box': [5, 10] })), 'linux-box');
});

test('a saved folder no connected machine has gets a row of its own, under its heading', () => {
  const hosts = [machine('linux-box', loose('api', '/home/dev/api'), holding('/home/dev/old', 'blog')), offline('mac')];
  const rows = launchFolders(hosts, false, { host: 'mac', target: { folder: '/Users/dev/old', sub: 'shop' } });
  assert.deepEqual(shown(rows), [
    ['old', 'blog'],
    ['old', 'shop'],
    ['Sueltas', 'api'],
  ]);
  assert.deepEqual(rows[1]!.places.map((p) => [p.host, p.connected, p.path]), [['mac', false, '/Users/dev/old/shop']]);
  // A heading of its own goes before the loose folders, and a loose one after them.
  assert.deepEqual(launchFolders(hosts, false, { host: 'mac', target: { folder: '/Users/dev/work', sub: 'shop' } }).map((r) => r.group), ['old', 'work', 'Sueltas']);
  assert.deepEqual(shown(launchFolders(hosts, false, SAVED_SHOP)), [
    ['old', 'blog'],
    ['Sueltas', 'api'],
    ['Sueltas', 'shop'],
  ]);
});

test('a saved folder its connected machine no longer offers is kept under the name the machine has for it', () => {
  const linux = machine('linux-box', loose('Tienda', '/home/dev/shop', { missing: true }), loose('api', '/home/dev/api'));
  const rows = launchFolders([linux, machine('mac', loose('tienda', '/Users/dev/tienda'))], false, { host: 'linux-box', target: { folder: '/home/dev/shop' } });
  assert.deepEqual(shown(rows), [
    ['Sueltas', 'api · linux-box'],
    ['Sueltas', 'tienda · 2 máquinas'],
  ]);
  assert.deepEqual(rows[1]!.places.map((p) => [p.host, p.connected, p.path]), [
    ['linux-box', true, '/home/dev/shop'],
    ['mac', true, '/Users/dev/tienda'],
  ]);
});

test('a saved folder its machine now keeps elsewhere gets a second row, told apart by the path', () => {
  const rows = launchFolders([machine('linux-box', loose('shop', '/srv/shop'))], false, { host: 'linux-box', target: { folder: '/home/dev/shop' } });
  assert.deepEqual(rows.map((r) => r.label), ['shop · /srv/shop', 'shop · /home/dev/shop']);
  assert.equal(new Set(rows.map((r) => r.key)).size, 2);
});

test('a saved place the list already has adds nothing, and its row moves to another machine', () => {
  const hosts = [machine('linux-box', loose('shop', '/home/dev/shop')), machine('mac', loose('shop', '/Users/dev/code/shop'))];
  const saved = { host: 'linux-box', target: { folder: '/home/dev/shop' } };
  const rows = launchFolders(hosts, false, saved);
  assert.deepEqual(rows, launchFolders(hosts, false));
  assert.deepEqual(placeOn(rowOf(rows, saved.host, saved.target), 'mac')?.target, { folder: '/Users/dev/code/shop' });
});

test('a saved temporary folder keeps its machine without connection, also with no machine connected', () => {
  const saved = { host: 'mac', target: { temp: true as const } };
  const rows = launchFolders([offline('mac'), machine('linux-box')], true, saved);
  assert.deepEqual(rows[0]!.places.map((p) => [p.host, p.connected]), [['mac', false], ['linux-box', true]]);
  assert.deepEqual(launchFolders([offline('mac')], true, saved).map((r) => [r.label, hostsOf(r)]), [['Carpeta temporal', ['mac']]]);
  // A form that offers no temporary folder gets no row for one.
  assert.deepEqual(launchFolders([offline('mac')], false, saved), []);
});

test('a saved place on a machine the panel no longer has is named by its id', () => {
  const rows = launchFolders([machine('linux-box', loose('api', '/home/dev/api'))], false, { host: 'old-box', target: { folder: '/srv/shop' } });
  assert.deepEqual(rowOf(rows, 'old-box', { folder: '/srv/shop' })?.places.map((p) => [p.hostName, p.connected]), [['old-box', false]]);
});

test('a machine that lost the folder of what is being edited is proposed after those that have it', () => {
  const linux = machine('linux-box', loose('api', '/home/dev/api'));
  const mac = machine('mac', loose('shop', '/Users/dev/shop'));
  const saved = { host: 'linux-box', target: { folder: '/home/dev/shop' } };
  const rows = launchFolders([linux, mac], false, saved);
  const key = (name: string) => rows.find((r) => r.name === name)!.key;
  // «linux-box» has the more room and goes first in the panel's order.
  const room = loads({ 'linux-box': [0, 10], mac: [9, 10] });
  const byHand = { ...startingChoice(rows, { saved }, room), host: 'mac' };
  const elsewhere = chooseFolder(rows, byHand, key('api'), room);
  assert.deepEqual(chosen(rows, elsewhere), ['api', 'linux-box', false]);
  assert.deepEqual(chosen(rows, chooseFolder(rows, elsewhere, key('shop'), room)), ['shop', 'mac', false]);
  assert.equal(leastLoaded(rowOf(rows, saved.host, saved.target)!, loads({})), 'mac');
  // A machine whose folders could not be read is not known to have lost it.
  const unread = host({ id: 'linux-box', name: 'linux-box', foldersError: 'sin acceso' });
  assert.equal(leastLoaded(rowOf(launchFolders([unread, mac], false, saved), saved.host, saved.target)!, room), 'linux-box');
});

// What the panel knows of its machines before /api/targets answers, or when it fails.
const KNOWN = [
  { id: 'linux-box', name: 'linux-box', status: 'ok' },
  { id: 'mac', name: 'Mac', status: 'ok' },
  { id: 'dev-box', name: 'dev-box', status: 'connecting' },
] as const;

test('until the targets arrive the form holds the saved place alone, on its connected machine', () => {
  const rows = savedFolders(KNOWN, SAVED_SHOP);
  // No machine beside the name: how many have the folder is not known yet.
  assert.deepEqual(shown(rows), [['Sueltas', 'shop']]);
  assert.deepEqual(rows[0]!.places, [{ host: 'mac', hostName: 'Mac', connected: true, target: SAVED_SHOP.target, path: '/Users/dev/shop' }]);
  assert.deepEqual(chosen(rows, startingChoice(rows, { saved: SAVED_SHOP }, loads({}))), ['shop', 'mac', true]);
});

test('a saved folder inside an added one shows under its heading before the targets arrive', () => {
  const saved = { host: 'mac', target: { folder: '/Users/dev/projects', sub: 'shop' } };
  const rows = savedFolders(KNOWN, saved);
  assert.deepEqual(shown(rows), [['projects', 'shop']]);
  assert.deepEqual(placeOn(rows[0], 'mac'), { host: 'mac', hostName: 'Mac', connected: true, target: saved.target, path: '/Users/dev/projects/shop' });
});

test('before the targets arrive a saved temporary folder is «Carpeta temporal» on its machine alone', () => {
  const saved = { host: 'mac', target: { temp: true as const } };
  const rows = savedFolders(KNOWN, saved);
  assert.deepEqual(rows.map((r) => [r.key, r.label, r.group, hostsOf(r)]), [[TEMP_KEY, 'Carpeta temporal', undefined, ['mac']]]);
});

test('before the targets arrive a machine is without connection only when the panel says so', () => {
  const places = (host: string) => savedFolders(KNOWN, { host, target: { folder: '/srv/shop' } })[0]!.places.map((p) => [p.hostName, p.connected, p.lost]);
  assert.deepEqual(places('dev-box'), [['dev-box', false, undefined]]);
  assert.deepEqual(places('old-box'), [['old-box', false, undefined]]);
  assert.deepEqual(places('linux-box'), [['linux-box', true, undefined]]);
});

// ---------------------------------------------------------------- the folders missing from the list

test('the machines without connection are named, and why their folders are not listed', () => {
  const hosts = [machine('linux-box', loose('api', '/home/dev/api')), offline('mac')];
  assert.deepEqual(missingFolders(hosts), [{ host: 'mac', name: 'mac', reason: 'offline' }]);
  assert.deepEqual(folderNotes(hosts), ['No se listan las carpetas de mac porque no está conectada.']);
  assert.deepEqual(folderNotes([...hosts, host({ id: 'dev-box', name: 'dev-box', status: 'connecting' })]), ['No se listan las carpetas de mac y dev-box porque no están conectadas.']);
});

test('a connected machine whose folders could not be read is named with the reason', () => {
  const hosts = [host({ id: 'linux-box', name: 'linux-box', foldersError: 'La máquina no ha contestado a tiempo' }), machine('mac', loose('api', '/Users/dev/api'))];
  assert.deepEqual(missingFolders(hosts), [{ host: 'linux-box', name: 'linux-box', reason: 'unread', error: 'La máquina no ha contestado a tiempo' }]);
  assert.deepEqual(folderNotes(hosts), ['No se han podido leer las carpetas de linux-box: La máquina no ha contestado a tiempo']);
});

test('with no folder on any connected machine the note says so and where they are added', () => {
  const hosts = [machine('linux-box'), machine('mac', loose('shop', '/Users/dev/shop', { missing: true }))];
  assert.deepEqual(folderNotes(hosts), ['Ninguna máquina conectada tiene carpetas: añádelas en Ajustes › Carpetas.']);
  assert.deepEqual(folderNotes(hosts, 'Ajustes › Carpetas de twb'), ['Ninguna máquina conectada tiene carpetas: añádelas en Ajustes › Carpetas de twb.']);
});

test('a machine read with no folder is named when another could not be read', () => {
  const unread = host({ id: 'linux-box', name: 'linux-box', foldersError: 'sin acceso' });
  assert.deepEqual(folderNotes([unread, machine('mac')]), [
    'No se han podido leer las carpetas de linux-box: sin acceso',
    'mac no tiene carpetas: añádelas en Ajustes › Carpetas.',
  ]);
  assert.deepEqual(folderNotes([unread]), ['No se han podido leer las carpetas de linux-box: sin acceso']);
});

test('with no machine connected the note says only that', () => {
  assert.deepEqual(folderNotes([offline('mac'), offline('linux-box')]), ['Ninguna máquina está conectada ahora mismo.']);
  assert.deepEqual(folderNotes([]), ['Ninguna máquina está conectada ahora mismo.']);
});

test('with every machine connected, read and with folders, nothing is said', () => {
  const hosts = [machine('linux-box', loose('api', '/home/dev/api')), machine('mac')];
  assert.deepEqual(missingFolders(hosts), []);
  assert.deepEqual(folderNotes(hosts), []);
});

// ---------------------------------------------------------------- what a form holds

/** Two machines with «api» and «shop», and «blog» on «mac» alone; «mac» has the more room. */
const TWO = [
  machine('linux-box', loose('api', '/home/dev/api'), loose('shop', '/home/dev/shop')),
  machine('mac', loose('api', '/Users/dev/api'), loose('shop', '/Users/dev/shop'), loose('blog', '/Users/dev/blog')),
];
const ROOMY_MAC = loads({ 'linux-box': [5, 10], mac: [1, 10] });
/** The row, machine and whether by hand of a choice, with the row by its name. */
const chosen = (rows: LaunchFolder[], c: { row: string; host: string; byHand: boolean }) => [rows.find((r) => r.key === c.row)?.name, c.host, c.byHand];

test('a new form has no folder and no machine chosen', () => {
  const rows = launchFolders(TWO, true);
  assert.deepEqual(startingChoice(rows, {}, ROOMY_MAC), { row: '', host: '', byHand: false });
  assert.deepEqual(NO_CHOICE, { row: '', host: '', byHand: false });
});

test('a form that proposes a folder takes the first of the list that is not the temporary one', () => {
  const rows = launchFolders(TWO, true);
  assert.deepEqual(chosen(rows, startingChoice(rows, { first: true }, ROOMY_MAC)), ['api', 'mac', false]);
});

test('with no folder on any machine, a form that proposes one takes the temporary folder', () => {
  const rows = launchFolders([machine('linux-box')], true);
  assert.deepEqual(chosen(rows, startingChoice(rows, { first: true }, ROOMY_MAC)), ['Carpeta temporal', 'linux-box', false]);
});

test('a remembered folder starts chosen on the least loaded machine, not on the one it was used on', () => {
  const rows = launchFolders(TWO, false);
  const remembered = { host: 'linux-box', target: { folder: '/home/dev/shop' } };
  assert.deepEqual(chosen(rows, startingChoice(rows, { remembered }, ROOMY_MAC)), ['shop', 'mac', false]);
});

test('a remembered folder nobody has leaves none chosen, or the first of a form that proposes one', () => {
  const rows = launchFolders(TWO, false);
  const remembered = { host: 'linux-box', target: { folder: '/home/dev/gone' } };
  assert.deepEqual(startingChoice(rows, { remembered }, ROOMY_MAC), { row: '', host: '', byHand: false });
  assert.deepEqual(chosen(rows, startingChoice(rows, { remembered, first: true }, ROOMY_MAC)), ['api', 'mac', false]);
});

test('a text not added yet keeps its folder and its machine, as chosen by hand, though another is less loaded', () => {
  const rows = launchFolders(TWO, false);
  const remembered = { host: 'linux-box', target: { folder: '/home/dev/shop' }, keepMachine: true };
  assert.deepEqual(chosen(rows, startingChoice(rows, { remembered, first: true }, ROOMY_MAC)), ['shop', 'linux-box', true]);
});

test('a text not added yet whose machine lost the connection keeps its folder on another', () => {
  const rows = launchFolders([offline('linux-box'), TWO[1]!], false);
  const remembered = { host: 'linux-box', target: { folder: '/home/dev/shop' }, name: 'shop', keepMachine: true };
  assert.deepEqual(chosen(rows, startingChoice(rows, { remembered, first: true }, ROOMY_MAC)), ['shop', 'mac', false]);
});

test('a text not added yet whose folder is gone does not keep its machine for the first folder', () => {
  const rows = launchFolders(TWO, false);
  const remembered = { host: 'linux-box', target: { folder: '/home/dev/gone' }, keepMachine: true };
  assert.deepEqual(chosen(rows, startingChoice(rows, { remembered, first: true }, ROOMY_MAC)), ['api', 'mac', false]);
});

test('what is edited starts on its folder and its machine, connected or not, as chosen by hand', () => {
  const saved = { host: 'linux-box', target: { folder: '/home/dev/shop' } };
  for (const hosts of [TWO, [offline('linux-box'), TWO[1]!]]) {
    const rows = launchFolders(hosts, false, saved);
    const choice = startingChoice(rows, { saved, first: true }, ROOMY_MAC);
    assert.deepEqual(chosen(rows, choice), ['shop', 'linux-box', true]);
    assert.deepEqual(placeOn(rowOf(rows, saved.host, saved.target), choice.host)?.target, saved.target);
  }
});

test('choosing a folder proposes its machine and keeps one chosen by hand that has it', () => {
  const rows = launchFolders(TWO, false);
  const key = (name: string) => rows.find((r) => r.name === name)!.key;
  const first = chooseFolder(rows, NO_CHOICE, key('shop'), ROOMY_MAC);
  assert.deepEqual(chosen(rows, first), ['shop', 'mac', false]);
  const byHand = { ...first, host: 'linux-box', byHand: true };
  assert.deepEqual(chosen(rows, chooseFolder(rows, byHand, key('api'), ROOMY_MAC)), ['api', 'linux-box', true]);
  assert.deepEqual(chosen(rows, chooseFolder(rows, byHand, key('blog'), ROOMY_MAC)), ['blog', 'mac', false]);
  assert.deepEqual(chooseFolder(rows, byHand, '', ROOMY_MAC), byHand);
});

test('the base remembered for a row is that of the chosen machine, else of another machine', () => {
  const shop = launchFolders(TWO, false).find((r) => r.name === 'shop')!;
  const onLinux = worktreeBaseKey('linux-box', { folder: '/home/dev/shop' });
  const onMac = worktreeBaseKey('mac', { folder: '/Users/dev/shop' });
  assert.equal(onLinux, 'linux-box\t/home/dev/shop\t');
  assert.equal(worktreeBaseKey('mac', { folder: '/src', sub: 'shop' }), 'mac\t/src\tshop');
  assert.equal(rememberedBase({ [onLinux]: 'develop', [onMac]: 'main' }, shop, 'mac'), 'main');
  assert.equal(rememberedBase({ [onLinux]: 'develop' }, shop, 'mac'), 'develop');
  assert.equal(rememberedBase({}, shop, 'mac'), undefined);
  assert.equal(rememberedBase({ [onLinux]: 'develop' }, undefined, 'mac'), undefined);
  assert.equal(rememberedBase({ [onLinux]: 'develop' }, launchFolders(TWO, true)[0], 'mac'), undefined);
});

// ---------------------------------------------------------------- the base branch of what is being edited

/** An automation for «shop», saved on «mac», with the list it opens with. */
const EDITED = { host: 'mac', target: { folder: '/Users/dev/shop' } };
const editedRows = () => launchFolders(TWO, true, EDITED);
const shopRow = (rows: LaunchFolder[]) => rowLabelled(rows, 'shop · 2 máquinas');
const apiRow = (rows: LaunchFolder[]) => rowLabelled(rows, 'api · 2 máquinas');
const ONLY_MAIN = { repo: true, base: 'main', branches: ['main'] };

test('the folder of what is being edited is its own on whichever of its machines it shows', () => {
  const row = shopRow(editedRows());
  assert.deepEqual(hostsOf(row), ['linux-box', 'mac']);
  assert.equal(isSavedFolder(row, EDITED), true);
  assert.equal(isSavedFolder(row, { host: 'linux-box', target: { folder: '/home/dev/shop' } }), true);
});

test('another folder is not that of what is being edited, on its machine or on another', () => {
  const rows = editedRows();
  assert.equal(isSavedFolder(apiRow(rows), EDITED), false);
  assert.equal(isSavedFolder(rowLabelled(rows, 'blog · mac'), EDITED), false);
});

test('the same path on another machine is not the saved folder when it is another row', () => {
  const saved = { host: 'mac', target: { folder: '/srv/site' } };
  const rows = launchFolders([machine('linux-box', loose('web', '/srv/site')), machine('mac', loose('shop', '/srv/site'))], false, saved);
  assert.equal(isSavedFolder(rowLabelled(rows, 'shop · mac'), saved), true);
  assert.equal(isSavedFolder(rowLabelled(rows, 'web · linux-box'), saved), false);
});

test('a saved place on a machine without connection makes the row it joins its own folder', () => {
  const saved = { host: 'old-box', target: { folder: '/srv/shop' } };
  const rows = launchFolders(TWO, false, saved);
  const row = rows.find((r) => hostsOf(r).includes('old-box'))!;
  assert.deepEqual(hostsOf(row), ['linux-box', 'mac', 'old-box']);
  assert.equal(isSavedFolder(row, saved), true);
});

test('before the targets arrive the only row is the folder of what is being edited', () => {
  for (const saved of [EDITED, { host: 'mac', target: { folder: '/Users/dev/projects', sub: 'shop' } }]) {
    assert.equal(isSavedFolder(savedFolders(KNOWN, saved)[0], saved), true, JSON.stringify(saved));
  }
});

test('the temporary folder is the saved one only for what was saved in it', () => {
  const inTemp = { host: 'mac', target: { temp: true as const } };
  const rows = launchFolders(TWO, true, inTemp);
  assert.equal(isSavedFolder(rows.find((r) => r.key === TEMP_KEY), inTemp), true);
  assert.equal(isSavedFolder(apiRow(rows), inTemp), false);
  assert.equal(isSavedFolder(editedRows().find((r) => r.key === TEMP_KEY), EDITED), false);
});

test('with nothing chosen, or nothing being edited, there is no saved folder', () => {
  assert.equal(isSavedFolder(undefined, EDITED), false);
  assert.equal(isSavedFolder(shopRow(editedRows()), undefined), false);
});

test('moved to another folder the saved base is one more remembered branch, and back on its own it stays', () => {
  const rows = editedRows();
  const loadsOf = loads({});
  const own = startingChoice(rows, { saved: EDITED }, loadsOf);
  const moved = chooseFolder(rows, own, apiRow(rows).key, loadsOf);
  const back = chooseFolder(rows, moved, shopRow(rows).key, loadsOf);
  const offered = [own, moved, back].map((c) => pickSavedBase('release/2.0', ONLY_MAIN, isSavedFolder(rows.find((r) => r.key === c.row), EDITED)));
  assert.deepEqual(offered, ['release/2.0', '', 'release/2.0']);
});

test('the base picked in the list is the one saved, the project\'s being none', () => {
  const rows = editedRows();
  assert.equal(launchBase('develop', 'release/2.0', apiRow(rows), EDITED), 'develop');
  assert.equal(launchBase('', 'release/2.0', shopRow(rows), EDITED), undefined);
});

test('while the branches are not read an edit keeps its saved base only on its own folder', () => {
  const rows = editedRows();
  assert.equal(launchBase(undefined, 'release/2.0', shopRow(rows), EDITED), 'release/2.0');
  assert.equal(launchBase(undefined, 'release/2.0', apiRow(rows), EDITED), undefined);
});

test('while the branches are not read a new form keeps the remembered base on any folder', () => {
  const rows = launchFolders(TWO, true);
  assert.equal(launchBase(undefined, 'develop', apiRow(rows), undefined), 'develop');
  assert.equal(launchBase(undefined, 'develop', shopRow(rows), undefined), 'develop');
});
