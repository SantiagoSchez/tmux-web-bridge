import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import type { BranchList } from '../../shared/types.js';
import { branchNameProblem, pickBase, pickSavedBase, worktreeNameProblem } from '../../shared/worktree.js';
import { shQuote } from './exec.js';
import { environmentScript } from './tmux-env.js';
import { branchesScript, commandHooks, hookLine, hookScript, parseBranches, parsePrepare, prelude, prepareScript, worktreeHook, type Prepared } from './worktree-base.js';

// ---------------------------------------------------------------- fixtures

// The environment drops every inherited GIT_* variable: a GIT_DIR from a git hook would
// otherwise point these commands at the real repository.
const env = (home: string, extra: Record<string, string> = {}) => ({ PATH: process.env.PATH, HOME: home, ...extra });

const git = (home: string, cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, ...args], { env: env(home), stdio: 'pipe' }).toString().trim();

const sh = (script: string, home: string, extra: Record<string, string> = {}) =>
  new Promise<string>((resolve, reject) => execFile('/bin/sh', ['-c', script], { env: env(home, extra) }, (err, out) => (err ? reject(err) : resolve(out))));

const write = (path: string, text: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

/**
 * A bare origin with master, release/2.0 (one commit ahead) and feature/login, and a clone
 * of it at home/repo, as a machine has it.
 */
function fixture(home: string): { bare: string; repo: string } {
  write(join(home, '.gitconfig'), '[user]\n\tname = t\n\temail = t@example.org\n[init]\n\tdefaultBranch = master\n');
  const seed = join(home, 'seed');
  mkdirSync(seed);
  git(home, seed, 'init', '-q');
  writeFileSync(join(seed, 'a'), '1');
  git(home, seed, 'add', 'a');
  git(home, seed, 'commit', '-qm', 'one');
  git(home, seed, 'checkout', '-qb', 'release/2.0');
  writeFileSync(join(seed, 'a'), '2');
  git(home, seed, 'commit', '-qam', 'release');
  git(home, seed, 'checkout', '-q', 'master');
  git(home, seed, 'branch', 'feature/login');
  const bare = join(home, 'origin.git');
  execFileSync('git', ['clone', '-q', '--bare', seed, bare], { env: env(home), stdio: 'pipe' });
  const repo = join(home, 'repo');
  execFileSync('git', ['clone', '-q', bare, repo], { env: env(home), stdio: 'pipe' });
  mkdirSync(join(repo, 'sub'));
  return { bare, repo };
}

async function withHome(fn: (home: string) => Promise<void>): Promise<void> {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-base-')));
  try {
    await fn(home);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

const CONFIG = JSON.stringify({ git: { baseBranch: 'release/2.0', hotfixBaseBranch: 'master' }, layers: [] }, null, 2);
const HOOK_SETTINGS = JSON.stringify({ hooks: { WorktreeCreate: [{ hooks: [{ type: 'command', command: 'ka hook worktree-create' }] }] } }, null, 2);

/** The machine's tmux for the scripts: none (a command that fails), so no test reaches a real tmux server. */
const NO_TMUX = 'false';

const branches = (home: string, path: string, extra: Record<string, string> = {}, tmux = NO_TMUX) =>
  sh(branchesScript(path, tmux), home, extra).then(parseBranches);
const prepare = (home: string, path: string, worktree: string, base: string, extra: Record<string, string> = {}, tmux = NO_TMUX): Promise<Prepared> =>
  sh(prepareScript(path, worktree, base, tmux), home, extra).then((out) => parsePrepare(out, worktree, base));
const sha = (home: string, repo: string, ref: string) => git(home, repo, 'rev-parse', ref);

// ---------------------------------------------------------------- names and the branch offered first

test('a base branch name is checked as git would before it reaches a machine', () => {
  for (const ok of ['master', 'release/2.0', 'feature/14-login', 'v1.2_fix', 'a@b']) assert.equal(branchNameProblem(ok), null, ok);
  assert.match(branchNameProblem('') ?? '', /Falta la rama base/);
  for (const bad of ['-x', 'a..b', 'a b', 'a\tb', 'a\nb', 'x@{1}', 'a/', '/a', 'a//b', 'a.lock', 'a/.b', 'a.', '@', 'a~1', 'a^', 'a:b', 'a?', 'a*', 'a[b', 'a\\b', 'HEAD', 'x'.repeat(201)]) {
    assert.match(branchNameProblem(bad) ?? '', /no es un nombre de rama válido/, JSON.stringify(bad));
  }
});

test('the branch offered first: the remembered one while origin has it, else the project base, else the first', () => {
  const list: BranchList = { repo: true, branches: ['develop', 'master', 'release/2.0'], base: 'develop' };
  assert.equal(pickBase('release/2.0', list), 'release/2.0');
  assert.equal(pickBase('release/1.9', list), 'develop');
  assert.equal(pickBase(undefined, list), 'develop');
  assert.equal(pickBase(undefined, { repo: true, branches: ['b', 'c'] }), 'b');
  assert.equal(pickBase('x', { repo: true, branches: [] }), undefined);
  assert.equal(pickBase('x', { repo: false }), undefined);
});

test("where the project's base can be chosen, a remembered branch origin lost gives way to it, and a saved one stays", () => {
  const list = { repo: true, branches: ['develop', 'release/2.0'], base: 'develop' };
  assert.equal(pickSavedBase('release/2.0', list, false), 'release/2.0');
  assert.equal(pickSavedBase('release/1.9', list, false), '');
  assert.equal(pickSavedBase('release/1.9', list, true), 'release/1.9');
  assert.equal(pickSavedBase(undefined, list, true), '');
  assert.equal(pickSavedBase('release/1.9', { repo: false }, true), undefined);
});

// ---------------------------------------------------------------- the branch list

test('the branches of origin after a fetch, with the remote default as the base, from any subfolder', () =>
  withHome(async (home) => {
    const { bare, repo } = fixture(home);
    git(home, bare, 'branch', 'hotfix/urgente', 'master');
    assert.deepEqual(await branches(home, join(repo, 'sub')), { repo: true, branches: ['feature/login', 'hotfix/urgente', 'master', 'release/2.0'], base: 'master' });
  }));

test("ka.json's git.baseBranch is the base while origin has it", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const base = async () => {
      const list = await branches(home, repo);
      return list.repo ? list.base : undefined;
    };
    write(join(repo, '.claude/ka.json'), CONFIG);
    assert.equal(await base(), 'release/2.0');
    write(join(repo, '.claude/ka.json'), JSON.stringify({ git: { baseBranch: 'develop' } }));
    assert.equal(await base(), 'master');
    write(join(repo, '.claude/ka.json'), '{ "layers": [] }');
    assert.equal(await base(), 'master');
  }));

test("koalarnes.json, the old name, is not read: origin's default branch is the base", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(repo, '.claude/koalarnes.json'), CONFIG);
    const list = await branches(home, repo);
    assert.equal(list.repo ? list.base : undefined, 'master');
  }));

