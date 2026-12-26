import assert from 'node:assert/strict';
import { test } from 'node:test';
import { machineAgent } from '../../shared/agents.js';
import { enterTarget, folderGroups, referenceMachine, type FolderGroup, type MachineFolderList } from '../../shared/new-space.js';
import type { ProjectList } from '../../shared/types.js';

type Folder = ProjectList['folders'][number];
const loose = (name: string, over: Partial<Folder> = {}): Folder => ({ name, path: `/home/dev/${name}`, missing: false, children: [], ...over });
const group = (name: string, children: string[], over: Partial<Folder> = {}): Folder => ({ name, path: `/home/dev/${name}`, subfolders: true, missing: false, children, ...over });
const machine = (host: string, ...folders: Folder[]): MachineFolderList => ({ host, list: { folders, home: '/home/dev' } });

/** What the dialog would list: each heading with its machine and, under it, each row's «machine/name». */
const read = (groups: FolderGroup[]) => groups.map((g) => [g.host ? `${g.host}/${g.name}` : g.name, ...g.children.map((c) => `${c.host}/${c.name}`)]);

const TWO = [
  machine('linux-box', loose('shop'), group('projects', ['api', 'blog']), loose('dotfiles')),
  machine('mac', group('clients', ['acme']), loose('shop')),
];

/** What Enter opens with `query` typed, as «machine/name». */
const enter = (machines: MachineFolderList[], query: string, waiting = false) => {
  const i = enterTarget(folderGroups(machines, query), query, waiting);
  return i && i !== 'waiting' ? `${i.host}/${i.name}` : i;
};

test("the folders with subfolders come in the machines' order, and «Sueltas», with every machine's loose folders, last", () => {
  assert.deepEqual(read(folderGroups(TWO, '')), [
    ['linux-box/projects', 'linux-box/api', 'linux-box/blog'],
    ['mac/clients', 'mac/acme'],
    ['Sueltas', 'linux-box/shop', 'linux-box/dotfiles', 'mac/shop'],
  ]);
});

test('the same folder on two machines shows twice, each row with a key of its own', () => {
  const [sueltas] = folderGroups(TWO, 'shop');
  assert.deepEqual(read([sueltas]), [['Sueltas', 'linux-box/shop', 'mac/shop']]);
  assert.equal(new Set(sueltas.children.map((c) => c.key)).size, 2);
});

test('two machines with the same folder with subfolders make two groups, with keys of their own', () => {
  const groups = folderGroups([machine('linux-box', group('projects', ['api'])), machine('mac', group('projects', ['api']))], '');
  assert.deepEqual(read(groups), [
    ['linux-box/projects', 'linux-box/api'],
    ['mac/projects', 'mac/api'],
  ]);
  assert.equal(new Set(groups.map((g) => g.key)).size, 2);
  assert.equal(new Set(groups.flatMap((g) => g.children.map((c) => c.key))).size, 2);
});

test("a row opens the folder as its machine's list names it: the folder, or one inside it", () => {
  const [projects, , sueltas] = folderGroups(TWO, '');
  const { folder, sub } = projects.children[0];
  assert.deepEqual({ folder, sub }, { folder: '/home/dev/projects', sub: 'api' });
  assert.deepEqual({ folder: sueltas.children[0].folder, sub: sueltas.children[0].sub }, { folder: '/home/dev/shop', sub: undefined });
});

test("a loose folder says its path under its own machine's home, and that it is gone", () => {
  const mac: MachineFolderList = { host: 'mac', list: { folders: [loose('old-app', { path: '/Users/dev/old-app', missing: true })], home: '/Users/dev' } };
  const [sueltas] = folderGroups([machine('linux-box', loose('shop')), mac], '');
  assert.deepEqual(sueltas.children.map((c) => c.hint), ['~/shop', '~/old-app · no está']);
});

