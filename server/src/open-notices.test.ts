import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { OpenNotices, type NoticeAbout } from './open-notices.js';

const PHONE = 'https://fcm.googleapis.com/fcm/send/phone';
const DESK = 'https://fcm.googleapis.com/fcm/send/desk';
const QUESTION: NoticeAbout = { kind: 'pane', host: 'dev-box', serverPid: 100, pane: '%3', state: 'question' };
const MESSAGE: NoticeAbout = { kind: 'message', id: 7 };

/** A store in a temporary dataDir whose clock stands where `clock.now` says. */
function store(t: TestContext, dir = mkdtempSync(join(tmpdir(), 'twb-notices-'))) {
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const clock = { now: 1000 };
  const notices = new OpenNotices(dir, () => clock.now);
  let changes = 0;
  notices.on('change', () => changes++);
  const open = () => notices.list().open;
  return { dir, clock, notices, open, changes: () => changes };
}

/** A notice every one of `endpoints` accepted. */
function sent(notices: OpenNotices, tag: string, about: NoticeAbout, endpoints: string[]): number {
  const at = notices.open(tag, about);
  for (const endpoint of endpoints) notices.accepted(at, endpoint);
  notices.sent(at);
  return at;
}

test("a notice's time always grows, with the clock still or gone back, and so does the list's", (t) => {
  const { clock, notices } = store(t);

  const first = notices.open('dev-box:@1', QUESTION);
  const second = notices.open('dev-box:@2', QUESTION);
  clock.now = 500;
  const third = notices.open('dev-box:@3', QUESTION);
  const list = notices.list();
  clock.now = 9000;
  const fourth = notices.open('dev-box:@4', QUESTION);

  assert.deepEqual([first, second, third, list.at, fourth], [1000, 1001, 1002, 1003, 9000]);
});

test('a notice is in the list from before any browser accepts it, and the change is told', (t) => {
  const { notices, open, changes } = store(t);

  const at = notices.open('dev-box:@1', QUESTION);

  assert.deepEqual(open(), [at]);
  assert.equal(changes(), 1);
});

test('a browser that accepts a newer notice of a tag leaves the older one, and the others stay in it', (t) => {
  const { notices, open } = store(t);
  const first = sent(notices, 'dev-box:@1', QUESTION, [PHONE, DESK]);
  const other = sent(notices, 'dev-box:@2', QUESTION, [DESK]);

  const second = sent(notices, 'dev-box:@1', QUESTION, [DESK]);

  assert.deepEqual([notices.has(first, PHONE), notices.has(first, DESK), notices.has(second, DESK), notices.has(other, DESK)], [true, false, true, true]);
  assert.deepEqual(open(), [first, other, second]);
});

test('a notice every browser moved on from is dropped', (t) => {
  const { notices, open, changes } = store(t);
  sent(notices, 'dev-box:@1', QUESTION, [PHONE]);
  const before = changes();

  const second = sent(notices, 'dev-box:@1', QUESTION, [PHONE]);

  assert.deepEqual(open(), [second]);
  assert.equal(changes(), before + 2, 'the newer one opened, the older one left');
});

test('a notice no browser accepted is dropped, and the earlier one of its tag is as it was', (t) => {
  const { notices, open } = store(t);
  const first = sent(notices, 'agent-7', MESSAGE, [PHONE]);

  sent(notices, 'agent-7', QUESTION, []);

  assert.deepEqual(open(), [first]);
  assert.ok(notices.has(first, PHONE));
});

test('a resolved notice leaves the list and keeps its browsers until each is told to close it', (t) => {
  const { notices, open } = store(t);
  const at = sent(notices, 'agent-7', MESSAGE, [PHONE, DESK]);
  const still = sent(notices, 'dev-box:@1', QUESTION, [PHONE]);

  assert.deepEqual(notices.settle((about) => about.kind === 'message'), [{ tag: 'agent-7', at }]);
  assert.deepEqual(open(), [still]);
  assert.ok(notices.has(at, PHONE) && notices.has(at, DESK));

  notices.closed(at, PHONE);
  assert.deepEqual([notices.has(at, PHONE), notices.has(at, DESK)], [false, true]);
});

test('a removed browser leaves every record, and one left without any is dropped', (t) => {
  const { notices, open } = store(t);
  const both = sent(notices, 'agent-7', MESSAGE, [PHONE, DESK]);
  sent(notices, 'dev-box:@1', QUESTION, [PHONE]);

  notices.remove(PHONE);

  assert.deepEqual(open(), [both]);
  assert.deepEqual([notices.has(both, PHONE), notices.has(both, DESK)], [false, true]);
});

test('a browser that says a notice is gone leaves it and the older ones of the tag, resolved or not, and no newer', (t) => {
  const { notices, open } = store(t);
  const resolved = sent(notices, 'dev-box:@1', MESSAGE, [PHONE, DESK]);
  notices.settle((about) => about.kind === 'message');
  const older = sent(notices, 'dev-box:@2', QUESTION, [PHONE]);
  const newer = sent(notices, 'dev-box:@1', QUESTION, [DESK]);

  notices.gone(PHONE, 'dev-box:@1', newer);
  assert.deepEqual([notices.has(resolved, PHONE), notices.has(older, PHONE)], [false, true], 'another tag is not touched');

  notices.gone(DESK, 'dev-box:@1', resolved);
  assert.deepEqual([notices.has(resolved, DESK), notices.has(newer, DESK)], [false, true]);
  assert.deepEqual(open(), [older, newer]);
});

