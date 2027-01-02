import assert from 'node:assert/strict';
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, utimesSync } from 'node:fs';
import { createServer } from 'node:net';
import { basename, dirname, join } from 'node:path';
import { mock, test } from 'node:test';
import { ACTIVITY_HREF } from '../../shared/panel-links.js';
import type { PushPayload, SessionInfo, WindowInfo, WindowWorktree, WorktreeRemoval } from '../../shared/types.js';
import { worktreeRemoval } from '../../shared/worktree-removal.js';
import { runAction } from './actions.js';
import { ActivityLog } from './activity.js';
import { shQuote, TmuxError } from './exec.js';
import { commit, env, fixture, git, machine, NO_TMUX, withHome, worktree, write } from './fixtures/git-machine.js';
import type { HostMonitor } from './host.js';
import type { NoticeAbout, PushService } from './push.js';
import { readWorktrees, removeWorktree, reportRemoval, WorktreeRemovals, type LinkedWorktree, type RemovalDone, type RemovalTarget } from './worktree-remove.js';

// ---------------------------------------------------------------- fixtures

const read = (home: string, folders: string[]) => readWorktrees(machine(home), folders);

/** The one worktree read for a folder. */
async function only(home: string, folder: string): Promise<LinkedWorktree> {
  const list = await read(home, [folder]);
  assert.equal(list.length, 1);
  return list[0]!;
}

const settings = (hooks: object) => JSON.stringify({ hooks });
const removeHooks = (...hooks: object[]) => settings({ WorktreeRemove: [{ hooks }] });

// ---------------------------------------------------------------- reading the worktrees of a window

test('a clean worktree two panes work in is read once, with its branch, its main folder and nothing to lose', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo, 'login', 'feature/14-login');
    mkdirSync(join(wt, 'sub'));
    assert.deepEqual((await read(home, [wt, join(wt, 'sub')])).map(({ age: _, ...w }) => w), [
      { worktree: { path: wt, name: 'login', branch: 'feature/14-login', dirty: 0, untracked: 0, ahead: 0, hook: false }, main: repo, hooks: [] },
    ]);
  }));

test("each worktree is read with the seconds since git made it, by the machine's clock, with GNU's stat or BSD's, and none when it cannot be told", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const made = join(git(home, wt, 'rev-parse', '--absolute-git-dir'), 'commondir');
    const stat = join(home, 'bin/stat');
    /** The age the machine gives with this `stat` ahead of its own. */
    const age = async (script?: string) => {
      write(stat, `#!/bin/sh\n${script ?? 'exec /usr/bin/stat "$@"'}\n`);
      chmodSync(stat, 0o755);
      const [found] = await readWorktrees(machine(home, { PATH: `${dirname(stat)}:${process.env.PATH}` }), [wt]);
      return found!.age;
    };
    utimesSync(made, Date.now() / 1000 - 3600, Date.now() / 1000 - 3600);
    const bsd = '[ "$1" = -f ] && [ "$2" = %m ] && exec /usr/bin/stat -c %Y "$3"; echo "stat: illegal option" >&2; exit 1';
    for (const script of [undefined, bsd]) {
      const seconds = await age(script);
      assert.ok(seconds !== undefined && seconds >= 3600 && seconds < 3660, String(seconds));
    }
    assert.equal(await age('exit 1'), undefined);
    assert.equal(await age('echo soon'), undefined);
    // A clock set back since: nothing says how old it is.
    utimesSync(made, Date.now() / 1000 + 3600, Date.now() / 1000 + 3600);
    assert.equal(await age(), undefined);
    // Locking, moving and repairing it leave the date it was made.
    utimesSync(made, Date.now() / 1000 - 3600, Date.now() / 1000 - 3600);
    const before = statSync(made).mtimeMs;
    git(home, repo, 'worktree', 'lock', wt);
    git(home, repo, 'worktree', 'unlock', wt);
    git(home, repo, 'worktree', 'move', wt, `${wt}-moved`);
    renameSync(`${wt}-moved`, `${wt}-elsewhere`);
    git(home, repo, 'worktree', 'repair', `${wt}-elsewhere`);
    assert.equal(statSync(made).mtimeMs, before);
  }));

test('the age of a worktree is taken as the reading starts, without what a slow git then takes', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const folders = [worktree(home, repo), worktree(home, repo, 'other')];
    const made = Math.floor(Date.now() / 1000) - 3600;
    for (const wt of folders) utimesSync(join(git(home, wt, 'rev-parse', '--absolute-git-dir'), 'commondir'), made, made);
    // A git that takes seconds to tell the state, and notes when it was done.
    const real = execFileSync('/bin/sh', ['-c', 'command -v git']).toString().trim();
    const done = join(home, 'done');
    program(join(home, 'git-bin'), 'git', `case " $* " in *" status "*) sleep 2; date +%s >> ${shQuote(done)} ;; esac\nexec ${shQuote(real)} "$@"`);
    const found = await readWorktrees(machine(home, { PATH: `${join(home, 'git-bin')}:${process.env.PATH}` }), folders);
    // Each was read before the first wait ended, so no wait is in its age, however loaded the machine.
    const first = Number(readFileSync(done, 'utf8').split('\n')[0]);
    for (const { age } of found) assert.ok(age !== undefined && age >= 3600 && age <= first - 2 - made, `${age} of ${first - made}`);
    assert.equal(found.length, 2);
  }));

test('the files with changes and the untracked ones are counted one by one, whatever git is set to show', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    git(home, repo, 'config', 'status.showUntrackedFiles', 'no');
    write(join(wt, 'a'), 'changed');
    write(join(wt, 'staged'), 'new and added');
    git(home, wt, 'add', 'staged');
    write(join(wt, 'new dir/c'), 'c');
    write(join(wt, 'new dir/d'), 'd');
    const { worktree: read1 } = await only(home, wt);
    assert.deepEqual([read1.dirty, read1.untracked], [2, 2]);
  }));

test('the commits origin does not have are counted, those of a branch origin has are not', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    for (const f of ['one', 'two', 'three']) commit(home, wt, f);
    assert.equal((await only(home, wt)).worktree.ahead, 3);
    git(home, wt, 'push', '-q', 'origin', 'HEAD~1:refs/heads/feature/pushed');
    assert.equal((await only(home, wt)).worktree.ahead, 1);
  }));

test('on a detached commit there is no branch, and only the commits no local branch holds would be lost', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    commit(home, wt, 'held');
    git(home, wt, 'checkout', '-q', '--detach');
    const held = (await only(home, wt)).worktree;
    assert.deepEqual([held.branch, held.ahead], [undefined, 0]);
    commit(home, wt, 'loose');
    const loose = (await only(home, wt)).worktree;
    assert.deepEqual([loose.branch, loose.ahead], [undefined, 1]);
  }));

test('a worktree locked by hand is blocked, with a reason or without one', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    for (const reason of [[], ['--reason', 'do not touch'], ['--reason', 'claude session by hand']]) {
      git(home, repo, 'worktree', 'lock', ...reason, wt);
      assert.deepEqual((await only(home, wt)).worktree.blocked, { why: 'locked' }, reason.join(' '));
      git(home, repo, 'worktree', 'unlock', wt);
    }
  }));

test('the lock Claude Code leaves on the worktrees it makes does not block them', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    git(home, repo, 'worktree', 'lock', '--reason', 'claude session feature-14-login (pid 4242 start 123456)', wt);
    assert.equal((await only(home, wt)).worktree.blocked, undefined);
  }));

test("the machine's WorktreeRemove command hooks come with the worktree, read from its main folder", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    write(join(repo, '.claude/settings.json'), removeHooks({ type: 'command', command: 'save-and-remove', timeout: 30 }));
    const got = await only(home, wt);
    assert.deepEqual([got.worktree.hook, got.worktree.blocked], [true, undefined]);
    assert.deepEqual(got.hooks, [{ command: 'save-and-remove', timeout: 30, file: join(repo, '.claude/settings.json') }]);
  }));

