import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { HostInfo, HostStatus, PaneInfo, PaneState, SessionInfo } from '../../shared/types.js';
import type { Config, HostConfig } from './config.js';
import { TmuxExec } from './exec.js';
import { plainScreen } from './fixtures/screen.js';
import { holdPermissions } from './host-permission.js';
import { HostMonitor, type PaneTransition } from './host.js';

// A pane that waits for a permission stays 💬 while its menu is on screen, though the kit marks 🔨
// with any tool of the pane, a subagent's included: the rule, with the capture faked, and then the
// real monitor against a real tmux.

const MENU = plainScreen('2.1.357-permission-first').join('\n');
const NO_MENU = plainScreen('2.1.337-after-turn').join('\n');

const ICONS: Record<PaneState, string> = { question: '🙋', attention: '💬', done: '✅', busy: '🔨', idle: '🤖', ssh: '📡' };

/** A Claude Code's pane as a reading of its machine has it. */
function pane(state: PaneState, extra: Partial<PaneInfo> = {}): PaneInfo {
  return { id: '%1', state, icon: ICONS[state], agent: 'claude', ...extra } as PaneInfo;
}

/** A space per list of panes: a window linked into several spaces is listed in each. */
const spaces = (...panes: PaneInfo[][]) => panes.map((list, i) => ({ id: `$${i}`, windows: [{ id: '@1', panes: list }] })) as unknown as SessionInfo[];

/** What the hub last published of the machine. */
function published(panes: PaneInfo[], status: HostStatus = 'ok', serverPid: number | undefined = 100): HostInfo {
  return { id: 'mac', name: 'Mac', status, serverPid, sessions: panes.length ? spaces(panes) : [] };
}

const fresh = () => published([], 'connecting', undefined);

/** A pause before a second look that takes no time. */
const atOnce = async () => {};

/** Applies the rule to `panes` as just read, over screens that show `screen` (null: they cannot be read). */
async function read(panes: PaneInfo[], before: HostInfo, screen: string | null = MENU, serverPid: number | undefined = 100, asked?: string[]) {
  const reads: string[] = [];
  const capture = async (id: string) => {
    reads.push(id);
    if (screen === null) throw new Error('ssh: connection closed');
    return screen;
  };
  const { changed } = await holdPermissions({ sessions: spaces(panes), serverPid }, before, capture, { pause: atOnce, ...(asked ? { asked: new Set(asked) } : {}) });
  return { changed, reads, states: panes.map((p) => p.state), icons: panes.map((p) => p.icon) };
}

/** One held pane whose screen is, at each look in turn, the next of `screens`, with what happened in order. */
async function looks(before: HostInfo, ...screens: (string | null)[]) {
  const panes = [pane('busy')];
  const did: string[] = [];
  await holdPermissions(
    { sessions: spaces(panes), serverPid: 100 },
    before,
    async () => {
      const screen = screens[did.filter((d) => d === 'read').length];
      did.push('read');
      if (screen == null) throw new Error('ssh: connection closed');
      return screen;
    },
    { pause: async () => void did.push('pause') },
  );
  return { did, state: panes[0]!.state };
}

const waiting = published([pane('attention')]);

test('a pane published 💬 and marked 🔨 stays 💬 while its menu is on the screen', async () => {
  assert.deepEqual(await read([pane('busy')], waiting), { changed: true, reads: ['%1'], states: ['attention'], icons: ['💬'] });
});

test('it takes the 🔨 once the menu is gone', async () => {
  assert.deepEqual(await read([pane('busy')], waiting, NO_MENU), { changed: false, reads: ['%1', '%1'], states: ['busy'], icons: ['🔨'] });
});

test('a screen without the menu is read once more, after a pause, before the pane is let go', async () => {
  assert.deepEqual(await looks(waiting, NO_MENU, NO_MENU), { did: ['read', 'pause', 'read'], state: 'busy' });
  assert.deepEqual(await looks(waiting, NO_MENU, MENU), { did: ['read', 'pause', 'read'], state: 'attention' });
  assert.deepEqual(await looks(waiting, NO_MENU, null), { did: ['read', 'pause', 'read'], state: 'attention' });
});

