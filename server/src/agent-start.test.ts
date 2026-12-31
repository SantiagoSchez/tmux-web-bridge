import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { shellWord } from '../../shared/shell.js';
import { AgentStartError, startAgent, type StartClock, type StartOptions } from './agent-start.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';
import { launchTask } from './tasks.js';

// How the hub starts an agent with a text, against a real tmux, real shells and a fake agent
// that keeps what it was given and stays running under the name of Claude Code.

/** The program of this machine by that name, if it has one. */
function find(name: string): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', `command -v ${name}`], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = find('tmux');
const bash = find('bash');
const zsh = find('zsh');
const skip = (!realTmux || !bash) && 'no tmux or bash here';
// In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
const dir = skip ? '' : realpathSync(mkdtempSync('/tmp/twb-agent-'));
let exec: TmuxExec;
let host: HostMonitor;
const tmpBefore = process.env.TMPDIR;

/** What runs in the pane as `claude`: it keeps its last argument in its folder and stays; given `quit`, it leaves half a second later. */
const AGENT = `#!${process.execPath}
const fs = require('node:fs');
const last = process.argv[process.argv.length - 1];
fs.writeFileSync('prompt.part', last);
fs.renameSync('prompt.part', 'prompt');
process.title = 'claude';
if (last === 'quit') setTimeout(() => process.exit(1), 500);
else setInterval(() => {}, 1000);
`;

