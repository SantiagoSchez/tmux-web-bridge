import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changesTree, climbTree, enterTree, keptNames, listingRows, pathInto, pathUp, type ChangesNode, type FolderRead } from '../../shared/file-tree.js';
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
const read = (path: string, dirs: string[] = [], at = 0): FolderRead => ({ listing: { path, parent: null, dirs, files: [] }, at });

test('going up shows the folder it came from unfolded, with what was unfolded and read inside it', () => {
  const child = { unfolded: ['src', 'src/components'], folders: { '': read('~/shop', ['src']), src: read('~/shop/src', ['components']), 'src/components': read('~/shop/src/components') } };
  assert.deepEqual(climbTree(child, 'shop', undefined, 0), {
    unfolded: ['shop', 'shop/src', 'shop/src/components'],
    folders: { shop: child.folders[''], 'shop/src': child.folders.src, 'shop/src/components': child.folders['src/components'] },
    toggled: { shop: 0 },
    forgot: {},
    scroll: 0,
  });
});

test('a parent shown before keeps its other folders, its scroll and what it unfolded inside the child, and the child\'s newer reads replace its copy of them', () => {
  const parent = {
    unfolded: ['blog', 'shop', 'shop/old', 'shopping'],
    folders: { '': read('~/projects', ['blog', 'shop', 'shopping'], 1), blog: read('~/projects/blog', [], 1), shop: read('~/projects/shop', ['old'], 1), 'shop/old': read('~/projects/shop/old', [], 1), shopping: read('~/projects/shopping', [], 1) },
    scroll: 120,
  };
  const child = { unfolded: ['src'], folders: { '': read('~/projects/shop', ['old', 'src'], 2), src: read('~/projects/shop/src', [], 2) } };
  assert.deepEqual(climbTree(child, 'shop', parent, 0), {
    unfolded: ['blog', 'shop', 'shop/old', 'shopping', 'shop/src'],
    folders: { '': parent.folders[''], blog: parent.folders.blog, shopping: parent.folders.shopping, shop: child.folders[''], 'shop/old': parent.folders['shop/old'], 'shop/src': child.folders.src },
    toggled: { shop: 0 },
    forgot: {},
    scroll: 120,
  });
});

test('a parent\'s copy of the child read later than the child\'s own read stays', () => {
  const parent = { unfolded: ['blog', 'blog/posts'], folders: { '': read('~/projects', ['blog'], 5), blog: read('~/projects/blog', ['posts', 'src'], 5), 'blog/posts': read('~/projects/blog/posts', ['new.md'], 5) }, scroll: 0 };
  const child = { unfolded: ['src'], folders: { '': read('~/projects/blog', ['src'], 2), posts: read('~/projects/blog/posts', [], 2), src: read('~/projects/blog/src', [], 6) } };
  const up = climbTree(child, 'blog', parent, 0);
  assert.deepEqual(up.folders.blog, parent.folders.blog);
  assert.deepEqual(up.folders['blog/posts'], parent.folders['blog/posts']);
  assert.deepEqual(up.folders['blog/src'], child.folders.src);
  assert.deepEqual(up.unfolded, ['blog', 'blog/posts', 'blog/src']);
});

test('a parent shown before whose listing lacks the folder it came from reads its folder again', () => {
  const parent = { unfolded: ['feature-1'], folders: { '': read('~/repo', ['feature-1']), 'feature-1': read('~/repo/feature-1') }, scroll: 40 };
  const child = { unfolded: [], folders: { '': read('~/repo/feature-2') } };
  const up = climbTree(child, 'feature-2', parent, 0);
  assert.equal('' in up.folders, false);
  assert.deepEqual(up.folders['feature-1'], parent.folders['feature-1']);
  assert.deepEqual(up.unfolded, ['feature-1', 'feature-2']);
});