test('an origin that does not answer: the branches the machine knows, and why they are not fresh', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    git(home, repo, 'remote', 'set-url', 'origin', join(home, 'no-esta.git'));
    const list = await branches(home, repo);
    assert.ok(list.repo);
    assert.deepEqual(list.branches, ['feature/login', 'master', 'release/2.0']);
    assert.match(list.fetchError ?? '', /no-esta\.git/);
    git(home, repo, 'remote', 'remove', 'origin');
    assert.deepEqual(await branches(home, repo), { repo: true, branches: [], fetchError: 'El repositorio no tiene remoto origin' });
  }));

/** A unix socket at `path`, standing for an SSH agent. */
const socketAt = (path: string) =>
  new Promise<Server>((resolve) => {
    mkdirSync(dirname(path), { recursive: true });
    const s = createServer();
    s.listen(path, () => resolve(s));
  });
const close = (s: Server) => new Promise<void>((resolve) => s.close(() => resolve()));

/** What the machine's SSH agents answer: which sockets have keys, which one never answers, and what tmux says. */
interface Agents {
  keys: string[];
  slow?: string;
  global: string;
  session: string;
}

/**
 * The machine as the hub reaches it over ssh, for the fetch's agent: origin over ssh to a
 * fake `ssh` that writes down the SSH_AUTH_SOCK it got and is refused; a fake `ssh-add -l`
 * that writes down each socket it is asked about, answers «has keys» for `keys` and hangs on `slow`; and a fake tmux whose server has
 * `global` as SSH_AUTH_SOCK and whose one session ($1) has `session`.
 */
