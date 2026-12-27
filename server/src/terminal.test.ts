import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, afterEach, test } from 'node:test';
import type { WebSocket } from 'ws';
import type { Config, HostConfig } from './config.js';
import { ConnectionRegistry } from './connections.js';
import { TmuxExec, tmuxArg } from './exec.js';
import { HostMonitor } from './host.js';
import { openTerminal } from './terminal.js';

// The panel's terminal against a real tmux: which windows a grouped session shows, what a group
// does to them and what a name given to tmux comes out as are tmux's own rules.

/** A program of this machine, if it has it. */
function find(program: string): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', `command -v ${program}`], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = find('tmux');
const skip = !realTmux && 'no tmux here';
// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = realTmux ? mkdtempSync('/tmp/twb-terminal-') : '';

/** A browser's socket, as much of it as the terminal uses. */
class FakeSocket extends EventEmitter {
  readonly OPEN = 1;
  readyState = 1;
  bufferedAmount = 0;
  /** The control messages sent to the browser, without the terminal's output. */
  readonly control: Record<string, unknown>[] = [];
  output = '';
  send(data: string | Buffer): void {
    if (typeof data === 'string') this.control.push(JSON.parse(data));
    else this.output += data.toString();
  }
  close(): void {
    if (this.readyState !== this.OPEN) return;
    this.readyState = 3;
    this.emit('close');
  }
}

async function until(check: () => boolean | Promise<boolean>, what: string): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await check())) {
    if (Date.now() > deadline) assert.fail(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

const machines: Machine[] = [];
const sockets: FakeSocket[] = [];
let made = 0;

interface Machine {
  host: HostMonitor;
  /** Runs tmux on the machine's server, always as a local command. */
  tmux: (...args: string[]) => Promise<string>;
}

/**
 * A machine with a tmux server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR
 * and socket), and never their ~/.tmux.conf.
 */
function machine({ env = '', remote = false } = {}): Machine {
  const n = ++made;
  const wrapper = join(dir, `tmux${n}`);
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir}\n${env}\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const local: HostConfig = { id: 'prueba', name: 'Prueba', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, `s${n}`)] };
  const config = { pollIntervalMs: 60_000, sshControlDir: dir } as Config;
  const host = new HostMonitor(remote ? { ...local, local: false, ssh: 'box' } : local, config);
  host.stop(); // no polling: a test reads the machine when it needs to
  const exec = new TmuxExec(local, config);
  const made_ = { host, tmux: async (...args: string[]) => (await exec.run(args)).replace(/\n$/, '') };
  machines.push(made_);
  return made_;
}

afterEach(async () => {
  for (const ws of sockets.splice(0)) ws.close();
  for (const m of machines.splice(0)) await m.tmux('kill-server').catch(() => {});
});

