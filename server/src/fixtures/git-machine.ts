// A machine with real git in a throwaway HOME, as the tests of the worktrees have it: the hub's
// scripts run on its /bin/sh, and no tmux answers on it.

import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { TmuxError } from '../exec.js';

// The environment of every child is built from scratch: no inherited GIT_* variable (a GIT_DIR
// from a git hook would point these scripts, which delete folders and branches, at the real
// repository), no TMUX, and a HOME of its own.
export const env = (home: string, extra: Record<string, string> = {}) => ({ PATH: process.env.PATH, HOME: home, ...extra });

export const git = (home: string, cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, ...args], { env: env(home), stdio: 'pipe' }).toString().trim();

export const write = (path: string, text: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

/** The machine's tmux for the scripts: none (a command that fails), so no test reaches a real tmux server. */
export const NO_TMUX = 'false';

/** The machine as the hub drives it, on /bin/sh in the throwaway HOME. */
export const machine = (home: string, extra: Record<string, string> = {}, tmux = NO_TMUX) => ({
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

export async function withHome(fn: (home: string) => Promise<void>): Promise<void> {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'twb-git-')));
  try {
    await fn(home);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

/** A bare origin with master and a clone of it at home/repo, as a machine has it. */
export function fixture(home: string): { bare: string; repo: string } {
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
export function worktree(home: string, repo: string, name = 'feature-14-login', branch = name): string {
  const path = join(repo, '.claude/worktrees', name);
  git(home, repo, 'worktree', 'add', '-q', '--no-track', '-b', branch, path, 'origin/master');
  return path;
}

export function commit(home: string, at: string, file: string): void {
  write(join(at, file), file);
  git(home, at, 'add', file);
  git(home, at, 'commit', '-qm', file);
}