function agents(home: string, repo: string, a: Agents): { extra: Record<string, string>; tmux: string; seen: () => string; asked: () => string[] } {
  const bin = join(home, 'bin');
  const seen = join(home, 'seen');
  const asked = join(home, 'asked');
  rmSync(seen, { force: true });
  rmSync(asked, { force: true });
  const script = (name: string, body: string) => {
    write(join(bin, name), `#!/bin/sh\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  };
  script('ssh', `printf '%s' "\${SSH_AUTH_SOCK:-}" > ${shQuote(seen)}; echo 'Permission denied (publickey).' >&2; exit 255`);
  script(
    'ssh-add',
    `[ "$1" = -l ] || exit 2; printf '%s\\n' "\${SSH_AUTH_SOCK:-}" >> ${shQuote(asked)}; case "\${SSH_AUTH_SOCK:-}" in ` +
      (a.slow ? `${shQuote(a.slow)}) sleep 30; exit 0 ;; ` : '') +
      a.keys.map((k) => `${shQuote(k)}) exit 0 ;; `).join('') +
      `esac; exit 2`,
  );
  script(
    'tmux',
    `case "$*" in ` +
      `'show-environment -g SSH_AUTH_SOCK') echo SSH_AUTH_SOCK=${shQuote(a.global)} ;; ` +
      `'list-sessions -F #{session_id}') echo '$1' ;; ` +
      `'show-environment -t $1 SSH_AUTH_SOCK') echo SSH_AUTH_SOCK=${shQuote(a.session)} ;; ` +
      `*) exit 1 ;; esac`,
  );
  git(home, repo, 'remote', 'set-url', 'origin', 'ssh://git.example.invalid/repo.git');
  return { extra: { PATH: `${join(home, 'bin')}:${process.env.PATH}`, GIT_SSH_COMMAND: join(bin, 'ssh') }, tmux: shQuote(join(bin, 'tmux')), seen: () => readFileSync(seen, 'utf8'), asked: () => readFileSync(asked, 'utf8').split('\n').filter(Boolean) };
}

/** Runs `fn` with an agent socket at each path, closed afterwards. */
async function withSockets(paths: string[], fn: () => Promise<void>): Promise<void> {
  const servers = await Promise.all(paths.map(socketAt));
  try {
    await fn();
  } finally {
    await Promise.all(servers.map(close));
  }
}

test("without an agent with keys, the fetch takes the first one of the machine's tmux that has them, to list and to prepare", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const [empty, full] = [join(home, 'empty.sock'), join(home, 'full.sock')];
    await withSockets([empty, full], async () => {
      // The server's agent is a socket with no keys; the session's has them.
      const m = agents(home, repo, { keys: [full], global: empty, session: full });
      const list = await branches(home, repo, m.extra, m.tmux);
      assert.equal(m.seen(), full);
      assert.ok(list.repo);
      assert.match(list.fetchError ?? '', /Permission denied/);
      // A fresh record for the worktree's own fetch.
      const p = agents(home, repo, { keys: [full], global: empty, session: full });
      await prepare(home, repo, 'wt', 'master', p.extra, p.tmux);
      assert.equal(p.seen(), full);
    });
  }));

test('an agent of its own with keys is kept, though tmux has another one with keys', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const [own, other] = [join(home, 'own.sock'), join(home, 'other.sock')];
    await withSockets([own, other], async () => {
      const m = agents(home, repo, { keys: [own, other], global: other, session: other });
      await branches(home, repo, { ...m.extra, SSH_AUTH_SOCK: own }, m.tmux);
      assert.equal(m.seen(), own);
    });
  }));

test('a path that is no socket is never taken, and with no agent that has keys the fetch goes on without one', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const [file, full] = [join(home, 'not-a-socket'), join(home, 'full.sock')];
    writeFileSync(file, '');
    await withSockets([full], async () => {
      const m = agents(home, repo, { keys: [file, full], global: file, session: full });
      await branches(home, repo, m.extra, m.tmux);
      assert.equal(m.seen(), full);
      const none = agents(home, repo, { keys: [], global: file, session: full });
      await branches(home, repo, none.extra, none.tmux);
      assert.equal(none.seen(), '');
    });
  }));

test('an agent that does not answer is asked once and given up for the next one, and a path with spaces is one path', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const [hung, spaced] = [join(home, 'hung.sock'), join(home, 'Group Containers', 'agent.sock')];
    await withSockets([hung, spaced], async () => {
      // The hung agent is the session's own and tmux's server's too.
      const m = agents(home, repo, { keys: [spaced], slow: hung, global: hung, session: spaced });
      await branches(home, repo, { ...m.extra, SSH_AUTH_SOCK: hung }, m.tmux);
      assert.deepEqual(m.asked(), [hung, spaced]);
      assert.equal(m.seen(), spaced);
    });
  }));

test("with no other agent, the fetch takes macOS's own, in /var/run or in /private/tmp", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const launchd = ['var/run', 'private/tmp'].map((dir) => join(home, dir, 'com.apple.launchd.*', 'Listeners'));
    for (const dir of ['var/run', 'private/tmp']) {
      const own = join(home, dir, 'com.apple.launchd.a1', 'Listeners');
      await withSockets([own], async () => {
        const m = agents(home, repo, { keys: [own], global: '', session: '' });
        await sh(branchesScript(repo, m.tmux, launchd), home, m.extra);
        assert.equal(m.seen(), own);
      });
    }
  }));

test('pins where macOS keeps its agent: the fetch and the environment of tmux search /var/run and /private/tmp', () => {
  for (const script of [branchesScript('/repo', NO_TMUX), environmentScript(NO_TMUX)]) {
    assert.match(script, /\/var\/run\/com\.apple\.launchd\.\*\/Listeners \/private\/tmp\/com\.apple\.launchd\.\*\/Listeners/);
  }
});

test('a folder outside git has no branches', () =>
  withHome(async (home) => {
    mkdirSync(join(home, 'suelta'));
    assert.deepEqual(await branches(home, join(home, 'suelta')), { repo: false });
    assert.deepEqual(await branches(home, join(home, 'no-existe')), { repo: false });
  }));

// ---------------------------------------------------------------- preparing the worktree

test('a base origin does not have, even one the clone still knows, or a folder outside git, launches nothing', () =>
  withHome(async (home) => {
    const { bare, repo } = fixture(home);
    await assert.rejects(prepare(home, repo, 'feature/14-login', 'no-existe'), /No existe la rama base «no-existe» en origin/);
    git(home, bare, 'branch', '-D', 'release/2.0');
    await assert.rejects(prepare(home, repo, 'feature/14-login', 'release/2.0'), /No existe la rama base «release\/2\.0» en origin/);
    mkdirSync(join(home, 'suelta'));
    await assert.rejects(prepare(home, join(home, 'suelta'), 'feature/14-login', 'master'), /no está en un repositorio git/);
    await assert.rejects(prepare(home, join(home, 'suelta'), 'feature/14-login', ''), /no está en un repositorio git/);
    assert.throws(() => git(home, repo, 'rev-parse', '--verify', 'refs/heads/feature/14-login'));
  }));

test('an origin that cannot be reached: the worktree starts from the known origin/<base>, and says why', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    git(home, repo, 'remote', 'set-url', 'origin', join(home, 'no-esta.git'));
    const made = await prepare(home, repo, 'feature/14-login', 'release/2.0');
    const path = join(repo, '.claude/worktrees/feature-14-login');
    assert.equal(made.kind, 'created');
    assert.equal(made.kind === 'created' && made.path, path);
    assert.match(made.stale ?? '', /no-esta\.git/);
    assert.equal(sha(home, path, 'HEAD'), sha(home, repo, 'refs/remotes/origin/release/2.0'));
    await assert.rejects(prepare(home, repo, 'feature/15-otra', 'no-existe'), /No se ha podido contactar con origin.*«no-existe»/);
  }));

/**
 * A fake tmux for the machine whose server's global environment sets CLAUDE_CONFIG_DIR to
 * `folder`: it answers that one question as tmux does and fails on anything else.
 */
function tmuxWithConfigDir(home: string, folder: string): string {
  const bin = join(home, 'bin/tmux');
  write(bin, `#!/bin/sh\n[ "$*" = "show-environment -g CLAUDE_CONFIG_DIR" ] && { printf '%s\\n' ${shQuote(`CLAUDE_CONFIG_DIR=${folder}`)}; exit 0; }\nexit 1\n`);
  chmodSync(bin, 0o755);
  return shQuote(bin);
}

