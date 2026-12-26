import assert from 'node:assert/strict';
import { test } from 'node:test';
import { machineAgent } from '../../shared/agents.js';
import { enterTarget, folderGroups, openablePlaces, referenceMachine, shownPlaces, type FolderGroup, type FolderPlace, type MachineFolderList } from '../../shared/new-space.js';
import type { ProjectList } from '../../shared/types.js';

type Folder = ProjectList['folders'][number];
const loose = (name: string, over: Partial<Folder> = {}): Folder => ({ name, path: `/home/dev/${name}`, missing: false, children: [], ...over });
const group = (name: string, children: string[], over: Partial<Folder> = {}): Folder => ({ name, path: `/home/dev/${name}`, subfolders: true, missing: false, children, ...over });
const machine = (host: string, ...folders: Folder[]): MachineFolderList => ({ host, list: { folders, home: '/home/dev' } });

/** The machines of a row or of a heading, as «linux-box+mac». */
const on = (places: FolderPlace[]) => places.map((p) => p.host).join('+');

/** What the dialog would list: each heading and, under it, each row, with the machines that have it. */
const read = (groups: FolderGroup[]) => groups.map((g) => [g.places.length ? `${g.name} @${on(g.places)}` : g.name, ...g.children.map((c) => `${c.name} @${on(c.places)}`)]);

const TWO = [
  machine('linux-box', loose('shop'), group('projects', ['api', 'blog']), loose('dotfiles')),
  machine('mac', group('clients', ['acme']), loose('shop')),
];

/** `name` on two machines, `linux-box` and `mac`. */
const both = (name: string) => [machine('linux-box', loose(name)), machine('mac', loose(name))];

/** What Enter would pick with `query` typed, as «name @machines». */
const enter = (machines: MachineFolderList[], query: string, waiting = false) => {
  const i = enterTarget(folderGroups(machines, query), query, waiting);
  return i && i !== 'waiting' ? `${i.name} @${on(i.places)}` : i;
};

test("the folders with subfolders come in the machines' order, and «Sueltas», with every machine's loose folders, last", () => {
  assert.deepEqual(read(folderGroups(TWO, '')), [
    ['projects @linux-box', 'api @linux-box', 'blog @linux-box'],
    ['clients @mac', 'acme @mac'],
    ['Sueltas', 'shop @linux-box+mac', 'dotfiles @linux-box'],
  ]);
});

test('a folder that two machines have is one row, with the folder of each as its own list names it', () => {
  const mac: MachineFolderList = { host: 'mac', list: { folders: [group('projects', ['shop'], { path: '/Users/dev/code' })], home: '/Users/dev' } };
  const [projects, ...rest] = folderGroups([machine('linux-box', group('projects', ['shop'])), mac], '');
  assert.deepEqual(rest, []);
  assert.deepEqual(projects.places, [
    { host: 'linux-box', name: 'projects', folder: '/home/dev/projects', path: '~/projects', missing: false },
    { host: 'mac', name: 'projects', folder: '/Users/dev/code', path: '~/code', missing: false },
  ]);
  assert.equal(projects.children.length, 1);
  assert.deepEqual(projects.children[0].places, [
    { host: 'linux-box', name: 'shop', folder: '/home/dev/projects', sub: 'shop', path: '~/projects/shop', missing: false },
    { host: 'mac', name: 'shop', folder: '/Users/dev/code', sub: 'shop', path: '~/code/shop', missing: false },
  ]);
});

test('folders with subfolders of one name are one heading, and its rows stay in the order of their names', () => {
  const machines = [machine('linux-box', group('Projects', ['api', 'shop'])), machine('mac', group('projects', ['blog', 'shop', 'web']))];
  assert.deepEqual(read(folderGroups(machines, '')), [['Projects @linux-box+mac', 'api @linux-box', 'blog @mac', 'shop @linux-box+mac', 'web @mac']]);
});

