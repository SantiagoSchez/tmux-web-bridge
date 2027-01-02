import assert from 'node:assert/strict';
import { execFileSync, execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import type { PaneInfo, PaneState, SessionInfo } from '../../shared/types.js';
import { fakeSsh, stuckSsh } from './fixtures/fake-ssh.js';
import { folderRepo, GitScanner, gitScript, parseGit, remoteRepo } from './git.js';

const sh = (script: string, home: string) =>
  new Promise<string>((resolve, reject) =>
    execFile('/bin/sh', ['-c', script], { env: { PATH: process.env.PATH, HOME: home } }, (err, out) => (err ? reject(err) : resolve(out))),
  );

test('a folder in a linked worktree gives the worktree; in the repo, its branch; outside, nothing', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  try {
    const repo = join(home, 'repo');
    mkdirSync(join(repo, 'sub'), { recursive: true });
    const git = (...args: string[]) =>
      execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { env: { PATH: process.env.PATH, HOME: home }, stdio: 'pipe' });
    git('init', '-q', '-b', 'main');
    git('commit', '-q', '--allow-empty', '-m', 'x');
    git('worktree', 'add', '-q', '-b', 'feature', join(home, "wt con 'comilla"));
    mkdirSync(join(home, 'suelta'));
    const detached = join(home, 'det');
    git('worktree', 'add', '-q', '--detach', detached);
    const paths = [repo, join(repo, 'sub'), join(home, "wt con 'comilla"), join(home, 'suelta'), join(home, 'no-existe')];
    const { home: h, git: found } = parseGit(await sh(gitScript(paths), home));
    assert.equal(h, home);
    assert.deepEqual(found.get(repo), { branch: 'main' });
    assert.deepEqual(found.get(join(repo, 'sub')), { branch: 'main' });
    assert.deepEqual(found.get(join(home, "wt con 'comilla")), { worktree: "wt con 'comilla", branch: 'feature' });
    assert.equal(found.get(join(home, 'suelta')), null);
    assert.equal(found.get(join(home, 'no-existe')), null);
    // A worktree is shown by its name even with no branch checked out, and then has none.
    assert.deepEqual(parseGit(await sh(gitScript([detached]), home)).git.get(detached), { worktree: 'det' });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a repository with a harness configuration gives its active changes, read once per top folder; one without gives none', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  try {
    const env = { PATH: process.env.PATH, HOME: home };
    const repo = (name: string) => {
      const dir = join(home, name);
      mkdirSync(dir, { recursive: true });
      execFileSync('git', ['-C', dir, 'init', '-q', '-b', 'main'], { env, stdio: 'pipe' });
      return dir;
    };
    const put = (path: string, text: string) => {
      mkdirSync(join(path, '..'), { recursive: true });
      writeFileSync(path, text);
    };
    const review = { version: 1, pr: 74, budget: { maxRounds: 3, extensions: [], resets: [] }, rounds: [{ n: 1, counted: true }, { n: 2, counted: true }], findings: [{ severity: 'REQUIRED', state: 'open' }] };

    // A ka.json repository: a change halfway with its review, one with only a proposal, the archive.
    const shop = repo('shop');
    put(join(shop, '.claude/ka.json'), '{}');
    const tasks = ['## 1. A', ...Array(5).fill('- [x] done'), '  - [X] nested done', '- [x] last', ...Array(16).fill('- [ ] to do'), 'not - [x] a task'].join('\n');
    put(join(shop, 'openspec/changes/show-progress/tasks.md'), tasks);
    put(join(shop, 'openspec/changes/show-progress/proposal.md'), '# P');
    put(join(shop, 'openspec/changes/show-progress/review.json'), JSON.stringify(review, null, 2));
    put(join(shop, 'openspec/changes/add-export/proposal.md'), '# P');
    put(join(shop, 'openspec/changes/archive/2026-01-01-old/tasks.md'), '- [ ] old');
    mkdirSync(join(shop, 'src'));

    // A review registry too big to read (and a % in the repository's name).
    const full = repo('full 100%');
    put(join(full, '.claude/ka.json'), '{}');
    put(join(full, 'openspec/changes/fix-login/tasks.md'), '- [x] a\n- [ ] b\n');
    put(join(full, 'openspec/changes/fix-login/review.json'), JSON.stringify({ ...review, padding: 'x'.repeat(300_000) }));
    // A tasks.md with no checkbox gives no progress.
    put(join(full, 'openspec/changes/plan-only/tasks.md'), '# Tasks\n\nTo be written.\n');

    // Changes without a harness configuration.
    const bare = repo('bare');
    put(join(bare, 'openspec/changes/add-export/tasks.md'), '- [ ] a\n');

    // Changes under koalarnes.json, the configuration's old name, which is not read.
    const old = repo('old');
    put(join(old, '.claude/koalarnes.json'), '{}');
    put(join(old, 'openspec/changes/add-export/tasks.md'), '- [ ] a\n');

    const out = await sh(gitScript([shop, join(shop, 'src'), full, bare, old]), home);
    // The shop's changes come once, though two of its folders were asked for.
    assert.equal(out.split('\n').filter((l) => l.startsWith('S\t') && l.includes('show-progress')).length, 1);
    const { changes } = parseGit(out);
    const shopChanges = [
      { name: 'add-export', path: join(shop, 'openspec/changes/add-export'), proposal: true },
      {
        name: 'show-progress',
        path: join(shop, 'openspec/changes/show-progress'),
        tasks: { done: 7, total: 23 },
        proposal: true,
        review: { pr: 74, round: { n: 2, of: 3 }, blockers: 1 },
      },
    ];
    assert.deepEqual(changes.get(shop), shopChanges);
    assert.deepEqual(changes.get(join(shop, 'src')), shopChanges);
    assert.deepEqual(changes.get(full), [
      { name: 'fix-login', path: join(full, 'openspec/changes/fix-login'), tasks: { done: 1, total: 2 }, proposal: false },
      { name: 'plan-only', path: join(full, 'openspec/changes/plan-only'), proposal: false },
    ]);
    assert.equal(changes.get(bare), undefined);
    assert.equal(changes.get(old), undefined);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a script asked for no changes reads nothing under openspec/, while the default still finds them', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  try {
    const env = { PATH: process.env.PATH, HOME: home };
    const shop = join(home, 'shop');
    mkdirSync(join(shop, '.claude'), { recursive: true });
    mkdirSync(join(shop, 'openspec/changes/show-progress'), { recursive: true });
    execFileSync('git', ['-C', shop, 'init', '-q', '-b', 'main'], { env, stdio: 'pipe' });
    writeFileSync(join(shop, '.claude/ka.json'), '{}');
    writeFileSync(join(shop, 'openspec/changes/show-progress/proposal.md'), '# P');

    const on = await sh(gitScript([shop]), home);
    assert.deepEqual(parseGit(on).changes.get(shop)?.map((c) => c.name), ['show-progress']);

    const off = await sh(gitScript([shop], { changes: false }), home);
    assert.ok(!off.split('\n').some((l) => l.startsWith('S\t')), 'no change line is printed');
    const found = parseGit(off);
    assert.equal(found.changes.get(shop), undefined);
    assert.deepEqual(found.git.get(shop), { branch: 'main' }, 'the branch is still read');
    assert.ok(!gitScript([shop], { changes: false }).includes('openspec'), 'the script does not even name the folder');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a change name that would break the lines is skipped, and the caps on changes and registries hold', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  try {
    const env = { PATH: process.env.PATH, HOME: home };
    const dir = join(home, 'shop');
    mkdirSync(join(dir, '.claude'), { recursive: true });
    execFileSync('git', ['-C', dir, 'init', '-q', '-b', 'main'], { env, stdio: 'pipe' });
    writeFileSync(join(dir, '.claude/ka.json'), '{}');
    const change = (name: string, files: Record<string, string>) => {
      mkdirSync(join(dir, 'openspec/changes', name), { recursive: true });
      for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, 'openspec/changes', name, file), text);
    };
    const review = JSON.stringify({ version: 1, pr: 74, budget: { maxRounds: 3, extensions: [], resets: [] }, rounds: [], findings: [] });
    // A line break in a name would print a forged H line: the machine's home must not change.
    // The name sorts first, so the cap on changes does not hide it.
    change('a\nH\tforged', { 'proposal.md': '# P' });
    change('bad-json', { 'tasks.md': '- [x] a\n- [ ] b\n', 'review.json': '{"version": 1, "pr": 74,' });
    change('big-review', { 'review.json': JSON.stringify({ ...JSON.parse(review), padding: 'x'.repeat(100_000) }) });
    for (let i = 1; i <= 19; i++) change(`c${String(i).padStart(2, '0')}`, { 'proposal.md': '# P' });

    const { home: h, changes } = parseGit(await sh(gitScript([dir]), home));
    assert.equal(h, home);
    const names = (changes.get(dir) ?? []).map((c) => c.name);
    assert.equal(names.length, 20, 'at most 20 changes of a repository');
    assert.ok(!names.includes('c19'), 'the first 20 in name order');
    assert.ok(!names.some((n) => n.includes('\n') || n.includes('\t')));
    const byName = new Map((changes.get(dir) ?? []).map((c) => [c.name, c]));
    assert.deepEqual(byName.get('bad-json'), { name: 'bad-json', path: join(dir, 'openspec/changes/bad-json'), tasks: { done: 1, total: 2 }, proposal: false });
    assert.equal(byName.get('big-review')?.review, undefined, 'a registry over 64 KB is not read');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

