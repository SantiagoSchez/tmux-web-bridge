import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupActivity, workedFor } from '../../shared/activity-groups.js';
import type { ActivityEvent } from '../../shared/types.js';

/** The panel's words for an event, as far as these tests tell two apart. */
const words = (e: ActivityEvent): string => (e.kind === 'done' ? `Terminó tras ${Math.round((e.worked ?? 0) / 60_000)} min` : `${e.kind} ${e.text ?? ''}`);
const group = (events: ActivityEvent[]) => groupActivity(events, words);

let seq = 0;
/** An event of pane %1 on the machine `mac`; `at` in minutes, so each case reads newest first. */
function event(kind: ActivityEvent['kind'], at: number, over: Partial<ActivityEvent> = {}): ActivityEvent {
  return { id: ++seq, at: at * 60_000, kind, host: 'mac', hostName: 'Mac', windowName: 'login', window: '@2', pane: '%1', ...over };
}
const ids = (events: ActivityEvent[]) => events.map((e) => e.id);

test('four permission requests of one pane are one group with its count and its range', () => {
  const list = [event('attention', 20), event('attention', 11), event('attention', 5), event('attention', 2)];
  const [only, ...rest] = group(list);
  assert.equal(rest.length, 0);
  assert.equal(only.count, 4);
  assert.deepEqual([only.from, only.to], [2 * 60_000, 20 * 60_000]);
  assert.deepEqual(ids(only.events), ids(list));
});

test('the same kind from two panes, or from the same pane id on two machines, gives two rows', () => {
  assert.equal(group([event('attention', 2), event('attention', 1, { pane: '%2' })]).length, 2);
  assert.equal(group([event('question', 2), event('question', 1, { host: 'linux' })]).length, 2);
});

test('finished turns that took different times join and report that their texts differ', () => {
  const [only, ...rest] = group([event('done', 20, { worked: 720_000 }), event('done', 3, { worked: 180_000 })]);
  assert.equal(rest.length, 0);
  assert.equal(only.count, 2);
  assert.equal(only.sameText, false);
});

test('finished turns whose times read the same say the same', () => {
  const [only] = group([event('done', 20, { worked: 185_000 }), event('done', 3, { worked: 180_000 })]);
  assert.equal(only.sameText, true);
});

test('skips and errors join by automation: two names, or one name with two sources, stay apart', () => {
  // An automation has no pane of its own: the name and where it comes from tell it apart.
  const run = (kind: 'skipped' | 'error', at: number, windowName: string, source: ActivityEvent['source'] = 'automation') =>
    event(kind, at, { windowName, source, window: undefined, pane: undefined });
  for (const kind of ['skipped', 'error'] as const) {
    assert.deepEqual(group([run(kind, 2, 'nightly'), run(kind, 1, 'nightly')]).map((g) => g.count), [2], kind);
    assert.equal(group([run(kind, 2, 'nightly'), run(kind, 1, 'weekly')]).length, 2, kind);
    assert.equal(group([run(kind, 2, 'nightly'), run(kind, 1, 'nightly', 'scheduled')]).length, 2, kind);
  }
});

test('launches, account events, messages and worktree deletions never join', () => {
  for (const kind of ['launch', 'agentLaunch', 'account', 'message', 'worktree'] as const) {
    const rows = group([event(kind, 2, { source: 'panel' }), event(kind, 1, { source: 'panel' })]);
    assert.deepEqual(rows.map((g) => g.count), [1, 1], kind);
  }
});

test('an event without its pane or its name never joins', () => {
  for (const kind of ['question', 'attention', 'done'] as const) {
    assert.equal(group([event(kind, 2, { pane: undefined }), event(kind, 1, { pane: undefined })]).length, 2, kind);
  }
  for (const kind of ['skipped', 'error'] as const) {
    const unnamed = { windowName: undefined, source: 'automation' as const };
    assert.equal(group([event(kind, 2, unnamed), event(kind, 1, unnamed)]).length, 2, kind);
  }
});

test('another event in the middle splits two equal ones', () => {
  const skip = (at: number) => event('skipped', at, { windowName: 'nightly', source: 'automation' });
  const rows = group([skip(3), event('done', 2), skip(1)]);
  assert.deepEqual(rows.map((g) => [g.events[0].kind, g.count]), [['skipped', 1], ['done', 1], ['skipped', 1]]);
});

test('a group keeps the id of its oldest event when a newer equal one joins', () => {
  const before = [event('attention', 5), event('attention', 2)];
  const [first] = group(before);
  const [after] = group([event('attention', 9), ...before]);
  assert.equal(after.count, 3);
  assert.equal(after.events.at(-1)?.id, first.events.at(-1)?.id);
  assert.equal(after.to, 9 * 60_000);
});

test('how long a pane worked before finishing is told by its last finish, unless something was launched there since', () => {
  const done = event('done', 5, { worked: 60_000 });
  assert.equal(workedFor([event('attention', 9), done], 'mac', '%1'), 60_000);
  assert.equal(workedFor([event('done', 9, { pane: '%2', worked: 1 }), done], 'mac', '%1'), 60_000);
  assert.equal(workedFor([done], 'linux', '%1'), undefined);
  for (const kind of ['launch', 'agentLaunch'] as const) assert.equal(workedFor([event(kind, 9), done], 'mac', '%1'), undefined, kind);
});