test('a menu on the screen, or a screen that cannot be read, takes one look', async () => {
  assert.deepEqual(await looks(waiting, MENU), { did: ['read'], state: 'attention' });
  assert.deepEqual(await looks(waiting, null), { did: ['read'], state: 'attention' });
});

test('a pane read because this is the first reading takes a second look too', async () => {
  assert.deepEqual(await looks(fresh(), NO_MENU, MENU), { did: ['read', 'pause', 'read'], state: 'attention' });
});

test('unless told otherwise, the second look waits 150 ms', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let reads = 0;
  const done = holdPermissions({ sessions: spaces([pane('busy')]), serverPid: 100 }, waiting, async () => (reads++, NO_MENU));
  const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

  await settle();
  t.mock.timers.tick(149);
  await settle();
  assert.equal(reads, 1);
  t.mock.timers.tick(1);
  await done;
  assert.equal(reads, 2);
});

// The hub last saw these panes working: only what the kit told of them makes it look.
const working = published([pane('busy')]);

test('a pane whose permission request the kit told of stays 💬 while its menu is up', async () => {
  assert.deepEqual(await read([pane('busy')], working, MENU, 100, ['%1']), { changed: true, reads: ['%1'], states: ['attention'], icons: ['💬'] });
  assert.deepEqual(await read([pane('busy')], working, NO_MENU, 100, ['%1']), { changed: false, reads: ['%1', '%1'], states: ['busy'], icons: ['🔨'] });
});

test('one the kit told of stays 💬 when its screen cannot be read, or its agent is not known', async () => {
  assert.deepEqual((await read([pane('busy')], working, null, 100, ['%1'])).states, ['attention']);
  assert.deepEqual((await read([pane('busy')], fresh(), null, 100, ['%1'])).states, ['attention']);
  assert.deepEqual(await read([pane('busy', { agent: null })], working, NO_MENU, 100, ['%1']), { changed: true, reads: [], states: ['attention'], icons: ['💬'] });
});

test('what the kit told of counts whatever tmux server the last reading came from', async () => {
  assert.deepEqual((await read([pane('busy')], working, MENU, 200, ['%1'])).states, ['attention']);
});

test('one the kit told of that it does not mark 🔨 is not read', async () => {
  assert.deepEqual(await read([pane('attention')], working, MENU, 100, ['%1']), { changed: false, reads: [], states: ['attention'], icons: ['💬'] });
});

test('a screen that cannot be read leaves it 💬', async () => {
  assert.deepEqual((await read([pane('busy')], waiting, null)).states, ['attention']);
});

test('with no agent to read a menu with, it stays 💬 and nothing is read', async () => {
  assert.deepEqual(await read([pane('busy', { agent: null })], waiting, NO_MENU), { changed: true, reads: [], states: ['attention'], icons: ['💬'] });
});

test("the agent the kit marks the pane with reads the menu, when tmux shows the shell that launched it", async () => {
  const marked = () => pane('busy', { agent: null, agentMark: 'claude' });
  assert.deepEqual((await read([marked()], waiting)).states, ['attention']);
  assert.deepEqual((await read([marked()], waiting, NO_MENU)).states, ['busy']);
});

test('a pane the kit marks otherwise is not read', async () => {
  for (const state of ['question', 'attention', 'done', 'idle'] as const) {
    assert.deepEqual(await read([pane(state)], waiting), { changed: false, reads: [], states: [state], icons: [ICONS[state]] }, state);
  }
});

test('a pane the hub did not publish as 💬 is not read', async () => {
  for (const before of [published([pane('busy')]), published([pane('question')]), published([pane('done')]), published([pane('attention', { id: '%2' })])]) {
    assert.deepEqual((await read([pane('busy')], before)).reads, []);
  }
});