/** What the machine needs for a hook in one place: the extra environment and the machine's tmux. */
type HookPlace = { extra?: Record<string, string>; tmux?: string };

/** The places a WorktreeCreate hook can be declared in: each puts one there and gives what the machine needs for it. */
const HOOK_PLACES: [string, (home: string, repo: string) => HookPlace][] = [
  ['the user settings', (home) => (write(join(home, '.claude/settings.json'), HOOK_SETTINGS), {})],
  ['the project settings', (_home, repo) => (write(join(repo, '.claude/settings.json'), HOOK_SETTINGS), {})],
  ['the local project settings', (_home, repo) => (write(join(repo, '.claude/settings.local.json'), HOOK_SETTINGS), {})],
  [
    "the settings of the CLAUDE_CONFIG_DIR of the machine's tmux",
    (home) => (write(join(home, '.claude-twb/settings.json'), HOOK_SETTINGS), { tmux: tmuxWithConfigDir(home, join(home, '.claude-twb')) }),
  ],
  [
    'an enabled plugin',
    (home, repo) => {
      write(join(repo, '.claude/settings.json'), JSON.stringify({ enabledPlugins: { 'koalarnes@koalarnes': true } }, null, 2));
      write(join(home, '.claude/plugins/cache/koalarnes/koalarnes/0.8.1/hooks/hooks.json'), HOOK_SETTINGS);
      return {};
    },
  ],
  [
    "an enabled plugin cached in the CLAUDE_CONFIG_DIR of the machine's tmux",
    (home) => {
      write(join(home, '.claude-twb/settings.json'), JSON.stringify({ enabledPlugins: { 'koalarnes@koalarnes': true } }, null, 2));
      write(join(home, '.claude-twb/plugins/cache/koalarnes/koalarnes/0.8.1/hooks/hooks.json'), HOOK_SETTINGS);
      return { tmux: tmuxWithConfigDir(home, join(home, '.claude-twb')) };
    },
  ],
];

for (const [place, put] of HOOK_PLACES) {
  test(`with a WorktreeCreate hook in ${place}, the worktree's branch is made from origin/<base> for the hook`, () =>
    withHome(async (home) => {
      const { repo } = fixture(home);
      const { extra = {}, tmux = NO_TMUX } = put(home, repo);
      assert.deepEqual(await prepare(home, repo, 'feature/14-login', 'release/2.0', extra, tmux), { kind: 'hook' });
      assert.equal(sha(home, repo, 'refs/heads/feature/14-login'), sha(home, repo, 'refs/remotes/origin/release/2.0'));
      assert.throws(() => git(home, repo, 'rev-parse', '--abbrev-ref', 'feature/14-login@{upstream}'));
      assert.equal(git(home, repo, 'worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).length, 1);
    }));
}

test("when the machine's tmux sets another Claude Code folder, a hook only in ~/.claude is not the panes': the hub makes the worktree", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(home, '.claude/settings.json'), HOOK_SETTINGS);
    const made = await prepare(home, repo, 'feature/14-login', 'release/2.0', {}, tmuxWithConfigDir(home, join(home, '.claude-twb')));
    assert.equal(made.kind, 'created');
  }));

test('a plugin with the hook that is not enabled is no hook: the hub makes the worktree', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(home, '.claude/settings.json'), JSON.stringify({ enabledPlugins: { 'koalarnes@koalarnes': false } }));
    write(join(home, '.claude/plugins/cache/koalarnes/koalarnes/0.8.1/hooks/hooks.json'), HOOK_SETTINGS);
    assert.equal((await prepare(home, repo, 'feature/14-login', 'release/2.0')).kind, 'created');
  }));

test("with a hook, even the project's base is made into the branch; without a base the hook decides; an existing branch is left to it", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(home, '.claude/settings.json'), HOOK_SETTINGS);
    write(join(repo, '.claude/ka.json'), CONFIG);
    assert.deepEqual(await prepare(home, repo, 'feature/14-login', 'release/2.0'), { kind: 'hook' });
    assert.equal(sha(home, repo, 'refs/heads/feature/14-login'), sha(home, repo, 'refs/remotes/origin/release/2.0'));
    assert.deepEqual(await prepare(home, repo, 'feature/15-otra', ''), { kind: 'native' });
    assert.throws(() => git(home, repo, 'rev-parse', '--verify', 'refs/heads/feature/15-otra'));
    git(home, repo, 'branch', 'feature/local', 'master');
    assert.deepEqual(await prepare(home, repo, 'feature/local', 'master'), { kind: 'reused', atBase: true });
    assert.deepEqual(await prepare(home, repo, 'feature/local', 'release/2.0'), { kind: 'reused' });
    assert.deepEqual(await prepare(home, repo, 'feature/login', 'release/2.0'), { kind: 'reused' });
    assert.throws(() => git(home, repo, 'rev-parse', '--verify', 'refs/heads/feature/login'));
  }));