test('a worktree whose only WorktreeRemove hooks are of another type, or cannot be read, is blocked; an empty list is no hook', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const file = join(home, '.claude/settings.json');
    const state = async (text: string) => {
      write(file, text);
      const { worktree: w, hooks } = await only(home, wt);
      return [w.hook, w.blocked, hooks.length];
    };
    assert.deepEqual(await state(removeHooks({ type: 'http', url: 'https://example.invalid' })), [false, { why: 'hook' }, 0]);
    assert.deepEqual(await state('{ "hooks": { "WorktreeRemove": [ '), [false, { why: 'hook' }, 0]);
    assert.deepEqual(await state(settings({ WorktreeRemove: [] })), [false, undefined, 0]);
    assert.deepEqual(await state(settings({ WorktreeCreate: [{ hooks: [{ type: 'command', command: 'x' }] }] })), [false, undefined, 0]);
  }));

test('the main folder, a folder outside a repository and one that is gone have no worktree', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    worktree(home, repo);
    mkdirSync(join(repo, 'sub'));
    mkdirSync(join(home, 'plain'));
    assert.deepEqual(await read(home, [repo, join(repo, 'sub'), join(home, 'plain'), join(home, 'gone')]), []);
  }));

test('worktrees of two repositories are read each with its own main folder, a name with a quote and a space included', () =>
  withHome(async (home) => {
    const { bare, repo } = fixture(home);
    const other = join(home, "it's another repo");
    execFileSync('git', ['clone', '-q', bare, other], { env: env(home), stdio: 'pipe' });
    const one = worktree(home, repo);
    const two = worktree(home, other, "w' x", 'w-x');
    assert.deepEqual(
      (await read(home, [one, two])).map((w) => [w.worktree.path, w.main]),
      [
        [one, repo],
        [two, other],
      ],
    );
  }));

test("an inherited GIT_DIR does not point the reading at another repository", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const list = await readWorktrees(machine(home, { GIT_DIR: join(home, 'seed/.git'), GIT_WORK_TREE: join(home, 'seed') }), [wt]);
    assert.deepEqual(list.map((w) => [w.worktree.path, w.main]), [[wt, repo]]);
  }));

test('a worktree git cannot give the state of fails the reading, instead of showing nothing to lose', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    write(join(repo, '.git/worktrees/feature-14-login/index'), 'not an index');
    await assert.rejects(read(home, [wt]), /index|estado/);
  }));

// ---------------------------------------------------------------- deleting one, without a hook

/** A worktree to delete, as the closing window asks for it on a machine without a hook. */
const target = (path: string, main: string, more: Partial<RemovalTarget> = {}): RemovalTarget => ({ path, main, dirty: 0, untracked: 0, commits: 0, hooks: [], ...more });

/** Short waits, so no test waits as long as a machine would. */
const remove = (home: string, t: RemovalTarget, lockWaitSeconds = 0.3) => removeWorktree(machine(home), t, { lockWaitSeconds });

const hasBranch = (home: string, repo: string, name: string) => git(home, repo, 'branch', '--list', name) !== '';
const isWorktree = (home: string, repo: string, path: string) => git(home, repo, 'worktree', 'list', '--porcelain').split('\n').includes(`worktree ${path}`);
const lockedFile = (repo: string, name = 'feature-14-login') => join(repo, '.git/worktrees', name, 'locked');

test('a clean worktree whose branch is whole in origin loses its folder and its branch', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo, 'login', 'feature/14-login');
    commit(home, wt, 'one');
    git(home, wt, 'push', '-q', 'origin', 'HEAD:refs/heads/feature/14-login');
    assert.deepEqual(await remove(home, target(wt, repo)), { removed: true, branchKept: false });
    assert.deepEqual([existsSync(wt), isWorktree(home, repo, wt), hasBranch(home, repo, 'feature/14-login')], [false, false, false]);
  }));

test('a branch with commits origin does not have is kept, and so is every branch of a repository without origin', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const ahead = worktree(home, repo);
    commit(home, ahead, 'one');
    const tip = git(home, ahead, 'rev-parse', 'HEAD');
    assert.deepEqual(await remove(home, target(ahead, repo)), { removed: true, branchKept: true });
    assert.equal(existsSync(ahead), false);
    assert.equal(git(home, repo, 'rev-parse', 'feature-14-login'), tip);
    const lone = worktree(home, repo, 'lone');
    git(home, repo, 'remote', 'remove', 'origin');
    assert.deepEqual(await remove(home, target(lone, repo)), { removed: true, branchKept: true });
    assert.deepEqual([existsSync(lone), hasBranch(home, repo, 'lone')], [false, true]);
  }));

test('a detached worktree has no branch to keep or delete', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    git(home, wt, 'checkout', '-q', '--detach');
    assert.deepEqual(await remove(home, target(wt, repo)), { removed: true });
    assert.deepEqual([existsSync(wt), hasBranch(home, repo, 'feature-14-login')], [false, true]);
  }));

const moreChanges = (dirty: number, untracked: number) => ({
  removed: false,
  reason: `Tiene más cambios de los que mostró el diálogo (${dirty} con cambios, ${untracked} sin seguimiento)`,
});

test('more files of either kind than the dialog showed keep the worktree; no more than those are lost', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    git(home, repo, 'config', 'status.showUntrackedFiles', 'no');
    write(join(wt, 'new'), 'new');
    assert.deepEqual(await remove(home, target(wt, repo)), moreChanges(0, 1));
    // Each kind has its own number: a changed file the dialog showed does not cover an untracked one.
    assert.deepEqual(await remove(home, target(wt, repo, { dirty: 2 })), moreChanges(0, 1));
    write(join(wt, 'a'), 'changed');
    write(join(wt, 'b'), 'changed');
    assert.deepEqual(await remove(home, target(wt, repo, { dirty: 1, untracked: 5 })), moreChanges(2, 1));
    assert.deepEqual([readFileSync(join(wt, 'new'), 'utf8'), readFileSync(join(wt, 'a'), 'utf8')], ['new', 'changed']);
    assert.deepEqual(await remove(home, target(wt, repo, { dirty: 2, untracked: 1 })), { removed: true, branchKept: false });
    assert.equal(existsSync(wt), false);
  }));

test('a worktree with no changes is not forced, whatever the dialog showed: git still refuses what appears after the count', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    // The machine's git, with a session that writes just before the deletion, past every check.
    const real = execFileSync('/bin/sh', ['-c', 'command -v git']).toString().trim();
    program(join(home, 'git-bin'), 'git', `[ "$1 $2" != 'worktree remove' ] || echo late > ${shQuote(join(wt, 'late'))}\nexec ${shQuote(real)} "$@"`);
    const exec = machine(home, { PATH: `${join(home, 'git-bin')}:${process.env.PATH}` });
    const result = await removeWorktree(exec, target(wt, repo, { dirty: 2, untracked: 2 }));
    assert.match('reason' in result ? result.reason : 'deleted', /contains modified or untracked files/);
    assert.equal(readFileSync(join(wt, 'late'), 'utf8'), 'late\n');
  }));

// ---------------------------------------------------------------- the lock Claude Code leaves

/** Runs `fn` with a process of the test's own, killed afterwards. */
async function withProcess(command: string, fn: (child: ChildProcess) => Promise<void>, childEnv?: NodeJS.ProcessEnv): Promise<void> {
  // A group of its own, so what the command starts dies with it.
  const child = spawn('/bin/sh', ['-c', command], { stdio: 'ignore', detached: true, env: childEnv });
  try {
    await fn(child);
  } finally {
    try {
      process.kill(-child.pid!, 'SIGKILL');
    } catch {
      // It already ended.
    }
  }
}

/** A process's start time as Claude Code writes it in its lock on Linux: field 22 of its stat. */
const startOf = (pid: number) => (existsSync('/proc/self/stat') ? readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/.*\) /s, '').split(' ')[19]! : '1');

const claudeLock = (home: string, repo: string, wt: string, pid: number, start = startOf(pid)) =>
  git(home, repo, 'worktree', 'lock', '--reason', `claude session feature-14-login (pid ${pid} start ${start})`, wt);

