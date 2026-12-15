import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changesTree, climbTree, listingRows, type ChangesNode, type FolderRead } from '../../shared/file-tree.js';
import type { GitChange } from '../../shared/types.js';

// ---------------------------------------------------------------- a folder of the project tree

const PROJECT = {
  dirs: ['.git', 'dist', 'node_modules', 'src'],
  files: [
    { name: '.env', size: 12 },
    { name: 'package.json', size: 340 },
  ],
  ignored: ['dist', 'node_modules'],
};

const names = (rows: { name: string }[]) => rows.map((r) => r.name);

test('the project tree leaves out what git ignores and the hidden entries', () => {
  const rows = listingRows(PROJECT, false);
  assert.deepEqual(names(rows), ['src', 'package.json']);
  assert.deepEqual(
    rows.map((r) => [r.name, r.dir, r.size]),
    [
      ['src', true, undefined],
      ['package.json', false, 340],
    ],
  );
});

test('with «Mostrar ocultos» every entry shows, in the listing\'s order, the hidden and the ignored marked', () => {
  const rows = listingRows(PROJECT, true);
  assert.deepEqual(
    rows.map((r) => [r.name, r.hidden, r.ignored]),
    [
      ['.git', true, false],
      ['dist', false, true],
      ['node_modules', false, true],
      ['src', false, false],
      ['.env', true, false],
      ['package.json', false, false],
    ],
  );
});

test('a listing outside a repository leaves out only the hidden entries', () => {
  const rows = listingRows({ dirs: ['.cache', 'notes'], files: [{ name: 'todo.md', size: 4 }] }, false);
  assert.deepEqual(names(rows), ['notes', 'todo.md']);
});

test('an ignored file is left out like an ignored folder', () => {
  const rows = listingRows({ dirs: [], files: [{ name: 'server.ts', size: 1 }, { name: 'debug.log', size: 9 }], ignored: ['debug.log'] }, false);
  assert.deepEqual(names(rows), ['server.ts']);
});

// ---------------------------------------------------------------- the tree of «Ficheros cambiados»

const changes = (...paths: string[]): GitChange[] => paths.map((path) => ({ path, status: 'M' }));

/** The tree as nested arrays: a folder as `[name, count, children]`, a file as its name. */
function shape(nodes: ChangesNode[]): unknown[] {
  return nodes.map((n) => (n.kind === 'dir' ? [n.name, n.count, shape(n.children)] : n.name));
}

test('the changed files nest under their folders, folders first', () => {
  assert.deepEqual(shape(changesTree(changes('web/src/app.ts', 'README.md', 'web/src/styles.css'))), [['web/src', 2, ['app.ts', 'styles.css']], 'README.md']);
});

test('a chain of folders with nothing else in them is one folder', () => {
  const tree = changesTree(changes('web/src/components/Tree.tsx', 'web/src/components/Files.tsx'));
  assert.deepEqual(shape(tree), [['web/src/components', 2, ['Files.tsx', 'Tree.tsx']]]);
  assert.equal(tree[0].kind === 'dir' && tree[0].path, 'web/src/components');
});

test('a folder that also holds a file is not joined to the folder inside it', () => {
  const tree = changesTree(changes('web/a.ts', 'web/src/b.ts'));
  assert.deepEqual(shape(tree), [['web', 2, [['src', 1, ['b.ts']], 'a.ts']]]);
  const web = tree[0];
  assert.ok(web.kind === 'dir');
  assert.equal(web.children[0].kind === 'dir' && web.children[0].path, 'web/src');
});

test('folders and files each go in name order, ignoring letter case', () => {
  const tree = changesTree(changes('b.ts', 'Zeta/x.ts', 'alpha/y.ts', 'A.md', 'beta/z.ts'));
  assert.deepEqual(shape(tree), [['alpha', 1, ['y.ts']], ['beta', 1, ['z.ts']], ['Zeta', 1, ['x.ts']], 'A.md', 'b.ts']);
});

test('each file keeps its change: a renamed one its former path', () => {
  const renamed: GitChange = { path: 'web/new.ts', status: 'R', from: 'web/old.ts' };
  const tree = changesTree([renamed, { path: 'web/gone.ts', status: 'D' }]);
  const web = tree[0];
  assert.ok(web.kind === 'dir');
  const files = web.children.flatMap((c) => (c.kind === 'file' ? [c] : []));
  assert.deepEqual(
    files.map((f) => [f.name, f.change]),
    [
      ['gone.ts', { path: 'web/gone.ts', status: 'D' }],
      ['new.ts', renamed],
    ],
  );
});