test('in the first reading after a start, every pane marked 🔨 with an agent is read', async () => {
  const panes = () => [pane('busy'), pane('busy', { id: '%2', agent: null }), pane('idle', { id: '%3' })];

  assert.deepEqual(await read(panes(), fresh()), { changed: true, reads: ['%1'], states: ['attention', 'busy', 'idle'], icons: ['💬', '🔨', '🤖'] });
  assert.deepEqual((await read(panes(), fresh(), NO_MENU)).states, ['busy', 'busy', 'idle']);
});

test("in a first reading, a screen that cannot be read leaves the kit's mark", async () => {
  assert.deepEqual(await read([pane('busy')], fresh(), null), { changed: false, reads: ['%1'], states: ['busy'], icons: ['🔨'] });
});

test('a machine back with no sessions held is read as for the first time', async () => {
  assert.deepEqual((await read([pane('busy')], published([], 'error'))).states, ['attention']);
});

test('the sessions held while a machine is offline are what was last published, not a first reading', async () => {
  assert.deepEqual((await read([pane('busy')], published([pane('busy')], 'error'))).reads, []);
  assert.deepEqual((await read([pane('busy')], published([pane('attention')], 'error'))).states, ['attention']);
});

test('a connected machine that had no spaces is not read as for the first time', async () => {
  assert.deepEqual((await read([pane('busy')], published([]))).reads, []);
});

test('on another tmux server the pane with that id is another one', async () => {
  assert.deepEqual(await read([pane('busy')], waiting, MENU, 200), { changed: false, reads: [], states: ['busy'], icons: ['🔨'] });
});

test('an unknown pid on either side counts as the same tmux server', async () => {
  for (const [before, now] of [[undefined, 200], [100, undefined], [undefined, undefined]]) {
    const held = { ...published([pane('attention')]), serverPid: before };
    // Passed apart: a default parameter would take an undefined pid for none given.
    const panes = [pane('busy')];
    await holdPermissions({ sessions: spaces(panes), serverPid: now }, held, async () => MENU);
    assert.equal(panes[0]!.state, 'attention', `${before} → ${now}`);
  }
});

/** The rule with what else the hub knows of the panes, and what it says of the ones it could not read. */
async function rule(panes: PaneInfo[], before: HostInfo, screen: string | null, known: { noticed?: string[]; unread?: string[]; asked?: string[] }, serverPid = 100) {
  const reads: string[] = [];
  const capture = async (id: string) => {
    reads.push(id);
    if (screen === null) throw new Error('ssh: connection closed');
    return screen;
  };
  const { unread, late } = await holdPermissions({ sessions: spaces(panes), serverPid }, before, capture, {
    pause: atOnce,
    noticed: known.noticed,
    unread: new Set(known.unread),
    asked: new Set(known.asked),
  });
  return { reads, states: panes.map((p) => p.state), unread: [...unread], late: [...late] };
}

const noticed = { noticed: ['%1'] };

test('in a first reading, a pane with a permission notice open stays 💬 when its screen cannot be read', async () => {
  for (const before of [fresh(), published([], 'error')]) {
    assert.deepEqual(await rule([pane('busy')], before, null, noticed), { reads: ['%1'], states: ['attention'], unread: [], late: [] });
  }
  assert.deepEqual(await rule([pane('busy', { agent: null })], fresh(), NO_MENU, noticed), { reads: [], states: ['attention'], unread: [], late: [] });
});

test('one with a notice open is let go once two looks show no menu', async () => {
  assert.deepEqual(await rule([pane('busy')], fresh(), NO_MENU, noticed), { reads: ['%1', '%1'], states: ['busy'], unread: [], late: [] });
});

test('a notice open counts in a first reading only', async () => {
  assert.deepEqual((await rule([pane('busy')], published([pane('busy')]), MENU, noticed)).reads, []);
});