test('the lock of a session that ended is taken off and the worktree deleted', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const ended = spawn('/bin/sh', ['-c', 'exit 0']);
    await new Promise((r) => ended.on('exit', r));
    claudeLock(home, repo, wt, ended.pid!, '123');
    assert.deepEqual(await remove(home, target(wt, repo)), { removed: true, branchKept: false });
    assert.equal(existsSync(wt), false);
  }));

test('the worktree stays, locked, while the process of its lock is alive', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    await withProcess('sleep 30', async (child) => {
      claudeLock(home, repo, wt, child.pid!);
      assert.deepEqual(await remove(home, target(wt, repo)), { removed: false, reason: 'Lo usa otra sesión de Claude Code' });
      assert.deepEqual([existsSync(wt), existsSync(lockedFile(repo))], [true, true]);
    });
  }));

test('a session that ends within the wait lets the deletion go on', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    await withProcess('sleep 0.5', async (child) => {
      claudeLock(home, repo, wt, child.pid!);
      assert.deepEqual(await remove(home, target(wt, repo), 10), { removed: true, branchKept: false });
    });
  }));

test("a lock whose pid now belongs to another process does not hold the worktree", { skip: !existsSync('/proc/self/stat') }, () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    await withProcess('sleep 30', async (child) => {
      claudeLock(home, repo, wt, child.pid!, '1');
      assert.deepEqual(await remove(home, target(wt, repo)), { removed: true, branchKept: false });
    });
  }));

test('a lock put by hand is not taken off', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    git(home, repo, 'worktree', 'lock', '--reason', 'do not touch', wt);
    assert.deepEqual(await remove(home, target(wt, repo)), { removed: false, reason: 'El worktree está bloqueado' });
    assert.deepEqual([existsSync(wt), readFileSync(lockedFile(repo), 'utf8').trim()], [true, 'do not touch']);
  }));

// ---------------------------------------------------------------- what is no longer as it was read

test('a folder deleted meanwhile counts as deleted, still registered or not', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const registered = worktree(home, repo);
    git(home, repo, 'worktree', 'lock', '--reason', 'claude session x (pid 999999999 start 1)', registered);
    rmSync(registered, { recursive: true });
    assert.deepEqual(await remove(home, target(registered, repo)), { removed: true, branchKept: false });
    assert.deepEqual([isWorktree(home, repo, registered), hasBranch(home, repo, 'feature-14-login')], [false, false]);
    const gone = worktree(home, repo, 'gone');
    git(home, repo, 'worktree', 'remove', gone);
    assert.deepEqual(await remove(home, target(gone, repo)), { removed: true });
    assert.equal(hasBranch(home, repo, 'gone'), true);
  }));

test('a folder that is not a linked worktree of that repository is not touched', () =>
  withHome(async (home) => {
    const { bare, repo } = fixture(home);
    const other = join(home, 'other');
    execFileSync('git', ['clone', '-q', bare, other], { env: env(home), stdio: 'pipe' });
    const theirs = worktree(home, other, 'theirs');
    const plain = join(home, 'plain');
    write(join(plain, 'keep'), 'keep');
    const clone = join(home, 'clone');
    execFileSync('git', ['clone', '-q', bare, clone], { env: env(home), stdio: 'pipe' });
    mkdirSync(join(repo, 'sub'));
    for (const path of [theirs, plain, clone, repo, join(repo, 'sub')]) {
      assert.deepEqual(await remove(home, target(path, repo, { dirty: 9, untracked: 9 })), { removed: false, reason: 'La carpeta no es un worktree de ese repositorio' }, path);
      assert.equal(existsSync(path), true, path);
    }
  }));

test('a main folder that is gone, or is no repository any more, is a failure that says so', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    mkdirSync(join(home, 'plain'));
    for (const main of [join(home, 'gone'), join(home, 'plain')]) {
      assert.deepEqual(await remove(home, target(wt, main)), { removed: false, reason: 'No se encuentra la carpeta principal del repositorio' }, main);
    }
    assert.equal(existsSync(wt), true);
  }));

test("a deletion git cannot finish says git's message", { skip: process.getuid?.() === 0 }, () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const parent = dirname(wt);
    chmodSync(parent, 0o500);
    try {
      const result = await remove(home, target(wt, repo));
      assert.equal(result.removed, false);
      assert.match('reason' in result ? result.reason : '', /failed to delete .*Permission denied/);
    } finally {
      chmodSync(parent, 0o700);
    }
  }));

test('an inherited GIT_DIR does not point the deletion at another repository', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const elsewhere = machine(home, { GIT_DIR: join(home, 'seed/.git'), GIT_WORK_TREE: join(home, 'seed') });
    assert.deepEqual(await removeWorktree(elsewhere, target(wt, repo)), { removed: true, branchKept: false });
    assert.equal(existsSync(wt), false);
  }));

// ---------------------------------------------------------------- deleting one, with the machine's hooks

/** A hook as the reading gives it. */
const hook = (command: string, more: { timeout?: number; root?: string } = {}) => ({ command, timeout: 30, file: '/settings.json', ...more });

/** A program of the test's own in `dir`. */
function program(dir: string, name: string, body: string): void {
  write(join(dir, name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(dir, name), 0o755);
}

/** The machine's tmux server, with `vars` in its global environment and no session. */
function fakeTmux(home: string, vars: Record<string, string>): string {
  const cases = Object.entries(vars).map(([k, v]) => `'show-environment -g ${k}') printf '%s\\n' ${shQuote(`${k}=${v}`)} ;; `);
  program(join(home, 'tmux-bin'), 'tmux', `case "$*" in ${cases.join('')}*) exit 1 ;; esac`);
  return shQuote(join(home, 'tmux-bin/tmux'));
}

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const inputs = (file: string) =>
  readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, string>);

test('each hook gets its input, the main folder to run in and as its project, and its plugin root; the folder they delete counts as deleted', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo, "w' x", 'w-x');
    const root = join(home, "pl ug'in");
    const log = join(home, 'log');
    const saw = `{ pwd; echo "$CLAUDE_PROJECT_DIR"; echo "\${CLAUDE_PLUGIN_ROOT-none}"; } >> ${shQuote(log)}`;
    const hooks = [hook(`cat >> ${shQuote(log)}.in; ${saw}`, { root }), hook(`cat >> ${shQuote(log)}.in; ${saw}; rm -rf ${shQuote(wt)}`)];
    assert.deepEqual(await remove(home, target(wt, repo, { hooks, session: 'abc-123' })), { removed: true });
    assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), [repo, repo, root, repo, repo, 'none']);
    const given = { session_id: 'abc-123', cwd: repo, hook_event_name: 'WorktreeRemove', worktree_path: wt };
    assert.deepEqual(inputs(`${log}.in`), [given, given]);
  }));

test('a hook of a window with no agent session gets an id of its own', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const log = join(home, 'in');
    await remove(home, target(wt, repo, { hooks: [hook(`cat > ${shQuote(log)}`)] }));
    assert.match(inputs(log)[0]!.session_id!, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  }));

test("a hook runs with the PATH of the machine's tmux first, then its own, and with the SSH agent that has keys", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const [theirs, ours] = [join(home, 'their-bin'), join(home, 'our-bin')];
    program(theirs, 'whose', 'echo tmux');
    program(ours, 'whose', 'echo own');
    program(ours, 'only-own', 'echo too');
    const sock = join(home, 'agent.sock');
    program(ours, 'ssh-add', `[ "$SSH_AUTH_SOCK" = ${shQuote(sock)} ]`);
    const server = createServer();
    await new Promise<void>((r) => server.listen(sock, r));
    try {
      const tmux = fakeTmux(home, { PATH: theirs, SSH_AUTH_SOCK: sock });
      const log = join(home, 'log');
      const exec = machine(home, { PATH: `${ours}:${process.env.PATH}` }, tmux);
      await removeWorktree(exec, target(wt, repo, { hooks: [hook(`{ whose; only-own; echo "$SSH_AUTH_SOCK"; } > ${shQuote(log)}`)] }));
      assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), ['tmux', 'too', sock]);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  }));

