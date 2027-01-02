import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, afterEach, before, mock, test } from 'node:test';
import type { HostInfo } from '../../shared/types.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { HostMonitor } from './host.js';

// What a machine the hub stops reaching publishes, against a real tmux: the statusline
// readings come from a tmux option, and an unreachable machine is a tmux call that fails
// the way ssh does.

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
const dir = realTmux ? realpathSync(mkdtempSync('/tmp/twb-offline-')) : '';
const down = join(dir, 'down');
/** While it exists, `list-panes` answers an empty line, as tmux does for one it had no time to write. */
const cut = join(dir, 'cut');
let machine: HostConfig;
let exec: TmuxExec;

before(async () => {
  if (!realTmux) return;
  // A server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR and socket),
  // and never their ~/.tmux.conf. While the `down` file exists, it fails as ssh does when the
  // machine is switched off.
  const wrapper = join(dir, 'tmux');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nif [ -e ${down} ]; then echo "ssh: connect to host bot-box port 22: No route to host" >&2; exit 255; fi\nif [ -e ${cut} ]; then case " $* " in *" list-panes "*) echo; exit 0 ;; esac; fi\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir}\nexec ${realTmux} -f /dev/null "$@"\n`,
    { mode: 0o755 },
  );
  machine = { id: 'bot-box', name: 'bot-box', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  await exec.run(['new-session', '-d', '-s', 'trabajo', '-x', '80', '-y', '24']);
  const now = Math.floor(Date.now() / 1000);
  await exec.run(['set-option', '-g', '@agent_rate_limits', `40 ${now + 3600} 20 ${now + 86_400} ${now} s1@example.com`]);
  await exec.run(['set-option', '-g', '@agent_quota', `g1@example.com ${now} 40 ${now + 3600} 10 ${now + 86_400} 0 0 0 0`]);
});

afterEach(() => {
  mock.timers.reset();
  rmSync(down, { force: true });
  rmSync(cut, { force: true });
});

after(async () => {
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

/** A monitor that polls only when the test asks it to. */
function monitor(config: HostConfig = machine): HostMonitor {
  const host = new HostMonitor(config, { pollIntervalMs: 60_000 } as Config);
  host.stop();
  return host;
}

const accounts = (host: HostMonitor) => (host.snapshot.limits ?? []).map((l) => l.account);

test("a short outage keeps the machine's statusline readings", { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();
  assert.deepEqual(accounts(host), ['s1@example.com']);

  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  writeFileSync(down, '');
  await host.refresh();
  mock.timers.tick(30_000);
  await host.refresh();

  assert.equal(host.snapshot.status, 'error');
  assert.deepEqual(accounts(host), ['s1@example.com']);
});

test('a machine unreachable for more than a minute publishes no statusline reading', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();

  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  writeFileSync(down, '');
  await host.refresh();
  mock.timers.tick(61_000);
  await host.refresh();

  assert.equal(host.snapshot.status, 'error');
  assert.deepEqual(accounts(host), []);
});

const quotaOf = (host: HostMonitor) => (host.snapshot.quota ?? []).map((q) => q.email);

test("agy's Gemini quota readings follow the same grace: kept through a short outage, gone after more than a minute, back with the machine", { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();
  assert.deepEqual(quotaOf(host), ['g1@example.com']);

  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  writeFileSync(down, '');
  await host.refresh();
  mock.timers.tick(30_000);
  await host.refresh();
  assert.deepEqual(quotaOf(host), ['g1@example.com']);

  mock.timers.tick(31_000);
  await host.refresh();
  assert.equal(host.snapshot.status, 'error');
  assert.deepEqual(quotaOf(host), []);

  unlinkSync(down);
  await host.refresh();
  assert.deepEqual(quotaOf(host), ['g1@example.com']);
});

test('a machine out of reach says since when, from the first failed reading until it connects again', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();
  assert.equal('offlineSince' in host.snapshot, false);

  const lost = Date.now();
  mock.timers.enable({ apis: ['Date'], now: lost });
  writeFileSync(down, '');
  await host.refresh();
  assert.equal(host.snapshot.offlineSince, lost);
  mock.timers.tick(61_000);
  await host.refresh();
  assert.equal(host.snapshot.offlineSince, lost);

  unlinkSync(down);
  await host.refresh();
  assert.equal(host.snapshot.status, 'ok');
  assert.equal('offlineSince' in host.snapshot, false);
});

test('the readings count again from the first poll that reaches the machine', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();
  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  writeFileSync(down, '');
  await host.refresh();
  mock.timers.tick(61_000);
  await host.refresh();
  assert.deepEqual(accounts(host), []);

  unlinkSync(down);
  await host.refresh();

  assert.equal(host.snapshot.status, 'ok');
  assert.deepEqual(accounts(host), ['s1@example.com']);
});

test('a machine that cuts every list short for more than a minute does not answer, saying why, until a whole one comes', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();
  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  writeFileSync(cut, '');
  await host.refresh();
  mock.timers.tick(59_000);
  await host.refresh();
  assert.deepEqual([host.snapshot.status, accounts(host)], ['ok', ['s1@example.com']]);

  mock.timers.tick(2_000);
  await host.refresh();
  assert.deepEqual([host.snapshot.status, host.snapshot.error, host.snapshot.offlineSince], ['error', 'Tarda demasiado en responder: tmux deja a medias la lista de ventanas', Date.now()]);
  // A failed poll like any other: what it had is held for a minute more.
  assert.deepEqual(accounts(host), ['s1@example.com']);
  mock.timers.tick(61_000);
  await host.refresh();
  assert.deepEqual(accounts(host), []);

  rmSync(cut);
  await host.refresh();
  assert.deepEqual([host.snapshot.status, accounts(host)], ['ok', ['s1@example.com']]);
  assert.equal('offlineSince' in host.snapshot, false);
});

test('the minute of lists cut short starts over at every whole one', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();
  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  writeFileSync(cut, '');
  await host.refresh();
  mock.timers.tick(50_000);
  rmSync(cut);
  await host.refresh();

  writeFileSync(cut, '');
  await host.refresh();
  mock.timers.tick(50_000);
  await host.refresh();

  assert.equal(host.snapshot.status, 'ok');
});

test('a machine with no tmux server running is reachable, with no reading', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor({ ...machine, socketArgs: ['-S', join(dir, 'empty')] });
  await host.refresh();

  assert.equal(host.snapshot.status, 'ok');
  assert.deepEqual(accounts(host), []);
  assert.equal(host.snapshot.serverPid, undefined);
});

test('the snapshot names the tmux server that answered by its pid', { skip: !realTmux && 'no tmux here' }, async () => {
  const host = monitor();
  await host.refresh();
  const pid = Number((await exec.runFormat(['display-message', '-p', '#{pid}'])).trim());
  assert.ok(pid > 0);
  assert.equal(host.snapshot.serverPid, pid);
});

test('turning OpenSpec off takes the changes out of the sessions a machine that does not answer still holds', { skip: !realTmux && 'no tmux here' }, async () => {
  // A repository that runs the harness and has an active change, with a session whose pane sits in it.
  const repo = join(dir, 'shop');
  mkdirSync(join(repo, '.claude'), { recursive: true });
  writeFileSync(join(repo, '.claude', 'ka.json'), '{}');
  mkdirSync(join(repo, 'openspec', 'changes', 'show-progress'), { recursive: true });
  writeFileSync(join(repo, 'openspec', 'changes', 'show-progress', 'proposal.md'), '# P');
  execFileSync('git', ['-C', repo, 'init', '-q', '-b', 'main'], { env: { PATH: process.env.PATH, HOME: dir }, stdio: 'pipe' });
  await exec.run(['new-session', '-d', '-s', 'shop', '-c', repo, '-x', '80', '-y', '24']);
  try {
    const host = monitor();
    const panes = () => host.snapshot.sessions.filter((s) => s.name === 'shop').flatMap((s) => s.windows).flatMap((w) => w.panes);
    await host.refresh();
    for (let i = 0; i < 50 && !panes()[0]?.changes; i++) {
      await new Promise((r) => setTimeout(r, 100));
      await host.refresh();
    }
    assert.deepEqual(panes()[0]?.changes?.map((c) => c.name), ['show-progress']);

    writeFileSync(down, '');
    await host.refresh();
    assert.equal(host.snapshot.status, 'error');
    assert.deepEqual(panes()[0]?.changes?.map((c) => c.name), ['show-progress'], 'a short outage keeps what was read');

    const sent: HostInfo[] = [];
    host.on('change', (info: HostInfo) => sent.push(info));
    host.openspec = false;

    // Still not answering, still holding its sessions, and the tree went out again without the changes.
    assert.equal(host.snapshot.status, 'error');
    assert.equal(panes().length, 1);
    assert.equal(panes()[0].changes, undefined);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].status, 'error');
    assert.equal(sent[0].sessions.filter((s) => s.name === 'shop').flatMap((s) => s.windows).flatMap((w) => w.panes)[0]?.changes, undefined);
  } finally {
    rmSync(down, { force: true });
    await exec.run(['kill-session', '-t', 'shop']).catch(() => {});
  }
});