test("without a hook, the hub always makes the worktree, named like it, from origin/<base> or else the project's base", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(repo, '.claude/ka.json'), CONFIG);
    const made = await prepare(home, join(repo, 'sub'), 'feature/14-login', 'master');
    const path = join(repo, '.claude/worktrees/feature-14-login');
    assert.deepEqual(made, { kind: 'created', path });
    assert.equal(git(home, path, 'branch', '--show-current'), 'feature/14-login');
    assert.equal(sha(home, path, 'HEAD'), sha(home, repo, 'refs/remotes/origin/master'));
    assert.throws(() => git(home, repo, 'rev-parse', '--abbrev-ref', 'feature/14-login@{upstream}'));
    const other = join(repo, '.claude/worktrees/otro');
    assert.deepEqual(await prepare(home, repo, 'otro', ''), { kind: 'created', path: other });
    assert.equal(sha(home, other, 'HEAD'), sha(home, repo, 'refs/remotes/origin/release/2.0'));
    const exclude = readFileSync(join(repo, '.git/info/exclude'), 'utf8').split('\n');
    assert.equal(exclude.filter((l) => l === '.claude/worktrees/').length, 1);
    assert.equal(git(home, repo, 'status', '--porcelain', '--untracked-files=all').includes('worktrees'), false);
  }));

test('without a hook and without remote branches, the worktree starts from HEAD', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    git(home, repo, 'remote', 'remove', 'origin');
    git(home, repo, 'checkout', '-qb', 'trabajo');
    git(home, repo, 'commit', '-q', '--allow-empty', '-m', 'local');
    const path = join(repo, '.claude/worktrees/feature-1-primera');
    assert.deepEqual(await prepare(home, repo, 'feature/1-primera', ''), { kind: 'created', path });
    assert.equal(sha(home, path, 'HEAD'), sha(home, repo, 'HEAD'));
  }));

test('without a hook, the new worktree gets the ignored files .worktreeinclude selects, and nothing else', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(repo, '.gitignore'), '.env*\nsecret/\n');
    write(join(repo, '.worktreeinclude'), '.env*\nsecret/\nnotas.txt\n');
    write(join(repo, '.env'), 'A=1');
    write(join(repo, '.env.local'), 'B=2');
    write(join(repo, 'secret/clave'), 'k');
    write(join(repo, 'notas.txt'), 'no ignorado');
    const made = await prepare(home, repo, 'feature/14-login', 'master');
    const path = join(repo, '.claude/worktrees/feature-14-login');
    assert.deepEqual(made, { kind: 'created', path });
    assert.equal(readFileSync(join(path, '.env'), 'utf8'), 'A=1');
    assert.equal(readFileSync(join(path, '.env.local'), 'utf8'), 'B=2');
    assert.equal(readFileSync(join(path, 'secret/clave'), 'utf8'), 'k');
    assert.throws(() => readFileSync(join(path, 'notas.txt')));
  }));

test('without a hook, a target inside a linked worktree gets the new one under the main checkout', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const linked = join(repo, '.claude/worktrees/feature-a');
    git(home, repo, 'worktree', 'add', '-q', '-b', 'feature/a', linked, 'origin/master');
    assert.deepEqual(await prepare(home, linked, 'feature/b', 'master'), { kind: 'created', path: join(repo, '.claude/worktrees/feature-b') });
  }));

test('without a hook, an existing branch opens in its worktree, or a new one on it, and is refused when checked out elsewhere', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    git(home, repo, 'branch', 'feature/local', 'master');
    const local = join(repo, '.claude/worktrees/feature-local');
    assert.deepEqual(await prepare(home, repo, 'feature/local', 'release/2.0'), { kind: 'reused', path: local });
    assert.equal(sha(home, local, 'HEAD'), sha(home, repo, 'refs/remotes/origin/master'));
    assert.deepEqual(await prepare(home, repo, 'feature/local', 'master'), { kind: 'reused', path: local, atBase: true });
    const remote = join(repo, '.claude/worktrees/feature-login');
    assert.deepEqual(await prepare(home, repo, 'feature/login', 'release/2.0'), { kind: 'reused', path: remote });
    assert.equal(git(home, remote, 'rev-parse', '--abbrev-ref', '@{upstream}'), 'origin/feature/login');
    await assert.rejects(prepare(home, repo, 'master', 'release/2.0'), new RegExp(`La rama master está extraída en ${repo}: elige otro nombre`));
    const away = join(home, 'fuera');
    git(home, repo, 'worktree', 'add', '-q', '-b', 'feature/fuera', away, 'origin/master');
    await assert.rejects(prepare(home, repo, 'feature/fuera', 'master'), new RegExp(`extraída en ${away}:`));
  }));

test('a worktree name that starts with a dash is refused, and git never reads one as an option', () =>
  withHome(async (home) => {
    assert.match(worktreeNameProblem('-m') ?? '', /no puede empezar por «-»/);
    assert.equal(worktreeNameProblem('feature/-x'), null);
    const { repo } = fixture(home);
    write(join(home, '.claude/settings.json'), HOOK_SETTINGS);
    await assert.rejects(prepare(home, repo, '-m', 'release/2.0'), /No se ha podido preparar el worktree/);
    assert.equal(git(home, repo, 'branch', '--show-current'), 'master');
  }));

test('without a hook, a worktree whose folder was deleted by hand is added again; others whose folder is missing stay', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const path = join(repo, '.claude/worktrees/feature-14-login');
    assert.deepEqual(await prepare(home, repo, 'feature/14-login', 'master'), { kind: 'created', path });
    // Another worktree on a drive that is not mounted now: git must not forget it.
    const away = join(home, 'disco/otro');
    git(home, repo, 'worktree', 'add', '-q', '-b', 'feature/otro', away, 'origin/master');
    renameSync(join(home, 'disco'), join(home, 'disco-fuera'));
    rmSync(path, { recursive: true, force: true });
    assert.deepEqual(await prepare(home, repo, 'feature/14-login', 'master'), { kind: 'reused', path, atBase: true });
    assert.equal(readFileSync(join(path, 'a'), 'utf8'), '1');
    assert.ok(git(home, repo, 'worktree', 'list', '--porcelain').split('\n').includes(`worktree ${away}`));
  }));