test('a folder the hook deletes counts as deleted even when the hook ends with an error', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    assert.deepEqual(await remove(home, target(wt, repo, { hooks: [hook(`rm -rf ${shQuote(wt)}; exit 1`)] })), { removed: true });
  }));

test('a folder the hook leaves is a failure that gives the code and the start of the error output', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const result = (command: string) => remove(home, target(wt, repo, { hooks: [hook(command)] }));
    assert.deepEqual(await result('echo "cannot save the changes" >&2; exit 2'), { removed: false, reason: 'El hook ha acabado con código 2: cannot save the changes' });
    assert.deepEqual(await result(`printf 'ñ%.0s' $(seq 400) >&2; exit 3`), { removed: false, reason: `El hook ha acabado con código 3: ${'ñ'.repeat(300)}` });
    assert.deepEqual(await result('printf "a\\tb\\nc\\n" >&2; exit 4'), { removed: false, reason: 'El hook ha acabado con código 4: a b c' });
    assert.deepEqual(await result('echo "only output"'), { removed: false, reason: 'El hook no ha borrado la carpeta' });
  }));

test('a hook past its limit is stopped with what it started, even one that ignores the signal, and says «tiempo agotado»', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    for (const trap of ['', "trap '' TERM; "]) {
      const pid = join(home, 'child');
      const hooks = [hook(`${trap}echo slow >&2; sleep 30 & echo $! > ${shQuote(pid)}; wait`, { timeout: 1 })];
      const started = Date.now();
      assert.deepEqual(await remove(home, target(wt, repo, { hooks })), { removed: false, reason: 'El hook no ha acabado: tiempo agotado (1 s): slow' });
      // Long before the child's 30 seconds.
      assert.ok(Date.now() - started < 15_000);
      await new Promise((r) => setTimeout(r, 100));
      assert.equal(alive(Number(readFileSync(pid, 'utf8'))), false, trap);
    }
  }));

test('the limit told is that of the hook that did not end, not that of one run after it', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const log = join(home, 'log');
    const hooks = [hook(`echo one >> ${shQuote(log)}; sleep 30`, { timeout: 1 }), hook(`echo two >> ${shQuote(log)}`, { timeout: 600 })];
    assert.deepEqual(await remove(home, target(wt, repo, { hooks })), { removed: false, reason: 'El hook no ha acabado: tiempo agotado (1 s)' });
    assert.equal(readFileSync(log, 'utf8'), 'one\ntwo\n');
  }));

test('every hook runs, one that fails before the one that deletes included', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const log = join(home, 'log');
    const hooks = [hook(`echo one >> ${shQuote(log)}; exit 1`), hook(`echo two >> ${shQuote(log)}; rm -rf ${shQuote(wt)}`), hook(`echo three >> ${shQuote(log)}`)];
    assert.deepEqual(await remove(home, target(wt, repo, { hooks })), { removed: true });
    assert.equal(readFileSync(log, 'utf8'), 'one\ntwo\nthree\n');
  }));

test('with a hook, git neither deletes the worktree nor touches its branch', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    assert.equal((await remove(home, target(wt, repo, { hooks: [hook('true')] }))).removed, false);
    assert.deepEqual([existsSync(wt), isWorktree(home, repo, wt), hasBranch(home, repo, 'feature-14-login')], [true, true, true]);
    // The branch is whole in origin, which git's deletion would take with it.
    assert.deepEqual(await remove(home, target(wt, repo, { hooks: [hook(`rm -rf ${shQuote(wt)}`)] })), { removed: true });
    assert.deepEqual([isWorktree(home, repo, wt), hasBranch(home, repo, 'feature-14-login')], [true, true]);
  }));

test('more changes than the dialog showed stop the deletion before any hook; with no more, the hooks run', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    write(join(wt, 'announced'), 'x');
    write(join(wt, 'late'), 'x');
    const log = join(home, 'log');
    const hooks = [hook(`echo ran >> ${shQuote(log)}; rm -rf ${shQuote(wt)}`)];
    assert.deepEqual(await remove(home, target(wt, repo, { hooks, untracked: 1 })), moreChanges(0, 2));
    assert.deepEqual([existsSync(log), existsSync(wt)], [false, true]);
    assert.deepEqual(await remove(home, target(wt, repo, { hooks, untracked: 2 })), { removed: true });
  }));

test('what the closing session writes while it is waited on, over what the dialog showed, stops the deletion before any hook and leaves its lock', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    write(join(wt, 'announced'), 'x');
    await withProcess(`sleep 0.5; echo late > ${shQuote(join(wt, 'late'))}`, async (child) => {
      claudeLock(home, repo, wt, child.pid!);
      const result = await remove(home, target(wt, repo, { untracked: 1, hooks: [hook(`rm -rf ${shQuote(wt)}`)] }), 10);
      assert.deepEqual(result, moreChanges(0, 2));
      assert.deepEqual([existsSync(wt), existsSync(lockedFile(repo))], [true, true]);
    });
  }));

test('a worktree and its hooks as read from the machine: the hook saves its changes and deletes it', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    git(home, repo, 'worktree', 'lock', '--reason', 'claude session feature-14-login (pid 999999999 start 1)', wt);
    write(join(home, 'save.sh'), `p=$(sed 's/.*"worktree_path":"\\([^"]*\\)".*/\\1/')\ncp "$p/a" ${shQuote(join(home, 'saved'))} && git worktree remove --force "$p"\n`);
    write(join(repo, '.claude/settings.json'), removeHooks({ type: 'command', command: `sh ${shQuote(join(home, 'save.sh'))}` }));
    write(join(wt, 'a'), 'unsaved work');
    const [read1] = await read(home, [wt]);
    const { worktree: w, main, hooks } = read1!;
    assert.deepEqual(await removeWorktree(machine(home), { ...worktreeRemoval(w), main, hooks }), { removed: true });
    assert.deepEqual([existsSync(wt), readFileSync(join(home, 'saved'), 'utf8')], [false, 'unsaved work']);
  }));

test('the machine is given the time limits of its hooks and a minute more', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const given: (number | undefined)[] = [];
    const real = machine(home);
    const exec = { ...real, shell: (script: string, timeoutMs?: number, input?: Buffer) => (given.push(timeoutMs), real.shell(script, timeoutMs, input)) };
    await removeWorktree(exec, target(wt, repo, { hooks: [hook('true', { timeout: 600 }), hook('true', { timeout: 5 })] }));
    // Pins what the machine's process gets: a shorter one would cut a hook within its limit.
    assert.deepEqual(given, [665_000]);
  }));

test('a machine that does not answer is a failure with its reason, not an error', async () => {
  const exec = (error: Error) => ({ tmuxCommand: NO_TMUX, shell: () => Promise.reject(error) });
  assert.deepEqual(await removeWorktree(exec(new TmuxError('Command failed', '', 'timeout')), target('/w', '/m')), { removed: false, reason: 'Tiempo agotado' });
  assert.deepEqual(await removeWorktree(exec(new TmuxError('ssh: connect to host: Connection refused', '', 255)), target('/w', '/m')), { removed: false, reason: 'ssh: connect to host: Connection refused' });
});

// ---------------------------------------------------------------- commits no branch holds

/** A worktree with no branch, on origin's master: it holds nothing of its own until a commit is made on it. */
function detached(home: string, repo: string): string {
  const wt = worktree(home, repo);
  git(home, wt, 'checkout', '-q', '--detach');
  return wt;
}

const moreCommits = (n: number) => ({ removed: false, reason: `Tiene más commits sin rama de los que mostró el diálogo (${n})` });