test('a folder kept in different places shows once, where the list has it first, with its machines in their order', () => {
  const machines = [
    machine('linux-box', loose('shop'), loose('dotfiles')),
    machine('dev-box', group('projects', ['shop'])),
    machine('mac', group('clients', ['Shop', 'acme'])),
  ];
  assert.deepEqual(read(folderGroups(machines, '')), [
    ['projects @dev-box', 'shop @linux-box+dev-box+mac'],
    ['clients @mac', 'acme @mac'],
    ['Sueltas', 'dotfiles @linux-box'],
  ]);
});

test('two folders of one name on the same machine are two rows, and another machine joins the first that lacks it', () => {
  const linux = machine('linux-box', group('projects', ['shop']), group('clients', ['shop']), loose('Shop'));
  assert.deepEqual(read(folderGroups([linux], '')), [
    ['projects @linux-box', 'shop @linux-box'],
    ['clients @linux-box', 'shop @linux-box'],
    ['Sueltas', 'Shop @linux-box'],
  ]);
  assert.deepEqual(read(folderGroups([linux, machine('mac', loose('shop'), group('work', ['SHOP']))], '')), [
    ['projects @linux-box', 'shop @linux-box+mac'],
    ['clients @linux-box', 'shop @linux-box+mac'],
    ['Sueltas', 'Shop @linux-box'],
  ]);
});

test('two folders with subfolders of one name on the same machine are two headings', () => {
  const machines = [machine('linux-box', group('projects', ['api']), group('Projects', ['blog'], { path: '/srv/Projects' })), machine('mac', group('projects', ['api']))];
  assert.deepEqual(read(folderGroups(machines, '')), [
    ['projects @linux-box+mac', 'api @linux-box+mac'],
    ['Projects @linux-box', 'blog @linux-box'],
  ]);
});

test('every row and heading has a key of its own', () => {
  const groups = folderGroups([machine('linux-box', group('projects', ['shop']), loose('shop')), machine('mac', group('projects', ['shop']), loose('shop'), loose('api'))], '');
  const keys = [...groups.map((g) => g.key), ...groups.flatMap((g) => g.children.map((c) => c.key))];
  assert.equal(new Set(keys).size, keys.length);
});

test('a heading whose folders all show under others is left out, and one with no folders stays', () => {
  const machines = [machine('linux-box', group('projects', ['shop']), group('empty', [])), machine('mac', group('clients', ['shop']))];
  assert.deepEqual(read(folderGroups(machines, '')), [['projects @linux-box', 'shop @linux-box+mac'], ['empty @linux-box']]);
});

test('a loose folder says its path, under ~, when every machine keeps it there', () => {
  const mac: MachineFolderList = { host: 'mac', list: { folders: [loose('shop', { path: '/Users/dev/shop' }), loose('api', { path: '/Users/dev/code/api' })], home: '/Users/dev' } };
  const [sueltas] = folderGroups([machine('linux-box', loose('shop'), loose('api')), mac], '');
  assert.deepEqual(sueltas.children.map((c) => c.hint), ['~/shop', undefined]);
});

test('a folder is gone only when it is gone from every machine, and is opened only where it is', () => {
  const gone = { missing: true };
  const machines = [machine('linux-box', loose('shop'), loose('old-app', gone), loose('notes', gone)), machine('mac', loose('shop', gone), loose('old-app', gone))];
  const [sueltas] = folderGroups(machines, '');
  assert.deepEqual(
    sueltas.children.map((c) => [c.name, on(openablePlaces(c)), c.hint]),
    [
      ['shop', 'linux-box', '~/shop'],
      ['old-app', '', '~/old-app · no está'],
      ['notes', '', '~/notes · no está'],
    ],
  );
});

