import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import type { HostInfo, WindowInfo } from '../../shared/types.js';
import { runAction } from './actions.js';
import type { HostMonitor } from './host.js';
import { environmentScript } from './tmux-env.js';
import { isTempDir, makeTempDir, openTempSpace, sweepScript, TempFolders } from './temp.js';

/**
 * A host without tmux whose temp dir is `tmp`: its scripts run here, its tmux commands
 * are noted in `tmux` (a new space or window is $1 @1 %1). Emits nothing by itself. `lacks` is
 * what the check of its tmux's environment answers (a running server that lacks nothing, by default; tmux-env.test.ts runs the script).
 */
function fakeHost(tmp: string, tmux: string[][] = [], path = process.env.PATH, lacks = 'tmux-server\trunning\n'): HostMonitor & { shells: Promise<string>[] } {
  const shells: Promise<string>[] = [];
  const shell = (script: string, _timeout?: number, input?: Buffer) => {
    if (script === environmentScript('false')) return Promise.resolve(lacks);
    const p = new Promise<string>((resolve, reject) => {
      const child = execFile('/bin/sh', ['-c', script], { env: { PATH: path, HOME: tmp, TMPDIR: tmp } }, (err, out) => (err ? reject(err) : resolve(out)));
      // As TmuxExec.shell does: the script's stdin is its input, closed when there is none.
      child.stdin?.on('error', () => {});
      child.stdin?.end(input ?? '');
    });
    shells.push(p);
    return p;
  };
  const run = async (args: string[]) => {
    tmux.push(args);
    return '$1 @1 %1';
  };
  const listeners: ((info: HostInfo) => void)[] = [];
  return { name: 'Prueba', shells, exec: { shell, run, tmuxCommand: 'false' }, on: (_: string, f: (info: HostInfo) => void) => listeners.push(f) } as unknown as HostMonitor & { shells: Promise<string>[] };
}

function withTmp(fn: (tmp: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'twb-tmpdir-')));
    try {
      await fn(tmp);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  };
}

const win = (id: string, temp: string | undefined, ...paths: string[]): WindowInfo => ({
  id, index: 0, name: id, active: true, icon: '', state: null, pinned: false, autoName: false, temp, bell: false, activity: false, zoomed: false,
  panes: paths.map((path, i) => ({ id: `%${i}`, index: i, active: i === 0, command: 'zsh', agent: null, path, title: '', icon: '', state: null, width: 80, height: 24, left: 0, top: 0, dead: false, inMode: false })),
});
const snap = (...windows: WindowInfo[]): HostInfo => ({ id: 'h', name: 'h', status: 'ok', sessions: [{ id: '$1', name: 's', created: 0, num: 1, icon: '', attached: 0, windows }] });
/** Until every script it started (and those they led to) is done. */
const settle = async (host: { shells: Promise<string>[] }) => {
  for (let n = 0; ; n++) {
    await new Promise((r) => setTimeout(r, 10));
    if (n >= host.shells.length) return;
    await host.shells[n].catch(() => {});
  }
};

test(
  'a temp space: a new folder in the temp dir, a space tmp-xxxx there marked with it, running the command',
  withTmp(async (tmp) => {
    const tmux: string[][] = [];
    const res = await runAction(fakeHost(tmp, tmux), { op: 'tempSpace', skipPermissions: true }, null, { folders: [], command: 'claude' });
    assert.deepEqual(res, { session: '$1' });
    // Claude Code runs there: the trust of twb-tmp goes into the machine's account file (the fake host's HOME is tmp).
    assert.deepEqual(readdirSync(tmp).sort(), ['.claude.json', 'twb-tmp']);
    assert.equal(statSync(join(tmp, 'twb-tmp')).mode & 0o777, 0o700);
    const [suffix] = readdirSync(join(tmp, 'twb-tmp'));
    assert.match(suffix, /^[a-z0-9]{4}$/);
    const dir = join(tmp, 'twb-tmp', suffix);
    assert.equal(statSync(dir).mode & 0o777, 0o700);
    assert.deepEqual(tmux[0], ['new-session', '-d', '-E', '-P', '-F', '#{session_id} #{window_id} #{pane_id}', '-s', `tmp-${suffix}`, '-c', dir]);
    assert.deepEqual(tmux[1], ['set-option', '-w', '-t', '@1', '@twb_temp', dir]);
    assert.deepEqual(tmux[2], ['send-keys', '-t', '%1', 'claude --dangerously-skip-permissions', 'Enter']);
  }),
);