test('more commits no branch holds than the dialog showed keep a worktree with no branch, before any hook', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = detached(home, repo);
    assert.equal((await only(home, wt)).worktree.ahead, 0);
    commit(home, wt, 'late');
    const tip = git(home, wt, 'rev-parse', 'HEAD');
    const log = join(home, 'log');
    const hooks = [hook(`echo ran >> ${shQuote(log)}; rm -rf ${shQuote(wt)}`)];
    for (const more of [{}, { hooks }]) assert.deepEqual(await remove(home, target(wt, repo, more)), moreCommits(1));
    assert.deepEqual([existsSync(log), git(home, wt, 'rev-parse', 'HEAD')], [false, tip]);
    commit(home, wt, 'later');
    for (const more of [{ commits: 1 }, { commits: 1, hooks }]) assert.deepEqual(await remove(home, target(wt, repo, more)), moreCommits(2));
    assert.equal(existsSync(log), false);
    assert.deepEqual(await remove(home, target(wt, repo, { commits: 2 })), { removed: true });
    assert.equal(existsSync(wt), false);
  }));

test('a commit held by a local branch or by origin does not keep a worktree with no branch', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    commit(home, wt, 'held');
    git(home, wt, 'checkout', '-q', '--detach');
    assert.deepEqual(await remove(home, target(wt, repo)), { removed: true });
  }));

test('a commit made while the closing session is waited on, over those the dialog showed, stops the deletion too', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = detached(home, repo);
    commit(home, wt, 'announced');
    const late = `sleep 0.5; cd ${shQuote(wt)} && echo x > late && git add late && git commit -qm late`;
    await withProcess(late, async (child) => {
      claudeLock(home, repo, wt, child.pid!);
      // The process commits with the throwaway HOME's identity, not the developer's.
      assert.deepEqual(await remove(home, target(wt, repo, { commits: 1 }), 10), moreCommits(2));
      assert.deepEqual([existsSync(wt), existsSync(lockedFile(repo))], [true, true]);
    }, env(home));
  }));

test('the commits of a worktree with no branch whose folder is gone are not pruned without the warning', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = detached(home, repo);
    commit(home, wt, 'late');
    rmSync(wt, { recursive: true });
    assert.deepEqual(await remove(home, target(wt, repo)), moreCommits(1));
    assert.equal(isWorktree(home, repo, wt), true);
    assert.deepEqual(await remove(home, target(wt, repo, { commits: 1 })), { removed: true });
    assert.equal(isWorktree(home, repo, wt), false);
  }));

// ---------------------------------------------------------------- the windows of the machine

/** A window of the hub's snapshot with one pane per folder. */
const win = (id: string, name: string, paths: string[], agentSession?: string, agent: 'claude' | null = null): WindowInfo =>
  ({ id, name, panes: paths.map((path, i) => ({ id: `%${id.slice(1)}${i}`, path, agent, agentMark: null, state: null, ...(agentSession ? { agentSession } : {}) })) }) as unknown as WindowInfo;

const space = (id: string, name: string, windows: WindowInfo[]): SessionInfo => ({ id, name, windows }) as unknown as SessionInfo;

/** The machine of `home` with these spaces open; no tmux answers on it. */
function host(home: string, sessions: SessionInfo[], tmux = NO_TMUX): HostMonitor {
  return { id: 'local', name: 'Prueba', hostConfig: {}, exec: machine(home, {}, tmux), snapshot: { sessions }, refresh: async () => {} } as unknown as HostMonitor;
}

const offered = async (of: HostMonitor, window: string) => (await runAction(of, { op: 'windowWorktrees', window })) as WindowWorktree[];

test('a worktree another window has a pane in, or inside, cannot be deleted, and the window is named', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const login = worktree(home, repo, 'login', 'feature/login');
    const login2 = worktree(home, repo, 'login-2', 'feature/login-2');
    mkdirSync(join(login, 'src'));
    const sessions = [
      space('$1', 'web', [win('@1', 'login', [login, join(login, 'src')]), win('@2', 'otra', [login2])]),
      space('$2', 'api', [win('@3', 'tests', [join(login, 'src')])]),
    ];
    assert.deepEqual((await offered(host(home, sessions), '@1')).map((w) => w.blocked), [{ why: 'used', by: 'api › tests' }]);
    // `login` is not `login-2`: neither of them uses the other.
    assert.deepEqual((await offered(host(home, sessions), '@2')).map((w) => w.blocked), [undefined]);
    assert.deepEqual((await offered(host(home, [sessions[0]!]), '@1')).map((w) => w.blocked), [undefined]);
  }));

test('a pane that reached the worktree through a symlink uses it all the same', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    mkdirSync(join(wt, 'src'));
    symlinkSync(wt, join(home, 'short'));
    const sessions = [space('$1', 'web', [win('@1', 'login', [wt]), win('@2', 'enlace', [join(home, 'short', 'src')])])];
    assert.deepEqual((await offered(host(home, sessions), '@1')).map((w) => w.blocked), [{ why: 'used', by: 'web › enlace' }]);
  }));

test('a window shown in two spaces is not another window that uses its own worktree', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const shared = win('@1', 'login', [wt]);
    const sessions = [space('$1', 'web', [shared]), space('$2', 'api', [shared, win('@2', 'otra', [home])])];
    const [only] = await offered(host(home, sessions), '@1');
    assert.equal(only!.blocked, undefined);
  }));

test('the worktrees of a window that is gone are none', () =>
  withHome(async (home) => {
    assert.deepEqual(await offered(host(home, []), '@7'), []);
  }));

// ---------------------------------------------------------------- closing and deleting

/** `removals` over a throwaway dataDir in `home`, and what it reports. */
function removalsOf(home: string) {
  const dataDir = join(home, 'data');
  mkdirSync(dataDir, { recursive: true });
  const removals = new WorktreeRemovals(dataDir);
  const done: RemovalDone[] = [];
  removals.on('done', (d: RemovalDone) => done.push(d));
  /** Resolves once `n` deletions have ended, well or not. */
  const ended = async (n: number) => {
    for (const until = Date.now() + 10_000; done.length < n; await sleep(20)) assert.ok(Date.now() < until, `solo han acabado ${done.length} borrados`);
    return done;
  };
  const file = join(dataDir, 'worktree-removals.json');
  const notes = () => (existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as unknown[]) : []);
  return { removals, dataDir, file, notes, done, ended };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The WorktreeRemove hooks of the repository, in its main folder's settings. */
const mainHooks = (repo: string, ...hooks: object[]) => write(join(repo, '.claude/settings.json'), removeHooks(...hooks.map((h) => ({ type: 'command', ...h }))));

const ask = (path: string, more: Partial<WorktreeRemoval> = {}): WorktreeRemoval => ({ path, dirty: 0, untracked: 0, commits: 0, ...more });

const killWindow = (window: string, worktrees: unknown) => ({ op: 'killWindow', window, worktrees: worktrees as WorktreeRemoval[] }) as const;
const killSession = (session: string, worktrees: unknown) => ({ op: 'killSession', session, worktrees: worktrees as WorktreeRemoval[] }) as const;

/** The close of the window as tmux does it: it records that it ran. */
function tmuxClose(seen: string[] = []) {
  return async () => void seen.push('closed');
}

const oneWindow = (folders: string[], agentSession?: string) => [space('$1', 'web', [win('@1', 'login', folders, agentSession)])];

/** What a deletion of `path` reports, from the space «web» and its window «login». */
const report = (path: string, more: Partial<RemovalDone['worktree']>, reason?: string): RemovalDone => ({
  host: 'local',
  hostName: 'Prueba',
  space: 'web',
  windowName: 'login',
  worktree: { path, name: basename(path), branch: basename(path), removed: false, ...more },
  ...(reason ? { reason } : {}),
});

/** A failure of a path that is not among the worktrees read: no branch is known of it. */
const unread = (path: string, reason: string): RemovalDone => ({ ...report(path, {}, reason), worktree: { path, name: basename(path), removed: false } });