test('in a first reading, a pane with no notice whose screen cannot be read is left to be read again', async () => {
  assert.deepEqual(await rule([pane('busy'), pane('busy', { id: '%2' })], fresh(), null, {}), { reads: ['%1', '%2'], states: ['busy', 'busy'], unread: ['%1', '%2'], late: [] });
  assert.deepEqual((await rule([pane('busy')], fresh(), NO_MENU, {})).unread, []);
  assert.deepEqual((await rule([pane('busy')], fresh(), MENU, {})).late, []);
});

// The reading before could not read %1, and published it as the kit marked it.
const unread = { unread: ['%1'] };

test('one left unread is read at the next reading, and one that waits did already', async () => {
  assert.deepEqual(await rule([pane('busy')], working, MENU, unread), { reads: ['%1'], states: ['attention'], unread: [], late: ['%1'] });
  assert.deepEqual(await rule([pane('busy')], working, NO_MENU, unread), { reads: ['%1', '%1'], states: ['busy'], unread: [], late: [] });
});

test('and again at each one while its screen cannot be read, whether or not its agent is known', async () => {
  assert.deepEqual(await rule([pane('busy')], working, null, unread), { reads: ['%1'], states: ['busy'], unread: ['%1'], late: [] });
  assert.deepEqual(await rule([pane('busy', { agent: null })], working, MENU, unread), { reads: [], states: ['busy'], unread: ['%1'], late: [] });
});

test('one left unread is forgotten once it is not marked 🔨, or on another tmux server', async () => {
  assert.deepEqual(await rule([pane('idle')], working, MENU, unread), { reads: [], states: ['idle'], unread: [], late: [] });
  assert.deepEqual(await rule([pane('busy')], working, MENU, unread, 200), { reads: [], states: ['busy'], unread: [], late: [] });
});

test('one left unread that the kit then tells of is held, as a new request', async () => {
  const told = { ...unread, asked: ['%1'] };

  assert.deepEqual(await rule([pane('busy')], working, null, told), { reads: ['%1'], states: ['attention'], unread: [], late: [] });
  assert.deepEqual((await rule([pane('busy')], working, MENU, told)).late, []);
});

test('a pane shown in two spaces is read once, and both take the 💬', async () => {
  const [one, other] = [pane('busy'), pane('busy')];
  const reads: string[] = [];

  await holdPermissions({ sessions: spaces([one], [other]), serverPid: 100 }, waiting, async (id) => (reads.push(id), MENU));

  assert.deepEqual([reads, one.state, other.state], [['%1'], 'attention', 'attention']);
});

test('the screens of one reading are read at the same time', async () => {
  const asked: ((screen: string) => void)[] = [];
  const panes = [pane('busy'), pane('busy', { id: '%2' })];
  const done = holdPermissions({ sessions: spaces(panes), serverPid: 100 }, published([pane('attention'), pane('attention', { id: '%2' })]), () => new Promise((resolve) => asked.push(resolve)));

  assert.equal(asked.length, 2, 'the second does not wait for the first');
  for (const answer of asked) answer(MENU);
  await done;

  assert.deepEqual(panes.map((p) => p.state), ['attention', 'attention']);
});

// ---------------------------------------------------------------- the real monitor, against a real tmux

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
const dir = realTmux ? mkdtempSync('/tmp/twb-permission-') : '';
let machine: HostConfig;
let exec: TmuxExec;

