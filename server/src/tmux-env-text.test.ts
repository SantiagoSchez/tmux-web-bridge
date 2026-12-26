import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { openSpace, runAction, type MachineFolders } from './actions.js';
import type { Config, HostConfig } from './config.js';
import { shQuote, TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';

// What a pane gets on a machine with no locale, against a real tmux: what its zsh does with accented
// text, whose values win when opening a space starts the server, and what a later reading or a
// later space gives a server already checked. Only tmux and zsh can answer.
// tmux-env.test.ts has the decisions of the check.

/** What a command of /bin/sh prints, or null when it fails. */
function ask(command: string): string | null {
  try {
    return execFileSync('/bin/sh', ['-c', command], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch {
    return null;
  }
}

const realTmux = ask('command -v tmux');
const zsh = ask('command -v zsh');
const utf8 = ask('for l in C.UTF-8 en_US.UTF-8 UTF-8; do [ "$(LC_ALL= LANG=C LC_CTYPE=$l locale charmap)" = UTF-8 ] && echo $l && break; done');
const skip = (!realTmux && 'no tmux here') || (!zsh && 'no zsh here') || (!utf8 && 'no UTF-8 locale installed here');

/** A UTF-8 locale installed here that is not the one the hub picks, for a tmux.conf to set. */
const otherUtf8 = utf8 && ask(
  `picked=$(printf %s ${utf8} | tr -d - | tr A-Z a-z); for l in $(locale -a); do [ "$(printf %s "$l" | tr -d - | tr A-Z a-z)" != "$picked" ] && [ "$(LC_ALL= LANG=C LC_CTYPE="$l" locale charmap)" = UTF-8 ] && echo "$l" && break; done`,
);
const skipLocale = skip || (!otherUtf8 && 'no second UTF-8 locale installed here');

const TEXT = 'estás aquí';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** What a read gives once it is what is waited for, or after five seconds. */
async function until<T>(read: () => Promise<T> | T, expected: (value: T) => boolean): Promise<T> {
  let value = await read();
  for (let i = 0; i < 100 && !expected(value); i++) {
    await wait(50);
    value = await read();
  }
  return value;
}

const script = (path: string, body: string) => writeFileSync(path, `#!/bin/sh\n${body}\n`, { mode: 0o755 });

/**
 * A folder for a machine: its zsh, which reads no startup file, and its tmux, which reads the
 * tmux.conf written there, or none, and never the tmux of whoever runs the tests.
 */
function machineFolder() {
  // In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
  const dir = realpathSync(mkdtempSync('/tmp/twb-zsh-'));
  const conf = join(dir, 'tmux.conf');
  script(join(dir, 'zsh'), `exec ${zsh} -f`);
  script(join(dir, 'tmux'), `unset TMUX TMUX_PANE\nconf=${conf}; [ -f "$conf" ] || conf=/dev/null\nexec ${realTmux} -f "$conf" "$@"`);
  return { dir, conf };
}

/** Listens on a socket at `path` until the test ends: an SSH agent, for what only looks for it. */
async function socket(t: TestContext, path: string): Promise<string> {
  mkdirSync(dirname(path), { recursive: true });
  const server = createServer();
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(path, resolve));
  t.after(() => server.close());
  return path;
}

/** A HostMonitor of that folder's machine, whose tmux server ends with the test. */
function machine(t: TestContext, dir: string, access: Pick<HostConfig, 'local' | 'ssh'>, restore: () => void) {
  const config: HostConfig = { id: 'prueba', name: 'Prueba', ...access, sshOptions: [], tmux: join(dir, 'tmux'), socketArgs: ['-S', join(dir, 's')] };
  const host = new HostMonitor(config, { pollIntervalMs: 60_000 } as Config);
  t.after(async () => {
    host.stop();
    await host.exec.run(['kill-server']).catch(() => {});
    restore();
    rmSync(dir, { recursive: true, force: true });
  });
  return { dir, host, exec: host.exec };
}

/**
 * A machine with no locale, reached as the hub reaches one over SSH: an `ssh` of its own runs
 * what the hub sends in an empty environment. launchd's folders are under the machine's own,
 * and its `ssh-add` says every agent there has no keys.
 */
function machineWithoutLocale(t: TestContext) {
  const { dir, conf } = machineFolder();
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const path = process.env.PATH ?? '/usr/bin:/bin';
  const env = `PATH=${shQuote(`${bin}:${path}`)} HOME=${dir} ZDOTDIR=${dir} TMUX_TMPDIR=${dir} SHELL=${join(dir, 'zsh')}`;
  // Only the two patterns the script searches, with their `*`: a path found there is left as it is.
  const launchd = ['/var/run', '/private/tmp'].map((at) => `-e 's|${at}/com\\.apple\\.launchd\\.\\*/|${dir}${at}/com.apple.launchd.*/|g'`).join(' ');
  script(join(bin, 'ssh'), `for last; do :; done\nlast=$(printf '%s\\n' "$last" | sed ${launchd})\nexec env -i ${env} /bin/sh -c "$last"`);
  script(join(bin, 'ssh-add'), 'exit 1');

  const hubPath = process.env.PATH;
  process.env.PATH = `${bin}:${path}`;
  const reached = machine(t, dir, { local: false, ssh: 'prueba' }, () => (process.env.PATH = hubPath));
  return { ...reached, conf };
}

/** The hub's own machine, with no locale: what the hub's process has is set for the test and put back. */
function localMachineWithoutLocale(t: TestContext) {
  const { dir, conf } = machineFolder();
  const vars: Record<string, string | undefined> = {
    LANG: 'C',
    LC_ALL: undefined,
    LC_CTYPE: undefined,
    SSH_AUTH_SOCK: undefined,
    TMUX: undefined,
    TMUX_PANE: undefined,
    HOME: dir,
    ZDOTDIR: dir,
    TMUX_TMPDIR: dir,
    SHELL: join(dir, 'zsh'),
  };
  const set = (values: Record<string, string | undefined>) => {
    for (const [name, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  };
  const before = Object.fromEntries(Object.keys(vars).map((name) => [name, process.env[name]]));
  set(vars);
  return { ...machine(t, dir, { local: true }, () => set(before)), conf };
}

/** Types in the pane, as the hub types a command, `command` with its output in a file, and reads its bytes. */
async function printed(exec: TmuxExec, pane: string, dir: string, command: string): Promise<Buffer> {
  // The prompt of zsh: from here on it reads what is typed.
  await until(() => exec.run(['capture-pane', '-p', '-t', pane]), (screen) => screen.includes('%') || screen.includes('#'));
  const out = join(dir, 'received');
  rmSync(`${out}.done`, { force: true }); // of a command typed before in this machine
  await exec.run(['send-keys', '-t', pane, '-l', `${command} > ${out}; : > ${out}.done`]);
  await exec.run(['send-keys', '-t', pane, 'Enter']);
  await until(() => existsSync(`${out}.done`), Boolean);
  return readFileSync(out);
}

/** What a command that writes TEXT, typed in the pane, gets of it. */
const typed = (exec: TmuxExec, pane: string, dir: string) => printed(exec, pane, dir, `printf %s '${TEXT}'`);

/** A variable as the shell of the pane has it. */
const inPane = async (exec: TmuxExec, pane: string, dir: string, name: string) => String(await printed(exec, pane, dir, `printf %s "$${name}"`));

/** Opens a space of a folder of the machine, as «Nuevo espacio» does, and answers its first pane. */
async function firstPane(host: HostMonitor, dir: string): Promise<string> {
  host.stop(); // no readings: only the opening of the space may give the server anything
  const folder = join(dir, 'shop');
  mkdirSync(folder);
  return (await openSpace(host, machineWith(folder), { folder })).pane!;
}

const machineWith = (folder: string): MachineFolders => ({ folders: [{ name: 'shop', path: folder }], command: '' });

test('the first space of a machine with no locale, which starts its tmux server, receives accented text unchanged', { skip }, async (t) => {
  const { dir, host, exec } = machineWithoutLocale(t);

  const pane = await firstPane(host, dir);

  assert.deepEqual(await typed(exec, pane, dir), Buffer.from(TEXT));
});

test("the LC_CTYPE the owner's tmux.conf sets wins in the first space", { skip: skipLocale }, async (t) => {
  const { dir, conf, host, exec } = machineWithoutLocale(t);
  writeFileSync(conf, `set-environment -g LC_CTYPE ${otherUtf8}\n`);

  const pane = await firstPane(host, dir);

  assert.equal(await inPane(exec, pane, dir, 'LC_CTYPE'), otherUtf8);
});

test("the SSH_AUTH_SOCK the owner's tmux.conf sets wins in the first space, over macOS's own agent", { skip }, async (t) => {
  const { dir, conf, host, exec } = machineWithoutLocale(t);
  await socket(t, join(dir, 'var/run/com.apple.launchd.a1/Listeners'));
  const own = await socket(t, join(dir, 'own.sock'));
  writeFileSync(conf, `set-environment -g SSH_AUTH_SOCK ${own}\n`);

  const pane = await firstPane(host, dir);

  assert.equal(await inPane(exec, pane, dir, 'SSH_AUTH_SOCK'), own);
});

test('with no tmux.conf, the first space gets the locale and the agent the hub gives, whatever their characters', { skip }, async (t) => {
  const { dir, host, exec } = machineWithoutLocale(t);
  // A space, a quote and a `$`: the value goes through the shell of the SSH session as one word.
  const agent = await socket(t, join(dir, "var/run/com.apple.launchd.a b'$x/Listeners"));

  const pane = await firstPane(host, dir);

  assert.equal(await inPane(exec, pane, dir, 'LC_CTYPE'), utf8);
  assert.equal(await inPane(exec, pane, dir, 'SSH_AUTH_SOCK'), agent);
});

test("on the hub's own machine, the server a space starts gets the locale the hub gives", { skip }, async (t) => {
  const { dir, host, exec } = localMachineWithoutLocale(t);

  const pane = await firstPane(host, dir);

  assert.equal(await inPane(exec, pane, dir, 'LC_CTYPE'), utf8);
});

test("on the hub's own machine, the LC_CTYPE of the owner's tmux.conf wins", { skip: skipLocale }, async (t) => {
  const { dir, conf, host, exec } = localMachineWithoutLocale(t);
  writeFileSync(conf, `set-environment -g LC_CTYPE ${otherUtf8}\n`);

  const pane = await firstPane(host, dir);

  assert.equal(await inPane(exec, pane, dir, 'LC_CTYPE'), otherUtf8);
});

test('a server started with no locale is repaired at the first reading: a window opened afterwards receives it unchanged', { skip }, async (t) => {
  const { dir, host, exec } = machineWithoutLocale(t);
  const session = (await exec.run(['new-session', '-d', '-P', '-F', '#{session_id}', '-s', 'base'])).trim();

  await host.refresh();
  // The reading does not wait for the check.
  await until(() => exec.run(['show-environment', '-g', 'LC_CTYPE']).catch(() => ''), Boolean);
  const { window } = (await runAction(host, { op: 'newWindow', session })) as { window: string };
  const pane = (await exec.run(['display-message', '-p', '-t', window, '#{pane_id}'])).trim();

  assert.deepEqual(await typed(exec, pane, dir), Buffer.from(TEXT));
});

test('what the owner removes after the first reading is not put back by the next one, and is back once a space is opened', { skip }, async (t) => {
  const { dir, host, exec } = machineWithoutLocale(t);
  await exec.run(['new-session', '-d', '-s', 'base']);
  const ctype = () => exec.run(['show-environment', '-g', 'LC_CTYPE']).then((line) => line.trim(), () => '');
  await host.refresh();
  assert.equal(await until(ctype, Boolean), `LC_CTYPE=${utf8}`);

  await exec.run(['set-environment', '-g', '-u', 'LC_CTYPE']);
  await host.refresh();
  // The reading does not wait for a check: one it had started would have set it long before this gives up.
  assert.equal(await until(ctype, Boolean), '');

  await firstPane(host, dir);
  assert.equal(await ctype(), `LC_CTYPE=${utf8}`);
});