test('a read still on its way is not carried up: the tree above reads that folder again', () => {
  const child: { unfolded: string[]; folders: Record<string, FolderRead> } = { unfolded: ['src'], folders: { '': read('~/shop', ['src']), src: { loading: true } } };
  const up = climbTree(child, 'shop', undefined, 0);
  assert.deepEqual(up.unfolded, ['shop', 'shop/src']);
  assert.equal('shop/src' in up.folders, false);
  assert.deepEqual(up.folders.shop, child.folders['']);
});

test('a child with nothing unfolded nor read shows only itself unfolded, to be read', () => {
  assert.deepEqual(climbTree({ unfolded: [], folders: {} }, 'shop', undefined, 0), { unfolded: ['shop'], toggled: { shop: 0 }, folders: {}, forgot: {}, scroll: 0 });
});

// ---------------------------------------------------------------- the way from the folder shown to the pane's folder

test('going up drops a leading «..», or puts the folder left in front of the way', () => {
  assert.equal(pathUp('../x', 'src'), 'x');
  assert.equal(pathUp('..', 'src'), '');
  assert.equal(pathUp('../..', 'src'), '..');
  assert.equal(pathUp('', 'shop'), 'shop');
  assert.equal(pathUp('src', 'shop'), 'shop/src');
  assert.equal(pathUp(null, 'shop'), null);
});

test('entering a folder drops it from the front of the way, or puts «..» in front', () => {
  assert.equal(pathInto('shop/src', 'shop'), 'src');
  assert.equal(pathInto('shop', 'shop'), '');
  assert.equal(pathInto('', 'src'), '..');
  assert.equal(pathInto('src', 'blog'), '../src');
  assert.equal(pathInto('../x', 'y'), '../../x');
  assert.equal(pathInto('shopping/x', 'shop'), '../shopping/x');
  assert.equal(pathInto(null, 'shop'), null);
});

test('entering a folder nested in the tree takes its path one name at a time', () => {
  assert.equal(pathInto('shop', 'blog/src'), '../../shop');
  assert.equal(pathInto('shop/src/x', 'shop/src'), 'x');
  assert.equal(pathInto('', 'a/b'), '../..');
  assert.equal(pathInto('shop/src', 'shop/lib'), '../src');
});

test('a folder of the way down keeps the next folder of the way, and no other folder keeps any', () => {
  assert.deepEqual(keptNames('shop/.claude/worktrees', ''), ['shop']);
  assert.deepEqual(keptNames('shop/.claude/worktrees', 'shop'), ['.claude']);
  assert.deepEqual(keptNames('shop/.claude/worktrees', 'shop/.claude'), ['worktrees']);
  assert.deepEqual(keptNames('shop/.claude/worktrees', 'shop/.claude/worktrees'), []);
  assert.deepEqual(keptNames('shop/src', 'blog'), []);
  assert.deepEqual(keptNames('shopping/x', 'shop'), []);
  assert.deepEqual(keptNames('../blog', ''), []);
  assert.deepEqual(keptNames('..', ''), []);
  assert.deepEqual(keptNames('', ''), []);
  assert.deepEqual(keptNames(null, ''), []);
});

// ---------------------------------------------------------------- entering a folder of the project tree

test('entering a folder read takes what was unfolded and read inside it, and nothing outside it', () => {
  const tree = {
    unfolded: ['blog', 'blog/src', 'shop'],
    folders: { '': read('~/projects', ['blog', 'shop']), blog: read('~/projects/blog', ['src']), 'blog/src': read('~/projects/blog/src'), shop: read('~/projects/shop'), blogger: read('~/projects/blogger') },
  };
  assert.deepEqual(enterTree(tree, 'blog', undefined), {
    unfolded: ['src'],
    folders: { '': tree.folders.blog, src: tree.folders['blog/src'] },
    toggled: {},
    forgot: {},
    scroll: 0,
  });
});