test('a branch named like the worktree that origin has and the clone has not fetched is reused, with a hook or without', () =>
  withHome(async (home) => {
    const { bare, repo } = fixture(home);
    git(home, bare, 'branch', 'feature/nueva', 'release/2.0');
    git(home, bare, 'branch', 'feature/otra', 'release/2.0');
    const path = join(repo, '.claude/worktrees/feature-nueva');
    assert.deepEqual(await prepare(home, repo, 'feature/nueva', 'master'), { kind: 'reused', path });
    assert.equal(sha(home, path, 'HEAD'), sha(home, bare, 'release/2.0'));
    write(join(home, '.claude/settings.json'), HOOK_SETTINGS);
    assert.deepEqual(await prepare(home, repo, 'feature/otra', 'master'), { kind: 'reused' });
    assert.equal(sha(home, repo, 'refs/remotes/origin/feature/otra'), sha(home, bare, 'release/2.0'));
    assert.throws(() => git(home, repo, 'rev-parse', '--verify', 'refs/heads/feature/otra'));
  }));

test('a branch that origin has and the clone cannot fetch fails the launch, with no new branch in its place', () =>
  withHome(async (home) => {
    const { bare, repo } = fixture(home);
    git(home, bare, 'branch', 'tema', 'master');
    git(home, repo, 'fetch', '-q', 'origin');
    git(home, bare, 'branch', '-D', 'tema');
    git(home, bare, 'branch', 'tema/x', 'release/2.0');
    await assert.rejects(prepare(home, repo, 'tema/x', 'master'), /origin tiene la rama tema\/x y no se ha podido traer/);
    assert.throws(() => git(home, repo, 'rev-parse', '--verify', 'refs/heads/tema/x'));
  }));

test('without a hook, a locked worktree whose folder was deleted by hand is added again', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const path = join(repo, '.claude/worktrees/feature-14-login');
    assert.deepEqual(await prepare(home, repo, 'feature/14-login', 'master'), { kind: 'created', path });
    git(home, repo, 'worktree', 'lock', path);
    rmSync(path, { recursive: true, force: true });
    assert.deepEqual(await prepare(home, repo, 'feature/14-login', 'master'), { kind: 'reused', path, atBase: true });
    assert.equal(readFileSync(join(path, 'a'), 'utf8'), '1');
  }));

test("a git failure says git's message", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(repo, '.claude/worktrees/feature-x/ocupado'), 'x');
    await assert.rejects(prepare(home, repo, 'feature/x', 'master'), /No se ha podido preparar el worktree: .*already exists/);
  }));

test('a command that takes too long is killed, with the child that hangs on the network', async () => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-bounded-')));
  try {
    git(home, home, 'init', '-q');
    // `sh` stands for git, and its `sleep` for the ssh it starts.
    const script = prelude(home, 'exit 9', NO_TMUX) + `bounded 1 sh -c 'sleep 30 & echo $! > child; wait'; echo "r=$?"`;
    assert.equal((await sh(script, home)).trim(), 'r=143');
    const child = Number(readFileSync(join(home, 'child'), 'utf8'));
    await new Promise((r) => setTimeout(r, 100));
    assert.throws(() => process.kill(child, 0), /ESRCH/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- the hook, for an agent that cannot run it itself

/** What prepareScript prints when it is asked for the hook definitions, as it is. */
const prepareOut = (home: string, path: string, worktree: string, base: string, extra: Record<string, string> = {}, tmux = NO_TMUX) =>
  sh(prepareScript(path, worktree, base, tmux, true), home, extra);

const b64 = (text: string) => Buffer.from(text).toString('base64');
const HOOK_COMMAND = (command: string) => JSON.stringify({ hooks: { WorktreeCreate: [{ hooks: [{ type: 'command', command }] }] } });

test('the hook definitions are printed only when asked for, and Claude Code\'s script says what it said before', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(home, '.claude/settings.json'), HOOK_SETTINGS);
    assert.doesNotMatch(await sh(prepareScript(repo, 'feature/14-login', 'release/2.0', NO_TMUX), home), /^[KP]\t/m);
    assert.match(await prepareOut(home, repo, 'feature/15-otra', 'release/2.0'), /^K\t/m);
  }));

test('each settings file that declares WorktreeCreate is printed with its path, in the order of the search', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(repo, '.claude/settings.local.json'), HOOK_COMMAND('local'));
    write(join(repo, '.claude/settings.json'), HOOK_COMMAND('project'));
    write(join(home, '.claude/settings.json'), HOOK_COMMAND('user'));
    write(join(repo, '.claude/ka.json'), CONFIG);
    const out = await prepareOut(home, repo, 'feature/14-login', 'release/2.0');
    const files = out.split('\n').filter((l) => l.startsWith('K\t')).map((l) => l.split('\t'));
    assert.deepEqual(files, [
      ['K', join(home, '.claude/settings.json'), b64(HOOK_COMMAND('user'))],
      ['K', join(repo, '.claude/settings.json'), b64(HOOK_COMMAND('project'))],
      ['K', join(repo, '.claude/settings.local.json'), b64(HOOK_COMMAND('local'))],
    ]);
    assert.deepEqual(worktreeHook(out), { command: 'user', file: join(home, '.claude/settings.json') });
  }));

