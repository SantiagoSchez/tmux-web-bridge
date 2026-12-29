import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { PaneInfo } from '../../shared/types.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { paneFolders } from './files.js';
import { HostMonitor } from './host.js';

// Which folder the hub takes as a pane's, against a real tmux: the folder tmux reports is
// the one of the terminal's foreground process group, and the kit's @agent_cwd, when set,
// is Claude Code's own (see openspec/specs/pane-folder).

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? realpathSync(mkdtempSync('/tmp/twb-path-')) : '';
let exec: TmuxExec;
let host: HostMonitor;

before(() => {
  if (!realTmux) return;
  // A server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR and socket), and never their ~/.tmux.conf.
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir}\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const machine: HostConfig = { id: 'prueba', name: 'Prueba', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
  host.stop(); // the test polls with refresh()
});

after(async () => {
  if (!realTmux) return;
  host.stop();
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

const tmux = async (...args: string[]) => (await exec.run(args)).trim();

/** The pane as the hub has it after a poll, once its folder's git reading has come in. */
async function polled(id: string): Promise<PaneInfo> {
  const find = () => host.snapshot.sessions.flatMap((s) => s.windows).flatMap((w) => w.panes).find((p) => p.id === id);
  await host.refresh();
  for (let i = 0; i < 50 && !find()?.git; i++) await new Promise((r) => setTimeout(r, 100));
  const pane = find();
  assert.ok(pane, `the poll has no pane ${id}`);
  return pane;
}

test("a pane takes Claude's folder from @agent_cwd while it is set, and tmux's folder otherwise", { skip: !realTmux && 'no tmux here' }, async () => {
  // A repository on «main» and a linked worktree of it, as Claude Code's EnterWorktree leaves them.
  const repo = join(dir, 'shop');
  const worktree = join(repo, '.claude', 'worktrees', 'feature-12-login');
  mkdirSync(repo);
  const env = { PATH: process.env.PATH, HOME: dir };
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { env, stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'x');
  git('worktree', 'add', '-q', '-b', 'feature/12-login', worktree);
  // Only the worktree runs the harness and has an active change: the main folder has none.
  mkdirSync(join(worktree, '.claude'));
  writeFileSync(join(worktree, '.claude', 'ka.json'), '{}');
  mkdirSync(join(worktree, 'openspec', 'changes', 'add-login'), { recursive: true });
  writeFileSync(join(worktree, 'openspec', 'changes', 'add-login', 'proposal.md'), '# P');

  // The shell that started claude stays in the repository: tmux reports that folder.
  const pane = await tmux('new-session', '-d', '-P', '-F', '#{pane_id}', '-s', 'shop', '-c', repo, '-x', '80', '-y', '24');
  // Until the pane's process has started, tmux reports the folder of the client that made it.
  for (let i = 0; i < 50 && (await tmux('display-message', '-p', '-t', pane, '#{pane_current_path}')) !== repo; i++) await new Promise((r) => setTimeout(r, 100));
  let p = await polled(pane);
  assert.equal(p.path, repo);
  assert.deepEqual(p.git, { branch: 'main' });
  assert.equal(p.changes, undefined);

  // Claude entered the worktree and the kit published its folder.
  await tmux('set-option', '-p', '-t', pane, '@agent_cwd', worktree);
  p = await polled(pane);
  assert.equal(p.path, worktree);
  for (let i = 0; i < 50 && !p.git?.worktree; i++) p = await polled(pane);
  assert.deepEqual(p.git, { worktree: 'feature-12-login', branch: 'feature/12-login' });
  assert.deepEqual(p.changes?.map((c) => c.name), ['add-login']);
  // A relative path printed in the pane resolves against the worktree first.
  assert.equal(paneFolders(host, undefined, pane)[0], worktree);

  // Claude ended: the kit unset it, and the pane is the shell's folder again.
  await tmux('set-option', '-p', '-t', pane, '-u', '@agent_cwd');
  p = await polled(pane);
  assert.equal(p.path, repo);
  for (let i = 0; i < 50 && p.git?.branch !== 'main'; i++) p = await polled(pane);
  assert.deepEqual(p.git, { branch: 'main' });
  assert.equal(p.changes, undefined);
  assert.equal(paneFolders(host, undefined, pane)[0], repo);
});