before(async () => {
  if (!realTmux) return;
  // A server of its own: never the developer's (TMUX unset, its own TMUX_TMPDIR and socket), and
  // never their ~/.tmux.conf.
  const wrapper = join(dir, 'tmux');
  writeFileSync(wrapper, `#!/bin/sh\n[ -e ${join(dir, 'down')} ] && { echo 'ssh: connect to host dev-box: timed out' >&2; exit 255; }\n[ -e ${join(dir, 'cut')} ] && case " $* " in *" list-panes "*) echo; exit 0 ;; esac\n[ -e ${join(dir, 'blind')} ] && case " $* " in *" capture-pane "*) exit 1 ;; esac\nunset TMUX TMUX_PANE\nexport TMUX_TMPDIR=${dir} HOME=${dir} SHELL=/bin/sh LANG=C.UTF-8\nexec ${realTmux} -f /dev/null "$@"\n`, { mode: 0o755 });
  writeFileSync(join(dir, 'menu'), MENU);
  writeFileSync(join(dir, 'after'), NO_MENU);
  machine = { id: 'dev-box', name: 'dev-box', local: true, sshOptions: [], tmux: wrapper, socketArgs: ['-S', join(dir, 's')] };
  exec = new TmuxExec(machine, {} as Config);
  await exec.run(['new-session', '-d', '-s', 'trabajo', '-x', '200', '-y', '60', 'sleep 300']);
  // The mark the kit leaves of the agent: the pane runs no process tmux would name it by.
  await exec.run(['set-option', '-p', '-t', 'trabajo', '@agent', 'claude']);
});

after(async () => {
  if (!realTmux) return;
  await exec.run(['kill-server']).catch(() => {});
  rmSync(dir, { recursive: true, force: true });
});

/** A monitor that polls only when the test asks it to, with the transitions it told. */
function monitor() {
  const host = new HostMonitor(machine, { pollIntervalMs: 60_000 } as Config);
  host.stop();
  const transitions: [PaneState | null, PaneState | null][] = [];
  host.on('transition', (t: PaneTransition) => transitions.push([t.from, t.to]));
  return { host, transitions };
}

/** Puts a screen on the pane and waits for tmux to have drawn it. */
async function show(file: 'menu' | 'after') {
  await exec.run(['respawn-pane', '-k', '-t', 'trabajo', `cat ${join(dir, file)}; exec sleep 300`]);
  const last = (file === 'menu' ? MENU : NO_MENU).trim().split('\n').at(-1)!.trim();
  for (let i = 0; i < 200; i++) {
    if ((await exec.run(['capture-pane', '-p', '-J', '-t', 'trabajo'])).includes(last)) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`the screen never showed ${file}`);
}

const mark = (state: PaneState) => exec.run(['set-option', '-p', '-t', 'trabajo', '@pane_icon', ICONS[state]]);

const seen = (host: HostMonitor) => {
  const space = host.snapshot.sessions[0]!;
  const window = space.windows[0]!;
  const [only] = window.panes;
  return { pane: [only!.state, only!.icon], window: [window.state, window.icon], space: space.icon };
};

const ASKING = { pane: ['attention', '💬'], window: ['attention', '💬'], space: '💬' };
const WORKING = { pane: ['busy', '🔨'], window: ['busy', '🔨'], space: '🔨' };

test('the monitor keeps a permission 💬 while its menu is up, with no transition, and lets it go with the menu', { skip }, async () => {
  const { host, transitions } = monitor();
  await show('menu');
  await mark('busy');
  await mark('attention');
  await host.refresh();
  const since = host.snapshot.sessions[0]!.windows[0]!.panes[0]!.since;

  await mark('busy');
  await host.refresh();
  await host.refresh();

  assert.deepEqual(seen(host), ASKING);
  assert.equal(host.snapshot.sessions[0]!.windows[0]!.panes[0]!.since, since);
  assert.deepEqual(transitions, []);

  await show('after');
  await host.refresh();

  assert.deepEqual(seen(host), WORKING);
  assert.deepEqual(transitions, [['attention', 'busy']]);
});

test('a hub that starts with the permission waiting reads it 💬 at once', { skip }, async () => {
  await show('menu');
  await mark('busy');
  const { host, transitions } = monitor();

  await host.refresh();
  await host.refresh();

  assert.deepEqual(seen(host), ASKING);
  assert.deepEqual(transitions, []);
});

/** A monitor that has seen the pane working, with the menu now up and the pane still marked 🔨. */
async function sawItWorking() {
  const seenWorking = monitor();
  await show('after');
  await mark('busy');
  await seenWorking.host.refresh();
  await show('menu');
  return seenWorking;
}

