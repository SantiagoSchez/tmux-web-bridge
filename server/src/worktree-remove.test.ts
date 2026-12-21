import assert from 'node:assert/strict';
import { type ChildProcess, execFile, execFileSync, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { shQuote, TmuxError } from './exec.js';
import { readWorktrees, removeWorktree, type LinkedWorktree, type RemovalTarget } from './worktree-remove.js';

// ---------------------------------------------------------------- fixtures

// The environment of every child is built from scratch: no inherited GIT_* variable (a GIT_DIR
// from a git hook would point these scripts, which delete folders and branches, at the real
// repository), no TMUX, and a HOME of its own.
const env = (home: string, extra: Record<string, string> = {}) => ({ PATH: process.env.PATH, HOME: home, ...extra });

const git = (home: string, cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, ...args], { env: env(home), stdio: 'pipe' }).toString().trim();

const write = (path: string, text: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

/** The machine's tmux for the scripts: none (a command that fails), so no test reaches a real tmux server. */
const NO_TMUX = 'false';

/** The machine as the hub drives it, on /bin/sh in the throwaway HOME. */
const machine = (home: string, extra: Record<string, string> = {}, tmux = NO_TMUX) => ({
  tmuxCommand: tmux,
  shell: (script: string, timeoutMs = 10_000, input?: Buffer) =>
    new Promise<string>((resolve, reject) => {
      const child = execFile('/bin/sh', ['-c', script], { env: env(home, extra), timeout: timeoutMs }, (err, out, stderr) =>
        err ? reject(new TmuxError((stderr || err.message).trim(), stderr, err.killed ? 'timeout' : (err.code ?? null))) : resolve(out),
      );
      child.stdin?.on('error', () => {});
      child.stdin?.end(input ?? '');
    }),
});

async function withHome(fn: (home: string) => Promise<void>): Promise<void> {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-remove-')));
  try {
    await fn(home);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

/** A bare origin with master and a clone of it at home/repo, as a machine has it. */
function fixture(home: string): { bare: string; repo: string } {
  write(join(home, '.gitconfig'), '[user]\n\tname = t\n\temail = t@example.org\n[init]\n\tdefaultBranch = master\n');
  const seed = join(home, 'seed');
  mkdirSync(seed);
  git(home, seed, 'init', '-q');
  write(join(seed, 'a'), '1');
  write(join(seed, 'b'), '1');
  git(home, seed, 'add', '.');
  git(home, seed, 'commit', '-qm', 'one');
  const bare = join(home, 'origin.git');
  execFileSync('git', ['clone', '-q', '--bare', seed, bare], { env: env(home), stdio: 'pipe' });
  const repo = join(home, 'repo');
  execFileSync('git', ['clone', '-q', bare, repo], { env: env(home), stdio: 'pipe' });
  return { bare, repo };
}

/** A linked worktree of `repo` as Claude Code places it, on a new branch from master. */
function worktree(home: string, repo: string, name = 'feature-14-login', branch = name): string {
  const path = join(repo, '.claude/worktrees', name);
  git(home, repo, 'worktree', 'add', '-q', '--no-track', '-b', branch, path, 'origin/master');
  return path;
}

function commit(home: string, at: string, file: string): void {
  write(join(at, file), file);
  git(home, at, 'add', file);
  git(home, at, 'commit', '-qm', file);
}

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
    assert.deepEqual(await read(home, [wt, join(wt, 'sub')]), [
      { worktree: { path: wt, name: 'login', branch: 'feature/14-login', dirty: 0, untracked: 0, ahead: 0, hook: false }, main: repo, hooks: [] },
    ]);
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
const target = (path: string, main: string, more: Partial<RemovalTarget> = {}): RemovalTarget => ({ path, main, force: false, hooks: [], ...more });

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

test('changes the dialog did not warn of keep the worktree, and are lost when it did', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    git(home, repo, 'config', 'status.showUntrackedFiles', 'no');
    write(join(wt, 'new'), 'new');
    assert.deepEqual(await remove(home, target(wt, repo)), { removed: false, reason: 'Tiene cambios sin guardar (0 con cambios, 1 sin seguimiento)' });
    write(join(wt, 'a'), 'changed');
    write(join(wt, 'b'), 'changed');
    assert.deepEqual(await remove(home, target(wt, repo)), { removed: false, reason: 'Tiene cambios sin guardar (2 con cambios, 1 sin seguimiento)' });
    assert.deepEqual([readFileSync(join(wt, 'new'), 'utf8'), readFileSync(join(wt, 'a'), 'utf8')], ['new', 'changed']);
    assert.deepEqual(await remove(home, target(wt, repo, { force: true })), { removed: true, branchKept: false });
    assert.equal(existsSync(wt), false);
  }));

// ---------------------------------------------------------------- the lock Claude Code leaves

/** Runs `fn` with a process of the test's own, killed afterwards. */
async function withProcess(command: string, fn: (child: ChildProcess) => Promise<void>): Promise<void> {
  // A group of its own, so what the command starts dies with it.
  const child = spawn('/bin/sh', ['-c', command], { stdio: 'ignore', detached: true });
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
      assert.deepEqual(await remove(home, target(wt, repo, { force: true })), { removed: false, reason: 'Lo usa otra sesión de Claude Code' });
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
    assert.deepEqual(await remove(home, target(wt, repo, { force: true })), { removed: false, reason: 'El worktree está bloqueado' });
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
      assert.deepEqual(await remove(home, target(path, repo, { force: true })), { removed: false, reason: 'La carpeta no es un worktree de ese repositorio' }, path);
      assert.equal(existsSync(path), true, path);
    }
  }));

test('a main folder that is gone, or is no repository any more, is a failure that says so', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    mkdirSync(join(home, 'plain'));
    for (const main of [join(home, 'gone'), join(home, 'plain')]) {
      assert.deepEqual(await remove(home, target(wt, main, { force: true })), { removed: false, reason: 'No se encuentra la carpeta principal del repositorio' }, main);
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

test('without force, a new file stops the deletion before any hook; with it, the hooks run', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    write(join(wt, 'new'), 'new');
    const log = join(home, 'log');
    const hooks = [hook(`echo ran >> ${shQuote(log)}; rm -rf ${shQuote(wt)}`)];
    assert.deepEqual(await remove(home, target(wt, repo, { hooks })), { removed: false, reason: 'Tiene cambios sin guardar (0 con cambios, 1 sin seguimiento)' });
    assert.deepEqual([existsSync(log), existsSync(wt)], [false, true]);
    assert.deepEqual(await remove(home, target(wt, repo, { hooks, force: true })), { removed: true });
  }));

test('what the closing session writes while it is waited on stops the deletion before any hook, and leaves its lock', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const wt = worktree(home, repo);
    await withProcess(`sleep 0.5; echo late > ${shQuote(join(wt, 'late'))}`, async (child) => {
      claudeLock(home, repo, wt, child.pid!);
      const result = await remove(home, target(wt, repo, { hooks: [hook(`rm -rf ${shQuote(wt)}`)] }), 10);
      assert.deepEqual(result, { removed: false, reason: 'Tiene cambios sin guardar (0 con cambios, 1 sin seguimiento)' });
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
    assert.deepEqual(await removeWorktree(machine(home), { path: w.path, main, hooks, force: true }), { removed: true });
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
