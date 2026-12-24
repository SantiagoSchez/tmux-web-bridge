import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { HostInfo, HostStatus, PaneState } from '../../shared/types.js';
import { plainScreen } from './fixtures/screen.js';
import { OpenNotices } from './open-notices.js';
import { noticeState, PaneNoticeWatch, paneResolved } from './pane-notice.js';
import type { PaneNotice } from './push.js';

/** The hub's reading of a machine with the pane %1, a Claude Code's, in `state`, or without that pane. */
function reading(state: PaneState | null | undefined, status: HostStatus = 'ok'): HostInfo {
  const panes = state === undefined ? [{ id: '%2', state: 'question' }] : [{ id: '%2', state: 'question' }, { id: '%1', state, agent: 'claude' }];
  return { id: 'mac', name: 'Mac', status, sessions: [{ id: '$1', windows: [{ id: '@1', panes }] }] } as unknown as HostInfo;
}

const notice = (state: PaneState, serverPid: number | null = null): PaneNotice => ({ kind: 'pane', host: 'mac', serverPid, pane: '%1', state });

test('a question or a permission request answered is resolved', () => {
  assert.equal(paneResolved(notice('question'), reading('busy')), true);
  for (const asked of ['question', 'attention'] as const) assert.equal(paneResolved(notice(asked), reading('idle')), true, asked);
});

test('a permission request whose pane shows 🔨 is not answered by the mark alone', () => {
  assert.equal(paneResolved(notice('attention'), reading('busy')), false);
});

test('a finished turn is resolved once its agent works again', () => {
  assert.equal(paneResolved(notice('done'), reading('busy')), true);
});

test('a finished turn is resolved once it has been seen', () => {
  assert.equal(paneResolved(notice('done'), reading('idle')), true);
});

test('the notice of a pane that is closed, or of an agent that left it, is resolved', () => {
  for (const state of ['question', 'attention', 'done'] as const) {
    assert.equal(paneResolved(notice(state), reading(undefined)), true, state);
    assert.equal(paneResolved(notice(state), reading(null)), true, state);
  }
});

test('a pane that still shows the state of its notice is waiting', () => {
  for (const state of ['question', 'attention', 'done', 'idle'] as const) {
    assert.equal(paneResolved(notice(state), reading(state)), false, state);
  }
});

test('a question that becomes a permission request, or the other way round, is still waiting', () => {
  assert.equal(paneResolved(notice('question'), reading('attention')), false);
  assert.equal(paneResolved(notice('attention'), reading('question')), false);
});

test('a finished turn whose pane now asks something is resolved', () => {
  for (const finished of ['done', 'idle'] as const) {
    assert.equal(paneResolved(notice(finished), reading('question')), true, finished);
    assert.equal(paneResolved(notice(finished), reading('attention')), true, finished);
  }
});

test('a machine the hub has no good reading of resolves nothing', () => {
  for (const status of ['error', 'connecting'] as const) {
    assert.equal(paneResolved(notice('question'), reading('busy', status)), false, status);
    assert.equal(paneResolved(notice('question'), reading(undefined, status)), false, status);
  }
});

test('the notices of a machine taken out of the panel are resolved', () => {
  assert.equal(paneResolved(notice('question'), undefined), true);
});

test('a finished turn whose pane never showed the mark waits until its agent works again', () => {
  const state = noticeState('done', 'idle', 'ok');
  assert.equal(paneResolved(notice(state), reading('idle')), false);
  assert.equal(paneResolved(notice(state), reading('busy')), true);
});

test('a notice answered while it was being prepared is resolved as soon as it is recorded', () => {
  assert.equal(paneResolved(notice(noticeState('question', 'busy', 'ok')), reading('busy')), true);
  assert.equal(paneResolved(notice(noticeState('attention', 'idle', 'ok')), reading('idle')), true);
  assert.equal(paneResolved(notice(noticeState('done', 'busy', 'ok')), reading('busy')), true);
});

test('a finished turn noticed without a good reading waits on its mark, whatever the old reading showed', () => {
  for (const status of ['error', 'connecting'] as const) assert.equal(noticeState('done', 'idle', status), 'done', status);
});

// ---------------------------------------------------------------- the tmux server that gave the pane its id

test('a restarted tmux server resolves the notice, whatever its new pane with the same id shows', () => {
  for (const state of ['question', 'attention', 'done'] as const) {
    assert.equal(paneResolved(notice(state, 100), { ...reading(state), serverPid: 200 }), true, state);
  }
});

test('the same tmux server, or a pid unknown on either side, changes nothing', () => {
  for (const [sent, now] of [[100, 100], [null, 200], [100, undefined], [null, undefined]] as const) {
    assert.equal(paneResolved(notice('question', sent), { ...reading('question'), serverPid: now }), false, `${sent} → ${now}`);
  }
});

