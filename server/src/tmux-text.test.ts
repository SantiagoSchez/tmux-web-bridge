import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { ProjectList } from '../../shared/types.js';
import { folderWindow, openSpace, runAction, type MachineFolders } from './actions.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';
import { launchTask, targetFolder } from './tasks.js';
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
  // Panes run no shell, but for those of a launch (see withAgent).
  await exec.run(['set-option', '-g', 'default-command', IDLE]);
  // The agent of a launch: it stays running under the name of Claude Code.
  mkdirSync(join(dir, 'bin'));
  writeFileSync(join(dir, 'bin/claude'), `#!${process.execPath}\nprocess.title = 'claude';\nsetInterval(() => {}, 1000);\n`, { mode: 0o755 });
});

const IDLE = 'exec sleep 600';

/** Runs `launch` with new panes running a shell that finds that agent: a launch ends once its agent runs. */
async function withAgent<T>(launch: () => Promise<T>): Promise<T> {
  await exec.run(['set-option', '-g', 'default-command', `PATH=${join(dir, 'bin')}:/usr/bin:/bin exec /bin/sh`]);
  try {
    return await launch();
  } finally {
    await exec.run(['set-option', '-g', 'default-command', IDLE]);
  }
}

after(async () => {
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  // What ran in the panes may still be writing here as they are closed.
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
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
const asArgument = (path: string) => path.replace(/#+(\[?)/g, (run, style) => (style ? run : run + run)).replace(/;$/, '\\;');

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

test('a subfolder with a TAB in its name opens as itself, beside its sibling with its space open', { skip }, async () => {
  const parent = folder('subs');
  const [sibling, path] = [join(parent, 'tabbed'), join(parent, 'tabbed\tb')];
  mkdirSync(sibling);
  mkdirSync(path);
  const machine: MachineFolders = { folders: [{ name: 'subs', path: parent, subfolders: true }], command: '' };
  const first = (await runAction(host, { op: 'openProject', folder: parent, sub: 'tabbed' }, null, machine)) as { session: string };

  const list = (await runAction(host, { op: 'listProjects' }, null, machine)) as ProjectList;
  assert.deepEqual(list.folders[0].children, ['tabbed', 'tabbed\tb']);
  const second = (await runAction(host, { op: 'openProject', folder: parent, sub: list.folders[0].children[1] }, null, machine)) as { session: string };

  assert.notEqual(second.session, first.session);
  assert.equal(await show(second.session, '#{session_name}'), 'tabbed-b');
  assert.equal(await paneFolder(`${second.session}:`, path), path);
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

  const res = await withAgent(() => launchTask(host, machine, { prompt: 'hola', name: 'done;', target: { folder: path } }));

  assert.equal(await show(res.pane, '#{window_name}'), 'done;');
  assert.equal(await paneFolder(res.pane, path), path);
});

test('a task in a temporary folder names its window as given, ending in «;»', { skip }, async () => {
  const res = await withMachineEnv(dir, () => withAgent(() => launchTask(host, { folders: [], command: 'claude' }, { prompt: 'hola', name: 'done;', target: { temp: true } })));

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
  // tmux's parser skips the blanks after a new line and takes a '#' there for a comment, inside quotes too.
  ['a folder with a new line followed by a space', 'nl\n  indented', 'indented'],
  ['a folder with a new line followed by a TAB', 'nl\n\ttabbed', 'tabbed'],
  ['a folder with a new line followed by a style', 'nl\n#[x]', 'style'],
  ['a folder with a new line followed by a style and another line', 'nl\n#[x\nrest', 'rest'],
  ['a folder with a carriage return before a new line and a blank', 'cr\r\n crlf', 'crlf'],
  ['a folder with a backslash before a new line and an n', 'bs\\\nn \\n', 'backslash'],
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

test('without the kit, a folder ending in a new line is reloaded in itself, not in its sibling without it', { skip }, async () => {
  const sibling = folder('twin');
  const path = `${sibling}\n`;
  mkdirSync(path);
  const [window, pane, pid] = (await tmux('new-window', '-d', '-P', '-F', '#{window_id} #{pane_id} #{pane_pid}', '-t', 'base:', '-c', asArgument(path))).split(' ');
  assert.equal(await paneFolder(pane, path), path);

  await runAction(host, { op: 'reloadWindow', window });

  assert.notEqual(await show(pane, '#{pane_pid}'), pid);
  assert.equal(await paneFolder(pane, path), path);
});

/** A folder with subfolders that holds `name` and its sibling ending in two spaces, as a machine's only folder. */
function spacedSiblings(name: string, command = '') {
  const root = mkdtempSync(join(dir, 'g-'));
  const plain = join(root, name);
  const spaced = `${plain}  `;
  mkdirSync(plain);
  mkdirSync(spaced);
  return { root, plain, spaced, machine: { folders: [{ name: 'group', path: root, subfolders: true }], command } satisfies MachineFolders };
}

test('a folder ending in spaces opens as a space of its own, with the space of its sibling open', { skip }, async () => {
  const { root, plain, spaced, machine } = spacedSiblings('trail');
  const open = (sub: string) => runAction(host, { op: 'openProject', folder: root, sub }, null, machine);
  const windows = async (session: string) => (await tmux('list-windows', '-t', session, '-F', '#{window_id}')).split('\n').length;

  const first = (await open('trail')) as { session: string };
  const second = (await open('trail  ')) as { session: string };

  assert.notEqual(second.session, first.session);
  assert.equal(await show(second.session, '#{session_name}'), 'trail  ');
  assert.equal(await paneFolder(`${second.session}:`, spaced), spaced);
  assert.equal(await windows(first.session), 1);
  assert.equal(await paneFolder(`${first.session}:`, plain), plain);
  // Opened again, each finds its own space: a new window there, in its folder.
  for (const [sub, path, session] of [['trail  ', spaced, second.session], ['trail', plain, first.session]]) {
    const again = (await open(sub)) as { window: string; pane: string };
    assert.equal(await show(again.pane, '#{session_id}'), session);
    assert.equal(await paneFolder(again.pane, path), path);
  }
});

test('a task for the open space of a folder ending in spaces starts in that folder', { skip }, async () => {
  const { root, spaced, machine } = spacedSiblings('spaced-task', 'claude');
  const space = await openSpace(host, machine, { folder: root, sub: 'spaced-task  ' });

  const res = await withAgent(() => launchTask(host, machine, { prompt: 'hola', target: { folder: root, sub: 'spaced-task  ' } }));

  assert.equal(res.session, space.session);
  assert.equal(await paneFolder(res.pane, spaced), spaced);
});

test("the folder of a task in an open space whose pane is in a folder ending in spaces is that folder", { skip }, async () => {
  const { spaced } = spacedSiblings('spaced-target');
  const session = await tmux('new-session', '-d', '-P', '-F', '#{session_id}', '-s', 'target', '-c', spaced);
  assert.equal(await paneFolder(`${session}:`, spaced), spaced);
  // The host is not polling: what targetFolder reads of the tree is that the space is open.
  const open = { name: host.name, exec, snapshot: { sessions: [{ id: session }] } } as unknown as HostMonitor;

  assert.equal(await targetFolder(open, { folders: [], command: '' }, { session }), spaced);
});

test('a name typed with stray spaces for a space, new or renamed, loses them', { skip }, async () => {
  const { session } = (await runAction(host, { op: 'newSession', name: '  typed  ' })) as { session: string };
  assert.equal(await show(session, '#{session_name}'), 'typed');

  await runAction(host, { op: 'renameSession', session, name: '  retyped  ' });
  assert.equal(await show(session, '#{session_name}'), 'retyped');
});