test('entering a folder read keeps the scroll the folder entered was left at, and drops reads on their way', () => {
  const tree: { unfolded: string[]; folders: Record<string, FolderRead> } = { unfolded: ['blog', 'blog/src'], folders: { blog: read('~/projects/blog', ['src']), 'blog/src': { loading: true } } };
  const kept = { unfolded: [], folders: {}, scroll: 80 };
  assert.deepEqual(enterTree(tree, 'blog', kept), { unfolded: ['src'], toggled: {}, folders: { '': tree.folders.blog }, forgot: {}, scroll: 80 });
});

test('entering a folder never read, failed or on its way shows what was kept of it, or nothing', () => {
  const kept = { unfolded: ['old'], folders: { '': read('~/projects/blog', ['old']) }, scroll: 80 };
  for (const blog of [undefined, { error: 'no' }, { loading: true }] as (FolderRead | undefined)[]) {
    const tree: { unfolded: string[]; folders: Record<string, FolderRead> } = { unfolded: ['blog/src'], folders: blog ? { blog } : {} };
    assert.deepEqual(enterTree(tree, 'blog', kept), { ...kept, forgot: {} });
    assert.deepEqual(enterTree(tree, 'blog', undefined), { unfolded: [], toggled: {}, folders: {}, forgot: {}, scroll: 0 });
  }
});

test('entering a folder nested in the tree takes what lies under its whole path', () => {
  const tree = { unfolded: ['blog', 'blog/src', 'blog/src/lib'], folders: { blog: read('~/p/blog', ['src']), 'blog/src': read('~/p/blog/src', ['lib']), 'blog/src/lib': read('~/p/blog/src/lib') } };
  assert.deepEqual(enterTree(tree, 'blog/src', undefined), { unfolded: ['lib'], toggled: {}, folders: { '': tree.folders['blog/src'], lib: tree.folders['blog/src/lib'] }, forgot: {}, scroll: 0 });
});

test('entering a folder shown before keeps what both trees unfolded, and the newer read of each folder', () => {
  const tree = { unfolded: ['blog', 'blog/src'], folders: { blog: read('~/p/blog', ['posts', 'src'], 3), 'blog/src': read('~/p/blog/src', [], 3), 'blog/posts': read('~/p/blog/posts', [], 9) } };
  const kept = { unfolded: ['posts'], folders: { '': read('~/p/blog', ['posts', 'src'], 5), posts: read('~/p/blog/posts', [], 5), old: read('~/p/blog/old', [], 1) }, scroll: 30 };
  assert.deepEqual(enterTree(tree, 'blog', kept), {
    unfolded: ['posts', 'src'],
    toggled: {},
    folders: { '': kept.folders[''], src: tree.folders['blog/src'], posts: tree.folders['blog/posts'], old: kept.folders.old },
    forgot: {},
    scroll: 30,
  });
});

test('entering a folder shown before, a listing takes the place of an error and an error never hides a listing', () => {
  const tree: { unfolded: string[]; folders: Record<string, FolderRead> } = { unfolded: ['blog'], folders: { blog: read('~/p/blog', ['a', 'b'], 1), 'blog/a': read('~/p/blog/a', [], 1), 'blog/b': { error: 'no' } } };
  const kept = { unfolded: [], folders: { a: { error: 'no' }, b: read('~/p/blog/b', [], 0) }, scroll: 0 };
  const into = enterTree(tree, 'blog', kept);
  assert.deepEqual(into.folders.a, tree.folders['blog/a']);
  assert.deepEqual(into.folders.b, kept.folders.b);
});

test('entering a folder shown before drops a kept read still on its way: the tree reads that folder again', () => {
  const tree = { unfolded: ['blog'], folders: { blog: read('~/p/blog', ['posts']) } };
  const kept: { unfolded: string[]; folders: Record<string, FolderRead>; scroll: number } = { unfolded: ['posts'], folders: { posts: { loading: true } }, scroll: 0 };
  const into = enterTree(tree, 'blog', kept);
  assert.equal('posts' in into.folders, false);
  assert.deepEqual(into.unfolded, ['posts']);
});

// ---------------------------------------------------------------- folding in one tree, then moving to another