test('the window is closed before its worktree is deleted, and the close answers before the deletion ends', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const go = join(home, 'go');
    const input = join(home, 'input');
    mainHooks(repo, hook(`cat > ${shQuote(input)}; while [ ! -f ${shQuote(go)} ]; do sleep 0.05; done; rm -rf ${shQuote(wt)}`, { timeout: 20 }));
    const { removals, file, notes, done, ended } = removalsOf(home);
    let atClose: unknown;
    await removals.close(host(home, oneWindow([wt], 'aaaa-1111')), killWindow('@1', [ask(wt)]), async () => {
      atClose = [existsSync(wt), existsSync(input)];
    });
    assert.deepEqual(atClose, [true, false]);
    // Answered with the hook still running, and the deletion noted in case the hub stops now.
    assert.deepEqual([existsSync(wt), done.length, notes().length, statSync(file).mode & 0o777], [true, 0, 1, 0o600]);
    write(go, '');
    assert.deepEqual(await ended(1), [report(wt, { removed: true })]);
    assert.deepEqual([existsSync(wt), notes()], [false, []]);
    assert.equal(JSON.parse(readFileSync(input, 'utf8')).session_id, 'aaaa-1111');
  }));

test('what git deletes is reported with whether its branch was kept', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const { removals, ended } = removalsOf(home);
    await removals.close(host(home, oneWindow([wt])), killWindow('@1', [ask(wt)]), tmuxClose());
    assert.deepEqual(await ended(1), [report(wt, { removed: true, branchKept: false })]);
  }));

test('a path no pane of the window works in closes the window and deletes nothing', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const mine = worktree(home, repo, 'login', 'login');
    const other = worktree(home, repo, 'login-2', 'login-2');
    const { removals, notes, ended } = removalsOf(home);
    const seen: string[] = [];
    await removals.close(host(home, oneWindow([mine])), killWindow('@1', [ask(other, { dirty: 1, untracked: 1, commits: 1 }), ask(repo), ask('/')]), tmuxClose(seen));
    const reason = 'Ese terminal no trabaja en ese worktree';
    assert.deepEqual(await ended(3), [other, repo, '/'].map((path) => unread(path, reason)));
    assert.deepEqual([seen, existsSync(mine), existsSync(other), existsSync(repo), notes()], [['closed'], true, true, true, []]);
    const agentWindow = [space('$1', 'web', [win('@1', 'login', [mine], undefined, 'claude')])];
    await removals.close(host(home, agentWindow), killWindow('@1', [ask(other)]), tmuxClose(seen));
    assert.equal((await ended(4))[3]!.reason, 'Ese agente no trabaja en ese worktree');
  }));

test('a worktree another window uses, a locked one and one whose hook cannot run are not deleted, and say why', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const used = worktree(home, repo, 'login', 'login');
    const locked = worktree(home, repo, 'held', 'held');
    git(home, repo, 'worktree', 'lock', locked);
    const sessions = [space('$1', 'web', [win('@1', 'login', [used, locked]), win('@2', 'tests', [used])])];
    const { removals, ended } = removalsOf(home);
    await removals.close(host(home, sessions), killWindow('@1', [ask(used, { untracked: 9 }), ask(locked, { untracked: 9 })]), tmuxClose());
    assert.deepEqual(await ended(2), [report(used, {}, 'Lo usa «web › tests»'), report(locked, {}, 'El worktree está bloqueado')]);
    mainHooks(repo, { type: 'prompt', prompt: 'x' });
    await removals.close(host(home, oneWindow([used])), killWindow('@1', [ask(used)]), tmuxClose());
    assert.deepEqual((await ended(3))[2], report(used, {}, 'El hook WorktreeRemove de la máquina no se puede leer o ejecutar desde aquí'));
    assert.deepEqual([existsSync(used), existsSync(locked)], [true, true]);
  }));

test('a machine that cannot read the worktrees still closes the window, and the deletion fails', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const broken = host(home, oneWindow([wt]));
    broken.exec.shell = async () => {
      throw new TmuxError('Sin respuesta', '', 255);
    };
    const { removals, ended } = removalsOf(home);
    const seen: string[] = [];
    await removals.close(broken, killWindow('@1', [ask(wt)]), tmuxClose(seen));
    assert.deepEqual(await ended(1), [unread(wt, 'No se ha podido leer el worktree: Sin respuesta')]);
    assert.deepEqual([seen, existsSync(wt)], [['closed'], true]);
    // Past its limit, what Node says is the whole script: no reason to show anyone.
    broken.exec.shell = async () => {
      throw new TmuxError('Command failed: /bin/sh -c unset $(git rev-parse', '', 'timeout');
    };
    await removals.close(broken, killWindow('@1', [ask(wt)]), tmuxClose());
    assert.equal((await ended(2))[1]!.reason, 'No se ha podido leer el worktree: Tiempo agotado');
  }));

test('a close tmux refuses deletes nothing and tells why', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const { removals, notes, done } = removalsOf(home);
    const refused = removals.close(host(home, oneWindow([wt])), killWindow('@1', [ask(wt)]), async () => {
      throw new TmuxError("can't find window: @1", '', 1);
    });
    await assert.rejects(refused, /can't find window/);
    await sleep(200);
    assert.deepEqual([existsSync(wt), done, notes()], [true, [], []]);
  }));

test('closing a space with several windows deletes no worktree', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const { removals, ended } = removalsOf(home);
    const seen: string[] = [];
    const sessions = [space('$1', 'web', [win('@1', 'login', [wt]), win('@2', 'otra', [home])])];
    await removals.close(host(home, sessions), killSession('$1', [ask(wt)]), tmuxClose(seen));
    const [only] = await ended(1);
    assert.deepEqual([seen, only!.reason, existsSync(wt)], [['closed'], 'El espacio tiene varios agentes o terminales', true]);
  }));

test('closing a space of one window deletes its worktree, unless another space still shows the window', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const { removals, ended } = removalsOf(home);
    const shared = win('@1', 'login', [wt]);
    await removals.close(host(home, [space('$1', 'web', [shared]), space('$2', 'api', [shared])]), killSession('$1', [ask(wt)]), tmuxClose());
    assert.equal((await ended(1))[0]!.reason, 'Lo usa «api › login»');
    assert.equal(existsSync(wt), true);
    await removals.close(host(home, [space('$1', 'web', [shared])]), killSession('$1', [ask(wt)]), tmuxClose());
    assert.equal((await ended(2))[1]!.worktree.removed, true);
    assert.equal(existsSync(wt), false);
  }));

test('two worktrees are deleted one after the other', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const one = worktree(home, repo, 'one', 'one');
    const two = worktree(home, repo, 'two', 'two');
    const log = join(home, 'log');
    mainHooks(repo, hook(`p=$(sed 's/.*"worktree_path":"//; s/".*//'); echo "start $p" >> ${shQuote(log)}; sleep 0.3; rm -rf "$p"; echo "end $p" >> ${shQuote(log)}`, { timeout: 20 }));
    const { removals, ended } = removalsOf(home);
    await removals.close(host(home, oneWindow([one, two])), killWindow('@1', [ask(one), ask(two)]), tmuxClose());
    await ended(2);
    assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), [`start ${one}`, `end ${one}`, `start ${two}`, `end ${two}`]);
  }));

test('a request that is not a list of worktrees only closes the window', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const { removals, done, notes } = removalsOf(home);
    for (const worktrees of [null, 'all', { path: wt }, 7, [], [null, wt, { path: 7 }, { path: 'relative' }, {}]]) {
      const seen: string[] = [];
      await removals.close(host(home, oneWindow([wt])), killWindow('@1', worktrees), tmuxClose(seen));
      assert.deepEqual(seen, ['closed']);
    }
    await sleep(200);
    assert.deepEqual([existsSync(wt), done, notes()], [true, [], []]);
  }));

