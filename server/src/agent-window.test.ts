import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { deliveredText, findAgentWindow } from '../../shared/agent-messages.js';
import type { ActivityEvent, WorktreeAt } from '../../shared/types.js';
import { AgentMessenger } from './agent-messenger.js';
import { AgentMessageStore, AgentRuleStore } from './agent-store.js';
import { openAgentWindow } from './agent-window.js';
import { PaneLocks } from './answers.js';
import type { MachineFolders } from './actions.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';

// The window the hub opens for a message of an agent, against a real tmux: where it starts,
// what it is called, that nothing is typed into it and which window an attached client goes on
// seeing. At the end, the whole path of such a message: the messenger, a shell slow to start and
// a fake agent that is given the message as its prompt.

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
  // Git runs hooks with GIT_DIR and the like, which would send these tests to the repository of the hook.
  for (const name of execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).split('\n')) delete process.env[name];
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
  // The panes' shells may still be saving their history as they are closed: a file they write
  // while the folder is being removed makes it fail, so it is removed again.
  for (let attempt = 0; ; attempt++) {
    try {
      rmSync(dir, { recursive: true, force: true });
      break;
    } catch (err) {
      if (attempt === 50) throw err;
      await wait(100);
    }
  }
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

/** What the pane shows a moment on: whatever was typed into it is echoed there. */
async function echoed(pane: string): Promise<string> {
  await wait(300);
  return (await tmux('capture-pane', '-p', '-J', '-t', pane)).trim();
}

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

async function open(space: string, windowName: string, folders: MachineFolders, options: Parameters<typeof openAgentWindow>[3] = {}, on = host) {
  await host.refresh();
  return openAgentWindow(on, folders, { space, windowName }, options);
}

const git = (path: string, ...args: string[]) =>
  void execFileSync('git', ['-C', path, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { env: { PATH: process.env.PATH, HOME: dir }, stdio: 'pipe' });

/** Makes a folder a repository with one commit. */
function repository(path: string): string {
  git(path, 'init', '-q', '-b', 'main');
  git(path, 'commit', '-q', '--allow-empty', '-m', 'x');
  return path;
}

/** A linked worktree of a repository, in a parent of its own or at `path`, as the hub keeps it. */
function linked(repo: string, name = 'pagos', path = join(mkdtempSync(join(dir, 'w-')), name)): WorktreeAt {
  git(repo, 'worktree', 'add', '-q', '--detach', path);
  return { folder: path, repo: join(repo, '.git') };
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
  assert.equal(await echoed(opened.pane), '', 'the messenger starts its agent');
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
  assert.equal(opened.agent, 'agy');
});

test('a session that is not open opens from a folder inside one with subfolders', { skip }, async () => {
  const projects = folder('projects');
  mkdirSync(join(projects, 'blog'));

  const opened = await open('blog', 'posts', machine([added(projects, { subfolders: true })]));

  assert.equal(await show(opened.pane, '#{session_name} #{window_name}'), 'blog posts');
  assert.equal(await paneFolder(opened.pane, join(projects, 'blog')), join(projects, 'blog'));
});