test('the search finds a group by its own name, with everything inside, and else only the folders that match', () => {
  assert.deepEqual(read(folderGroups(TWO, 'CLIENT')), [['mac/clients', 'mac/acme']]);
  assert.deepEqual(read(folderGroups(TWO, ' blo ')), [['linux-box/projects', 'linux-box/blog']]);
  assert.deepEqual(read(folderGroups(TWO, 'nothing')), []);
});

test('a folder with subfolders and none inside shows without a search only', () => {
  const machines = [machine('linux-box', group('empty', []))];
  assert.deepEqual(read(folderGroups(machines, '')), [['linux-box/empty']]);
  assert.deepEqual(read(folderGroups(machines, 'shop')), []);
});

test('Enter opens the folder named as typed, or the only one left, on its machine', () => {
  const machines = [machine('linux-box', loose('api'), loose('api-docs')), machine('mac', loose('blog'))];
  assert.equal(enter(machines, 'api'), 'linux-box/api');
  assert.equal(enter(machines, 'blo'), 'mac/blog');
  assert.equal(enter(machines, 'ap'), undefined, 'two left and none named so');
  assert.equal(enter(machines, 'nothing'), undefined);
  assert.equal(enter(machines, '  '), undefined, 'nothing typed');
});

test('Enter opens none of the folders of that name on two machines', () => {
  assert.equal(enter(TWO, 'shop'), undefined);
  assert.equal(enter(TWO, 'sho'), undefined);
});

test('Enter opens the first folder of a name that only one machine has twice', () => {
  const machines = [machine('linux-box', group('projects', ['shop']), loose('shop'))];
  const found = enterTarget(folderGroups(machines, 'shop'), 'shop');
  assert.ok(found && found !== 'waiting');
  assert.equal(found.sub, 'shop');
});

test('Enter never opens a folder that is gone from the disk', () => {
  const machines = [machine('linux-box', loose('shop', { missing: true })), machine('mac', loose('shop'))];
  assert.equal(enter(machines, 'shop'), 'mac/shop');
  assert.equal(enter([machines[0]], 'shop'), undefined);
});

test('Enter waits instead of opening while a machine has not answered: it may hold that name too', () => {
  const machines = [machine('linux-box', loose('api'), loose('api-docs'))];
  assert.equal(enter(machines, 'api'), 'linux-box/api');
  assert.equal(enter(machines, 'api', true), 'waiting', 'named as typed');
  assert.equal(enter(machines, 'docs', true), 'waiting', 'the only one left');
});

test('Enter has nothing to wait for when it would open no folder anyway', () => {
  assert.equal(enter(TWO, 'shop', true), undefined, 'on two machines');
  assert.equal(enter(TWO, 'nothing', true), undefined);
  assert.equal(enter(TWO, '  ', true), undefined);
  assert.equal(enter([], 'shop', true), undefined, 'no machine has answered');
  assert.equal(enter([machine('linux-box', loose('shop', { missing: true }))], 'shop', true), undefined);
});

/** Which machine lends the selector its proposal, among machines with these «Comando al abrir». */
const reference = (commands: Record<string, string>, open: string | null) => referenceMachine(Object.keys(commands), open, (id) => machineAgent(commands[id]) !== null);

test("the agent proposed is that of the open window's machine when the dialog has it", () => {
  const commands = { 'linux-box': 'claude', mac: 'agy' };
  assert.equal(reference(commands, 'mac'), 'mac');
  assert.equal(reference(commands, 'dev-box'), 'linux-box');
  assert.equal(reference(commands, null), 'linux-box');
});

test('a machine whose command starts no agent lends no proposal', () => {
  assert.equal(reference({ 'linux-box': 'nvim', mac: 'claude' }, null), 'mac');
  assert.equal(reference({ 'linux-box': 'claude', mac: 'nvim' }, 'mac'), 'linux-box');
  assert.equal(reference({ 'linux-box': 'nvim', mac: '' }, 'mac'), undefined);
});