before(async () => {
  if (skip) return;
  mkdirSync(join(dir, 'bin'));
  writeFileSync(join(dir, 'bin/claude'), AGENT, { mode: 0o755 });
  // The machine's temporary folder, where the hub leaves what it starts an agent with.
  mkdirSync(join(dir, 'tmp'));
  process.env.TMPDIR = join(dir, 'tmp');
  // A server of its own (TMUX unset, its own TMUX_TMPDIR and socket, no tmux.conf), with a HOME of its own too.
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\nunset TMUX TMUX_PANE CLAUDE_CONFIG_DIR COPILOT_HOME\nexport TMUX_TMPDIR=${dir} HOME=${dir} SHELL=/bin/sh\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  const machine: HostConfig = { id: 'dev-box', name: 'Dev box', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
  host.stop(); // each test reads tmux itself; nothing polls
  await exec.run(['new-session', '-d', '-s', 'base', '-x', '200', '-y', '50']);
});

after(async () => {
  if (skip) return;
  await exec.run(['kill-server']).catch(() => {});
  if (tmpBefore === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = tmpBefore;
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

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Makes the panes opened from now on run `shell`, ready after `seconds`, with the fake agent first in its PATH and the real one out of it. */
async function panesRun(shell: string, seconds = 0): Promise<void> {
  const script = join(mkdtempSync(join(dir, 'sh-')), 'shell');
  writeFileSync(script, `#!/bin/sh\nsleep ${seconds}\nexport PATH=${join(dir, 'bin')}:/usr/bin:/bin ZDOTDIR=${dir} HISTFILE=${join(dir, 'history')}\nexec ${shell}\n`, { mode: 0o755 });
  await exec.run(['set-option', '-g', 'default-command', `exec ${script}`]);
}

/** A machine with one added folder, a new one. */
function folderMachine(command = 'claude') {
  const path = join(mkdtempSync(join(dir, 'f-')), 'shop');
  mkdirSync(path);
  return { path, machine: { folders: [{ name: 'shop', path }], command } };
}

/** What a file holds once it is there, or null when it does not show in time. */
async function read(path: string, ms = 8000): Promise<Buffer | null> {
  for (let waited = 0; waited < ms; waited += 50) {
    if (existsSync(path)) return readFileSync(path);
    await wait(50);
  }
  return null;
}

/** A prompt of exactly that many bytes. */
const longPrompt = (bytes: number) => `${'Revisa la subida de videos. '.repeat(Math.ceil(bytes / 28)).slice(0, bytes - 3)}fin`;

test('a prompt of 5600 bytes reaches an agent whole when its shell takes 2 seconds to start', { skip, timeout: 30_000 }, async () => {
  await panesRun(`${bash} --norc --noprofile -i`, 2);
  const { path, machine } = folderMachine();
  const prompt = longPrompt(5600);
  assert.equal(Buffer.byteLength(prompt), 5600);
  await host.refresh();

  await launchTask(host, machine, { prompt, target: { folder: path } });

  const got = await read(join(path, 'prompt'));
  assert.ok(got, 'the agent never started');
  assert.equal(got.toString(), prompt);
});

test('a launch tells the window it typed into with the pid of its tmux server', { skip, timeout: 30_000 }, async () => {
  await panesRun(`${bash} --norc --noprofile -i`);
  const { path, machine } = folderMachine();
  await host.refresh();
  const told: (number | null)[] = [];

  await launchTask(host, machine, { prompt: 'hola', target: { folder: path } }, { onTyped: (at) => told.push(at.serverPid) });

  const server = Number((await exec.run(['display-message', '-p', '#{pid}'])).trim());
  assert.ok(server > 0);
  assert.deepEqual(told, [server]);
});

// ---------------------------------------------------------------- the file the shell reads

/** The directories the hub has left in the machine's temporary folder. */
const left = () => readdirSync(join(dir, 'tmp')).filter((name) => name.startsWith('twb-start.'));

const BASH = () => `${bash} --norc --noprofile -i`;

/** A pane running `shell` in a new folder, and what was typed into it through the host. */
async function openedPane(shell: string = BASH(), seconds = 0) {
  await panesRun(shell, seconds);
  const { path } = folderMachine();
  const pane = (await exec.run(['new-window', '-d', '-P', '-F', '#{pane_id}', '-t', 'base:', '-c', path])).trim();
  const typed: string[] = [];
  const spied = Object.create(exec) as TmuxExec;
  spied.run = (args, ...rest) => {
    if (args[0] === 'send-keys') typed.push(args.at(-1)!);
    return exec.run(args, ...rest);
  };
  const on = { name: 'Dev box', exec: spied } as unknown as HostMonitor;
  return { path, pane, typed, host: on };
}

const paneCommand = async (pane: string) => (await exec.run(['display-message', '-p', '-t', pane, '#{pane_current_command}'])).trim();
const screen = async (pane: string) => exec.run(['capture-pane', '-p', '-J', '-S', '-', '-t', pane]);

/** The command that starts the fake agent with that text. */
const claude = (text: string) => `claude ${shellWord(text)}`;

const SPECIAL = 'it\'s "x" \\ \\n $HOME `id` $(id) !! ; & | * ¿qué? canción\ndos líneas\tcon tab';

for (const [name, path, flags, saveHistory] of [['bash', bash, '--norc --noprofile -i', 'history -w'], ['zsh', zsh, '-f -i', 'SAVEHIST=100; fc -W']] as const) {
  test(`${name}: a text with what a shell reads reaches the agent as written, by a short line, and nothing of it is left or shown`, { skip: skip || (!path && `no ${name} here`), timeout: 30_000 }, async () => {
    const at = await openedPane(`${path} ${flags}`, 1);
    const text = `${SPECIAL}\n${'más texto de la tarea. '.repeat(400)}fin`;

    const result = await startAgent(at.host, at.pane, { command: claude(text) });

    assert.equal((await read(join(at.path, 'prompt')))?.toString(), text);
    assert.deepEqual(result, {});
    assert.equal(at.typed.length, 2);
    assert.ok(Buffer.byteLength(at.typed[0]) < 1024, at.typed[0]);
    assert.doesNotMatch(await screen(at.pane), /más texto/);
    assert.deepEqual(left(), []);
    // Quitting the agent leaves the window at its shell.
    await exec.run(['send-keys', '-t', at.pane, 'C-c']);
    for (let i = 0; i < 60 && (await paneCommand(at.pane)) !== name; i++) await wait(50);
    assert.equal(await paneCommand(at.pane), name);
    // The shell's history has the short line alone.
    const saved = join(at.path, 'saved-history');
    await exec.run(['send-keys', '-t', at.pane, '-l', `${saveHistory} ${saved}`]);
    await exec.run(['send-keys', '-t', at.pane, 'Enter']);
    let history = '';
    for (let i = 0; i < 100 && !history.includes('twb-start.'); i++) {
      history = (await read(saved, 50))?.toString() ?? '';
      await wait(50);
    }
    assert.match(history, /twb-start\./);
    assert.doesNotMatch(history, /más texto/);
  });
}

test('a worktree hook of 3000 bytes runs before the agent, and the typed line stays short', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  const long = 'x'.repeat(3000);
  mkdirSync(join(at.path, 'wt'));

  await startAgent(at.host, at.pane, { hookLine: `printf %s ${shellWord(long)} > ran && cd wt && `, command: claude('hola') });

  assert.equal((await read(join(at.path, 'wt/prompt')))?.toString(), 'hola');
  assert.equal(readFileSync(join(at.path, 'ran'), 'utf8'), long);
  assert.ok(Buffer.byteLength(at.typed[0]) < 1024, at.typed[0]);
  assert.deepEqual(left(), []);
});

test('until the shell reads it, what starts the agent is in a directory of the user alone', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane(BASH(), 1);
  let modes: number[] = [];
  const onTyped = () => {
    const [made] = left();
    const path = join(dir, 'tmp', made);
    modes = [path, ...readdirSync(path).map((f) => join(path, f))].map((p) => statSync(p).mode & 0o777);
  };

  await startAgent(at.host, at.pane, { command: claude('hola'), onTyped });

  assert.equal(modes[0], 0o700);
  assert.ok(modes.length > 1 && modes.slice(1).every((mode) => mode === 0o600), String(modes));
});

test('the caller is told right before the line is typed, and when that fails nothing is typed', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  let typedBefore: number | undefined;

  await assert.rejects(
    startAgent(at.host, at.pane, {
      command: claude('hola'),
      onTyping: () => {
        typedBefore = at.typed.length;
        throw new Error('disk full');
      },
    }),
    (err: unknown) => err instanceof AgentStartError && !err.typed && /disk full/.test(err.message),
  );

  assert.equal(typedBefore, 0);
  assert.deepEqual(at.typed, []);
  assert.deepEqual(left(), []);
});

test('when the temporary folder cannot be written the start fails saying so, and nothing is typed', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  writeFileSync(join(dir, 'not-a-folder'), '');
  process.env.TMPDIR = join(dir, 'not-a-folder');
  try {
    await assert.rejects(startAgent(at.host, at.pane, { command: claude('hola') }), (err: Error) => {
      assert.match(err.message, /^No se ha podido dejar el prompt en Dev box: /);
      assert.ok(err instanceof AgentStartError && !err.typed);
      return true;
    });
  } finally {
    process.env.TMPDIR = join(dir, 'tmp');
  }
  assert.deepEqual(at.typed, []);
});