test('a folder folded in the tree left after the target unfolded it shows folded, entering or going up', () => {
  const shop = { unfolded: ['.claude'], folders: { '': read('~/shop', ['.claude']), '.claude': read('~/shop/.claude', ['worktrees']) }, toggled: { '.claude/worktrees': 9 } };
  const claude = { unfolded: ['worktrees'], folders: { '': read('~/shop/.claude', ['worktrees']) }, toggled: { worktrees: 4 }, scroll: 0 };
  assert.deepEqual(enterTree(shop, '.claude', claude).unfolded, []);
  const child = { unfolded: [], folders: { '': read('~/shop/.claude', ['worktrees']) }, toggled: { worktrees: 9 } };
  const parent = { unfolded: ['.claude', '.claude/worktrees'], folders: {}, toggled: { '.claude/worktrees': 4 }, scroll: 0 };
  assert.deepEqual(climbTree(child, '.claude', parent, 10).unfolded, ['.claude']);
});

test('a folder unfolded later in the target stays unfolded, entering or going up', () => {
  const projects = { unfolded: ['blog'], folders: { blog: read('~/p/blog', ['posts']) }, toggled: { 'blog/posts': 2 } };
  const blog = { unfolded: ['posts'], folders: {}, toggled: { posts: 7 }, scroll: 0 };
  assert.deepEqual(enterTree(projects, 'blog', blog).unfolded, ['posts']);
  const child = { unfolded: [], folders: { '': read('~/p/blog', ['posts']) }, toggled: { posts: 2 } };
  const parent = { unfolded: ['blog', 'blog/posts'], folders: {}, toggled: { 'blog/posts': 7 }, scroll: 0 };
  assert.deepEqual(climbTree(child, 'blog', parent, 10).unfolded, ['blog', 'blog/posts']);
});

test('the later time of each folder is kept, and a folder neither tree timed shows unfolded if either unfolded it', () => {
  const projects = { unfolded: ['blog', 'blog/a'], folders: { blog: read('~/p/blog', ['a', 'b']) }, toggled: { 'blog/b': 3 } };
  const blog = { unfolded: ['b'], folders: {}, toggled: { b: 8 }, scroll: 0 };
  const into = enterTree(projects, 'blog', blog);
  assert.deepEqual(into.unfolded, ['b', 'a']);
  assert.deepEqual(into.toggled, { b: 8 });
});

test('a later time carried in replaces an older kept one, so the next move still knows which fold came last', () => {
  const projects = { unfolded: ['blog', 'blog/a'], folders: { blog: read('~/p/blog', ['a']) }, toggled: { 'blog/a': 6 } };
  const blog = { unfolded: [], folders: {}, toggled: { a: 2 }, scroll: 0 };
  assert.deepEqual(enterTree(projects, 'blog', blog).toggled, { a: 6 });
});

// ---------------------------------------------------------------- what «Volver a mirar» forgot stays forgotten

test('going up drops the parent\'s reads inside the folder it comes from older than the child\'s last «Volver a mirar», and keeps the others', () => {
  const parent = { unfolded: ['blog'], folders: { '': read('~/p', ['blog', 'shop'], 1), blog: read('~/p/blog', ['posts'], 1), 'blog/posts': read('~/p/blog/posts', [], 1), shop: read('~/p/shop', [], 1) }, scroll: 0 };
  const child = { unfolded: [], folders: { '': read('~/p/blog', ['posts'], 6) }, forgot: { '': 5 } };
  const up = climbTree(child, 'blog', parent, 10);
  assert.equal('blog/posts' in up.folders, false);
  assert.deepEqual(up.folders.shop, parent.folders.shop);
  assert.deepEqual(up.folders[''], parent.folders['']);
  assert.deepEqual(up.forgot, { blog: 5 });
});