test("a settings file that does not mention WorktreeCreate is not printed; the machine's tmux folder is the one read", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(home, '.claude/settings.json'), HOOK_COMMAND('of ~/.claude'));
    write(join(home, '.claude-twb/settings.json'), HOOK_COMMAND('of the tmux folder'));
    write(join(repo, '.claude/settings.json'), '{ "permissions": {} }');
    const out = await prepareOut(home, repo, 'w', '', {}, tmuxWithConfigDir(home, join(home, '.claude-twb')));
    assert.deepEqual(out.split('\n').filter((l) => /^[KP]\t/.test(l)).map((l) => l.split('\t')[1]), [join(home, '.claude-twb/settings.json')]);
  }));

/** An enabled plugin `koalarnes@koalarnes` with the hook in its version folders, as Claude Code caches them. */
function enabledPlugin(home: string, repo: string, versions: string[], command = 'node "${CLAUDE_PLUGIN_ROOT}/hook.mjs"'): string[] {
  write(join(repo, '.claude/settings.json'), JSON.stringify({ enabledPlugins: { 'koalarnes@koalarnes': true } }));
  return versions.map((v) => {
    const root = join(home, '.claude/plugins/cache/koalarnes/koalarnes', v);
    write(join(root, 'hooks/hooks.json'), HOOK_COMMAND(command));
    return root;
  });
}

test("an enabled plugin's hook file is printed with the plugin root from installed_plugins.json, else the newest version folder", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    const [old, current] = enabledPlugin(home, repo, ['0.8.1', '0.10.0']);
    utimesSync(join(old, 'hooks/hooks.json'), new Date(2020, 0, 1), new Date(2020, 0, 1));
    const rows = (out: string) => out.split('\n').filter((l) => l.startsWith('P\t')).map((l) => l.split('\t'));
    const text = b64(HOOK_COMMAND('node "${CLAUDE_PLUGIN_ROOT}/hook.mjs"'));
    // Not listed: the version folder written last.
    assert.deepEqual(rows(await prepareOut(home, repo, 'feature/14-login', 'release/2.0')), [['P', current, join(current, 'hooks/hooks.json'), text]]);
    // Listed: the folder it names, whichever is newer; a project entry of another repository does not count.
    const listed = (...entries: object[]) =>
      write(join(home, '.claude/plugins/installed_plugins.json'), JSON.stringify({ version: 2, plugins: { 'koalarnes@koalarnes': entries, 'other@koalarnes': [{ scope: 'user', installPath: '/x' }] } }, null, 2));
    listed({ scope: 'project', projectPath: '/elsewhere', installPath: current }, { scope: 'user', installPath: old, entryDeclarations: { strict: true } });
    assert.deepEqual(rows(await prepareOut(home, repo, 'feature/15-otra', 'release/2.0')), [['P', old, join(old, 'hooks/hooks.json'), text]]);
    // This repository's own project entry wins over the user's.
    listed({ scope: 'user', installPath: old }, { scope: 'project', projectPath: repo, installPath: current });
    assert.deepEqual(rows(await prepareOut(home, repo, 'feature/16-mas', 'release/2.0')), [['P', current, join(current, 'hooks/hooks.json'), text]]);
    assert.deepEqual(worktreeHook(await prepareOut(home, repo, 'feature/17-aun', 'release/2.0')), { command: 'node "${CLAUDE_PLUGIN_ROOT}/hook.mjs"', root: current, file: join(current, 'hooks/hooks.json') });
  }));

test('a plugin that is not enabled, or one without the hook, is not printed', () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(home, '.claude/settings.json'), JSON.stringify({ enabledPlugins: { 'koalarnes@koalarnes': false, 'plain@koalarnes': true } }));
    write(join(home, '.claude/plugins/cache/koalarnes/koalarnes/0.8.1/hooks/hooks.json'), HOOK_SETTINGS);
    write(join(home, '.claude/plugins/cache/koalarnes/plain/1.0.0/hooks/hooks.json'), '{ "hooks": { "Stop": [] } }');
    assert.doesNotMatch(await prepareOut(home, repo, 'feature/14-login', 'release/2.0'), /^[KP]\t/m);
  }));

test('the hook of a settings file is the first command of WorktreeCreate; a file that cannot be read, or has none, is said', () => {
  const row = (file: string, text: string) => `K\t${file}\t${b64(text)}`;
  const two = JSON.stringify({ hooks: { Stop: [], WorktreeCreate: [{ hooks: [{ type: 'http', url: 'x' }, { type: 'command', command: 'first' }, { type: 'command', command: 'second' }] }] } });
  assert.deepEqual(worktreeHook(row('/a/settings.json', two)), { command: 'first', file: '/a/settings.json' });
  assert.deepEqual(worktreeHook(`S\tx\n${row('/a', '{ "hooks": {} }')}\n${row('/b', HOOK_COMMAND('b'))}\nH`), { command: 'b', file: '/b' });
  assert.throws(() => worktreeHook(row('/a/settings.json', '{ "hooks": { "WorktreeCreate": [ ')), /^Error: No se ha podido leer el hook WorktreeCreate de \/a\/settings\.json$/);
  // An unreadable file does not hide a later one that Claude Code would read.
  assert.deepEqual(worktreeHook(`${row('/a', '{')}\n${row('/b', HOOK_COMMAND('b'))}`), { command: 'b', file: '/b' });
  assert.throws(() => worktreeHook(row('/a/settings.json', '{ "hooks": { "WorktreeCreate": [] } }')), /El hook WorktreeCreate de \/a\/settings\.json no tiene ningún comando/);
  assert.throws(() => worktreeHook('H\n'), /No se ha encontrado el hook WorktreeCreate/);
});

// ---------------------------------------------------------------- the same search for WorktreeRemove