test('no changed files make no tree', () => {
  assert.deepEqual(changesTree([]), []);
});

test('the folders on the way down to the project folder stay, marked, with «Mostrar ocultos» off', () => {
  const rows = listingRows({ dirs: ['.claude', 'node_modules', 'src', 'worktrees'], files: [{ name: '.env', size: 3 }], ignored: ['node_modules', 'worktrees'] }, false, ['.claude', 'worktrees']);
  assert.deepEqual(
    rows.map((r) => [r.name, r.hidden, r.ignored]),
    [
      ['.claude', true, false],
      ['src', false, false],
      ['worktrees', false, true],
    ],
  );
});

test('a kept name the folder does not hold adds no row', () => {
  assert.deepEqual(names(listingRows(PROJECT, false, ['gone'])), ['src', 'package.json']);
});

// ---------------------------------------------------------------- going up in the project tree

/** A folder read, holding the folders `dirs`. */
const read = (path: string, dirs: string[] = []): FolderRead => ({ listing: { path, parent: null, dirs, files: [] } });

test('going up shows the folder it came from unfolded, with what was unfolded and read inside it', () => {
  const child = { unfolded: ['src', 'src/components'], folders: { '': read('~/shop', ['src']), src: read('~/shop/src', ['components']), 'src/components': read('~/shop/src/components') } };
  assert.deepEqual(climbTree(child, 'shop', undefined), {
    unfolded: ['shop', 'shop/src', 'shop/src/components'],
    folders: { shop: child.folders[''], 'shop/src': child.folders.src, 'shop/src/components': child.folders['src/components'] },
    scroll: 0,
  });
});

test('a parent shown before keeps its other folders and its scroll, and the child\'s reads replace what it kept of the child', () => {
  const parent = {
    unfolded: ['blog', 'shop', 'shop/old', 'shopping'],
    folders: { '': read('~/projects', ['blog', 'shop', 'shopping']), blog: read('~/projects/blog'), shop: read('~/projects/shop', ['old']), 'shop/old': read('~/projects/shop/old'), shopping: read('~/projects/shopping') },
    scroll: 120,
  };
  const child = { unfolded: ['src'], folders: { '': read('~/projects/shop', ['src']), src: read('~/projects/shop/src') } };
  assert.deepEqual(climbTree(child, 'shop', parent), {
    unfolded: ['blog', 'shopping', 'shop', 'shop/src'],
    folders: { '': parent.folders[''], blog: parent.folders.blog, shopping: parent.folders.shopping, shop: child.folders[''], 'shop/src': child.folders.src },
    scroll: 120,
  });
});

test('a parent shown before whose listing lacks the folder it came from reads its folder again', () => {
  const parent = { unfolded: ['feature-1'], folders: { '': read('~/repo', ['feature-1']), 'feature-1': read('~/repo/feature-1') }, scroll: 40 };
  const child = { unfolded: [], folders: { '': read('~/repo/feature-2') } };
  const up = climbTree(child, 'feature-2', parent);
  assert.equal('' in up.folders, false);
  assert.deepEqual(up.folders['feature-1'], parent.folders['feature-1']);
  assert.deepEqual(up.unfolded, ['feature-1', 'feature-2']);
});

test('a read still on its way is not carried up: the tree above reads that folder again', () => {
  const child: { unfolded: string[]; folders: Record<string, FolderRead> } = { unfolded: ['src'], folders: { '': read('~/shop', ['src']), src: { loading: true } } };
  const up = climbTree(child, 'shop', undefined);
  assert.deepEqual(up.unfolded, ['shop', 'shop/src']);
  assert.equal('shop/src' in up.folders, false);
  assert.deepEqual(up.folders.shop, child.folders['']);
});

test('a child with nothing unfolded nor read shows only itself unfolded, to be read', () => {
  assert.deepEqual(climbTree({ unfolded: [], folders: {} }, 'shop', undefined), { unfolded: ['shop'], folders: {}, scroll: 0 });
});