test('a folder names the machines whose disk has it, with their path, and all of them when none has it', () => {
  const gone = { missing: true };
  const elsewhere = (name: string) => ({ path: `/home/dev/code/${name}`, ...gone });
  const linux = machine('linux-box', group('projects', []), loose('shop'), loose('old-app', gone), loose('notes', gone));
  const mac = machine('mac', group('projects', [], elsewhere('projects')), loose('shop', elsewhere('shop')), loose('old-app', gone), loose('notes', elsewhere('notes')));
  const [projects, sueltas] = folderGroups([linux, mac], '');
  assert.deepEqual([on(shownPlaces(projects)), shownPlaces(projects).map((p) => p.path)], ['linux-box', ['~/projects']], 'a heading');
  assert.deepEqual(
    sueltas.children.map((c) => [c.name, on(shownPlaces(c)), c.hint]),
    [
      ['shop', 'linux-box', '~/shop'],
      ['old-app', 'linux-box+mac', '~/old-app · no está'],
      ['notes', 'linux-box+mac', 'no está'],
    ],
  );
});

test('the search finds a heading by its own name, with everything inside, and else only the folders that match', () => {
  assert.deepEqual(read(folderGroups(TWO, 'CLIENT')), [['clients @mac', 'acme @mac']]);
  assert.deepEqual(read(folderGroups(TWO, ' blo ')), [['projects @linux-box', 'blog @linux-box']]);
  assert.deepEqual(read(folderGroups(TWO, 'sho')), [['Sueltas', 'shop @linux-box+mac']]);
  assert.deepEqual(read(folderGroups(TWO, 'nothing')), []);
});

test('the search by the name of a heading left out finds its folders where they show', () => {
  const machines = [machine('linux-box', group('projects', ['api', 'shop'])), machine('mac', group('clients', ['shop']))];
  assert.deepEqual(read(folderGroups(machines, 'client')), [['projects @linux-box', 'shop @linux-box+mac']]);
});

test('a folder with subfolders and none inside shows without a search only', () => {
  const machines = [machine('linux-box', group('empty', []))];
  assert.deepEqual(read(folderGroups(machines, '')), [['empty @linux-box']]);
  assert.deepEqual(read(folderGroups(machines, 'shop')), []);
});

test('Enter picks the folder named as typed, or the only one left', () => {
  const machines = [machine('linux-box', loose('api'), loose('api-docs')), machine('mac', loose('blog'))];
  assert.equal(enter(machines, 'api'), 'api @linux-box');
  assert.equal(enter(machines, 'blo'), 'blog @mac');
  assert.equal(enter(machines, 'ap'), undefined, 'two left and none named so');
  assert.equal(enter(machines, 'nothing'), undefined);
  assert.equal(enter(machines, '  '), undefined, 'nothing typed');
});

test('Enter picks the folder of several machines, for the dialog to ask in which', () => {
  assert.equal(enter(both('shop'), 'shop'), 'shop @linux-box+mac');
  assert.equal(enter(both('shop'), 'sho'), 'shop @linux-box+mac');
  assert.equal(enter([machine('linux-box', loose('Shop')), machine('mac', loose('shop'))], 'shop'), 'Shop @linux-box+mac');
});

test('Enter picks the first folder of a name that only one machine has twice, and none when another has it too', () => {
  const linux = machine('linux-box', group('projects', ['shop']), loose('shop'));
  const found = enterTarget(folderGroups([linux], 'shop'), 'shop');
  assert.ok(found && found !== 'waiting');
  assert.equal(found.places[0].sub, 'shop');
  assert.equal(enter([linux, machine('mac', loose('shop'))], 'shop'), undefined);
});

test('Enter never picks a folder that is gone from every disk', () => {
  const gone = [machine('linux-box', loose('shop', { missing: true }))];
  assert.equal(enter(gone, 'shop'), undefined);
  assert.equal(enter([...gone, machine('mac', loose('shop'))], 'shop'), 'shop @linux-box+mac');
});

test('Enter waits while a machine has not answered: it may hold that name too', () => {
  const machines = [machine('linux-box', loose('api'), loose('api-docs'))];
  assert.equal(enter(machines, 'api'), 'api @linux-box');
  assert.equal(enter(machines, 'api', true), 'waiting', 'named as typed');
  assert.equal(enter(machines, 'docs', true), 'waiting', 'the only one left');
  assert.equal(enter(both('shop'), 'shop', true), 'waiting', 'on two machines already');
});

test('Enter has nothing to wait for when it would pick no folder anyway', () => {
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