const REMOVE = (...hooks: object[]) => JSON.stringify({ hooks: { WorktreeRemove: [{ hooks }] } });

/** An enabled plugin `<name>@market` with one hook file, as Claude Code caches it; returns its root. */
function cachedPlugin(home: string, name: string, hooks: string): string {
  const root = join(home, '.claude/plugins/cache/market', name, '1.0.0');
  write(join(root, 'hooks/hooks.json'), hooks);
  return root;
}

test("the search for WorktreeRemove finds it in the user's settings, the project's and an enabled plugin's, and takes no WorktreeCreate", () =>
  withHome(async (home) => {
    const { repo } = fixture(home);
    write(join(home, '.claude/settings.json'), REMOVE({ type: 'command', command: 'user' }));
    write(join(repo, '.claude/settings.json'), JSON.stringify({ ...JSON.parse(REMOVE({ type: 'command', command: 'project', timeout: 30 })), enabledPlugins: { 'clean@market': true, 'maker@market': true } }));
    write(join(repo, '.claude/settings.local.json'), HOOK_COMMAND('only creates'));
    const clean = cachedPlugin(home, 'clean', REMOVE({ type: 'command', command: 'plugin' }));
    cachedPlugin(home, 'maker', HOOK_COMMAND('only creates too'));
    // The search as the scripts run it: in the repository, with the main checkout known.
    const out = await sh(`${prelude(repo, 'exit 9', NO_TMUX)}main=$top; ${hookScript('WorktreeRemove', true)}`, home);
    assert.deepEqual(commandHooks(out, 'WorktreeRemove'), [
      { command: 'user', timeout: 600, file: join(home, '.claude/settings.json') },
      { command: 'project', timeout: 30, file: join(repo, '.claude/settings.json') },
      { command: 'plugin', timeout: 600, root: clean, file: join(clean, 'hooks/hooks.json') },
    ]);
    assert.equal(out.split('\n').filter((l) => /^[KP]\t/.test(l)).length, 3);
  }));

test('every command hook of the event is given with its time limit, its plugin and its file, each once', () => {
  const k = (file: string, text: string) => `K\t${file}\t${b64(text)}`;
  const p = (root: string, file: string, text: string) => `P\t${root}\t${file}\t${b64(text)}`;
  const two = JSON.stringify({
    hooks: {
      WorktreeCreate: [{ hooks: [{ type: 'command', command: 'creates' }] }],
      WorktreeRemove: [{ hooks: [{ type: 'http', url: 'x' }, { type: 'command', command: 'first', timeout: 5 }, { type: 'command', command: '   ' }] }, { hooks: [{ type: 'command', command: 'second', timeout: 'soon' }] }],
    },
  });
  const plugin = REMOVE({ type: 'command', command: 'first' });
  // A plugin two settings files enable is printed twice, and so is a command two files declare.
  const out = [k('/a', two), p('/root', '/root/hooks.json', plugin), p('/root', '/root/hooks.json', plugin), k('/b', REMOVE({ type: 'command', command: 'second' })), k('/broken', '{'), 'H'].join('\n');
  assert.deepEqual(commandHooks(out, 'WorktreeRemove'), [
    { command: 'first', timeout: 5, file: '/a' },
    { command: 'second', timeout: 600, file: '/a' },
    { command: 'first', timeout: 600, root: '/root', file: '/root/hooks.json' },
  ]);
});

test("the hook's line runs it in the repository with its worktree and folder on its input, enters what it prints and starts the agent; a failing hook starts nothing", () =>
  withHome(async (home) => {
    // A folder and a worktree name with a quote and a space: each reaches the hook as it is.
    const folder = join(home, "it's a repo");
    mkdirSync(folder);
    const worktree = "w'x y";
    const hook = { command: 'cat > "$CLAUDE_PROJECT_DIR/in.json"; printf "%s\\n" "$CLAUDE_PROJECT_DIR/wt $CLAUDE_PLUGIN_ROOT"; mkdir -p "$CLAUDE_PROJECT_DIR/wt $CLAUDE_PLUGIN_ROOT"', root: join(home, "pl ug'in"), file: 'f' };
    write(join(home, 'bin/agy'), '#!/bin/sh\npwd; for a in "$@"; do printf "[%s]" "$a"; done; echo\n');
    chmodSync(join(home, 'bin/agy'), 0o755);
    const line = hookLine(hook, folder, worktree) + `agy --mode auto -i ${shQuote("di 'hola'")}`;
    const ran = await sh(line, home, { PATH: `${join(home, 'bin')}:${process.env.PATH}` });
    const made = join(folder, `wt ${hook.root}`);
    assert.deepEqual(ran.trim().split('\n'), [realpathSync(made), "[--mode][auto][-i][di 'hola']"]);
    assert.deepEqual(JSON.parse(readFileSync(join(folder, 'in.json'), 'utf8')), { hook_event_name: 'WorktreeCreate', name: worktree, cwd: folder });
    // Without a plugin there is no CLAUDE_PLUGIN_ROOT; a hook that fails, or prints nothing, leaves agy unstarted.
    assert.doesNotMatch(hookLine({ command: 'true', file: 'f' }, folder, 'w'), /CLAUDE_PLUGIN_ROOT/);
    for (const command of ['echo "no va" >&2; exit 1', 'true']) {
      const failed = hookLine({ command, file: 'f' }, folder, 'w') + 'agy --mode auto';
      const out = await sh(`(${failed}) 2>&1 || true`, home, { PATH: `${join(home, 'bin')}:${process.env.PATH}` });
      assert.equal(out.includes('[--mode]'), false, command);
      assert.equal(out.includes('no va'), command !== 'true');
    }
  }));