test('a temporary folder whose path cannot go into the typed line fails the start, and leaves nothing in it', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  const quoted = join(dir, "o'brien");
  mkdirSync(quoted);
  process.env.TMPDIR = quoted;
  try {
    await assert.rejects(startAgent(at.host, at.pane, { command: claude('hola') }), /^Error: No se ha podido dejar el prompt en Dev box: .*caracteres que no se admiten/s);
  } finally {
    process.env.TMPDIR = join(dir, 'tmp');
  }
  assert.deepEqual(at.typed, []);
  assert.deepEqual(readdirSync(quoted), []);
});

test('a start removes what a hub that stopped left more than a day ago, and nothing newer', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  const old = join(dir, 'tmp/twb-start.oldolder');
  const recent = join(dir, 'tmp/twb-start.recently');
  for (const d of [old, recent]) {
    mkdirSync(d);
    writeFileSync(join(d, 'go'), 'x');
  }
  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 3600_000);
  utimesSync(old, twoDaysAgo, twoDaysAgo);

  await startAgent(at.host, at.pane, { command: claude('hola') });

  assert.deepEqual(left(), ['twb-start.recently']);
  rmSync(recent, { recursive: true });
});

// ---------------------------------------------------------------- following the start

/** A start that fails after its line was typed, with that message. */
async function givesUp(start: Promise<unknown>, message: RegExp): Promise<void> {
  await assert.rejects(start, (err: Error) => {
    assert.match(err.message, message);
    assert.ok(err instanceof AgentStartError && err.typed);
    return true;
  });
  assert.deepEqual(left(), [], 'what would start the agent is still there');
}

/** Short limits, for what a real shell does in a moment. */
const LIMITS = { shell: 3000, hook: 3000, agent: 3000 };

/** A clock that runs ahead: each sleep passes at once, with a few real milliseconds for the machine to move. */
function fastClock(real = 5): StartClock & { passed: () => number } {
  let now = 0;
  return { now: () => now, sleep: async (ms) => { now += ms; await wait(real); }, passed: () => now };
}