const pane = (id: string, state: PaneState | null): PaneInfo => ({
  id,
  index: 0,
  active: true,
  command: 'claude',
  agent: 'claude',
  path: '/srv/a',
  title: '',
  icon: '',
  state,
  width: 80,
  height: 24,
  left: 0,
  top: 0,
  dead: false,
  inMode: false,
});
const tree = (...panes: PaneInfo[]): SessionInfo[] => [
  {
    id: '$1',
    name: 'demo',
    created: 0,
    num: 1,
    icon: '',
    attached: 0,
    windows: [{ id: '@1', index: 1, name: 'w', active: true, icon: '', state: null, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes }],
  },
];
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a pane changing state reads the folders again before the 15 s, also when seen during a reading', async () => {
  const pending: ((out: string) => void)[] = [];
  const scanner = new GitScanner({ shell: () => new Promise<string>((resolve) => pending.push(resolve)) }, () => {});
  const finish = async () => {
    const resolve = pending.shift();
    assert.ok(resolve, 'a reading is running');
    resolve('N\t/srv/a\n');
    await settle();
  };

  scanner.apply(tree(pane('%1', 'busy'))); // a new folder: read
  assert.equal(pending.length, 1);
  await finish();
  scanner.apply(tree(pane('%1', 'busy'))); // the same panes and states: not again
  assert.equal(pending.length, 0);
  scanner.apply(tree(pane('%1', 'busy'), pane('%2', 'idle'))); // a pane seen for the first time is no change
  assert.equal(pending.length, 0);

  scanner.apply(tree(pane('%1', 'done'), pane('%2', 'idle'))); // a pane changed state: read again
  assert.equal(pending.length, 1);

  scanner.apply(tree(pane('%1', 'busy'), pane('%2', 'idle'))); // another change, during that reading
  assert.equal(pending.length, 1, 'never two readings at once');
  await finish();
  scanner.apply(tree(pane('%1', 'busy'), pane('%2', 'idle')));
  assert.equal(pending.length, 1, 'the change seen during the reading reads once it ends');
  await finish();
  scanner.apply(tree(pane('%1', 'busy'), pane('%2', 'idle')));
  assert.equal(pending.length, 0);
});