test('only a whole number from zero lets anything be lost, and of one worktree asked twice the smaller numbers count', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    write(join(wt, 'a'), 'changed');
    write(join(wt, 'new'), 'x');
    const { removals, done, ended } = removalsOf(home);
    const of = () => host(home, oneWindow([wt]));
    const ran = join(home, 'ran');
    const asked: unknown[][] = [
      // Never a text of the client's in the script.
      [{ path: wt, dirty: '9', untracked: `9; touch ${shQuote(ran)}`, commits: 0 }],
      [{ path: wt, dirty: true, untracked: [9], commits: null }],
      [{ path: wt, dirty: 1.5, untracked: -1 }],
      // The smaller of each number, whichever entry it is in.
      [ask(wt, { dirty: 1 }), ask(wt, { untracked: 1 })],
      [ask(wt, { dirty: 1, untracked: 1 }), ask(wt)],
    ];
    for (const worktrees of asked) await removals.close(of(), killWindow('@1', worktrees), tmuxClose());
    assert.deepEqual(
      (await ended(asked.length)).map((d) => d.reason),
      asked.map(() => moreChanges(1, 1).reason),
    );
    assert.equal(existsSync(ran), false);
    await removals.close(of(), killWindow('@1', [ask(wt, { dirty: 2, untracked: 1 }), ask(wt, { dirty: 1, untracked: 2 })]), tmuxClose());
    await ended(asked.length + 1);
    // A second deletion of the same folder would be reported too.
    await sleep(100);
    assert.deepEqual([done.length, existsSync(wt)], [asked.length + 1, false]);
  }));

/** What the dialog of the window «login» sends for its one worktree, ticked as it shows now. */
const tickedNow = async (home: string, wt: string) => worktreeRemoval((await offered(host(home, oneWindow([wt])), '@1'))[0]!);

test('a window closed after its Claude changed more than the dialog showed keeps its worktree with every file', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    write(join(wt, 'one'), 'x');
    const ticked = await tickedNow(home, wt);
    write(join(wt, 'a'), 'changed');
    write(join(wt, 'two'), 'x');
    const { removals, ended } = removalsOf(home);
    const seen: string[] = [];
    await removals.close(host(home, oneWindow([wt])), killWindow('@1', [ticked]), tmuxClose(seen));
    assert.deepEqual(await ended(1), [report(wt, {}, moreChanges(1, 2).reason)]);
    assert.deepEqual([seen, readFileSync(join(wt, 'a'), 'utf8'), existsSync(join(wt, 'one')), existsSync(join(wt, 'two'))], [['closed'], 'changed', true, true]);
  }));

test('a window closed after its Claude made more commits than the dialog showed keeps its worktree with all of them', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = detached(home, repo);
    commit(home, wt, 'one');
    const ticked = await tickedNow(home, wt);
    commit(home, wt, 'two');
    commit(home, wt, 'three');
    const tip = git(home, wt, 'rev-parse', 'HEAD');
    const { removals, ended } = removalsOf(home);
    await removals.close(host(home, oneWindow([wt])), killWindow('@1', [ticked]), tmuxClose());
    assert.deepEqual((await ended(1)).map((d) => d.reason), [moreCommits(3).reason]);
    assert.equal(git(home, wt, 'rev-parse', 'HEAD'), tip);
  }));

test('a deletion a restart cut is reported once as failed, and nothing is run for it', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const log = join(home, 'log');
    mainHooks(repo, hook(`echo ran >> ${shQuote(log)}`));
    const data = join(home, 'data');
    write(join(data, 'worktree-removals.json'), JSON.stringify([{ host: 'local', hostName: 'Prueba', space: 'web', windowName: 'login', path: wt, name: 'feature-14-login', branch: 'feature-14-login' }]));
    const first = removalsOf(home);
    assert.deepEqual(first.done, []);
    first.removals.start();
    assert.deepEqual(first.done, [report(wt, {}, 'El hub se reinició mientras borraba el worktree')]);
    assert.deepEqual(first.notes(), []);
    const second = removalsOf(home);
    second.removals.start();
    await sleep(200);
    assert.deepEqual([second.done, existsSync(log), existsSync(wt)], [[], false, true]);
  }));

test('a file of notes that cannot be read starts empty', () =>
  withHome(async (home) => {
    for (const text of ['{not json', '{"a":1}', '[null, 3, {"path": 1}]']) {
      write(join(home, 'data', 'worktree-removals.json'), text);
      const { removals, done } = removalsOf(home);
      removals.start();
      assert.deepEqual(done, []);
    }
  }));

/** A hook that notes its worktree in `log` as it starts and ends, waits for `go` and then runs `then`. */
const heldHook = (log: string, go: string, then = 'true') =>
  hook(`p=$(sed 's/.*"worktree_path":"//; s/".*//'); echo "start $p" >> ${shQuote(log)}; while [ ! -f ${shQuote(go)} ]; do sleep 0.05; done; echo "end $p" >> ${shQuote(log)}; ${then}`, { timeout: 20 });

const lines = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);

/** Resolves once a hook has written `n` lines. */
const logged = async (log: string, n: number) => {
  for (const until = Date.now() + 10_000; lines(log).length < n; await sleep(20)) assert.ok(Date.now() < until, `el hook solo ha escrito: ${lines(log).join(', ')}`);
};

test('the worktrees of windows closed one after the other wait for each other in one repository, past one that fails', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const one = worktree(home, repo, 'one', 'one');
    const two = worktree(home, repo, 'two', 'two');
    const go = join(home, 'go');
    const log = join(home, 'log');
    // The first hook leaves its folder with an error; the second one deletes it.
    mainHooks(repo, heldHook(log, go, `case "$p" in */one) exit 1 ;; *) rm -rf "$p" ;; esac`));
    const { removals, ended } = removalsOf(home);
    const sessions = [space('$1', 'web', [win('@1', 'login', [one]), win('@2', 'signup', [two])])];
    const seen: string[] = [];
    await removals.close(host(home, sessions), killWindow('@1', [ask(one)]), tmuxClose(seen));
    await logged(log, 1);
    // The second close answers with the first hook still running.
    await removals.close(host(home, sessions), killWindow('@2', [ask(two)]), tmuxClose(seen));
    // Long enough for a hook that did not wait to start.
    await sleep(700);
    assert.deepEqual([seen, lines(log)], [['closed', 'closed'], [`start ${one}`]]);
    write(go, '');
    assert.deepEqual(
      (await ended(2)).map((d) => [d.windowName, d.worktree.removed]),
      [
        ['login', false],
        ['signup', true],
      ],
    );
    assert.deepEqual(lines(log), [`start ${one}`, `end ${one}`, `start ${two}`, `end ${two}`]);
  }));

test('the deletions of two repositories do not wait for each other', () =>
  withHome(async (home) => {
    const { bare, repo } = fixture(home);
    const other = join(home, 'other');
    execFileSync('git', ['clone', '-q', bare, other], { env: env(home), stdio: 'pipe' });
    const one = worktree(home, repo, 'one', 'one');
    const two = worktree(home, other, 'two', 'two');
    const go = join(home, 'go');
    const log = join(home, 'log');
    for (const main of [repo, other]) mainHooks(main, heldHook(log, go, 'rm -rf "$p"'));
    const { removals, ended } = removalsOf(home);
    const sessions = [space('$1', 'web', [win('@1', 'login', [one]), win('@2', 'signup', [two])])];
    await removals.close(host(home, sessions), killWindow('@1', [ask(one)]), tmuxClose());
    await removals.close(host(home, sessions), killWindow('@2', [ask(two)]), tmuxClose());
    // Both hooks under way, neither let go.
    await logged(log, 2);
    assert.deepEqual(lines(log).sort(), [`start ${one}`, `start ${two}`].sort());
    write(go, '');
    assert.deepEqual((await ended(2)).map((d) => d.worktree.removed), [true, true]);
  }));

/**
 * The windows «login» and «signup» of the space «web», each in a worktree of one repository, closed
 * in a row: the deletion of `two` waits for the hook of `one`, held until `go` is written. What tmux
 * has from then on (`opens`) reaches the snapshot only with a refresh, as on the hub.
 */