test('a command that ends without an agent fails the start within seconds, and the window stays', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  const began = Date.now();

  await givesUp(startAgent(at.host, at.pane, { command: 'no-such-agent' }), /^La orden ha terminado sin arrancar el agente/);

  assert.ok(Date.now() - began < 10_000);
  assert.match(await screen(at.pane), /no-such-agent/);
});

test('an agent that leaves at once has not started', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  await givesUp(startAgent(at.host, at.pane, { command: claude('quit') }), /^La orden ha terminado sin arrancar el agente/);
});

test('a shell that has not read the command in time fails the start, and no agent starts when it gets ready', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane(BASH(), 3);

  await givesUp(startAgent(at.host, at.pane, { command: claude('hola'), limits: { shell: 800 } }), /^El shell de ese terminal no ha leído la orden/);

  await wait(3500);
  assert.equal(existsSync(join(at.path, 'prompt')), false);
  assert.equal(await paneCommand(at.pane), 'bash');
});

test('the shell has 60 seconds to read the command', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane(`${find('sleep')} 600`);
  const clock = fastClock(0);

  await givesUp(startAgent(at.host, at.pane, { command: claude('hola'), clock }), /no ha leído la orden en 60 s/);

  assert.ok(clock.passed() >= 60_000 && clock.passed() < 62_000, String(clock.passed()));
});

test('a window closed before its agent starts fails the start saying so', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane(`${find('sleep')} 600`);
  const start = startAgent(at.host, at.pane, { command: claude('hola'), onTyped: () => void exec.run(['kill-window', '-t', at.pane]) });

  await givesUp(start, /^El terminal se ha cerrado antes de que arrancara el agente$/);
});

test('a worktree hook that takes long has its own time, and the start is done once the agent runs after it', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  const began = Date.now();

  await startAgent(at.host, at.pane, { hookLine: 'sleep 3 && ', command: claude('hola'), limits: { shell: 2000, hook: 10_000, agent: 2000 } });

  assert.ok(Date.now() - began >= 3000);
  assert.ok(existsSync(join(at.path, 'prompt')));
});

test('a worktree hook that does not end in time fails the start naming it, and no agent starts when it ends', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();

  await givesUp(startAgent(at.host, at.pane, { hookLine: 'sleep 3 && ', command: claude('hola'), limits: { hook: 800 } }), /^El hook del worktree no ha terminado/);

  await wait(3500);
  assert.equal(existsSync(join(at.path, 'prompt')), false);
});

test('a worktree hook has 5 minutes', { skip, timeout: 60_000 }, async () => {
  const at = await openedPane();
  const clock = fastClock();

  await givesUp(startAgent(at.host, at.pane, { hookLine: 'sleep 600 && ', command: claude('hola'), clock }), /El hook del worktree no ha terminado en 5 min/);

  assert.ok(clock.passed() >= 300_000 && clock.passed() < 365_000, String(clock.passed()));
  await exec.run(['kill-window', '-t', at.pane]);
});

test('a worktree hook that fails fails the start at once, saying to look at its window', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();

  await givesUp(startAgent(at.host, at.pane, { hookLine: 'echo hook-roto && false && ', command: claude('hola'), limits: LIMITS }), /^El hook del worktree ha fallado.*míralo en su terminal, que sigue abierto/);

  assert.match(await screen(at.pane), /^hook-roto$/m);
  assert.equal(existsSync(join(at.path, 'prompt')), false);
});

test('a program twb does not recognise that still runs counts, with a warning', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();

  const result = await startAgent(at.host, at.pane, { command: 'sleep 600', limits: { agent: 1500 } });

  assert.match(result.notice ?? '', /^twb no ha reconocido el agente en el terminal/);
  assert.deepEqual(left(), []);
});

test('a command that leaves the shell waiting has not started an agent', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  await givesUp(startAgent(at.host, at.pane, { command: 'read answer', limits: { agent: 1500 } }), /^El agente no ha arrancado/);
});

/** A script of the owner's named `claude` that starts the fake agent and waits for it, so tmux names the script's shell. */
function ownersScript(): string {
  const script = join(mkdtempSync(join(dir, 'own-')), 'claude');
  writeFileSync(script, `#!/bin/sh\n${join(dir, 'bin/claude')} "$@"\n:\n`, { mode: 0o755 });
  return script;
}

