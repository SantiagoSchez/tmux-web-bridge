import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { openSpace, runAction, type MachineFolders } from './actions.js';
import type { Config, HostConfig } from './config.js';
import { shQuote, TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';

// What a zsh in a pane does with accented text on a machine with no locale, against a real tmux:
// only tmux and zsh can answer. tmux-env.test.ts has the decisions of the check.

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

/**
 * A machine with no locale, reached as the hub reaches one over SSH: an `ssh` of its own runs
 * what the hub sends in an empty environment. Its tmux has its own socket and no tmux.conf, and
 * its panes are a zsh that reads no startup file, with a HOME of its own.
 */
function machineWithoutLocale(t: TestContext) {
  // In /tmp and not in $TMPDIR: a tmux socket path holds about 100 characters.
  const dir = realpathSync(mkdtempSync('/tmp/twb-zsh-'));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const script = (path: string, body: string) => writeFileSync(path, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  const path = process.env.PATH ?? '/usr/bin:/bin';
  const env = `PATH=${shQuote(path)} HOME=${dir} ZDOTDIR=${dir} TMUX_TMPDIR=${dir} SHELL=${join(dir, 'zsh')}`;
  script(join(bin, 'ssh'), `for last; do :; done\nexec env -i ${env} /bin/sh -c "$last"`);
  script(join(dir, 'zsh'), `exec ${zsh} -f`);
  script(join(dir, 'tmux'), `exec ${realTmux} -f /dev/null "$@"`);
  const config: HostConfig = { id: 'prueba', name: 'Prueba', local: false, ssh: 'prueba', sshOptions: [], tmux: join(dir, 'tmux'), socketArgs: ['-S', join(dir, 's')] };

  const hubPath = process.env.PATH;
  process.env.PATH = `${bin}:${path}`;
  const host = new HostMonitor(config, { pollIntervalMs: 60_000 } as Config);
  t.after(async () => {
    host.stop();
    await host.exec.run(['kill-server']).catch(() => {});
    process.env.PATH = hubPath;
    rmSync(dir, { recursive: true, force: true });
  });
  return { dir, host, exec: host.exec };
}

/** Types in the pane, as the hub types a command, one that writes TEXT to a file, and reads its bytes. */
async function typed(exec: TmuxExec, pane: string, dir: string): Promise<Buffer> {
  // The prompt of zsh: from here on it reads what is typed.
  await until(() => exec.run(['capture-pane', '-p', '-t', pane]), (screen) => screen.includes('%') || screen.includes('#'));
  const out = join(dir, 'received');
  await exec.run(['send-keys', '-t', pane, '-l', `printf %s '${TEXT}' > ${out}; : > ${out}.done`]);
  await exec.run(['send-keys', '-t', pane, 'Enter']);
  await until(() => existsSync(`${out}.done`), Boolean);
  return readFileSync(out);
}

const machineWith = (folder: string): MachineFolders => ({ folders: [{ name: 'shop', path: folder }], command: '' });

test('the first space of a machine with no locale, which starts its tmux server, receives accented text unchanged', { skip }, async (t) => {
  const { dir, host, exec } = machineWithoutLocale(t);
  host.stop(); // no readings: only the opening of the space may repair the server
  const folder = join(dir, 'shop');
  mkdirSync(folder);

  const space = await openSpace(host, machineWith(folder), { folder });

  assert.deepEqual(await typed(exec, space.pane!, dir), Buffer.from(TEXT));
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
