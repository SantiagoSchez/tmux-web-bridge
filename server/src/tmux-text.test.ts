import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { folderWindow, openSpace, runAction, type MachineFolders } from './actions.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';
import { launchTask } from './tasks.js';
import { openTempSpace } from './temp.js';

// The folders and names the hub hands to tmux, against a real tmux: which arguments it
// expands as formats (`#(…)` runs a command) or cuts at a final ';' only tmux can answer.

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
const dir = realTmux ? realpathSync(mkdtempSync('/tmp/twb-text-')) : '';
let exec: TmuxExec;
let host: HostMonitor;

before(async () => {
  if (!realTmux) return;
  // A git hook's GIT_DIR would win over the folder of the worktree test.
  for (const v of execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).split('\n')) delete process.env[v];
  // A server of its own (TMUX unset, its own TMUX_TMPDIR and socket, no tmux.conf), with a
  // HOME of its own too: a command run by a format lands there, and no kit is found in it.
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE CLAUDE_CONFIG_DIR COPILOT_HOME\nexport TMUX_TMPDIR=${dir} HOME=${dir} SHELL=/bin/sh\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const machine: HostConfig = { id: 'prueba', name: 'Prueba', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
  host.stop(); // runAction reads tmux itself; nothing polls
  await exec.run(['new-session', '-d', '-s', 'base', '-x', '80', '-y', '24']);
  // Panes run no shell: what a launch types into one goes nowhere.
  await exec.run(['set-option', '-g', 'default-command', 'exec sleep 600']);
});

