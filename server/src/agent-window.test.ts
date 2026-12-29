import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { findAgentWindow } from '../../shared/agent-messages.js';
import { openAgentWindow } from './agent-window.js';
import type { MachineFolders } from './actions.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';

// The window the hub opens for a message of an agent, against a real tmux: where it starts,
// what it is called, what is typed into it and which window an attached client goes on seeing.

/** The tmux of this machine, if it has one: without it, these tests are skipped. */
function findTmux(): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = findTmux();
const skip = !realTmux && 'no tmux here';
// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? realpathSync(mkdtempSync('/tmp/twb-window-')) : '';
let exec: TmuxExec;
let host: HostMonitor;

before(async () => {
  if (!realTmux) return;
  // A server of its own (TMUX unset, its own TMUX_TMPDIR and socket, no tmux.conf), with a
  // HOME of its own too: no kit is found in it, and `~` is the test's folder.
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE CLAUDE_CONFIG_DIR COPILOT_HOME\nexport TMUX_TMPDIR=${dir} HOME=${dir} SHELL=/bin/sh\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const machine: HostConfig = { id: 'dev-box', name: 'Dev box', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
  host.stop(); // each test reads tmux itself; nothing polls
  await exec.run(['new-session', '-d', '-s', 'base', '-x', '200', '-y', '50']);
  // Panes run no shell: what is typed into one is echoed there and runs nothing.
  await exec.run(['set-option', '-g', 'default-command', 'exec cat']);
});

after(async () => {
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

const tmux = async (...args: string[]) => (await exec.run(args)).replace(/\n$/, '');
const show = (target: string, format: string) => tmux('display-message', '-p', '-t', target, format);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** What a read gives once it is what is waited for, or after two seconds: tmux and the pane take their time. */
async function until(read: () => Promise<string>, expected: (value: string) => boolean): Promise<string> {
  let value = '';
  for (let i = 0; i < 40; i++) {
    value = await read();
    if (expected(value)) break;
    await wait(50);
  }
  return value;
}

/** The folder the pane's process is in (until it has started, tmux reports another). */
const paneFolder = (pane: string, expected: string) => until(() => show(pane, '#{pane_current_path}'), (v) => v === expected);

/** What the pane shows: the command typed into it, echoed. */
const screen = (pane: string) => until(() => tmux('capture-pane', '-p', '-J', '-t', pane), (v) => v.trim() !== '');

/** A new folder of that name, in a parent of its own. */
function folder(name: string): string {
  const path = join(mkdtempSync(join(dir, 'f-')), name);
  mkdirSync(path);
  return path;
}

const added = (path: string, extra: { subfolders?: boolean } = {}) => ({ name: path.split('/').pop()!, path, ...extra });
const machine = (folders: MachineFolders['folders'], command = 'claude'): MachineFolders => ({ folders, command });

/** An open session in that folder, with one window, `server`. */
async function openedSpace(name: string, path: string): Promise<void> {
  await exec.run(['new-session', '-d', '-s', name, '-c', path, '-n', 'server', '-x', '200', '-y', '50']);
}

async function open(space: string, windowName: string, folders: MachineFolders) {
  await host.refresh();
  return openAgentWindow(host, folders, { space, windowName });
}

const sessionNames = async () => (await tmux('list-sessions', '-F', '#{session_name}')).split('\n').sort();

test('in an open session the window starts in the folder of its name, and the current window stays', { skip }, async () => {
  const shop = folder('shop');
  const elsewhere = folder('elsewhere');
  await openedSpace('shop', elsewhere);

  const opened = await open('shop', 'checkout', machine([added(shop)]));

  assert.equal(await show(opened.pane, '#{session_name}\t#{window_name}\t#{window_id}'), `shop\tcheckout\t${opened.window}`);
  assert.equal(await paneFolder(opened.pane, shop), shop);
  assert.equal(await show('=shop:', '#{window_name}'), 'server', 'a client attached to the session keeps its window');
  // Pinned as a name the hub chose, not as a generated title that the first prompt would replace.
  assert.equal(await show(opened.pane, '#{@name_pinned} #{@name_auto}'), '1 ');
  assert.match(await screen(opened.pane), /^claude --permission-mode auto$/m);
  assert.equal(opened.agent, 'claude');
  assert.equal(opened.serverPid, Number(await show(opened.pane, '#{pid}')));
});

test('in an open session with no folder of its name the window starts in the folder the session is in', { skip }, async () => {
  const work = folder('work');
  await openedSpace('tools', work);

  const opened = await open('tools', 'tests', machine([added(folder('other'))]));

  assert.equal(await show(opened.pane, '#{session_name} #{window_name}'), 'tools tests');
  assert.equal(await paneFolder(opened.pane, work), work);
  assert.equal(await show('=tools:', '#{window_name}'), 'server', 'a client attached to the session keeps its window');
  assert.equal(await show(opened.pane, '#{@name_pinned} #{@name_auto}'), '1 ');
});

test('in an open session whose folder is gone no window opens: the agent starts nowhere else', { skip }, async () => {
  const work = folder('work');
  await openedSpace('moved', work);
  const gone = folder('moved');
  rmSync(gone, { recursive: true });

  await assert.rejects(open('moved', 'tests', machine([added(gone)])), { message: `La carpeta ${gone} no está en Dev box` });

  assert.equal(await show('=moved:', '#{session_windows}'), '1');
});

test('in an open session two folders of its name are none', { skip }, async () => {
  const work = folder('work');
  await openedSpace('site', work);

  const opened = await open('site', 'tests', machine([added(folder('site')), added(folder('site'))]));

  assert.equal(await paneFolder(opened.pane, work), work);
});

test('the window keeps the whole name it was given, and tmux expands none of it', { skip }, async () => {
  await openedSpace('names', folder('names'));
  const marker = join(dir, 'ran');
  const name = `pay #(touch ${marker}) #{pid} ##[bg=red] y;`;

  const opened = await open('names', name, machine([]));

  assert.equal(await show(opened.pane, '#{window_name}'), name);
  await wait(300);
  assert.equal(existsSync(marker), false);
});

test('a name with a backslash is found again by the name it was given, and opened again under the same one', { skip }, async () => {
  await openedSpace('slashes', folder('slashes'));
  const name = String.raw`fix a\b for $x`;
  const find = async (windowName: string) => {
    await host.refresh();
    return findAgentWindow(host.snapshot.sessions, { space: 'slashes', windowName }).kind;
  };

  const first = await open('slashes', name, machine([]));
  const stored = await show(first.pane, '#{window_name}');
  // There, with a bare `cat` and no agent: not missing.
  assert.equal(await find(name), 'no-agent');

  // Closed, and asked for by the name as the hub read it from tmux.
  await tmux('kill-window', '-t', first.window);
  const again = await open('slashes', stored, machine([]));

  assert.equal(await show(again.pane, '#{window_name}'), stored);
  assert.equal(await find(name), 'no-agent');
});

test('a session that is not open opens from the added folder of its name, under the name a folder gives it', { skip }, async () => {
  const path = folder('my.app');

  const opened = await open('my.app', 'tests', machine([added(path)], 'agy'));

  assert.equal(await show(opened.pane, '#{session_name} #{window_name} #{session_windows}'), 'my-app tests 1');
  assert.equal(await paneFolder(opened.pane, path), path);
  assert.equal(await show(opened.pane, '#{@name_pinned} #{@name_auto}'), '1 ');
  assert.match(await screen(opened.pane), /^agy --mode auto$/m);
  assert.equal(opened.agent, 'agy');
});

test('a session that is not open opens from a folder inside one with subfolders', { skip }, async () => {
  const projects = folder('projects');
  mkdirSync(join(projects, 'blog'));

  const opened = await open('blog', 'posts', machine([added(projects, { subfolders: true })]));

  assert.equal(await show(opened.pane, '#{session_name} #{window_name}'), 'blog posts');
  assert.equal(await paneFolder(opened.pane, join(projects, 'blog')), join(projects, 'blog'));
});

test('a command of the machine that starts no agent is not typed: Claude Code is', { skip }, async () => {
  const path = folder('docs');

  const opened = await open('docs', 'review', machine([added(path)], 'nvim .'));

  assert.match(await screen(opened.pane), /^claude --permission-mode auto$/m);
  assert.equal(opened.agent, 'claude');
});

test('a session that is not open and has no folder, or two, opens nothing', { skip }, async () => {
  const before = await sessionNames();
  await assert.rejects(open('nothing', 'tests', machine([added(folder('other'))])), /No hay ninguna carpeta «nothing» en Dev box/);
  await assert.rejects(open('twice', 'tests', machine([added(folder('twice')), added(folder('twice'))])), /Hay varias carpetas «twice» en Dev box/);
  assert.deepEqual(await sessionNames(), before);
});

test('a folder that is gone from the machine opens nothing, and says so', { skip }, async () => {
  const gone = join(dir, 'unmounted', 'disk');
  const before = await sessionNames();
  await assert.rejects(open('disk', 'tests', machine([added(gone)])), /La carpeta .*disk no está en Dev box/);
  assert.deepEqual(await sessionNames(), before);
});
