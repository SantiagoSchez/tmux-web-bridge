import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { runAction } from './actions.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';

// The reorder actions against a real tmux: what a session shows and where a linked window
// lives depend on tmux's own rules, which a fake tmux cannot answer for.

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
const dir = realTmux ? mkdtempSync('/tmp/twb-reorder-') : '';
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
  host.stop(); // runAction reads tmux itself; nothing polls
});

after(async () => {
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

const tmux = async (...args: string[]) => (await exec.run(args)).trim();

/** A new space with these windows; their ids by name, and the session's id. */
async function space(name: string, windows: string[]): Promise<{ id: string; w: Record<string, string> }> {
  await tmux('new-session', '-d', '-s', name, '-n', windows[0], '-x', '80', '-y', '24');
  for (const n of windows.slice(1)) await tmux('new-window', '-d', '-t', `=${name}:`, '-n', n);
  const w = Object.fromEntries((await tmux('list-windows', '-t', `=${name}`, '-F', '#{window_name}\t#{window_id}')).split('\n').map((l) => l.split('\t')));
  return { id: await tmux('display-message', '-p', '-t', `=${name}:`, '#{session_id}'), w };
}

const listed = (name: string) => tmux('list-windows', '-t', `=${name}`, '-F', '#{window_index} #{window_name}');
const shows = (name: string) => tmux('display-message', '-p', '-t', `=${name}:`, '#{window_name}');

test("moving a window keeps the window each session of the space shows (the machine's and the panel's)", { skip: !realTmux && 'no tmux here' }, async () => {
  const s = await space('espacio', ['claude', 'server', 'logs']);
  // The panel's terminal: a session grouped with the space, showing «claude»; the space shows «server».
  await tmux('new-session', '-d', '-t', '=espacio', '-s', '_tw-prueba');
  await tmux('select-window', '-t', `=_tw-prueba:${s.w.claude}`);
  await tmux('select-window', '-t', `=espacio:${s.w.server}`);

  await runAction(host, { op: 'orderWindows', session: s.id, windows: [s.w.server, s.w.logs, s.w.claude] });

  assert.equal(await listed('espacio'), '0 server\n1 logs\n2 claude');
  assert.equal(await shows('espacio'), 'server');
  assert.equal(await shows('_tw-prueba'), 'claude');
});

test('moving a window linked into another session leaves that session as it was', { skip: !realTmux && 'no tmux here' }, async () => {
  const s = await space('enlazado', ['one', 'two']);
  await space('otra', ['mine']);
  // «two» is also in «otra», which was used last: an unqualified window id resolves there.
  await tmux('link-window', '-s', s.w.two, '-t', '=otra:');
  await tmux('select-window', '-t', `=otra:${s.w.two}`);

  await runAction(host, { op: 'orderWindows', session: s.id, windows: [s.w.two, s.w.one] });

  assert.equal(await listed('enlazado'), '0 two\n1 one');
  assert.equal(await listed('otra'), '0 mine\n1 two');
});

test('two moves of one space sent at once end on the order the second one asked for', { skip: !realTmux && 'no tmux here' }, async () => {
  const s = await space('seguidas', ['a', 'b', 'c']);
  // Two «Bajar» on «a»: the panel computes the second on the order the first leaves.
  await Promise.all([
    runAction(host, { op: 'orderWindows', session: s.id, windows: [s.w.b, s.w.a, s.w.c] }),
    runAction(host, { op: 'orderWindows', session: s.id, windows: [s.w.b, s.w.c, s.w.a] }),
  ]);

  assert.equal(await listed('seguidas'), '0 b\n1 c\n2 a');
});

test("orderSpaces numbers the machine's spaces in the order received, leaving out the panel's sessions", { skip: !realTmux && 'no tmux here' }, async () => {
  // Spaces of its own, so the case runs alone too; with the others' as well when they ran.
  await space('primero', ['sh']);
  await space('ultimo', ['sh']);
  await tmux('new-session', '-d', '-t', '=primero', '-s', '_tw-orden');
  const all = (await tmux('list-sessions', '-F', '#{session_id}\t#{session_name}')).split('\n').map((l) => l.split('\t'));
  const order = all.filter(([, name]) => !name.startsWith('_tw-')).reverse();

  await runAction(host, { op: 'orderSpaces', sessions: order.map(([id]) => id) });

  const nums = Object.fromEntries((await tmux('list-sessions', '-F', '#{session_name}\t#{@space_num}')).split('\n').map((l) => l.split('\t')));
  assert.deepEqual(
    order.map(([, name]) => nums[name]),
    order.map((_, i) => String(i + 1)),
  );
  assert.equal(nums['_tw-orden'], '');
});