test('with a command of the machine that starts no agent, the window is for Claude Code', { skip }, async () => {
  const path = folder('docs');

  const opened = await open('docs', 'review', machine([added(path)], 'nvim .'));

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

// ---------------------------------------------------------------- an agent opened again

test('the window of an agent that worked in a worktree starts there, with its space open and with it closed', { skip }, async () => {
  const shop = repository(folder('worked'));
  const worktree = linked(shop, 'página de pagos');

  // Not open: the space opens with it.
  const first = await open('worked', 'pagos', machine([added(shop)]), { worktree });
  assert.equal(await show(first.pane, '#{session_name} #{window_name} #{session_windows}'), 'worked pagos 1');
  assert.equal(await paneFolder(first.pane, worktree.folder), worktree.folder);
  assert.deepEqual([first.newSpace, first.folder, first.worktree], ['worked', worktree.folder, 'its']);

  const second = await open('worked', 'otra', machine([added(shop)]), { worktree });
  assert.equal(await show(second.pane, '#{session_name} #{window_name} #{@name_pinned}'), 'worked otra 1');
  assert.equal(await paneFolder(second.pane, worktree.folder), worktree.folder);
  assert.equal(await show('=worked:', '#{window_name}'), 'pagos', 'a client attached to the session keeps its window');
  assert.deepEqual([second.folder, second.worktree], [worktree.folder, 'its']);
});

test('the worktree needs no added folder while the space is open; one that is not open still needs its folder', { skip }, async () => {
  const worktree = linked(repository(folder('loose')));
  const before = await sessionNames();
  await assert.rejects(open('loose', 'pagos', machine([]), { worktree }), { message: 'No hay ninguna carpeta «loose» en Dev box' });
  assert.deepEqual(await sessionNames(), before);

  await openedSpace('loose', folder('elsewhere'));
  const opened = await open('loose', 'pagos', machine([]), { worktree });
  assert.equal(await paneFolder(opened.pane, worktree.folder), worktree.folder);
});

test("a worktree deleted, a plain folder or another repository's worktree in its place: the window starts in the space's folder", { skip }, async () => {
  const shop = repository(folder('replaced'));
  await openedSpace('replaced', folder('elsewhere'));
  const deleted = linked(shop);
  rmSync(deleted.folder, { recursive: true });
  // Inside the main checkout, so that git still finds the same repository from it.
  const plain = linked(shop, 'x', join(shop, '.worktrees-x'));
  rmSync(plain.folder, { recursive: true });
  mkdirSync(plain.folder);
  const other = { ...linked(repository(folder('lib'))), repo: join(shop, '.git') };

  for (const [name, worktree] of Object.entries({ deleted, plain, other })) {
    const opened = await open('replaced', name, machine([added(shop)]), { worktree });
    assert.equal(await paneFolder(opened.pane, shop), shop, name);
    assert.deepEqual([opened.folder, opened.worktree], [shop, 'gone'], name);
  }
});

test('the folder of a window opened for no worktree is told, and nothing of a worktree', { skip }, async () => {
  const shop = folder('told');
  const opened = await open('told', 'tests', machine([added(shop)]));
  assert.equal(opened.folder, shop);
  assert.ok(!('worktree' in opened));
});

test('tmux expands nothing of the name of a worktree', { skip }, async () => {
  const shop = repository(folder('literal'));
  const marker = 'twb-window-ran';
  const worktree = linked(shop, `#{pid} #(touch ${marker}) ##[x] $HOME;`);

  for (const windowName of ['closed', 'open']) {
    const opened = await open('literal', windowName, machine([added(shop)]), { worktree });
    assert.equal(await paneFolder(opened.pane, worktree.folder), worktree.folder, windowName);
    assert.equal(opened.folder, worktree.folder, windowName);
  }
});

/** The machine with another answer to the scripts that run git, each with the time it was given. */
function answering(shell: (script: string, timeoutMs: number) => Promise<string>): HostMonitor {
  const asked = Object.create(exec, {
    shell: { value: (script: string, timeoutMs = 10_000, input?: Buffer) => (script.includes('rev-parse') ? shell(script, timeoutMs) : exec.shell(script, timeoutMs, input)) },
  }) as TmuxExec;
  return Object.create(host, { exec: { value: asked } }) as HostMonitor;
}

test('a machine that does not answer whether the worktree is there opens no window', { skip }, async () => {
  const shop = repository(folder('silent'));
  const worktree = linked(shop);
  const bin = mkdtempSync(join(dir, 'hung-'));
  writeFileSync(join(bin, 'git'), '#!/bin/sh\nexec sleep 5\n', { mode: 0o755 });
  const limits: number[] = [];
  const machines = {
    // A git that hangs, its 10 seconds made half a second.
    hangs: answering((script, timeoutMs) => (limits.push(timeoutMs), exec.shell(`PATH=${bin}:$PATH; ${script}`, timeoutMs / 20))),
    refuses: answering(() => exec.shell('exit 255')),
    // Nothing of the folder, and half of its line, which would name another repository.
    empty: answering(async () => 'H\t/home/u\n'),
    half: answering(async () => `H\t/home/u\nG\t${worktree.folder}\t${worktree.folder}\t${worktree.repo.slice(0, -2)}`),
  };
  const before = await sessionNames();
  const unanswered = { message: `Dev box no contesta si el worktree «${worktree.folder}» sigue ahí` };
  for (const [name, on] of Object.entries(machines)) await assert.rejects(open('silent', 'pagos', machine([added(shop)]), { worktree }, on), unanswered, `${name}, space closed`);
  assert.deepEqual(await sessionNames(), before);

  await openedSpace('silent', shop);
  for (const [name, on] of Object.entries(machines)) await assert.rejects(open('silent', 'pagos', machine([added(shop)]), { worktree }, on), unanswered, `${name}, space open`);
  assert.equal(await show('=silent:', '#{session_windows}'), '1');
  assert.deepEqual(limits, [10_000, 10_000]);
});

/** The machine whose scripts that run git come after `setup`, which breaks it. */
const broken = (setup: string) => answering((script, timeoutMs) => exec.shell(`${setup}; ${script}`, timeoutMs));

/** Shell words that put first in the PATH a `git` of that body. */
function stubbedGit(body: string): string {
  const bin = mkdtempSync(join(dir, 'git-'));
  writeFileSync(join(bin, 'git'), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  return `PATH=${bin}:$PATH`;
}
const realGit = execFileSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
/** A git configuration no git can read. */
function brokenConfig(): string {
  const path = join(mkdtempSync(join(dir, 'c-')), 'gitconfig');
  writeFileSync(path, '[');
  return `export GIT_CONFIG_GLOBAL=${path}`;
}

test('a git that fails on a worktree that is there opens no window', { skip }, async () => {
  const shop = repository(folder('failing'));
  const worktree = linked(shop);
  const machines = {
    'a broken configuration': broken(brokenConfig()),
    'git exits with an error': broken(stubbedGit('exit 128')),
    'no git dir': broken(stubbedGit(`case "$*" in *--absolute-git-dir*) exit 128;; esac\nexec ${realGit} "$@"`)),
  };
  const unanswered = { message: `Dev box no contesta si el worktree «${worktree.folder}» sigue ahí` };
  const refused = async (when: string) => {
    for (const [name, on] of Object.entries(machines)) await assert.rejects(open('failing', 'pagos', machine([added(shop)]), { worktree }, on), unanswered, `${name}, ${when}`);
    renameSync(worktree.repo, `${shop}.git`);
    await assert.rejects(open('failing', 'pagos', machine([added(shop)]), { worktree }), unanswered, `the repository out of reach, ${when}`);
    renameSync(`${shop}.git`, worktree.repo);
  };
  const before = await sessionNames();
  await refused('space closed');
  assert.deepEqual(await sessionNames(), before);

  await openedSpace('failing', shop);
  await refused('space open');
  assert.equal(await show('=failing:', '#{session_windows}'), '1');
});

test("only in added folders, a git that fails on the added folder opens no window, though it answers for the worktree", { skip }, async () => {
  const shop = repository(folder('halfway'));
  const worktree = linked(shop);
  await openedSpace('halfway', shop);
  const onShop = (then: string) => broken(stubbedGit(`[ "$2" = '${shop}' ] && ${then}\nexec ${realGit} "$@"`));
  const machines = {
    'git exits with an error': onShop('exit 128'),
    'no git dir': onShop('case "$*" in *--absolute-git-dir*) exit 128;; esac'),
  };
  for (const [name, on] of Object.entries(machines)) {
    await assert.rejects(open('halfway', 'pagos', machine([added(shop)]), { addedOnly: true, worktree }, on), { message: `Dev box no contesta si el worktree «${worktree.folder}» sigue ahí` }, name);
  }
  assert.equal(await show('=halfway:', '#{session_windows}'), '1');
});

test('a worktree deleted, or a plain folder in no repository in its place, is gone also where git fails', { skip }, async () => {
  const shop = repository(folder('broken-gone'));
  await openedSpace('broken-gone', shop);
  const deleted = linked(shop, 'x', join(shop, '.worktrees-x'));
  rmSync(deleted.folder, { recursive: true });
  const plain = linked(shop);
  rmSync(plain.folder, { recursive: true });
  mkdirSync(plain.folder);

  for (const [name, worktree] of Object.entries({ deleted, plain })) {
    const opened = await open('broken-gone', name, machine([added(shop)]), { worktree }, broken(brokenConfig()));
    assert.deepEqual([opened.folder, opened.worktree], [shop, 'gone'], name);
  }
});

test("only in added folders, a worktree of the added folder's repository counts wherever it lies, whatever of the repository the folder is", { skip }, async () => {
  const repo = repository(folder('repo'));
  mkdirSync(join(repo, 'part'));
  const worktree = linked(repo);
  const parent = mkdtempSync(join(dir, 'f-'));
  git(repo, 'worktree', 'add', '-q', '--detach', join(parent, 'tree'));

  for (const [space, path] of [['repo', repo], ['part', join(repo, 'part')], ['tree', join(parent, 'tree')]]) {
    for (const windowName of ['closed', 'open']) {
      const opened = await open(space, windowName, machine([added(path)]), { addedOnly: true, worktree });
      assert.equal(await paneFolder(opened.pane, worktree.folder), worktree.folder, `${space} ${windowName}`);
      assert.equal(opened.worktree, 'its');
    }
  }
});

test('only in added folders, a worktree of another repository, or one deleted, leaves the window in the added folder', { skip }, async () => {
  const shop = repository(folder('kept'));
  const plain = folder('plain');
  const other = linked(repository(folder('lib')));
  const deleted = linked(shop);
  rmSync(deleted.folder, { recursive: true });

  for (const [space, path, worktree, said] of [['kept', shop, other, 'not-added'], ['plain', plain, other, 'not-added'], ['kept', shop, deleted, 'gone']] as const) {
    for (const windowName of ['one', 'two']) {
      const opened = await open(space, `${windowName} ${said}`, machine([added(path)]), { addedOnly: true, worktree });
      assert.equal(await paneFolder(opened.pane, path), path, `${space} ${windowName}`);
      assert.deepEqual([opened.folder, opened.worktree], [path, said]);
    }
  }
});

test('only in added folders, with none of the name of the space, or two, no window opens in the worktree', { skip }, async () => {
  const shop = repository(folder('unadded'));
  const worktree = linked(shop);
  await openedSpace('unadded', shop);
  const refused = { message: 'No hay una sola carpeta «unadded» añadida en Dev box' };
  await assert.rejects(open('unadded', 'pagos', machine([added(folder('other'))]), { addedOnly: true, worktree }), refused);
  await assert.rejects(open('unadded', 'pagos', machine([added(shop), added(folder('unadded'))]), { addedOnly: true, worktree }), refused);
  assert.equal(await show('=unadded:', '#{session_windows}'), '1');
});

// ---------------------------------------------------------------- the whole path of a message

/** What the tests of the whole path run as `claude`: it keeps its last argument, the prompt, asks
 * whether it trusts a folder that holds a file `trust`, and then draws Claude Code's input box,
 * which keeps what is submitted to it (fixtures/fake-box.mjs). */
const AGENT = `#!${process.execPath}
const fs = require('node:fs');
fs.writeFileSync('prompt.part', process.argv[process.argv.length - 1]);
fs.renameSync('prompt.part', 'prompt');
process.title = 'claude';
const box = () => {
  process.argv[2] = JSON.stringify({ agent: 'claude', out: process.cwd() + '/submitted' });
  import(${JSON.stringify(join(import.meta.dirname, 'fixtures', 'fake-box.mjs'))});
};
if (!fs.existsSync('trust')) box();
else {
  process.stdout.write(fs.readFileSync(${JSON.stringify(join(import.meta.dirname, 'fixtures', 'claude-code', '2.1.358-trust.ansi'))}, 'utf8').replaceAll('\\n', '\\r\\n'));
  process.stdin.once('data', box);
}
`;

const bash = ((): string | null => {
  try {
    return execFileSync('/bin/sh', ['-c', 'command -v bash'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
})();
const noShell = skip || (!bash && 'no bash here');

/** Makes the panes opened from now on run bash, ready after 2 seconds; with `agent`, the fake one in its PATH. */
async function slowShells(agent = true): Promise<void> {
  const bin = join(dir, agent ? 'bin' : 'no-bin');
  mkdirSync(bin, { recursive: true });
  if (agent) writeFileSync(join(bin, 'claude'), AGENT, { mode: 0o755 });
  const script = join(dir, agent ? 'slow-shell' : 'bare-shell');
  writeFileSync(script, `#!/bin/sh\nsleep 2\nexport PATH=${bin}:/usr/bin:/bin HISTFILE=${join(dir, 'history')}\nexec ${bash} --norc --noprofile -i\n`, { mode: 0o755 });
  await exec.run(['set-option', '-g', 'default-command', `exec ${script}`]);
}

/** A hub's messenger on the test's tmux, with an open session `name` in a folder of that name, and an agent that sends. */
async function messaging(name: string) {
  const path = folder(name);
  await exec.run(['set-option', '-g', 'default-command', 'exec cat']);
  await openedSpace(name, path);
  // A program that goes by the agent's name, as tmux reads it.
  const sender = await tmux('new-window', '-d', '-P', '-F', '#{pane_id}', '-t', `${name}:`, '-n', 'sender', '-c', path, `exec ${bash} -c 'exec -a claude cat'`);
  await exec.run(['set-option', '-p', '-t', sender, '@agent', 'claude']);
  await exec.run(['set-option', '-p', '-t', sender, '@pane_icon', '🤖']);
  const data = mkdtempSync(join(dir, 'data-'));
  const messages = new AgentMessageStore(data);
  const locks = new PaneLocks();
  const messenger = new AgentMessenger({
    hosts: new Map([[host.id, host]]),
    messages,
    rules: new AgentRuleStore(data),
    tokens: { has: () => true },
    machineFolders: () => machine([added(path)]),
    push: { send: async () => 1 },
    activity: { add: (e) => ({ id: 1, at: Date.now(), ...e }) as ActivityEvent },
    locks,
    listed: () => [],
    cooldownMs: 0,
  });
  await host.refresh();
  /** Sends `text` to the window `tests` of the session and accepts it. */
  const send = async (text: string) => {
    const { id } = await messenger.send(host.id, { from: sender, to: { machine: host.id, session: name, window: 'tests' }, text });
    messenger.decide(id, 'accept');
    await messenger.idle();
    return id;
  };
  /** Looks at what waits, as the hub does, until `done` or the time is up. */
  const checkUntil = async (done: () => boolean, ms = 15_000) => {
    for (const end = Date.now() + ms; !done() && Date.now() < end; await wait(100)) await messenger.check();
    return done();
  };
  const get = (id: number) => messages.get(id)!;
  const prompt = () => (existsSync(join(path, 'prompt')) ? readFileSync(join(path, 'prompt'), 'utf8') : null);
  /** What was submitted to the agent's box, each of a text's lines. */
  const submitted = (): string[] => (existsSync(join(path, 'submitted')) ? readFileSync(join(path, 'submitted'), 'utf8').trim().split('\n').map((line) => (JSON.parse(line) as { text: string }).text) : []);
  return { path, messenger, send, checkUntil, get, prompt, submitted, locks };
}

const KIT = '~/tmux-web-bridge/host-kit/twb-agent.sh';
/** A message of exactly 8000 characters, of many lines and with what a shell reads. */
const LONG = `${'Revisa «it\'s» $HOME `id`; luego\n'.repeat(400).slice(0, 7997)}fin`;

test('the agent of a window opened for a message starts with it whole as its prompt, and a second message is pasted after it', { skip: noShell, timeout: 60_000 }, async () => {
  const at = await messaging('relay');
  await slowShells();
  assert.equal(LONG.length, 8000);

  const first = await at.send(LONG);
  const second = await at.send('segundo');
  assert.ok(await at.checkUntil(() => at.get(second).status === 'delivered'), JSON.stringify([at.get(first), at.get(second)].map((m) => [m.status, m.reason])));

  assert.equal(at.get(first).status, 'delivered');
  assert.equal(at.prompt(), deliveredText(at.get(first), KIT));
  assert.match(at.prompt()!, /^\[twb\] twb opened this agent for this message\.$/m);
  assert.deepEqual(at.submitted(), [deliveredText(at.get(second), KIT)]);
  await at.messenger.settled();
});

test('a message is not delivered, nor anything pasted, while its agent asks whether it trusts the folder', { skip: noShell, timeout: 60_000 }, async () => {
  const at = await messaging('untrusted');
  writeFileSync(join(at.path, 'trust'), '');
  await slowShells();

  const first = await at.send('primero');
  const second = await at.send('segundo');
  await at.checkUntil(() => at.prompt() !== null);
  await at.messenger.settled();
  await at.checkUntil(() => false, 1000);
  assert.deepEqual([at.get(first).status, at.get(first).prompted, at.get(second).status], ['accepted', true, 'accepted']);
  const { pane } = at.get(first).to;
  assert.match(await tmux('capture-pane', '-p', '-t', pane!), /Trust this folder\?/);
  assert.deepEqual(at.submitted(), []);

  // The owner answers.
  await exec.run(['send-keys', '-t', pane!, 'Enter']);

  assert.ok(await at.checkUntil(() => at.get(second).status === 'delivered'));
  assert.equal(at.get(first).status, 'delivered');
  assert.deepEqual(at.submitted(), [deliveredText(at.get(second), KIT)]);
});

test('closing the window while its agent starts ends the message, and the pane is given back', { skip: noShell, timeout: 60_000 }, async () => {
  const at = await messaging('closing');
  await slowShells();

  const id = await at.send('hola');
  // Once the line is typed, while the shell is still loading.
  await until(() => tmux('capture-pane', '-p', '-J', '-t', at.get(id).to.pane!), (v) => v.includes('twb-start'));
  await tmux('kill-window', '-t', at.get(id).to.window!);
  await at.messenger.settled();

  assert.deepEqual([at.get(id).status, at.get(id).failure, at.get(id).reason], ['failed', 'closed', 'El agente que twb abrió para el mensaje se cerró']);
  assert.ok(at.locks.take(host.id, at.get(id).to.pane!));
});

test('an agent that does not start ends the message with the reason, and its window stays', { skip: noShell, timeout: 60_000 }, async () => {
  const at = await messaging('broken');
  await slowShells(false);

  const id = await at.send('hola');
  await at.messenger.settled();

  const m = at.get(id);
  assert.deepEqual([m.status, m.failure], ['failed', 'not-started']);
  assert.match(m.reason!, /^La orden ha terminado sin arrancar el agente/);
  assert.equal(await show(m.to.pane!, '#{window_name}'), 'tests');
});