test('going up drops the child\'s reads older than the parent\'s last «Volver a mirar», and keeps one read in the same ms as it', () => {
  const parent = { unfolded: ['blog'], folders: { '': read('~/p', ['blog'], 5), blog: read('~/p/blog', ['posts', 'src'], 5) }, scroll: 0, forgot: { '': 5 } };
  const child = { unfolded: [], folders: { '': read('~/p/blog', ['posts', 'src'], 5), posts: read('~/p/blog/posts', [], 2), src: read('~/p/blog/src', [], 5) } };
  const up = climbTree(child, 'blog', parent, 10);
  assert.equal('blog/posts' in up.folders, false);
  assert.deepEqual(up.folders['blog/src'], child.folders.src);
});

test('going up twice still drops what a «Volver a mirar» two folders down forgot', () => {
  const home = { unfolded: ['p', 'p/blog', 'p/blog/posts'], folders: { '': read('~', ['p'], 5), p: read('~/p', ['blog'], 5), 'p/blog': read('~/p/blog', ['posts'], 5), 'p/blog/posts': read('~/p/blog/posts', [], 5) }, scroll: 0 };
  const blog = { unfolded: [], folders: { '': read('~/p/blog', ['posts'], 7) }, forgot: { '': 7 } };
  const p = climbTree(blog, 'blog', undefined, 10);
  const up = climbTree(p, 'p', home, 11);
  assert.equal('p/blog/posts' in up.folders, false);
  assert.deepEqual(up.folders['p/blog'], blog.folders['']);
  assert.deepEqual(up.forgot, { 'p/blog': 7 });
});

test('entering drops the reads of either tree older than the other\'s «Volver a mirar», moving the times inside and above the folder entered and keeping the later of each', () => {
  const projects = { unfolded: ['blog', 'blog/src'], folders: { blog: read('~/p/blog', ['posts', 'src'], 6), 'blog/src': read('~/p/blog/src', [], 6) }, forgot: { '': 5, 'blog/posts': 8, shop: 9 } };
  const blog = { unfolded: [], folders: { posts: read('~/p/blog/posts', [], 1), old: read('~/p/blog/old', [], 4) }, scroll: 0, forgot: { '': 3 } };
  const into = enterTree(projects, 'blog', blog);
  assert.deepEqual(Object.keys(into.folders).sort(), ['', 'src']);
  assert.deepEqual(into.forgot, { '': 5, posts: 8 });
  const reread = { unfolded: [], folders: { '': read('~/p/blog', ['posts', 'src'], 7) }, scroll: 0, forgot: { '': 7 } };
  const later = enterTree(projects, 'blog', reread);
  assert.deepEqual(later.folders, reread.folders);
  assert.deepEqual(later.forgot, { '': 7, posts: 8 });
});

test('entering a folder the tree above has no listing of drops what was kept of it older than that tree\'s «Volver a mirar»', () => {
  const projects = { unfolded: [], folders: {}, forgot: { '': 5 } };
  const blog = { unfolded: ['posts'], folders: { '': read('~/p/blog', ['posts'], 3), posts: read('~/p/blog/posts', [], 6) }, scroll: 20 };
  const into = enterTree(projects, 'blog', blog);
  assert.deepEqual(into.folders, { posts: blog.folders.posts });
  assert.deepEqual(into.unfolded, ['posts']);
  assert.deepEqual(into.forgot, { '': 5 });
  assert.equal(into.scroll, 20);
});

test('a «Volver a mirar» forgets the older read of the folder it read again too, and of times landing on one path the later stays', () => {
  const parent = { unfolded: ['blog'], folders: { blog: read('~/p/blog', [], 6) }, scroll: 0 };
  const up = climbTree({ unfolded: [], folders: {}, forgot: { '': 7 } }, 'blog', parent, 10);
  assert.equal('blog' in up.folders, false);
  const projects = { unfolded: [], folders: { 'blog/src': read('~/p/blog/src', [], 10) }, forgot: { '': 5, blog: 9, 'blog/src': 3 } };
  assert.deepEqual(enterTree(projects, 'blog/src', undefined).forgot, { '': 9 });
});