after(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

interface Space {
  id: string;
  windows: string[];
}

/** A new space with these windows, each running a process of its own. */
async function space(m: Machine, name: string, windows: string[]): Promise<Space> {
  const id = await m.tmux('new-session', '-d', '-P', '-F', '#{session_id}', '-s', tmuxArg(name), '-n', windows[0], '-x', '80', '-y', '24', 'sleep 600');
  for (const n of windows.slice(1)) await m.tmux('new-window', '-d', '-t', `${id}:`, '-n', n, 'sleep 600');
  return { id, windows: (await m.tmux('list-windows', '-t', id, '-F', '#{window_id}')).split('\n') };
}

const windowsOf = async (m: Machine, id: string) => (await m.tmux('list-windows', '-t', id, '-F', '#{window_name}')).split('\n');
const nameOf = (m: Machine, id: string) => m.tmux('display-message', '-p', '-t', `${id}:`, '#{session_name}');
const rename = (m: Machine, id: string, name: string) => m.tmux('rename-session', '-t', id, '--', tmuxArg(name));
const webSessions = async (m: Machine) => (await m.tmux('list-sessions', '-F', '#{session_name}')).split('\n').filter((n) => n.startsWith('_tw-'));

interface Terminal {
  ws: FakeSocket;
  /** Its grouped session. */
  name: string;
  /** The window it shows. */
  shows: () => Promise<string>;
}

/** Asks for the terminal of a window, as the panel does, without waiting for it. */
function ask(m: Machine, session: string, window: string): { ws: FakeSocket; name: () => string | undefined } {
  const ws = new FakeSocket();
  sockets.push(ws);
  const before = new Set(m.host.liveWebSessions);
  openTerminal(ws as unknown as WebSocket, m.host, { session, window, cols: 80, rows: 24 }, new ConnectionRegistry());
  const name = [...m.host.liveWebSessions].find((n) => !before.has(n));
  return { ws, name: () => name };
}

/** Opens the terminal of a window and waits for its tmux client to be attached. */
async function open(m: Machine, session: string, window: string): Promise<Terminal> {
  const asked = ask(m, session, window);
  const name = asked.name();
  assert.ok(name, `no terminal: ${JSON.stringify(asked.ws.control)}`);
  await until(async () => {
    assert.deepEqual(asked.ws.control, [], 'the terminal ended');
    return (await m.tmux('list-clients', '-F', '#{client_session}')).split('\n').includes(name);
  }, `the terminal of ${session}`);
  return { ws: asked.ws, name, shows: () => m.tmux('display-message', '-p', '-t', `=${name}:`, '#{window_name}') };
}

/** Closes a terminal as the browser does, and waits for its session to be gone. */
async function close(m: Machine, t: Terminal): Promise<void> {
  t.ws.close();
  await until(async () => !(await webSessions(m)).includes(t.name), `the end of ${t.name}`);
}

/** «shop», opened in the panel and then renamed to «notes», and a new «shop». */
async function reusedName(m: Machine): Promise<{ notes: Space; shop: Space }> {
  const notes = await space(m, 'shop', ['old']);
  await close(m, await open(m, notes.id, notes.windows[0]));
  await rename(m, notes.id, 'notes');
  const shop = await space(m, 'shop', ['new']);
  return { notes, shop };
}

test('a space with the old name of another opens its own window, and both keep their names and windows', { skip }, async () => {
  const m = machine();
  const { notes, shop } = await reusedName(m);

  const terminal = await open(m, shop.id, shop.windows[0]);

  assert.equal(await terminal.shows(), 'new');
  assert.deepEqual([await nameOf(m, notes.id), await windowsOf(m, notes.id)], ['notes', ['old']]);
  assert.deepEqual([await nameOf(m, shop.id), await windowsOf(m, shop.id)], ['shop', ['new']]);
});

test('windows opened and closed in the renamed space leave those of the new one open, with what runs in them', { skip }, async () => {
  const m = machine();
  const { notes, shop } = await reusedName(m);
  await open(m, shop.id, shop.windows[0]);
  const pid = await m.tmux('display-message', '-p', '-t', `${shop.id}:`, '#{pane_pid}');

  await m.tmux('new-window', '-d', '-t', `${notes.id}:`, '-n', 'extra', 'sleep 600');
  await m.tmux('kill-window', '-t', `${notes.id}:${notes.windows[0]}`);

  assert.deepEqual(await windowsOf(m, notes.id), ['extra']);
  assert.deepEqual(await windowsOf(m, shop.id), ['new']);
  process.kill(Number(pid), 0); // throws when the process is gone
});

test('two terminals on one space each show their window, and a window opened later is in both', { skip }, async () => {
  const m = machine();
  const shop = await space(m, 'shop', ['one', 'two']);

  const computer = await open(m, shop.id, shop.windows[0]);
  const phone = await open(m, shop.id, shop.windows[1]);
  await m.tmux('new-window', '-d', '-t', `${shop.id}:`, '-n', 'later', 'sleep 600');

  assert.deepEqual([await computer.shows(), await phone.shows()], ['one', 'two']);
  assert.deepEqual(await windowsOf(m, `=${computer.name}`), ['one', 'two', 'later']);
  assert.deepEqual(await windowsOf(m, `=${phone.name}`), ['one', 'two', 'later']);
});

// «0» is false to tmux's formats, and a backslash (before 3.5, a «$» too) comes out changed from each rename.
const ODD_NAMES = ["a 'q' \"x\" $HOME ;y", '#{pid} #(true)', '0', 'ends;', 'back\\slash', 'a\\$b ${c} $d'];

test('a name with signs that tmux reads is kept exactly, and its window shows', { skip }, async () => {
  const m = machine();
  for (const [i, name] of ODD_NAMES.entries()) {
    const s = await space(m, name, [`window${i}`]);
    const stored = await nameOf(m, s.id);

    const terminal = await open(m, s.id, s.windows[0]);

    assert.equal(await terminal.shows(), `window${i}`, name);
    assert.equal(await nameOf(m, s.id), stored, name);
    assert.notEqual(await m.tmux('display-message', '-p', '-t', `${s.id}:`, '#{session_group}'), stored, name);
  }
});

test('when tmux refuses to open the terminal, the space keeps its name', { skip }, async () => {
  // A terminal that tmux cannot draw on: «new-session» refuses to attach to it.
  const m = machine({ env: 'export TERM=dumb' });
  const shop = await space(m, 'shop', ['one']);

  const { ws } = ask(m, shop.id, shop.windows[0]);
  await until(() => ws.control.length > 0, 'the end of the refused terminal');

  assert.match(ws.output, /open terminal failed/);
  assert.equal(await nameOf(m, shop.id), 'shop');
  assert.deepEqual(await webSessions(m), []);
});

/**
 * The mix a hub before this change left: `name` opened and renamed to `other`, a new `name`, and a
 * terminal of the new one made the old way, which puts it in the group the other one keeps.
 */
async function mixed(m: Machine, name = 'shop', other = 'notes'): Promise<{ notes: Space; shop: Space }> {
  const notes = await space(m, name, ['old']);
  await m.tmux('new-session', '-d', '-t', notes.id, '-s', '_tw-before');
  await rename(m, notes.id, other);
  await m.tmux('kill-session', '-t', '=_tw-before:');
  const shop = await space(m, name, ['one', 'two']);
  await m.tmux('new-session', '-d', '-t', shop.id, '-s', '_tw-after');
  await m.tmux('kill-session', '-t', '=_tw-after:');
  await m.host.refresh();
  return { notes, shop };
}

/** The pane processes of a space's windows, in their order. */
const pidsOf = async (m: Machine, id: string) => (await m.tmux('list-windows', '-t', id, '-F', '#{pane_pid}')).split('\n').map(Number);
const idOf = (m: Machine, name: string) => m.tmux('list-sessions', '-f', `#{==:#{session_name},${name}}`, '-F', '#{session_id}');

/** Asks for a terminal that the hub refuses, and returns what it says. */
function refused(m: Machine, s: Space): Record<string, unknown> {
  const { ws, name } = ask(m, s.id, s.windows[0]);
  assert.equal(name(), undefined, 'a terminal was opened');
  assert.equal(ws.readyState, 3);
  assert.equal(ws.control.length, 1);
  return ws.control[0];
}

test('a space mixed with another is not opened: the hub names the other and gives the command, and the other opens', { skip }, async () => {
  const m = machine();
  const { notes, shop } = await mixed(m);

  const said = refused(m, shop);

  assert.equal(said.t, 'exit');
  assert.match(String(said.reason), /comparte ventanas con «notes»/);
  assert.match(String(said.command), / new-session -d -s shop-2 /);
  assert.deepEqual(await webSessions(m), []);
  const terminal = await open(m, notes.id, notes.windows[0]);
  assert.equal(await terminal.shows(), 'old');
  await close(m, terminal);
  assert.deepEqual(await windowsOf(m, shop.id), ['one', 'two'], "opening the first of the group leaves the other's windows");
});

/** A shell of this machine to run the given command in, as the owner would. */
const SHELLS = ['sh', 'zsh'].flatMap((shell) => (find(shell) ? [shell] : []));

test("the command moves a mixed space's windows, in their order and with what runs in them, to a space no other window reaches", { skip }, async () => {
  for (const shell of SHELLS) {
    const m = machine();
    const { notes, shop } = await mixed(m);
    await space(m, 'shop-2', ['taken']);
    await m.host.refresh();
    const pids = await pidsOf(m, shop.id);
    const command = String(refused(m, shop).command);

    execFileSync(shell, shell === 'zsh' ? ['-f', '-c', command] : ['-c', command]);
    const created = await idOf(m, 'shop-3');
    await m.tmux('new-window', '-d', '-t', `${notes.id}:`, '-n', 'later', 'sleep 600');

    assert.deepEqual((await windowsOf(m, created)).slice(-2), ['one', 'two'], shell);
    assert.deepEqual((await pidsOf(m, created)).slice(-2), pids, shell);
    for (const pid of pids) process.kill(pid, 0); // throws when the process is gone
    assert.equal(await idOf(m, 'shop'), '', shell);
    assert.deepEqual(await windowsOf(m, notes.id), ['old', 'later'], shell);

    await m.host.refresh();
    const [window] = (await m.tmux('list-windows', '-t', created, '-F', '#{window_id}')).split('\n').slice(-1);
    assert.equal(await (await open(m, created, window)).shows(), 'two', 'the separated space opens');
  }
});

test('the command separates spaces whatever their names hold', { skip }, async () => {
  for (const name of ["my 'shop' \"x\" $HOME ;#{pid} \\z;", '$1', '-shop', '=x ~y', '0']) {
    for (const shell of SHELLS) {
      const m = machine();
      const { notes, shop } = await mixed(m, name, 'notes');
      const stored = await nameOf(m, shop.id);
      const pids = await pidsOf(m, shop.id);
      const command = String(refused(m, shop).command);

      execFileSync(shell, shell === 'zsh' ? ['-f', '-c', command] : ['-c', command]);

      const sessions = (await m.tmux('list-sessions', '-F', '#{session_id}')).split('\n');
      const created = sessions.filter((id) => id !== notes.id);
      assert.equal(created.length, 1, `${shell}: ${name}`);
      assert.equal(await nameOf(m, created[0]), `${stored.replace(/[$\\]+/g, '-')}-2`, `${shell}: ${name}`);
      assert.deepEqual((await pidsOf(m, created[0])).slice(-2), pids, `${shell}: ${name}`);
    }
  }
});

test('a space mixed with a session that no space of the owner holds the windows of is refused without a name', { skip }, async () => {
  const m = machine();
  const gone = await space(m, 'shop', ['old']);
  await m.tmux('new-session', '-d', '-t', gone.id, '-s', '_tw-left');
  await m.tmux('kill-session', '-t', gone.id);
  const shop = await space(m, 'shop', ['new']);
  await m.tmux('new-session', '-d', '-t', shop.id, '-s', '_tw-after');
  await m.tmux('kill-session', '-t', '=_tw-after:');
  await m.host.refresh();

  const said = refused(m, shop);

  assert.match(String(said.reason), /comparte ventanas con otra sesión/);
  assert.doesNotMatch(String(said.reason), /_tw-|«/);
});

test('a session the owner grouped with a space on purpose opens', { skip }, async () => {
  const m = machine();
  const shop = await space(m, 'shop', ['one', 'two']);
  await m.tmux('new-session', '-d', '-t', shop.id, '-s', 'shop-tv');
  await m.host.refresh();

  const terminal = await open(m, await idOf(m, 'shop-tv'), shop.windows[1]);

  assert.equal(await terminal.shows(), 'two');
});

test("over SSH the remote shell gets the same commands: the space's own window, and the same names", { skip }, async () => {
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  // An ssh that hands its command, the last argument, to the shell a login would.
  writeFileSync(join(bin, 'ssh'), `#!/bin/sh\nfor command; do :; done\nexec ${find('zsh') ? 'zsh -f' : 'sh'} -c "$command"\n`, { mode: 0o755 });
  const path = process.env.PATH;
  process.env.PATH = `${bin}:${path}`;
  try {
    const m = machine({ remote: true });
    const name = "a 'q' $HOME ;y #{pid}";
    const notes = await space(m, name, ['old']);
    await close(m, await open(m, notes.id, notes.windows[0]));
    await rename(m, notes.id, 'notes');
    const shop = await space(m, name, ['new']);
    const stored = await nameOf(m, shop.id);

    const terminal = await open(m, shop.id, shop.windows[0]);

    assert.equal(await terminal.shows(), 'new');
    assert.equal(await nameOf(m, shop.id), stored);
    assert.deepEqual(await windowsOf(m, notes.id), ['old']);
  } finally {
    process.env.PATH = path;
  }
});