for (const [name, path, flags] of [['bash', bash, '--norc --noprofile -i'], ['zsh', zsh, '-f -i']] as const) {
  const without = skip || (!path && `no ${name} here`);

  test(`${name}: a claude that is a shell script without exec counts as started, with a warning, although tmux names a shell`, { skip: without, timeout: 30_000 }, async () => {
    const at = await openedPane(`${path} ${flags}`);

    const result = await startAgent(at.host, at.pane, { command: `${ownersScript()} hola`, limits: { agent: 1500 } });

    assert.match(result.notice ?? '', /^twb no ha reconocido el agente en el terminal/);
    assert.equal((await read(join(at.path, 'prompt')))?.toString(), 'hola');
    assert.match(await paneCommand(at.pane), /^(sh|bash|dash)$/);
    assert.deepEqual(left(), []);
    await exec.run(['kill-window', '-t', at.pane]);
  });

  test(`${name}: a function that waits in the window's own shell has not started an agent`, { skip: without, timeout: 30_000 }, async () => {
    const at = await openedPane(`${path} ${flags}`);

    await givesUp(startAgent(at.host, at.pane, { command: 'ask_first() { read answer; }; ask_first', limits: { agent: 1500 } }), /^El agente no ha arrancado/);
  });
}

/** The host of `at`, on a machine whose `ps` says nothing. */
function withoutPs(on: HostMonitor): HostMonitor {
  const mute = Object.create(on.exec) as TmuxExec;
  mute.shell = (script, ...rest) => (/^ps /.test(script) ? Promise.resolve('') : exec.shell(script, ...rest));
  return { name: 'Dev box', exec: mute } as unknown as HostMonitor;
}

test('where ps does not say who has the terminal, the name of the program tells a shell from another', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  await givesUp(startAgent(withoutPs(at.host), at.pane, { command: 'read answer', limits: { agent: 1500 } }), /^El agente no ha arrancado/);

  const other = await openedPane();
  const result = await startAgent(withoutPs(other.host), other.pane, { command: 'sleep 600', limits: { agent: 1500 } });
  assert.match(result.notice ?? '', /^twb no ha reconocido el agente/);
  await exec.run(['kill-window', '-t', other.pane]);
});

test("the kit's mark names an agent whose program tmux reports by another name", { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  const command = `${realTmux} -S ${join(dir, 's')} set-option -p -t "$TMUX_PANE" @agent claude && sleep 600`;

  const began = Date.now();

  assert.deepEqual(await startAgent(at.host, at.pane, { command, limits: LIMITS }), {});

  // Seen twice, a second apart, and well before its time ran out.
  const took = Date.now() - began;
  assert.ok(took >= 1000 && took < LIMITS.agent, String(took));
});

test('a reading that fails is read again', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  let failures = 2;
  const flaky = Object.create(at.host.exec) as TmuxExec;
  flaky.runFormat = (args, ...rest) => (failures-- > 0 ? Promise.reject(new Error('ssh: connection reset')) : exec.runFormat(args, ...rest));

  assert.deepEqual(await startAgent({ name: 'Dev box', exec: flaky } as unknown as HostMonitor, at.pane, { command: claude('hola') }), {});
  assert.ok(failures < 0);
});

test('a machine that stops answering fails the start once its time runs out', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane(`${find('sleep')} 600`);
  const gone = Object.create(at.host.exec) as TmuxExec;
  const onTyped = () => {
    gone.shell = gone.runFormat = () => Promise.reject(new Error('ssh: connection timed out'));
  };

  const start = startAgent({ name: 'Dev box', exec: gone } as unknown as HostMonitor, at.pane, { command: claude('hola'), onTyped, clock: fastClock(0) });

  await assert.rejects(start, /^Error: Dev box ha dejado de contestar.*connection timed out/);
  for (const made of left()) rmSync(join(dir, 'tmp', made), { recursive: true });
});

test('a start the owner attends is answered once the hook runs, and the agent starts when it ends', { skip, timeout: 30_000 }, async () => {
  const at = await openedPane();
  const began = Date.now();

  // Told `quit`, the agent leaves on its own half a second after it starts.
  const result = await startAgent(at.host, at.pane, { hookLine: 'sleep 3 && ', command: claude('quit'), attended: true });

  assert.ok(Date.now() - began < 2500);
  assert.match(result.notice ?? '', /el agente arranca cuando termine/);
  assert.equal((await read(join(at.path, 'prompt')))?.toString(), 'quit');
  // The shell removes what is left once the agent ends.
  for (let i = 0; i < 60 && left().length; i++) await wait(50);
  assert.deepEqual(left(), []);
});