const paneId = (host: HostMonitor) => host.snapshot.sessions[0]!.windows[0]!.panes[0]!.id;

test('the monitor reads the pane of a request the kit told of, though it never published it 💬', { skip }, async () => {
  const { host, transitions } = await sawItWorking();
  await host.refresh();
  assert.deepEqual(seen(host), WORKING);

  host.permissionAsked(paneId(host));
  await host.refresh();

  assert.deepEqual(seen(host), ASKING);
  assert.deepEqual(transitions, [['busy', 'attention']]);
});

test('a reading already running when the kit tells does not take the request', { skip }, async () => {
  const { host } = await sawItWorking();

  const running = host.refresh();
  host.permissionAsked(paneId(host));
  await running;
  assert.deepEqual(seen(host), WORKING);
  await host.refresh();

  assert.deepEqual(seen(host), ASKING);
});

test('a reading that fails keeps the request for the next one', { skip }, async () => {
  const { host } = await sawItWorking();
  host.permissionAsked(paneId(host));

  writeFileSync(join(dir, 'down'), '');
  await host.refresh();
  assert.equal(host.snapshot.status, 'error');
  rmSync(join(dir, 'down'));
  await host.refresh();

  assert.deepEqual(seen(host), ASKING);
});

test('a reading tmux cut short keeps the request for the next one', { skip }, async () => {
  const { host } = await sawItWorking();
  host.permissionAsked(paneId(host));

  writeFileSync(join(dir, 'cut'), '');
  await host.refresh();
  rmSync(join(dir, 'cut'));
  await host.refresh();

  assert.deepEqual(seen(host), ASKING);
});

test('a good reading takes the request, whatever the pane is marked with', { skip }, async () => {
  const { host } = await sawItWorking();
  await mark('idle');
  host.permissionAsked(paneId(host));
  await host.refresh();

  await mark('busy');
  await host.refresh();

  assert.deepEqual(seen(host), WORKING);
});

/** The hub as it starts over a pane marked 🔨 with its menu up, whose screen cannot be read yet. */
async function startsBlind(noticed: boolean) {
  await show('menu');
  await mark('busy');
  const id = (await exec.run(['display-message', '-p', '-t', 'trabajo', '#{pane_id}'])).trim();
  writeFileSync(join(dir, 'blind'), '');
  const started = monitor();
  const asked: (number | undefined)[] = [];
  if (noticed) started.host.noticedPanes = (serverPid) => (asked.push(serverPid), [id]);
  await started.host.refresh();
  return { ...started, asked };
}

const see = () => rmSync(join(dir, 'blind'), { force: true });

test('a hub that starts blind keeps 💬 the pane it has a permission notice open for', { skip }, async (t) => {
  t.after(see);
  const { host, transitions, asked } = await startsBlind(true);

  assert.deepEqual(seen(host), ASKING);
  assert.equal(asked[0], host.snapshot.serverPid);
  see();
  await host.refresh();

  assert.deepEqual(seen(host), ASKING);
  assert.deepEqual(transitions, []);
});

test('one with no notice keeps 🔨 and reads the pane again until it can, telling no transition', { skip }, async (t) => {
  t.after(see);
  const { host, transitions } = await startsBlind(false);
  await host.refresh();
  writeFileSync(join(dir, 'down'), '');
  await host.refresh();
  rmSync(join(dir, 'down'));
  await host.refresh();
  assert.deepEqual(seen(host), WORKING);

  see();
  await host.refresh();

  assert.deepEqual(seen(host), ASKING);
  assert.deepEqual(transitions, []);
});

test('once that pane is read without the menu it is read no more', { skip }, async (t) => {
  t.after(see);
  const { host } = await startsBlind(false);
  see();
  await show('after');
  await host.refresh();

  await show('menu');
  await host.refresh();

  assert.deepEqual(seen(host), WORKING);
});