async function waitingBehindAHook(home: string) {
  const { repo } = fixture(home);
  const one = worktree(home, repo, 'one', 'one');
  const two = worktree(home, repo, 'two', 'two');
  const go = join(home, 'go');
  const log = join(home, 'log');
  mainHooks(repo, heldHook(log, go, 'rm -rf "$p"'));
  const kept = removalsOf(home);
  let tmux = { sessions: [space('$1', 'web', [win('@1', 'login', [one]), win('@2', 'signup', [two])])], serverPid: 100 };
  const of = host(home, tmux.sessions);
  Object.assign(of.snapshot, tmux);
  of.refresh = async () => void Object.assign(of.snapshot, tmux);
  await kept.removals.close(of, killWindow('@1', [ask(one)]), tmuxClose());
  await logged(log, 1);
  await kept.removals.close(of, killWindow('@2', [ask(two)]), tmuxClose());
  const opens = (windows: WindowInfo[], serverPid = 100) => void (tmux = { sessions: [space('$1', 'web', windows)], serverPid });
  opens([]);
  /** Lets the first hook end and gives both deletions once they have. */
  const release = async () => {
    write(go, '');
    return kept.ended(2);
  };
  /** The worktrees a hook has started on. */
  const hooked = () => lines(log).filter((l) => l.startsWith('start ')).map((l) => basename(l));
  return { ...kept, repo, one, two, go, log, host: of, opens, release, hooked };
}

/** The deletion of the window «signup», which waited: kept for `reason`. */
const keptAtItsTurn = (path: string, reason: string): RemovalDone => ({ ...report(path, {}, reason), windowName: 'signup' });

test('a window opened in a worktree while its deletion waits keeps it, and no hook runs for it', () =>
  withHome(async (home) => {
    const { two, opens, release, hooked, notes } = await waitingBehindAHook(home);
    opens([win('@3', 'tests', [two])]);
    const [, second] = await release();
    assert.deepEqual(second, keptAtItsTurn(two, 'Lo usa «web › tests»'));
    assert.deepEqual([hooked(), existsSync(two), notes()], [['one'], true, []]);
  }));

test('a window of a new tmux server with the id of the closed one is another window', () =>
  withHome(async (home) => {
    const { two, opens, release, hooked } = await waitingBehindAHook(home);
    // The last window closed takes the server with it, and the next one numbers from the start.
    opens([win('@2', 'tests', [two])], 200);
    const [, second] = await release();
    assert.deepEqual(second, keptAtItsTurn(two, 'Lo usa «web › tests»'));
    assert.deepEqual([hooked(), existsSync(two)], [['one'], true]);
  }));

test('a failed refresh at its turn does not stop a deletion, nor is the closed window it left in the snapshot another one', () =>
  withHome(async (home) => {
    const { two, host: of, release, hooked } = await waitingBehindAHook(home);
    of.refresh = () => Promise.reject(new Error('tmux'));
    const [, second] = await release();
    assert.deepEqual([second!.worktree.removed, hooked(), existsSync(two)], [true, ['one', 'two'], false]);
  }));

test('a worktree that cannot be read at its turn is kept, and no hook runs for it', () =>
  withHome(async (home) => {
    const { repo, two, release, hooked } = await waitingBehindAHook(home);
    write(join(repo, '.git/worktrees/two/index'), 'not an index');
    const [, second] = await release();
    assert.match(second!.reason ?? 'deleted', /^No se ha podido leer el worktree: .*(index|estado)/s);
    assert.deepEqual([hooked(), existsSync(two)], [['one'], true]);
  }));

test('a worktree whose folder is gone by its turn counts as deleted', () =>
  withHome(async (home) => {
    const { two, release } = await waitingBehindAHook(home);
    rmSync(two, { recursive: true });
    const [, second] = await release();
    assert.deepEqual([second!.worktree.removed, second!.reason], [true, undefined]);
  }));

test('a stop of the hub during the reading of a deletion that waited starts nothing for it', () =>
  withHome(async (home) => {
    const { removals, host: of, go, done, notes, hooked, two } = await waitingBehindAHook(home);
    const exec = of.exec;
    // The next script the machine gets is that reading: the first deletion's already runs.
    Object.assign(of, {
      exec: {
        tmuxCommand: exec.tmuxCommand,
        shell: (script: string, timeoutMs?: number, input?: Buffer) => {
          removals.stop();
          return exec.shell(script, timeoutMs, input);
        },
      },
    });
    write(go, '');
    await sleep(1000);
    assert.deepEqual([done.map((d) => d.windowName), notes().length, hooked(), existsSync(two)], [['login'], 1, ['one'], true]);
  }));

test('a deletion that ends as the hub stops keeps its note for the next start, and none waiting is started, of that close or a later one', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const one = worktree(home, repo, 'one', 'one');
    const two = worktree(home, repo, 'two', 'two');
    const three = worktree(home, repo, 'three', 'three');
    const go = join(home, 'go');
    const log = join(home, 'log');
    mainHooks(repo, heldHook(log, go));
    const { removals, done, notes } = removalsOf(home);
    const sessions = [space('$1', 'web', [win('@1', 'login', [one, two]), win('@2', 'signup', [three])])];
    await removals.close(host(home, sessions), killWindow('@1', [ask(one), ask(two)]), tmuxClose());
    await logged(log, 1);
    await removals.close(host(home, sessions), killWindow('@2', [ask(three)]), tmuxClose());
    removals.stop();
    write(go, '');
    await sleep(700);
    assert.deepEqual([done, notes().length, lines(log)], [[], 3, [`start ${one}`, `end ${one}`]]);
  }));

test('a close still under way as the hub stops starts no deletion, and leaves it noted', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    const { removals, done, notes } = removalsOf(home);
    await removals.close(host(home, oneWindow([wt])), killWindow('@1', [ask(wt)]), async () => removals.stop());
    await sleep(300);
    assert.deepEqual([existsSync(wt), done, notes().length], [true, [], 1]);
  }));

test('the push of a failed deletion closes once «Actividad» is opened, and its entry is there before it', () =>
  withHome(async (home) => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const activity = new ActivityLog(home);
      const noticed: { about: NoticeAbout | undefined; entries: number }[] = [];
      const push: Pick<PushService, 'send'> = { send: async (_p, options) => noticed.push({ about: options?.about, entries: activity.list.length }) };
      reportRemoval({ activity, push }, report('/r/.claude/worktrees/login', {}, 'El worktree está bloqueado'));
      assert.deepEqual(noticed, [{ about: { kind: 'activity' }, entries: 1 }]);
    } finally {
      mock.timers.reset();
    }
  }));

test('a deletion goes to «Actividad», and only a failed one is notified', () =>
  withHome(async (home) => {
    // The log's own delayed save must not fire once the folder is gone.
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const activity = new ActivityLog(home);
      const sent: PushPayload[] = [];
      const push = { send: async (p: PushPayload) => sent.push(p) };
      reportRemoval({ activity, push }, report('/r/.claude/worktrees/login', { removed: true, branchKept: false }));
      reportRemoval({ activity, push }, report('/r/.claude/worktrees/login', {}, 'El worktree está bloqueado'));
      reportRemoval({ activity, push }, report('/r/.claude/worktrees/signup', {}, 'Tiempo agotado'));
      assert.deepEqual(
        activity.list.map(({ id: _, at: __, ...e }) => e).at(-2),
        { kind: 'worktree', host: 'local', hostName: 'Prueba', space: 'web', windowName: 'login', worktree: { path: '/r/.claude/worktrees/login', name: 'login', branch: 'login', removed: false }, text: 'El worktree está bloqueado' },
      );
      assert.equal(activity.list.length, 3);
      assert.deepEqual(
        sent.map(({ title, body, url }) => ({ title, body, url })),
        [
          { title: '⚠️ Prueba: borrado fallido del worktree login', body: 'El worktree está bloqueado', url: `/${ACTIVITY_HREF}` },
          { title: '⚠️ Prueba: borrado fallido del worktree signup', body: 'Tiempo agotado', url: `/${ACTIVITY_HREF}` },
        ],
      );
      // The push service keeps one pending message per tag: with one tag, the last failure would replace the other.
      assert.equal(new Set(sent.map((p) => p.tag)).size, 2);
      // On disk at once: the note of the deletion is dropped right after.
      assert.equal((JSON.parse(readFileSync(join(home, 'activity.json'), 'utf8')) as unknown[]).length, 3);
    } finally {
      mock.timers.reset();
    }
  }));
