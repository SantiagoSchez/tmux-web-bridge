import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, afterEach, before, test } from 'node:test';
import { runAction } from './actions.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';

// When the hub reads a machine's tmux again, against a real tmux: a read asked for while a poll
// is running must not hand back that poll, which may have read tmux before what asked for the read
// (a web terminal resizing the window). And what it reads from a server that runs with no spaces.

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
const dir = realTmux ? mkdtempSync('/tmp/twb-refresh-') : '';
/** While it exists, the poll's `list-panes` holds its output back for 400 ms after reading tmux. */
const slow = join(dir, 'slow');
/** One line per `list-panes` the hub runs: one per poll. */
const polls = join(dir, 'polls');
let machine: HostConfig;
let exec: TmuxExec;

before(async () => {
  if (!realTmux) return;
  // A server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR and socket),
  // and never their ~/.tmux.conf.
  const wrapper = join(dir, 'tmux');
  writeFileSync(
    wrapper,
    [
      '#!/bin/sh',
      'unset TMUX TMUX_PANE',
      // Nor their home and shell: a new space runs one.
      `export TMUX_TMPDIR=${dir} HOME=${dir} SHELL=/bin/sh`,
      'case " $* " in',
      `  *" list-panes "*) echo poll >> ${polls}`,
      `    if [ -e ${slow} ]; then out=$(${realTmux} -f /dev/null "$@"); s=$?; sleep 0.4; printf '%s\\n' "$out"; exit $s; fi ;;`,
      'esac',
      `exec ${realTmux} -f /dev/null "$@"`,
      '',
    ].join('\n'),
    { mode: 0o755 },
  );
  machine = { id: 'dev-box', name: 'dev-box', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  await exec.run(['new-session', '-d', '-s', 'trabajo', '-x', '80', '-y', '24']);
});

afterEach(async () => {
  rmSync(slow, { force: true });
  if (realTmux) await exec.run(['resize-window', '-t', 'trabajo', '-x', '80', '-y', '24']);
});

after(async () => {
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

/** A monitor that polls only when the test asks it to. */
function monitor(): HostMonitor {
  const host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
  host.stop();
  return host;
}

const width = (host: HostMonitor) => host.snapshot.sessions[0]?.windows[0]?.panes[0]?.width;
const pollCount = () => (existsSync(polls) ? readFileSync(polls, 'utf8').split('\n').filter(Boolean).length : 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('a read asked for during a poll gives the window as tmux has it after that poll read it', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  writeFileSync(slow, '');
  const running = host.refresh();
  await sleep(150);
  await exec.run(['resize-window', '-t', 'trabajo', '-x', '60']);
  rmSync(slow);

  await host.refresh();
  await running;

  assert.equal(width(host), 60);
});

test('several reads asked for during one poll run one more poll between them', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();
  const before = pollCount();
  writeFileSync(slow, '');
  const running = host.refresh();
  await sleep(150);
  rmSync(slow);

  await Promise.all([host.refresh(), host.refresh(), host.refresh(), running]);

  assert.equal(pollCount() - before, 2);
});

test('reads asked for soon, several times within a moment, run one poll after the last', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();
  const before = pollCount();

  host.refreshSoon();
  await sleep(50);
  host.refreshSoon();
  await sleep(50);
  host.refreshSoon();
  await exec.run(['resize-window', '-t', 'trabajo', '-x', '60']);
  await sleep(100);
  assert.equal(pollCount() - before, 0, 'no poll before the moment after the last call');
  await sleep(400);

  assert.equal(pollCount() - before, 1);
  assert.equal(width(host), 60);
});

test('a machine stopped before its read comes runs no poll', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  const before = pollCount();

  host.refreshSoon();
  host.stop();
  await sleep(400);

  assert.equal(pollCount() - before, 0);
});

test('a server alive with no spaces reads as a connected machine with none, and a new space opens there', { skip: !realTmux && 'no tmux here' }, async () => {
  // Its own socket: the kit leaves exit-empty off, so the server stays after its last space.
  const empty: HostConfig = { ...machine, socketArgs: ['-S', join(dir, 'empty')] };
  const tmux = new TmuxExec(empty, {} as Config);
  await tmux.run(['new-session', '-d', '-s', 'shop']);
  await tmux.run(['set-option', '-s', 'exit-empty', 'off']);
  await tmux.run(['kill-session', '-t', '=shop']);
  const host = new HostMonitor(empty, { pollIntervalMs: 60_000 } as Config);
  host.stop();
  try {
    await host.refresh();
    assert.equal(host.snapshot.status, 'ok');
    assert.equal(host.snapshot.error, undefined);
    assert.deepEqual(host.snapshot.sessions.map((s) => s.name), []);

    await runAction(host, { op: 'newSession', name: 'my-app' });
    await host.refresh();

    assert.deepEqual(host.snapshot.sessions.map((s) => s.name), ['my-app']);
  } finally {
    await tmux.run(['kill-server']).catch(() => {});
  }
});