test('a browser that says the notice is gone before its push service answers is not recorded', (t) => {
  const { notices } = store(t);
  const at = notices.open('agent-7', MESSAGE);
  notices.gone(PHONE, 'agent-7', at);
  notices.accepted(at, PHONE);
  notices.accepted(at, DESK);
  notices.sent(at);

  assert.deepEqual([notices.has(at, PHONE), notices.has(at, DESK)], [false, true]);
});

test('the open notices and their browsers are kept across a restart, and the resolved ones are not', (t) => {
  const { dir, clock, notices } = store(t);
  clock.now = 5000;
  const at = sent(notices, 'agent-7', MESSAGE, [PHONE]);
  sent(notices, 'dev-box:@1', QUESTION, [PHONE]);
  notices.settle((about) => about.kind === 'pane');

  const restarted = store(t, dir);

  const list = restarted.notices.list();
  assert.deepEqual(list.open, [at]);
  assert.ok(list.at > at, 'the time grows past the one in the file, though the clock went back');
  assert.ok(restarted.notices.has(at, PHONE));
  assert.deepEqual(restarted.notices.settle((about) => about.kind === 'message' && about.id === 7), [{ tag: 'agent-7', at }]);
});

test('a notice the hub was stopped while sending stays listed until it is resolved', (t) => {
  const { dir, notices } = store(t);
  const at = notices.open('agent-7', MESSAGE);

  const restarted = store(t, dir);
  restarted.notices.gone(PHONE, 'agent-7', at);
  restarted.notices.remove(PHONE);
  assert.deepEqual(restarted.open(), [at]);

  restarted.notices.settle(() => true);
  assert.deepEqual(restarted.open(), []);
});

test('the file of open notices is readable by its user alone', (t) => {
  const { dir, notices } = store(t);
  const at = sent(notices, 'agent-7', MESSAGE, [PHONE]);

  const file = join(dir, 'push-notices.json');
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), [{ at, tag: 'agent-7', about: MESSAGE, devices: [PHONE] }]);
});

test('a file that cannot be read counts as no open notices, with a warning; a missing one says nothing', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.deepEqual(store(t).open(), []);
  assert.equal(warn.mock.callCount(), 0);

  const broken = mkdtempSync(join(tmpdir(), 'twb-notices-'));
  writeFileSync(join(broken, 'push-notices.json'), '{ cut');
  const unreadable = mkdtempSync(join(tmpdir(), 'twb-notices-'));
  mkdirSync(join(unreadable, 'push-notices.json'));

  for (const dir of [broken, unreadable]) assert.deepEqual(store(t, dir).open(), []);
  assert.equal(warn.mock.callCount(), 2);
  assert.match(String(warn.mock.calls[0]!.arguments[0]), /push-notices\.json ilegible/);
});

test('an entry without the shape of a notice is left out with one warning, and the others stay', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const good = (at: number, about: NoticeAbout) => ({ at, tag: `tag-${at}`, about, devices: [PHONE] });
  const kept = [good(1, QUESTION), good(2, { ...QUESTION, serverPid: null }), good(3, MESSAGE), good(4, { kind: 'activity' })];
  const sound = good(9, MESSAGE);
  const pane = (change: object) => ({ ...sound, about: { ...QUESTION, ...change } });
  const bad: unknown[] = [
    null,
    'a notice',
    [],
    {},
    { ...sound, at: '9' },
    { ...sound, at: null },
    { ...sound, tag: 7 },
    { ...sound, about: undefined },
    { ...sound, about: null },
    { ...sound, about: { kind: 'window' } },
    { ...sound, about: { kind: 'message' } },
    { ...sound, about: { kind: 'message', id: '7' } },
    pane({ host: undefined }),
    pane({ pane: 3 }),
    pane({ serverPid: undefined }),
    pane({ serverPid: '100' }),
    pane({ state: 'asking' }),
    pane({ state: 'toString' }),
    { ...sound, devices: undefined },
    { ...sound, devices: PHONE },
    { ...sound, devices: [PHONE, 7] },
  ];
  const dir = mkdtempSync(join(tmpdir(), 'twb-notices-'));
  // JSON has no Infinity, and yet a number too large reads as one.
  const huge = JSON.stringify({ ...sound, at: 0 }).replace('"at":0', '"at":1e999');
  writeFileSync(join(dir, 'push-notices.json'), `[${[...bad, ...kept].map((e) => JSON.stringify(e)).join(',')},${huge}]`);

  const { notices, open } = store(t, dir);

  assert.deepEqual(open(), [1, 2, 3, 4]);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0]!.arguments[0]), /push-notices\.json/);
  assert.deepEqual(notices.settle(() => true).map((n) => n.tag), ['tag-1', 'tag-2', 'tag-3', 'tag-4']);
});

test('a file that holds no list counts as unreadable', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const files = ['""', '"notices"', '{}', '5', 'null'];

  for (const [i, content] of files.entries()) {
    const dir = mkdtempSync(join(tmpdir(), 'twb-notices-'));
    writeFileSync(join(dir, 'push-notices.json'), content);

    assert.deepEqual(store(t, dir).open(), [], content);
    assert.equal(warn.mock.callCount(), i + 1, content);
    assert.match(String(warn.mock.calls[i]!.arguments[0]), /push-notices\.json ilegible/);
  }
});

test("the notice of a launch waiting for the owner is still open after a restart of the hub", (t) => {
  const { dir, notices } = store(t);
  const at = sent(notices, 'agent-9', { kind: 'launch', id: 9 }, [PHONE]);

  assert.deepEqual(new OpenNotices(dir).list().open, [at]);
});