after(async () => {
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

const tmux = async (...args: string[]) => (await exec.run(args)).replace(/\n$/, '');
const show = (target: string, format: string) => tmux('display-message', '-p', '-t', target, format);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A new folder of that name, in a parent of its own. */
function folder(name: string): string {
  const path = join(mkdtempSync(join(dir, 'f-')), name);
  mkdirSync(path);
  return path;
}

/** The folder the pane's process is in, given it some time to get there (until it has started, tmux reports another). */
async function paneFolder(pane: string, expected: string): Promise<string> {
  let path = '';
  for (let i = 0; i < 40; i++) {
    path = await show(pane, '#{pane_current_path}');
    if (path === expected) break;
    await wait(50);
  }
  return path;
}

/** Whether a format ran `cd; touch <marker>`: tmux runs those in the background. */
async function ran(marker: string): Promise<boolean> {
  await wait(500);
  return existsSync(join(dir, marker));
}

const machineWith = (path: string, command = ''): MachineFolders => ({ folders: [{ name: path.split('/').pop()!, path }], command });

/** A folder as an argument of tmux, for the panes the tests make themselves. */
const asArgument = (path: string) => path.replace(/#/g, '##').replace(/;$/, '\\;');

/** Runs `fn` with a HOME and a temp dir inside the test's folder: what the hub's scripts on the machine see. */
async function withMachineEnv<T>(temp: string, fn: () => Promise<T>): Promise<T> {
  const { HOME, TMPDIR } = process.env;
  process.env.HOME = dir;
  process.env.TMPDIR = temp;
  try {
    return await fn();
  } finally {
    process.env.HOME = HOME;
    if (TMPDIR === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = TMPDIR;
  }
}

test('a folder named like a tmux command opens as a space of that name, there, and runs nothing', { skip }, async () => {
  const name = 'x#(cd; touch open)y';
  const path = folder(name);

  const first = (await runAction(host, { op: 'openProject', folder: path }, null, machineWith(path))) as { session: string };

  assert.equal(await show(first.session, '#{session_name}'), name);
  assert.equal(await paneFolder(`${first.session}:`, path), path);
  // Opened again, the space of that name is found: a new window there, not a second space.
  const again = (await runAction(host, { op: 'openProject', folder: path }, null, machineWith(path))) as { window: string; pane: string };
  assert.equal(await show(again.pane, '#{session_id}'), first.session);
  assert.equal(await paneFolder(again.pane, path), path);
  assert.equal(await ran('open'), false);
});

test('a new space and a new window in it take their name as given and start in the folder', { skip }, async () => {
  const path = folder('y#(cd; touch named)z');
  const machine = machineWith(path);
  const name = 'issue #{42} #(cd; touch named)';

  const space = await openSpace(host, machine, { folder: path }, name);
  const win = await folderWindow(host, machine, { session: space.session, folder: path }, name);

  for (const pane of [space.pane!, win.pane]) {
    assert.equal(await show(pane, '#{window_name}'), name);
    assert.equal(await paneFolder(pane, path), path);
  }
  assert.equal(await ran('named'), false);
});

test('a space created from the panel takes its name as given', { skip }, async () => {
  const name = 'new #{2} #(cd; touch created)';

  const { session } = (await runAction(host, { op: 'newSession', name })) as { session: string };

  assert.equal(await show(session, '#{session_name}'), name);
  assert.equal(await ran('created'), false);
});

test('a space renamed from the panel takes the name as given', { skip }, async () => {
  const session = await tmux('new-session', '-d', '-P', '-F', '#{session_id}', '-s', 'shop');
  const name = 'shop #{2} #(cd; touch respaced)';

  await runAction(host, { op: 'renameSession', session, name });

  assert.equal(await show(session, '#{session_name}'), name);
  assert.equal(await ran('respaced'), false);
});

test('a window created from the panel takes its name as given', { skip }, async () => {
  const session = await show('base:', '#{session_id}');
  const name = 'api #{2} #(cd; touch windowed)';

  const { window } = (await runAction(host, { op: 'newWindow', session, name })) as { window: string };

  assert.equal(await show(window, '#{window_name}'), name);
  assert.equal(await ran('windowed'), false);
});

test('a window renamed from the panel takes the name as given', { skip }, async () => {
  const window = await tmux('new-window', '-d', '-P', '-F', '#{window_id}', '-t', 'base:', '-n', 'api');
  const name = 'issue #{42} #(cd; touch renamed)';

  await runAction(host, { op: 'renameWindow', window, name });

  assert.equal(await show(window, '#{window_name}'), name);
  assert.equal(await ran('renamed'), false);
});

for (const name of ['done;', ';']) {
  test(`a window renamed «${name}» from the panel is named so`, { skip }, async () => {
    const window = await tmux('new-window', '-d', '-P', '-F', '#{window_id}', '-t', 'base:', '-n', 'api');

    await runAction(host, { op: 'renameWindow', window, name });

    assert.equal(await show(window, '#{window_name}'), name);
    assert.equal(await show(window, '#{@name_pinned}'), '1');
  });

  test(`a window created as «${name}» from the panel is named so`, { skip }, async () => {
    const session = await show('base:', '#{session_id}');

    const { window } = (await runAction(host, { op: 'newWindow', session, name })) as { window: string };

    assert.equal(await show(window, '#{window_name}'), name);
  });

  test(`a space renamed «${name}» from the panel is named so`, { skip }, async () => {
    const session = await tmux('new-session', '-d', '-P', '-F', '#{session_id}', '-s', 'ending');

    await runAction(host, { op: 'renameSession', session, name });

    assert.equal(await show(session, '#{session_name}'), name);
    await tmux('kill-session', '-t', session);
  });

  test(`a space created as «${name}» from the panel is named so`, { skip }, async () => {
    const { session } = (await runAction(host, { op: 'newSession', name })) as { session: string };

    assert.equal(await show(session, '#{session_name}'), name);
    await tmux('kill-session', '-t', session);
  });
}

test('a space opens on a folder ending in «;», and a new window of it too, under the names given', { skip }, async () => {
  const path = folder('semi;');
  const machine = machineWith(path);

  const space = await openSpace(host, machine, { folder: path }, 'done;');
  const win = await folderWindow(host, machine, { session: space.session, folder: path }, 'done;');

  assert.equal(await show(space.session, '#{session_name}'), 'semi;');
  for (const pane of [space.pane!, win.pane]) {
    assert.equal(await show(pane, '#{window_name}'), 'done;');
    assert.equal(await paneFolder(pane, path), path);
  }
});

test('a worktree whose name ends in «;» opens in a new space and in a new window, named so', { skip }, async () => {
  const repo = folder('repo');
  const worktree = join(repo, '..', 'wt;');
  const path = join(realpathSync(join(repo, '..')), 'wt;');
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { env: { PATH: process.env.PATH, HOME: dir }, stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'x');
  git('worktree', 'add', '-q', '-b', 'wt;', worktree);
  const machine = machineWith(repo);

  const first = (await runAction(host, { op: 'openWorktree', folder: repo, path }, null, machine)) as { session: string; pane: string };
  const second = (await runAction(host, { op: 'openWorktree', folder: repo, path, session: first.session }, null, machine)) as { pane: string };

  for (const pane of [first.pane, second.pane]) {
    assert.equal(await show(pane, '#{window_name}'), 'wt;');
    assert.equal(await paneFolder(pane, path), path);
  }
});

test('a task for the open space of a folder ending in «;» starts there, in a window of the name given', { skip }, async () => {
  const path = folder('task;');
  const machine = machineWith(path, 'claude');
  await openSpace(host, machine, { folder: path });

  const res = await launchTask(host, machine, { prompt: 'hola', name: 'done;', target: { folder: path } });

  assert.equal(await show(res.pane, '#{window_name}'), 'done;');
  assert.equal(await paneFolder(res.pane, path), path);
});

test('a task in a temporary folder names its window as given, ending in «;»', { skip }, async () => {
  const res = await withMachineEnv(dir, () => launchTask(host, { folders: [], command: 'claude' }, { prompt: 'hola', name: 'done;', target: { temp: true } }));

  assert.equal(await show(res.pane, '#{window_name}'), 'done;');
});

test('a temporary folder under a temp dir named like a tmux command is where its space and window start, and runs nothing', { skip }, async () => {
  const temp = folder('t#(cd; touch temp)');

  await withMachineEnv(temp, async () => {
    const space = await openTempSpace(host);
    const win = await openTempSpace(host, space.session);

    for (const made of [space, win]) {
      assert.ok(made.dir.startsWith(`${temp}/twb-tmp/`), made.dir);
      assert.equal(await paneFolder(made.pane, made.dir), made.dir);
      // An option's value is kept as given: the folder to remove is the real one.
      assert.equal(await show(made.window, '#{@twb_temp}'), made.dir);
    }
  });
  assert.equal(await ran('temp'), false);
});

test("without the kit, reloading a folder that holds another pane's id leaves that pane's program running", { skip }, async () => {
  const [victim, victimPid] = (await tmux('new-window', '-d', '-P', '-F', '#{pane_id} #{pane_pid}', '-t', 'base:')).split(' ');
  // A new line, the other pane's id and a TAB: a second line of a listing that carried folders.
  const path = folder(`a\n${victim}\tb`);
  const [window, pane, pid] = (await tmux('new-window', '-d', '-P', '-F', '#{window_id} #{pane_id} #{pane_pid}', '-t', 'base:', '-c', asArgument(path))).split(' ');
  assert.equal(await paneFolder(pane, path), path);

  await runAction(host, { op: 'reloadWindow', window });

  assert.equal(await show(victim, '#{pane_pid}'), victimPid);
  assert.notEqual(await show(pane, '#{pane_pid}'), pid);
  assert.equal(await paneFolder(pane, path), path);
});

for (const [what, name, marker] of [
  ['a folder named like a tmux command', 'x#(cd; touch reload)y', 'reload'],
  ['a folder with a TAB in its name', 'a\tcd; touch tab; b', 'tab'],
  ["a folder with quotes, a variable, a backslash and a format in its name", `it's "$HOME" \\ #{pane_id}`, 'quoted'],
  ['a folder whose name ends in a semicolon', 'semi;', 'semi'],
  ['a folder whose name ends in spaces', 'end  ', 'spaces'],
  ['a folder whose name ends in a new line', 'end\n', 'line'],
]) {
  test(`without the kit, reloading a window starts a new shell in ${what} and runs nothing`, { skip }, async () => {
    const path = folder(name);
    const [window, pane, pid] = (await tmux('new-window', '-d', '-P', '-F', '#{window_id} #{pane_id} #{pane_pid}', '-t', 'base:', '-c', asArgument(path))).split(' ');
    assert.equal(await paneFolder(pane, path), path);

    await runAction(host, { op: 'reloadWindow', window });

    assert.notEqual(await show(pane, '#{pane_pid}'), pid);
    assert.equal(await paneFolder(pane, path), path);
    assert.equal(await ran(marker), false);
  });
}

test('a name or a folder with # before a [ is kept as given, however many there are', { skip }, async () => {
  const path = folder('w#[x] ##[y] ###z');
  const space = await openSpace(host, machineWith(path), { folder: path });

  assert.equal(await show(space.session, '#{session_name}'), 'w#[x] ##[y] ###z');
  assert.equal(await paneFolder(space.pane!, path), path);
  await runAction(host, { op: 'reloadWindow', window: await show(space.pane!, '#{window_id}') });
  assert.equal(await paneFolder(space.pane!, path), path);
});