const SHOP_CHANGES = 'H\t/home/u\nG\t/srv/a\t/srv/a\t/srv/a/.git\tmain\nS\t/srv/a\tshow-progress\t7\t16\ttp\n';

/** A scanner whose readings wait for the test to finish them, and the scripts they ran. */
function heldScanner() {
  const pending: ((out: string) => void)[] = [];
  const scripts: string[] = [];
  let changed = 0;
  const scanner = new GitScanner(
    {
      shell: (script: string) => {
        scripts.push(script);
        return new Promise<string>((resolve) => pending.push(resolve));
      },
    },
    () => changed++,
  );
  const finish = async (out: string) => {
    const resolve = pending.shift();
    assert.ok(resolve, 'a reading is running');
    resolve(out);
    await settle();
  };
  return { scanner, pending, scripts, finish, changes: () => changed };
}

/** A repository with one commit. */
function repository(dir: string, home: string): (...args: string[]) => void {
  const git = (...args: string[]) =>
    void execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'protocol.file.allow=always', ...args], { env: { PATH: process.env.PATH, HOME: home }, stdio: 'pipe' });
  mkdirSync(dir, { recursive: true });
  git('init', '-q', '-b', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'x');
  return git;
}

test("a folder in a linked worktree gives its top folder and repository; one in a repository's own checkout, null; one outside, nothing", async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  try {
    // Under a folder called «worktrees», which alone makes no linked worktree.
    const repo = join(home, 'worktrees', 'shop');
    const git = repository(repo, home);
    const lib = join(home, 'lib');
    repository(lib, home)('checkout', '-q', '--detach');
    const linked = join(home, 'pagos');
    git('worktree', 'add', '-q', '-b', 'pagos', linked);
    mkdirSync(join(linked, 'server'));
    // Its git dir is <repository>/worktrees/pagos/modules/vendor/lib.
    git('-C', linked, 'submodule', 'add', '-q', lib, 'vendor/lib');
    mkdirSync(join(home, 'suelta'));
    const paths = [linked, join(linked, 'server'), join(linked, 'vendor/lib'), repo, lib, join(home, 'suelta'), join(home, 'no-existe')];
    const { worktrees, gitDirs } = parseGit(await sh(gitScript(paths), home));
    const pagos = { folder: linked, repo: join(repo, '.git') };
    assert.deepEqual([...worktrees], [[linked, pagos], [join(linked, 'server'), pagos], [join(linked, 'vendor/lib'), null], [repo, null], [lib, null]]);
    const shared = [linked, join(linked, 'server'), repo].map((path) => [path, join(repo, '.git')]);
    assert.deepEqual([...gitDirs].filter(([path]) => !path.endsWith('vendor/lib')), [...shared, [lib, join(lib, '.git')]], 'every worktree of a repository shares its git dir');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('each pane takes the worktree of its folder: null in a repository outside one, nothing outside a repository', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  try {
    const repo = join(home, 'shop');
    const linked = join(home, 'pagos');
    repository(repo, home)('worktree', 'add', '-q', '-b', 'pagos', linked);
    let changed = 0;
    const scanner = new GitScanner({ shell: (script) => sh(script, home) }, () => changed++);
    const panes = () => tree(...[linked, repo, home].map((path, i) => ({ ...pane(`%${i}`, 'busy'), path })));
    scanner.apply(panes());
    while (!changed) await sleep(10);
    const shown = panes();
    scanner.apply(shown);
    const [inWorktree, inCheckout, outside] = shown[0].windows[0].panes;
    assert.deepEqual(inWorktree!.worktreeAt, { folder: linked, repo: join(repo, '.git') });
    assert.equal(inCheckout!.worktreeAt, null);
    assert.ok(!('worktreeAt' in outside!));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a scan that fails says nothing of the worktrees', async () => {
  const scanner = new GitScanner({ shell: () => Promise.reject(new Error('timed out')) }, () => {});
  scanner.apply(tree(pane('%1', 'busy')));
  await settle();
  const shown = tree(pane('%1', 'busy'));
  scanner.apply(shown);
  assert.ok(!('worktreeAt' in shown[0].windows[0].panes[0]));
});

test('a linked worktree moved to another folder of the same name sends the tree out again', async () => {
  const { scanner, finish, changes } = heldScanner();
  const read = (top: string) => `H\t/home/u\nG\t/srv/a\t${top}\t/srv/repo/.git/worktrees/a\tmain\n`;
  let state: PaneState = 'busy';
  const panes = () => tree(pane('%1', state));

  scanner.apply(panes());
  await finish(read('/srv/one/a'));
  state = 'done';
  scanner.apply(panes());
  await finish(read('/srv/two/a'));

  assert.equal(changes(), 2);
  const shown = panes();
  scanner.apply(shown);
  assert.deepEqual(shown[0].windows[0].panes[0].worktreeAt, { folder: '/srv/two/a', repo: '/srv/repo/.git' });
});

test('a switch of branch inside a linked worktree sends the tree out again', async () => {
  const { scanner, finish, changes } = heldScanner();
  const read = (branch: string) => `H\t/home/u\nG\t/srv/a\t/srv/a\t/srv/repo/.git/worktrees/a\t${branch}\n`;
  let state: PaneState = 'busy';
  const panes = () => tree(pane('%1', state));

  scanner.apply(panes());
  await finish(read('feature/1-one'));
  assert.equal(changes(), 1);

  state = 'done';
  scanner.apply(panes());
  await finish(read('feature/2-two'));
  assert.equal(changes(), 2);
  const shown = panes();
  scanner.apply(shown);
  assert.deepEqual(shown[0].windows[0].panes[0].git, { worktree: 'a', branch: 'feature/2-two' });
});

test('turning the changes off drops them from the panes at once and reads none; turning them on reads again without waiting', async () => {
  const { scanner, pending, scripts, finish, changes } = heldScanner();
  let state: PaneState = 'busy';
  const panes = () => tree(pane('%1', state));

  scanner.apply(panes());
  await finish(SHOP_CHANGES);
  assert.equal(changes(), 1);
  let shown = panes();
  scanner.apply(shown);
  assert.equal(shown[0].windows[0].panes[0].changes?.[0].name, 'show-progress');

  scanner.changesOn = false;
  assert.equal(changes(), 2, 'the tree goes out at once, without the changes');
  shown = panes();
  scanner.apply(shown);
  assert.equal(shown[0].windows[0].panes[0].changes, undefined);
  assert.equal(shown[0].windows[0].panes[0].git?.branch, 'main', 'the branch stays');
  assert.equal(pending.length, 0);

  scanner.changesOn = false;
  assert.equal(changes(), 2, 'off again says nothing');

  // A state change reads again, and the script leaves the changes out.
  state = 'done';
  scanner.apply(panes());
  assert.equal(pending.length, 1);
  assert.ok(scripts[1].includes("printf 'G"), 'it still reads the branch');
  assert.ok(!scripts[1].includes('openspec'), 'it reads nothing of OpenSpec');
  // Even a machine that answers with changes anyway leaves none on the panes.
  await finish(SHOP_CHANGES);
  shown = panes();
  scanner.apply(shown);
  assert.equal(shown[0].windows[0].panes[0].changes, undefined);

  // On again: the next apply reads at once, with the changes in the script, well before RESCAN_MS.
  scanner.changesOn = true;
  assert.equal(pending.length, 0, 'it reads at the next apply');
  scanner.apply(panes());
  assert.equal(pending.length, 1);
  assert.ok(scripts[2].includes('openspec'));
  await finish(SHOP_CHANGES);
  shown = panes();
  scanner.apply(shown);
  assert.equal(shown[0].windows[0].panes[0].changes?.[0].name, 'show-progress');
});

test('a reading in flight when the changes were turned off does not bring them back', async () => {
  const { scanner, finish, changes } = heldScanner();
  scanner.apply(tree(pane('%1', 'busy')));
  scanner.changesOn = false;
  await finish(SHOP_CHANGES);
  const shown = tree(pane('%1', 'busy'));
  scanner.apply(shown);
  assert.equal(shown[0].windows[0].panes[0].changes, undefined);
  assert.equal(shown[0].windows[0].panes[0].git?.branch, 'main', 'what else it read is kept');
  assert.equal(changes(), 2, 'the tree went out when it was turned off, and again with the branches the reading found');

  // The reverse: turned on during a reading that ran without them, it reads again when that ends.
  const held = heldScanner();
  held.scanner.changesOn = false;
  held.scanner.apply(tree(pane('%1', 'busy')));
  held.scanner.changesOn = true;
  await held.finish('H\t/home/u\nG\t/srv/a\t/srv/a\t/srv/a/.git\tmain\n');
  held.scanner.apply(tree(pane('%1', 'busy')));
  assert.equal(held.pending.length, 1, 'the reading that ran without them is not enough');
});

test('a remote names its repository the same over ssh and https, without the credentials it holds', () => {
  const cases: [string, string | undefined][] = [
    ['git@github.com:acme/shop.git', 'github.com/acme/shop'],
    ['ssh://git@GitHub.com:22/acme/shop', 'github.com/acme/shop'],
    ['https://github.com/acme/shop.git', 'github.com/acme/shop'],
    ['https://x-access-token:ghp_secret@github.com/acme/shop/', 'github.com/acme/shop'],
    ['https://user:p@ss@bitbucket.org/acme/shop.git', 'bitbucket.org/acme/shop'],
    ['git://git.example.com/shop.git', 'git.example.com/shop'],
    ['git@gitlab.com:acme/web/shop.git', 'gitlab.com/acme/web/shop'],
    ['nas:/srv/git/shop.git', 'nas/srv/git/shop'],
    // Another folder of the machine is no remote repository.
    ['/srv/git/shop.git', undefined],
    ['../shop', undefined],
    ['file:///srv/git/shop.git', undefined],
    ['./a:b', undefined],
    ['https://github.com/', undefined],
    ['', undefined],
    // Nothing of a password reaches the name: neither one that breaks the address, nor one in its query.
    ['https://user:pa/ss@github.com/acme/shop', undefined],
    ['https://github.com/acme/shop.git?token=secret', 'github.com/acme/shop'],
  ];
  assert.deepEqual(cases.map(([url]) => remoteRepo(url)), cases.map(([, repo]) => repo));
});

test('an ssh remote whose host the SSH configuration names as a public site belongs to it, and a site has one name', () => {
  const cases: [string, string, string | undefined][] = [
    ['git@work:acme/shop.git', 'github.com', 'github.com/acme/shop'],
    ['ssh://git@work:22/acme/shop', 'GitHub.com', 'github.com/acme/shop'],
    ['git@work:acme/shop', 'ssh.github.com', 'github.com/acme/shop'],
    ['ssh://git@ssh.github.com:443/acme/shop.git', '', 'github.com/acme/shop'],
    ['ssh://git@altssh.gitlab.com:443/acme/shop', '', 'gitlab.com/acme/shop'],
    ['git@altssh.bitbucket.org:acme/shop', '', 'bitbucket.org/acme/shop'],
    // A server of the owner's stays as written: its address may change from one machine to another.
    ['git@nas:acme/shop', '192.0.2.7', 'nas/acme/shop'],
    ['git@nas:acme/shop', 'nas.example.com', 'nas/acme/shop'],
    ['git@work:acme/shop', '', 'work/acme/shop'],
    // The path keeps the case it was cloned with.
    ['git@github.com:Acme/Shop.GIT', '', 'github.com/Acme/Shop'],
    ['git@constructor:acme/shop', '', 'constructor/acme/shop'],
  ];
  assert.deepEqual(cases.map(([url, name]) => remoteRepo(url, name)), cases.map(([, , repo]) => repo));
});

const SSH_CONFIG = 'Host work play\n  HostName github.com\nHost other\n  HostName git.example.com\nHost port\n  HostName ssh.github.com\n  Port 443\n';

/** A home with one repository per remote (none for ''), each with a branch of its own, and an ssh of its own on the PATH. */
function remotes(urls: string[], config = SSH_CONFIG) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  const env = { PATH: process.env.PATH, HOME: home };
  const git = (dir: string, ...args: string[]) => execFileSync('git', ['-C', dir, ...args], { env, stdio: 'pipe' });
  const dirs = urls.map((url, i) => {
    const dir = join(home, `r${i}`);
    mkdirSync(dir);
    git(dir, 'init', '-q', '-b', `b${i}`);
    if (url) git(dir, 'config', 'remote.origin.url', url);
    return dir;
  });
  const ssh = fakeSsh(home, config);
  return { home, dirs, ssh, git, path: `${ssh.bin}:${process.env.PATH}` };
}

/** A machine that runs its scripts with that shell and PATH, and stops them at their limit as TmuxExec does. */
const machine = (home: string, path: string, shell: string[] = ['/bin/sh']) => ({
  shell: (script: string, timeoutMs = 10_000) =>
    new Promise<string>((resolve, reject) =>
      execFile(shell[0]!, [...shell.slice(1), '-c', script], { env: { PATH: path, HOME: home }, timeout: timeoutMs }, (err, out) => (err ? reject(err) : resolve(out))),
    ),
});

/** A scanner over those folders, one pane in each, and the panes once `ready` holds or time runs out. */
function scanning(exec: ReturnType<typeof machine>, dirs: string[]) {
  const scanner = new GitScanner(exec, () => {});
  let state: PaneState = 'busy';
  const read = async (ready: (panes: PaneInfo[]) => boolean): Promise<PaneInfo[]> => {
    for (const end = Date.now() + 12_000; ; await sleep(20)) {
      const shown = tree(...dirs.map((path, i) => ({ ...pane(`%${i}`, state), path })));
      scanner.apply(shown);
      const panes = shown[0]!.windows[0]!.panes;
      if (ready(panes) || Date.now() > end) return panes;
    }
  };
  /** The panes change state, so the next read scans again. */
  const change = () => (state = state === 'busy' ? 'done' : 'busy');
  return { read, change };
}

const branches = (panes: PaneInfo[]) => panes.map((p) => p.git?.branch);
const projects = (panes: PaneInfo[]) => panes.map((p) => p.repo);

// The shells a machine's /bin/sh may be, those this one has.
const SHELLS = [['/bin/sh'], ['dash'], ['bash', '--posix'], ['zsh', '--emulate', 'sh']].filter(
  ([name]) => name!.startsWith('/') || (process.env.PATH ?? '').split(':').some((dir) => existsSync(join(dir, name!))),
);

test('the hub asks ssh once for each name of an SSH configuration, never for a known site nor https', async () => {
  const urls = [
    'git@work:Acme/Shop.git',
    'ssh://git@work:22/acme/shop',
    'git+ssh://play/acme/shop',
    'git@port:acme/shop',
    'git@other:acme/shop',
    'git@github.com:acme/shop',
    'ssh://git@gitlab.com/acme/shop',
    'git@bitbucket.org:acme/shop',
    'ssh://git@ssh.github.com:443/acme/shop',
    'git@ALTSSH.gitlab.com:acme/shop',
    'ssh://git@altssh.bitbucket.org/acme/shop',
    'https://work/acme/shop',
    'git://work/acme/shop',
  ];
  const expected = [
    'github.com/Acme/Shop',
    'github.com/acme/shop',
    'github.com/acme/shop',
    'github.com/acme/shop',
    'other/acme/shop',
    'github.com/acme/shop',
    'gitlab.com/acme/shop',
    'bitbucket.org/acme/shop',
    'github.com/acme/shop',
    'gitlab.com/acme/shop',
    'bitbucket.org/acme/shop',
    'work/acme/shop',
    'work/acme/shop',
  ];
  for (const shell of SHELLS) {
    const { home, dirs, ssh, path } = remotes(urls);
    try {
      const exec = machine(home, path, shell);
      const panes = await scanning(exec, dirs).read((all) => all.every((p) => p.repo));
      assert.deepEqual(projects(panes), expected, shell.join(' '));
      assert.deepEqual(ssh.calls().sort(), ['-G -- other', '-G -- play', '-G -- port', '-G -- work'], shell.join(' '));
      // The read of one folder says the same.
      assert.equal(await folderRepo(exec, { folder: '~/r0' }), 'github.com/Acme/Shop', shell.join(' '));
      assert.equal(await folderRepo(exec, { folder: '~/r4' }), 'other/acme/shop', shell.join(' '));
      assert.equal(ssh.calls().length, 4, 'what the scan learnt serves the read of one folder');
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
});

test('a host that could be read as an option or as shell syntax is never given to ssh', async () => {
  const { home, dirs, ssh, path } = remotes(['git@-oProxyCommand=x:acme/shop', '-F/dev/null:acme/shop', 'ssh://-v/acme/shop', 'git@a;b:acme/shop', '$(id):acme/shop', "git@a'b:acme/shop", '/srv/git/a:b']);
  try {
    const exec = machine(home, path);
    for (let i = 0; i < dirs.length; i++) await folderRepo(exec, { folder: `~/r${i}` });
    assert.deepEqual(ssh.calls(), []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('with no ssh, or one that fails, the name stays as written', async () => {
  const { home, ssh, path } = remotes(['git@work:acme/shop']);
  try {
    // A PATH with git alone.
    const only = join(home, 'only');
    mkdirSync(only);
    symlinkSync(execFileSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim(), join(only, 'git'));
    assert.equal(await folderRepo(machine(home, only), { folder: '~/r0' }), 'work/acme/shop');
    writeFileSync(join(ssh.bin, 'ssh'), '#!/bin/sh\necho broken >&2\nexit 255\n');
    assert.equal(await folderRepo(machine(home, path), { folder: '~/r0' }), 'work/acme/shop');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a name whose SSH configuration takes too long stays as written and costs the scan nothing else, then and afterwards', async () => {
  const { home, dirs, ssh, git, path } = remotes(['git@github.com:acme/shop', 'git@work:acme/shop', 'git@slow:acme/api', ''], '');
  const stuck = stuckSsh(home, 'slow');
  writeFileSync(join(home, 'ssh_config'), SSH_CONFIG + stuck.config);
  try {
    const scanner = scanning(machine(home, path), dirs);
    const started = Date.now();
    const first = await scanner.read((all) => all[0]!.git !== undefined);
    assert.deepEqual(branches(first), ['b0', 'b1', 'b2', 'b3']);
    assert.deepEqual(projects(first), ['github.com/acme/shop', 'github.com/acme/shop', 'slow/acme/api', undefined]);
    assert.ok(Date.now() - started < 8000, 'the scan does not wait for the slow command to end');
    assert.deepEqual(ssh.calls().sort(), ['-G -- slow', '-G -- work']);

    git(dirs[3]!, 'symbolic-ref', 'HEAD', 'refs/heads/next');
    scanner.change();
    const again = Date.now();
    const second = await scanner.read((all) => all[3]!.git?.branch === 'next');
    assert.deepEqual([branches(second), projects(second)], [['b0', 'b1', 'b2', 'next'], projects(first)]);
    assert.ok(Date.now() - again < 2000, 'the next scan does not wait for that name');
    assert.deepEqual(ssh.calls().sort(), ['-G -- slow', '-G -- work']);
  } finally {
    stuck.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

// A HostName with a token ssh does not know makes `ssh -G` fail for that host alone.
const BROKEN_SSH = `${SSH_CONFIG}Host broken\n  HostName %z\n`;

test('each name is asked once, also when ssh failed for it and when two reads want it at the same time', async () => {
  const { home, dirs, ssh, git, path } = remotes(['git@work:acme/shop', 'git@broken:acme/shop', 'git@work:acme/api'], BROKEN_SSH);
  try {
    const exec = machine(home, path);
    assert.deepEqual(await Promise.all([folderRepo(exec, { folder: '~/r0' }), folderRepo(exec, { folder: '~/r2' })]), ['github.com/acme/shop', 'github.com/acme/api']);
    assert.deepEqual(ssh.calls(), ['-G -- work']);

    const scanner = scanning(exec, dirs);
    const first = await scanner.read((all) => all.every((p) => p.repo));
    assert.deepEqual(projects(first), ['github.com/acme/shop', 'broken/acme/shop', 'github.com/acme/api']);
    git(dirs[0]!, 'symbolic-ref', 'HEAD', 'refs/heads/next');
    scanner.change();
    const second = await scanner.read((all) => all[0]!.git?.branch === 'next');
    assert.deepEqual([branches(second)[0], projects(second)], ['next', projects(first)]);
    assert.equal(await folderRepo(exec, { folder: '~/r1' }), 'broken/acme/shop');
    assert.deepEqual(ssh.calls(), ['-G -- work', '-G -- broken']);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a name is asked again once its answer is an hour old', async (t) => {
  const { home, ssh, path } = remotes(['git@work:acme/shop']);
  let now = Date.parse('2026-12-06T10:00:00Z');
  t.mock.method(Date, 'now', () => now);
  try {
    const exec = machine(home, path);
    const read = () => folderRepo(exec, { folder: '~/r0' });
    assert.equal(await read(), 'github.com/acme/shop');
    now += 59 * 60_000;
    writeFileSync(join(home, 'ssh_config'), 'Host work\n  HostName gitlab.com\n');
    assert.equal(await read(), 'github.com/acme/shop');
    now += 2 * 60_000;
    assert.equal(await read(), 'gitlab.com/acme/shop');
    assert.deepEqual(ssh.calls(), ['-G -- work', '-G -- work']);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('the scan and the read of one folder name the repository of its origin remote, a worktree and a detached one included', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  try {
    const env = { PATH: process.env.PATH, HOME: home };
    const make = (name: string, remote?: string) => {
      const dir = join(home, name);
      mkdirSync(dir);
      const git = (...args: string[]) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { env, stdio: 'pipe' });
      git('init', '-q', '-b', 'main');
      git('commit', '-q', '--allow-empty', '-m', 'x');
      if (remote) git('remote', 'add', 'origin', remote);
      return { dir, git };
    };
    const shop = make('shop', 'https://user:secret@github.com/acme/shop.git');
    const api = make("it's api", 'git@github.com:acme/api.git');
    const lone = make('lone');
    const detached = join(home, 'det');
    shop.git('worktree', 'add', '-q', '--detach', detached);
    const read = parseGit(await sh(gitScript([shop.dir, api.dir, lone.dir, detached], { changes: false }), home));
    assert.deepEqual([...read.remotes], [[shop.dir, 'https://user:secret@github.com/acme/shop.git'], [api.dir, 'git@github.com:acme/api.git'], [detached, 'https://user:secret@github.com/acme/shop.git']]);
    const panes = await scanning(machine(home, process.env.PATH!), [shop.dir, api.dir, lone.dir, detached]).read((all) => all[0]!.git !== undefined);
    assert.deepEqual(projects(panes), ['github.com/acme/shop', 'github.com/acme/api', undefined, 'github.com/acme/shop']);

    const exec = { shell: (script: string) => sh(script, home) };
    assert.equal(await folderRepo(exec, { folder: '~/shop' }), 'github.com/acme/shop');
    assert.equal(await folderRepo(exec, { folder: '~', sub: "it's api" }), 'github.com/acme/api');
    assert.equal(await folderRepo(exec, { folder: '~/lone' }), undefined);
    assert.equal(await folderRepo(exec, { folder: '~/gone' }), undefined);
    assert.equal(await folderRepo(exec, { temp: true }), undefined);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('the panes take the repository of their folder, and lose it when it has none any more', async () => {
  const { scanner, finish, changes } = heldScanner();
  let state: PaneState = 'busy';
  const panes = () => tree(pane('%1', state));
  scanner.apply(panes());
  await finish('H\t/home/u\nG\t/srv/a\t/srv/a\t/srv/a/.git\tmain\nR\t/srv/a\tgit@github.com:acme/shop.git\n');
  const shown = panes();
  scanner.apply(shown);
  assert.equal(shown[0].windows[0].panes[0].repo, 'github.com/acme/shop');

  // The remote alone changes: the tree goes out again.
  state = 'done';
  scanner.apply(panes());
  await finish('H\t/home/u\nG\t/srv/a\t/srv/a\t/srv/a/.git\tmain\n');
  assert.equal(changes(), 2);
  scanner.apply(shown);
  assert.equal(shown[0].windows[0].panes[0].repo, undefined);
});

test('a git that fails on a folder that is there in a repository is told apart from a folder in none, and the panes read both the same', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  try {
    const repo = join(home, 'shop');
    const git = repository(repo, home);
    const linked = join(home, "página con 'comillas\" y $x");
    git('worktree', 'add', '-q', '--detach', linked);
    mkdirSync(join(linked, 'server'));
    const link = join(home, 'enlace');
    symlinkSync(join(linked, 'server'), link);
    // Deleted inside the main checkout, so that a folder above it holds a .git.
    const deleted = join(repo, 'deleted');
    const plain = join(home, 'suelta');
    mkdirSync(plain);
    const inRepo = [linked, join(linked, 'server'), link, repo];
    const inNone = [plain, deleted, join(home, 'no-existe')];
    const paths = [...inRepo, ...inNone];

    const broken = join(home, 'broken');
    mkdirSync(broken);
    writeFileSync(join(broken, '.gitconfig'), '[');
    const stub = (name: string, body: string) => {
      const bin = join(home, name);
      mkdirSync(bin);
      writeFileSync(join(bin, 'git'), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
      return `${bin}:${process.env.PATH}`;
    };
    const realGit = execFileSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
    const noGitDir = stub('no-git-dir', `case "$*" in *--absolute-git-dir*) exit 128;; esac\nexec ${realGit} "$@"`);
    const failing = { 'a broken configuration': [broken, process.env.PATH!], 'git exits with an error': [home, stub('exits', 'exit 128')] } as const;
    const read = async (shell: string[], [at, path]: readonly [string, string], dirs: string[]) => parseGit(await machine(at, path, shell).shell(gitScript(dirs, { changes: false })));

    for (const shell of SHELLS) {
      for (const [name, on] of Object.entries(failing)) {
        const found = await read(shell, on, paths);
        assert.deepEqual([...found.failed], inRepo, `${name}, ${shell.join(' ')}`);
        assert.deepEqual([...found.git], paths.map((path) => [path, null]), `${name}, ${shell.join(' ')}`);
        assert.equal(found.worktrees.size, 0);
      }
      const found = await read(shell, [home, noGitDir], paths);
      assert.deepEqual([...found.failed], inRepo, `no git dir, ${shell.join(' ')}`);
      assert.deepEqual(found.git.get(repo), { branch: 'main' });
      assert.deepEqual((await read(shell, [home, process.env.PATH!], paths)).failed, new Set(), shell.join(' '));
    }

    // A bare repository with its worktrees beside it, and a git dir: git answers that neither is a work tree.
    const project = join(home, 'project');
    execFileSync('git', ['init', '-q', '--bare', join(project, '.bare')], { env: { PATH: process.env.PATH, HOME: home } });
    writeFileSync(join(project, '.git'), 'gitdir: ./.bare\n');
    // A .git that leads nowhere, as one on a disk that is not mounted.
    const unmounted = join(home, 'unmounted');
    mkdirSync(unmounted);
    symlinkSync(join(home, 'no-disk'), join(unmounted, '.git'));
    // The repository's own folder, out of reach of its worktree.
    renameSync(join(repo, '.git'), join(home, 'moved.git'));
    for (const shell of SHELLS) {
      const found = await read(shell, [home, process.env.PATH!], [project, join(home, 'moved.git'), unmounted, ...inRepo, ...inNone]);
      assert.deepEqual([...found.failed], [unmounted, linked, join(linked, 'server'), link], shell.join(' '));
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