test('a tmux server with another pid on a machine without a good reading resolves nothing', () => {
  assert.equal(paneResolved(notice('question', 100), { ...reading('question', 'error'), serverPid: 200 }), false);
});

// ---------------------------------------------------------------- a permission request whose pane shows 🔨

const MENU = plainScreen('2.1.357-permission-first').join('\n');
const NO_MENU = plainScreen('2.1.337-after-turn').join('\n');

/** Lets a screen that was read be acted on. */
const read = () => new Promise<void>((done) => setImmediate(done));

/** A screen that is still being read, until it is released with what it showed. */
function slowScreen() {
  let resolve!: (screen: string) => void;
  const promise = new Promise<string>((done) => (resolve = done));
  return { promise, resolve };
}

/**
 * The watch over the open notices of a Mac whose pane %1 has a notice of a permission request, with
 * tmux's capture and the clock in the test's hands.
 */
function watched(t: TestContext, state: PaneState = 'attention') {
  const dir = mkdtempSync(join(tmpdir(), 'twb-pane-notice-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const notices = new OpenNotices(dir);
  const world = { info: reading(state) as HostInfo | undefined, screen: async () => MENU };
  const reads: string[] = [];
  const timers: { ms: number; run: () => void }[] = [];
  const watch = new PaneNoticeWatch({
    host: () => world.info,
    capture: (host, pane) => {
      reads.push(`${host} ${pane}`);
      return world.screen();
    },
    settle: (resolved) => void notices.settle(resolved),
    isOpen: (about) => notices.isOpen(about),
    after: (ms, run) => void timers.push({ ms, run }),
  });
  const about = notice('attention');
  notices.open('mac:@1', about);
  return {
    watch,
    about,
    notices,
    world,
    reads,
    timers,
    open: () => notices.list().open.length,
    /** The machine's next reading shows the pane %1 in `next`. */
    async change(next: PaneState | null | undefined, status: HostStatus = 'ok') {
      world.info = reading(next, status);
      watch.hostChanged(world.info);
      await read();
    },
    /** The 5 seconds go by. */
    async later() {
      for (const { run } of timers.splice(0)) run();
      await read();
    },
  };
}

test('it stays open while its menu is on the screen, which is read again every 5 seconds', async (t) => {
  const w = watched(t);

  await w.change('busy');
  assert.equal(w.open(), 1);
  assert.deepEqual(w.reads, ['mac %1']);
  assert.deepEqual(w.timers.map((timer) => timer.ms), [5000]);

  await w.later();
  await w.later();
  assert.equal(w.open(), 1);
  assert.equal(w.reads.length, 3);
});

test('it is resolved once the menu is gone, and the screen is read no more', async (t) => {
  const w = watched(t);
  await w.change('busy');

  w.world.screen = async () => NO_MENU;
  await w.later();

  assert.equal(w.open(), 0);
  assert.deepEqual(w.timers, []);
});

test('with no menu on the screen it is resolved at the first look', async (t) => {
  const w = watched(t);
  w.world.screen = async () => NO_MENU;

  await w.change('busy');

  assert.equal(w.open(), 0);
});

test('a screen that cannot be read leaves it open, to be read again', async (t) => {
  const w = watched(t);
  w.world.screen = async () => {
    throw new Error('ssh: connection closed');
  };

  await w.change('busy');
  assert.equal(w.open(), 1);
  w.world.screen = async () => NO_MENU;
  await w.later();

  assert.equal(w.open(), 0);
});

test('a pane with no agent to read a menu with leaves it open', async (t) => {
  const w = watched(t);
  w.world.screen = async () => NO_MENU;
  w.world.info = reading('busy');
  delete (w.world.info.sessions[0]!.windows[0]!.panes[1] as { agent?: unknown }).agent;

  w.watch.hostChanged(w.world.info);
  await read();

  assert.equal(w.open(), 1);
});

test('one check at a time, however often the machine changes meanwhile', async (t) => {
  const w = watched(t);

  await w.change('busy');
  await w.change('busy');
  await w.change('busy');

  assert.equal(w.reads.length, 1);
  assert.equal(w.timers.length, 1);
});

test('a pane that asks again meanwhile is read no more, until it shows 🔨 again', async (t) => {
  const w = watched(t);
  await w.change('busy');

  await w.change('attention');
  await w.later();
  assert.equal(w.reads.length, 1);
  assert.deepEqual(w.timers, []);
  assert.equal(w.open(), 1);

  await w.change('busy');
  assert.equal(w.reads.length, 2);
});

test('a screen read before the pane asked again says nothing about it', async (t) => {
  for (const back of [false, true]) {
    const w = watched(t);
    const { promise, resolve } = slowScreen();
    w.world.screen = () => promise;
    await w.change('busy');

    await w.change('attention');
    w.world.screen = async () => MENU;
    if (back) await w.change('busy');
    resolve(NO_MENU);
    await read();

    assert.equal(w.open(), 1, back ? 'back to 🔨 before the old screen arrived' : 'still asking');
    assert.equal(w.timers.length, back ? 1 : 0);
  }
});

test('a screen that arrives once the machine can no longer be read resolves nothing', async (t) => {
  const w = watched(t);
  const { promise, resolve } = slowScreen();
  w.world.screen = () => promise;
  await w.change('busy');

  w.world.info = reading('busy', 'error');
  resolve(NO_MENU);
  await read();

  assert.equal(w.open(), 1);
});

test('the screen of a machine without a good reading is not read', async (t) => {
  const w = watched(t);

  await w.change('busy', 'error');
  await w.change('busy', 'connecting');

  assert.deepEqual(w.reads, []);
  assert.equal(w.open(), 1);
});

test('a notice not in doubt never has its screen read', async (t) => {
  for (const [state, next] of [['question', 'busy'], ['done', 'busy'], ['attention', 'question'], ['attention', 'idle'], ['idle', 'busy']] as const) {
    const w = watched(t);
    w.notices.settle(() => true);
    w.notices.open('mac:@1', notice(state));

    await w.change(next);

    assert.deepEqual(w.reads, [], `${state} → ${next}`);
  }
});

test('a notice answered is resolved as its machine changes', async (t) => {
  const w = watched(t);

  await w.change('idle');

  assert.equal(w.open(), 0);
});

test('a restarted tmux server resolves a permission request without reading the new pane', async (t) => {
  const w = watched(t);
  w.notices.settle(() => true);
  w.notices.open('mac:@1', notice('attention', 100));
  w.world.info = { ...reading('busy'), serverPid: 200 };

  w.watch.hostChanged(w.world.info);
  await read();

  assert.equal(w.open(), 0);
  assert.deepEqual(w.reads, []);
});

test('a machine taken out of the panel while in doubt is read no more', async (t) => {
  const w = watched(t);
  await w.change('busy');

  // What the hub does as a machine is removed.
  w.world.info = undefined;
  w.notices.settle((a) => a.kind === 'pane' && a.host === 'mac');
  await w.later();

  assert.equal(w.reads.length, 1);
  assert.deepEqual(w.timers, []);
});

test('a notice no browser shows any more is read no more', async (t) => {
  const w = watched(t);
  await w.change('busy');

  w.notices.sent(w.notices.list().open[0]!);
  await w.later();

  assert.equal(w.reads.length, 1);
  assert.deepEqual(w.timers, []);
});

test('a notice answered while it was prepared, whose pane already shows 🔨, closes as it is recorded', async (t) => {
  const w = watched(t, 'busy');
  w.world.screen = async () => NO_MENU;

  assert.equal(w.watch.resolved(w.about), false, 'the mark alone does not say');
  await read();

  assert.equal(w.open(), 0);
});

test('a notice recorded with its pane already 🔨 and the menu up is watched with no change of the machine', async (t) => {
  const w = watched(t, 'busy');

  assert.equal(w.watch.resolved(w.about), false);
  await read();
  assert.equal(w.timers.length, 1);
  w.world.screen = async () => NO_MENU;
  await w.later();

  assert.equal(w.open(), 0);
});

test('as it is recorded, any other notice follows the reading alone', async (t) => {
  const w = watched(t, 'idle');

  assert.equal(w.watch.resolved(w.about), true);
  assert.deepEqual(w.reads, []);
});

test('unless told otherwise, it looks again after 5 seconds and holds no process open', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'twb-pane-notice-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const notices = new OpenNotices(dir);
  const about = notice('attention');
  notices.open('mac:@1', about);
  let reads = 0;
  const make = () =>
    new PaneNoticeWatch({
      host: () => reading('busy'),
      capture: async () => (reads++, MENU),
      settle: (resolved) => void notices.settle(resolved),
      isOpen: (a) => notices.isOpen(a),
    });
  const timeouts = () => process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
  const before = timeouts();

  make().resolved(about);
  await read();
  assert.equal(timeouts(), before);

  t.mock.timers.enable({ apis: ['setTimeout'] });
  reads = 0;
  make().resolved(about);
  await read();
  t.mock.timers.tick(4999);
  await read();
  assert.equal(reads, 1);
  t.mock.timers.tick(1);
  await read();
  assert.equal(reads, 2);
});