test(
  'a new temporary space first gives tmux what its environment lacks; a window of an open space does not',
  withTmp(async (tmp) => {
    const tmux: string[][] = [];
    const host = fakeHost(tmp, tmux, process.env.PATH, 'tmux-server\trunning\nLC_CTYPE\tC.UTF-8\n');
    await openTempSpace(host);
    await openTempSpace(host, '$3');
    assert.deepEqual(tmux[0].slice(0, 7), ['set-environment', '-g', 'LC_CTYPE', 'C.UTF-8', ';', 'new-session', '-d']);
    assert.deepEqual(
      tmux.map((a) => a[0]),
      ['set-environment', 'set-option', 'new-window', 'set-option'],
    );
  }),
);

test(
  'a temp space or window types the agent asked for; without one, the machine\'s command decides',
  withTmp(async (tmp) => {
    const typed = async (command: string, op: Parameters<typeof runAction>[1]) => {
      const tmux: string[][] = [];
      await runAction(fakeHost(tmp, tmux), op, null, { folders: [], command });
      // Which agent starts is what is checked here; the folder agy trusts has its own test.
      return tmux.filter((a) => a[0] === 'send-keys').map((a) => a[3].replace(/ --settings '[^']*'/, ''));
    };
    assert.deepEqual(await typed('claude', { op: 'tempSpace', agent: 'agy' }), ['agy --mode auto']);
    assert.deepEqual(await typed('claude', { op: 'tempSpace', session: '$3', agent: 'agy', skipPermissions: true }), ['agy --dangerously-skip-permissions']);
    assert.deepEqual(await typed('agy', { op: 'tempSpace' }), ['agy --mode auto']);
    assert.deepEqual(await typed('claude', { op: 'tempSpace' }), ['claude --permission-mode auto']);
  }),
);

/** The account file a trust on the fake host writes (HOME is the temp dir), or null. */
const account = (tmp: string) => (existsSync(join(tmp, '.claude.json')) ? JSON.parse(readFileSync(join(tmp, '.claude.json'), 'utf8')) : null);

test(
  'a temp space with Claude Code trusts twb-tmp in its account file before typing the command, and no folder of its own',
  withTmp(async (tmp) => {
    const tmux: string[][] = [];
    const host = fakeHost(tmp, tmux);
    const run = host.exec.run.bind(host.exec);
    let trustedWhenTyped: unknown = 'never typed';
    host.exec.run = async (args: string[]) => {
      if (args[0] === 'send-keys') trustedWhenTyped = account(tmp);
      return run(args);
    };
    await runAction(host, { op: 'tempSpace' }, null, { folders: [], command: 'claude' });
    const parent = join(tmp, 'twb-tmp');
    assert.deepEqual(trustedWhenTyped, { projects: { [parent]: { hasTrustDialogAccepted: true } } });
    assert.deepEqual(Object.keys(account(tmp).projects), [parent]);
    // A window of an existing space trusts it too, and finds it done: the account file is not read again.
    const shells = host.shells.length;
    await runAction(host, { op: 'tempSpace', session: '$3' }, null, { folders: [], command: 'claude' });
    assert.equal(host.shells.length, shells + 1, 'only the new folder was made');
    assert.deepEqual(tmux.filter((a) => a[0] === 'send-keys').map((a) => a[3]), ['claude --permission-mode auto', 'claude --permission-mode auto']);
  }),
);

test(
  'a temp space with Antigravity types --settings with its folder and touches no account file',
  withTmp(async (tmp) => {
    const tmux: string[][] = [];
    await runAction(fakeHost(tmp, tmux), { op: 'tempSpace', skipPermissions: true }, null, { folders: [], command: 'agy' });
    const dir = join(tmp, 'twb-tmp', readdirSync(join(tmp, 'twb-tmp'))[0]);
    assert.deepEqual(tmux.find((a) => a[0] === 'send-keys'), ['send-keys', '-t', '%1', `agy --dangerously-skip-permissions --settings '{"trustedWorkspaces":["${dir}"]}'`, 'Enter']);
    assert.equal(account(tmp), null);
    // The agent asked for decides, not the machine's command.
    const other: string[][] = [];
    await runAction(fakeHost(tmp, other), { op: 'tempSpace', agent: 'agy' }, null, { folders: [], command: 'claude' });
    assert.match(other.find((a) => a[0] === 'send-keys')?.[3] ?? '', /^agy --mode auto --settings /);
    assert.equal(account(tmp), null);
  }),
);

test(
  'a temp space whose command starts no agent trusts nothing and types the command as it is',
  withTmp(async (tmp) => {
    const tmux: string[][] = [];
    await runAction(fakeHost(tmp, tmux), { op: 'tempSpace' }, null, { folders: [], command: 'nvim .' });
    assert.deepEqual(tmux.find((a) => a[0] === 'send-keys'), ['send-keys', '-t', '%1', 'nvim .', 'Enter']);
    assert.equal(account(tmp), null);
    // Nor with no command at all.
    const none: string[][] = [];
    await runAction(fakeHost(tmp, none), { op: 'tempSpace' }, null, { folders: [], command: '' });
    assert.equal(none.some((a) => a[0] === 'send-keys'), false);
    assert.equal(account(tmp), null);
  }),
);

test(
  'a trust that fails is logged and the command is typed anyway; the account file is left as it was',
  withTmp(async (tmp) => {
    writeFileSync(join(tmp, '.claude.json'), '{"projects": {');
    const warn = mock.method(console, 'warn', () => {});
    try {
      const tmux: string[][] = [];
      const res = await runAction(fakeHost(tmp, tmux), { op: 'tempSpace' }, null, { folders: [], command: 'claude' });
      assert.deepEqual(res, { session: '$1' });
      assert.deepEqual(tmux.find((a) => a[0] === 'send-keys')?.[3], 'claude --permission-mode auto');
      assert.equal(warn.mock.callCount(), 1);
      assert.match(String(warn.mock.calls[0].arguments[0]), /Claude Code/);
      assert.equal(readFileSync(join(tmp, '.claude.json'), 'utf8'), '{"projects": {');
    } finally {
      warn.mock.restore();
    }
  }),
);

test(
  'a temp window in a space: named tmp-xxxx and pinned',
  withTmp(async (tmp) => {
    const tmux: string[][] = [];
    const res = await runAction(fakeHost(tmp, tmux), { op: 'tempSpace', session: '$3' }, null, { folders: [], command: 'claude' });
    assert.deepEqual(res, { window: '@1', pane: '%1' });
    const dir = join(tmp, 'twb-tmp', readdirSync(join(tmp, 'twb-tmp'))[0]);
    assert.deepEqual(tmux[0].slice(0, 6), ['new-window', '-P', '-F', '#{session_id} #{window_id} #{pane_id}', '-t', '$3:']);
    assert.deepEqual(tmux[0].slice(6), ['-c', dir, '-n', `tmp-${dir.split('/').pop()}`]);
    // tmp-xxxx says nothing: marked as a generated title, so the first prompt titles the window.
    assert.deepEqual(tmux[1], [
      'set-option', '-w', '-t', '@1', '@twb_temp', dir,
      ';', 'set-option', '-w', '-t', '@1', '@name_pinned', '1',
      ';', 'set-option', '-w', '-t', '@1', '@name_auto', '1',
    ]);
    await assert.rejects(runAction(fakeHost(tmp), { op: 'tempSpace', session: 'x' }), /inválido/);
  }),
);

test(
  'a temp folder goes once no window is marked with it and no pane is in it',
  withTmp(async (tmp) => {
    const host = fakeHost(tmp);
    const temps = new TempFolders(host);
    const a = join(tmp, 'twb-tmp', 'aaaa');
    const b = join(tmp, 'twb-tmp', 'bbbb');
    mkdirSync(join(a, 'sub'), { recursive: true });
    mkdirSync(b);
    temps.check(snap(win('@1', a, a), win('@2', b, b)));
    await settle(host);
    // Its window closed, but a pane of another window is inside it: it stays.
    temps.check(snap(win('@2', b, b, join(a, 'sub'))));
    await settle(host);
    assert.ok(existsSync(a));
    temps.check(snap(win('@2', b, b)));
    await settle(host);
    assert.ok(!existsSync(a));
    assert.ok(existsSync(b));
    // A host that cannot be reached is not a host without windows.
    temps.check({ ...snap(), status: 'error' });
    await settle(host);
    assert.ok(existsSync(b));
  }),
);

test(
  'closing the window of a folder of the old layout (twb-tmp-xxxx in the temp dir) removes it too',
  withTmp(async (tmp) => {
    const host = fakeHost(tmp);
    const temps = new TempFolders(host);
    const old = join(tmp, 'twb-tmp-k3f9');
    const fresh = join(tmp, 'twb-tmp', 'k3f9');
    mkdirSync(old);
    mkdirSync(fresh, { recursive: true });
    temps.check(snap(win('@1', old, old), win('@2', fresh, fresh)));
    await settle(host);
    temps.check(snap(win('@2', fresh, fresh)));
    await settle(host);
    assert.ok(!existsSync(old));
    assert.ok(existsSync(fresh));
    // twb-tmp itself is never a temp folder: nothing removes it when its last folder goes.
    temps.check(snap());
    await settle(host);
    assert.ok(!existsSync(fresh));
    assert.ok(existsSync(join(tmp, 'twb-tmp')));
  }),
);

test(
  'a path that is not a temp folder made here is never removed',
  withTmp(async (tmp) => {
    const host = fakeHost(tmp);
    const temps = new TempFolders(host);
    const bare = join(tmp, 'twb-tmp');
    const other = join(tmp, 'other', 'k3f9');
    mkdirSync(join(bare, 'k3f9'), { recursive: true });
    mkdirSync(other, { recursive: true });
    temps.check(snap(win('@1', bare, bare), win('@2', other, other), win('@3', join(bare, '..', 'other', 'k3f9'), tmp)));
    await settle(host);
    temps.check(snap());
    await settle(host);
    assert.ok(existsSync(bare) && existsSync(other));
  }),
);

test(
  'after (re)connecting, old temp folders no window uses are swept, of both layouts; recent ones and used ones stay',
  withTmp(async (tmp) => {
    const host = fakeHost(tmp);
    const temps = new TempFolders(host);
    const old = new Date(Date.now() - 10 * 60_000);
    const orphan = join(tmp, 'twb-tmp', 'orph');
    const oldLayout = join(tmp, 'twb-tmp-orph');
    const used = join(tmp, 'twb-tmp', 'used');
    const usedOld = join(tmp, 'twb-tmp-used');
    const recent = join(tmp, 'twb-tmp', 'zzzz'); // the last one looked at: the script must not fail on it
    const other = join(tmp, 'otra-cosa');
    for (const d of [orphan, used, recent]) mkdirSync(d, { recursive: true });
    for (const d of [oldLayout, usedOld, other]) mkdirSync(d);
    for (const d of [orphan, oldLayout, used, usedOld, other]) utimesSync(d, old, old);
    temps.check(snap(win('@1', undefined, used), win('@2', undefined, usedOld)));
    await settle(host);
    assert.ok(!existsSync(orphan) && !existsSync(oldLayout));
    assert.ok(existsSync(used) && existsSync(usedOld) && existsSync(recent) && existsSync(other));
  }),
);

test('isTempDir accepts …/twb-tmp/xxxx and the old …/twb-tmp-xxxx, and nothing else', () => {
  assert.ok(isTempDir('/tmp/twb-tmp/k3f9'));
  assert.ok(isTempDir('/tmp/twb-tmp-k3f9'));
  assert.ok(isTempDir('/private/var/folders/ab/cd/T/twb-tmp/k3f9'));
  assert.ok(!isTempDir('/tmp/twb-tmp'));
  assert.ok(!isTempDir('/tmp/twb-tmp/'));
  assert.ok(!isTempDir('/tmp/other/k3f9'));
  assert.ok(!isTempDir('/tmp/twb-tmp/k3f9/sub'));
  assert.ok(!isTempDir('/tmp/x/../twb-tmp/k3f9'));
  assert.ok(!isTempDir('/tmp/twb-tmp/../k3f9'));
  assert.ok(!isTempDir('/tmp/twb-tmp/..'));
  assert.ok(!isTempDir('twb-tmp/k3f9'));
});

test(
  'the sweep lists the old folders of both layouts and none younger than 2 minutes, nor twb-tmp itself nor a symbolic link',
  withTmp(async (tmp) => {
    const old = new Date(Date.now() - 10 * 60_000);
    const names = [join('twb-tmp', 'aaaa'), join('twb-tmp', 'bbbb'), 'twb-tmp-cccc', 'twb-tmp-dddd'];
    for (const n of names) mkdirSync(join(tmp, n), { recursive: true });
    for (const n of [names[0], names[2], 'twb-tmp']) utimesSync(join(tmp, n), old, old);
    const out = (await fakeHost(tmp).exec.shell(sweepScript())).split('\n').filter(Boolean).sort();
    assert.deepEqual(out, [join(tmp, 'twb-tmp', 'aaaa'), join(tmp, 'twb-tmp-cccc')].sort());
    // A twb-tmp that is a symbolic link is not looked into.
    const elsewhere = join(tmp, 'elsewhere');
    mkdirSync(join(elsewhere, 'eeee'), { recursive: true });
    utimesSync(join(elsewhere, 'eeee'), old, old);
    rmSync(join(tmp, 'twb-tmp'), { recursive: true });
    symlinkSync(elsewhere, join(tmp, 'twb-tmp'));
    const linked = (await fakeHost(tmp).exec.shell(sweepScript())).split('\n').filter(Boolean);
    assert.deepEqual(linked, [join(tmp, 'twb-tmp-cccc')]);
  }),
);

test(
  'makeTempDir makes twb-tmp/ and twb-tmp/<suffix> with mode 700 and answers both real paths',
  withTmp(async (tmp) => {
    // The temp dir reached through a symbolic link: the paths are the real ones (pwd -P), as on a Mac.
    const real = join(tmp, 'real');
    mkdirSync(real);
    const via = join(tmp, 'via');
    symlinkSync(real, via);
    const host = fakeHost(tmp);
    const shell = host.exec.shell;
    (host.exec as { shell: typeof shell }).shell = (script) => shell(`TMPDIR=${JSON.stringify(via)}; export TMPDIR; ${script}`);
    const made = await makeTempDir(host, 'k3f9');
    assert.deepEqual(made, { dir: join(real, 'twb-tmp', 'k3f9'), parent: join(real, 'twb-tmp') });
    assert.equal(statSync(made.parent).mode & 0o777, 0o700);
    assert.equal(statSync(made.dir).mode & 0o777, 0o700);
    // A second one in the same twb-tmp.
    const again = await makeTempDir(host, 'm2n3');
    assert.equal(again.parent, made.parent);
    assert.ok(existsSync(made.dir) && existsSync(again.dir));
  }),
);

test(
  'makeTempDir makes an existing twb-tmp that only its owner can enter, and fails in Spanish when it is a symbolic link',
  withTmp(async (tmp) => {
    mkdirSync(join(tmp, 'twb-tmp'), { mode: 0o755 });
    chmodSync(join(tmp, 'twb-tmp'), 0o755);
    const made = await makeTempDir(fakeHost(tmp), 'k3f9');
    assert.equal(statSync(made.parent).mode & 0o777, 0o700);

    const elsewhere = join(tmp, 'elsewhere');
    mkdirSync(elsewhere);
    rmSync(join(tmp, 'twb-tmp'), { recursive: true });
    symlinkSync(elsewhere, join(tmp, 'twb-tmp'));
    await assert.rejects(makeTempDir(fakeHost(tmp), 'k3f9'), /enlace simbólico/);
    assert.deepEqual(readdirSync(elsewhere), []);
  }),
);

test(
  'makeTempDir fails in Spanish when twb-tmp belongs to another user, and makes nothing in it',
  withTmp(async (tmp) => {
    mkdirSync(join(tmp, 'twb-tmp'), { mode: 0o700 });
    // The owner check compares `ls -nd` with `id -u`: a user id that is nobody's here.
    const bin = join(tmp, 'bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'id'), '#!/bin/sh\necho 987654\n', { mode: 0o755 });
    await assert.rejects(makeTempDir(fakeHost(tmp, [], `${bin}:${process.env.PATH}`), 'k3f9'), /otro usuario/);
    assert.deepEqual(readdirSync(join(tmp, 'twb-tmp')), []);
  }),
);

test(
  'openTempSpace opens the folder, the space tmp-xxxx and its mark, and answers them',
  withTmp(async (tmp) => {
    const tmux: string[][] = [];
    const opened = await openTempSpace(fakeHost(tmp, tmux));
    const suffix = opened.dir.split('/').pop()!;
    assert.deepEqual(opened, { dir: join(tmp, 'twb-tmp', suffix), parent: join(tmp, 'twb-tmp'), session: '$1', name: `tmp-${suffix}`, window: '@1', pane: '%1' });
    assert.deepEqual(tmux.map((a) => a[0]), ['new-session', 'set-option']);
    // In a space: a window of it, with the mark.
    const inSpace = await openTempSpace(fakeHost(tmp, tmux), '$3');
    assert.equal(inSpace.session, '$3');
    assert.equal(tmux[2][0], 'new-window');
    assert.deepEqual(tmux[3].slice(0, 6), ['set-option', '-w', '-t', '@1', '@twb_temp', inSpace.dir]);
    // Nothing is typed: the caller types its own line.
    assert.ok(!tmux.some((a) => a[0] === 'send-keys'));
  }),
);
