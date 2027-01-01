import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { HostInfo } from '../../shared/types.js';
import { spaceOfAgent } from '../../shared/space-order.js';
import { SpaceOrder, spaceMove } from './space-order.js';

const CHANGED = /La lista de espacios ha cambiado: vuelve a intentarlo/;

/**
 * A connected reading of a machine's tmux: `boot` tells its tmux server apart, and each space is
 * «session number:name», numbered in tmux in the order given.
 */
function snap(host: string, boot: number, ...spaces: string[]): HostInfo {
  const sessions = spaces.map((s, i) => {
    const [id, name] = s.split(':');
    return { id: `$${id}`, name, created: boot * 100 + Number(id), num: i + 1, icon: '', attached: 0, windows: [] };
  });
  return { id: host, name: host, status: 'ok', sessions };
}

/** A data dir of its own, and the hub's order of spaces over it; `open` again is the hub restarting. */
function hub(t: TestContext, machines = ['linux-box', 'mac', 'dev-box']) {
  const dir = mkdtempSync(join(tmpdir(), 'twb-spaces-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { file: join(dir, 'space-order.json'), open: (now?: () => number) => new SpaceOrder(dir, () => machines, now) };
}

const read = (order: SpaceOrder) => order.list.map((r) => `${r.host}/${r.name}`);
const ref = (path: string) => {
  const [host, name] = path.split('/');
  return { host, name };
};

/** «shop» and «api» on linux-box around «my-app» on mac, as the owner left them. */
function mixed(order: SpaceOrder): void {
  order.see(snap('linux-box', 1, '0:shop', '1:api'));
  order.see(snap('mac', 1, '0:my-app'));
  order.move(ref('mac/my-app'), ref('linux-box/api'));
}
const MIXED = ['linux-box/shop', 'mac/my-app', 'linux-box/api'];

test("the first list reads by machine, in the machines' order, whichever connects first", (t) => {
  const order = hub(t).open();
  order.see(snap('mac', 1, '0:my-app'));
  order.see(snap('linux-box', 1, '0:shop', '1:api'));
  assert.deepEqual(read(order), ['linux-box/shop', 'linux-box/api', 'mac/my-app']);
});

test("a machine's spaces enter in the order its tmux numbers them", (t) => {
  const order = hub(t).open();
  const info = snap('linux-box', 1, '2:web', '0:shop', '1:api');
  order.see({ ...info, sessions: [...info.sessions].reverse() });
  assert.deepEqual(read(order), ['linux-box/web', 'linux-box/shop', 'linux-box/api']);
});

test('a machine seen for the first time enters between the machines listed before and after it', (t) => {
  const order = hub(t).open();
  order.see(snap('linux-box', 1, '0:shop'));
  order.see(snap('dev-box', 1, '0:docs'));
  order.see(snap('mac', 1, '0:my-app'));
  assert.deepEqual(read(order), ['linux-box/shop', 'mac/my-app', 'dev-box/docs']);
});

test('a machine that connects before its spaces open still enters at its place', (t) => {
  const order = hub(t).open();
  order.see(snap('linux-box', 1));
  order.see(snap('mac', 1, '0:my-app'));
  order.see(snap('linux-box', 1, '0:shop', '1:api'));
  assert.deepEqual(read(order), ['linux-box/shop', 'linux-box/api', 'mac/my-app']);
});

test('a machine with no space open yet keeps its place across a hub restart', (t) => {
  const { open } = hub(t);
  const before = open();
  before.see(snap('linux-box', 1));
  before.see(snap('mac', 1, '0:my-app'));
  const order = open();
  order.see(snap('linux-box', 1, '0:shop', '1:api'));
  assert.deepEqual(read(order), ['linux-box/shop', 'linux-box/api', 'mac/my-app']);
});

test('a machine whose spaces all closed is still seen: its next one goes last', (t) => {
  const { open } = hub(t);
  const before = open();
  before.see(snap('linux-box', 1, '0:shop'));
  before.see(snap('mac', 1, '0:my-app'));
  before.see(snap('linux-box', 1));
  const order = open();
  order.see(snap('linux-box', 2, '0:tests'));
  assert.deepEqual(read(order), ['mac/my-app', 'linux-box/tests']);
});

test("a machine's only space keeps its place when it closes, for the next one of its name", (t) => {
  const order = hub(t).open();
  mixed(order);
  assert.equal(order.see(snap('mac', 1)), true);
  assert.deepEqual(read(order), ['linux-box/shop', 'linux-box/api']);
  order.see(snap('mac', 2, '0:my-app'));
  assert.deepEqual(read(order), MIXED);
});

test('a new space goes last', (t) => {
  const order = hub(t).open();
  order.see(snap('linux-box', 1, '0:docs'));
  order.see(snap('mac', 1, '0:my-app'));
  assert.equal(order.see(snap('linux-box', 1, '0:docs', '1:tests')), true);
  assert.deepEqual(read(order), ['linux-box/docs', 'mac/my-app', 'linux-box/tests']);
});

test('a space closed while its machine has others open leaves the order', (t) => {
  const order = hub(t).open();
  order.see(snap('linux-box', 1, '0:docs', '1:my-app', '2:tests'));
  assert.equal(order.see(snap('linux-box', 1, '1:my-app', '2:tests')), true);
  assert.deepEqual(read(order), ['linux-box/my-app', 'linux-box/tests']);
});

test('a renamed space keeps its place', (t) => {
  const order = hub(t).open();
  order.see(snap('linux-box', 1, '0:docs', '1:my-app', '2:tests'));
  assert.equal(order.see(snap('linux-box', 1, '0:manual', '1:my-app', '2:tests')), true);
  assert.deepEqual(read(order), ['linux-box/manual', 'linux-box/my-app', 'linux-box/tests']);
});

test('a space renamed while the hub was stopped keeps its place', (t) => {
  const { open } = hub(t);
  open().see(snap('linux-box', 1, '0:docs', '1:my-app', '2:tests'));
  const order = open();
  order.see(snap('linux-box', 1, '0:manual', '1:my-app', '2:tests'));
  assert.deepEqual(read(order), ['linux-box/manual', 'linux-box/my-app', 'linux-box/tests']);
});

test('a space opened with the name another one just left goes last', (t) => {
  const order = hub(t).open();
  order.see(snap('linux-box', 1, '0:docs', '1:my-app'));
  order.see(snap('linux-box', 1, '0:manual', '1:my-app', '2:docs'));
  assert.deepEqual(read(order), ['linux-box/manual', 'linux-box/my-app', 'linux-box/docs']);
});

test("the owner's order is the same after the hub restarts", (t) => {
  const { open } = hub(t);
  mixed(open());
  const order = open();
  assert.deepEqual(read(order), MIXED);
  order.see(snap('mac', 1, '0:my-app'));
  order.see(snap('linux-box', 1, '0:shop', '1:api'));
  assert.deepEqual(read(order), MIXED);
});

test('a machine out of reach keeps its places, and its spaces come back to them', (t) => {
  const { open } = hub(t);
  mixed(open());
  const order = open();
  assert.equal(order.see({ ...snap('mac', 1), status: 'error', error: 'timeout' }), false);
  order.see(snap('linux-box', 1, '0:shop', '1:api', '2:tests'));
  order.see({ ...snap('mac', 1), status: 'connecting' });
  assert.deepEqual(read(order), [...MIXED, 'linux-box/tests']);
  order.see(snap('mac', 1, '0:my-app'));
  assert.deepEqual(read(order), [...MIXED, 'linux-box/tests']);
});

test('a machine removed takes its spaces out, and enters as a new one if added again', (t) => {
  const { open } = hub(t);
  const order = open();
  mixed(order);
  order.see(snap('dev-box', 1, '0:docs'));
  order.forget('mac');
  assert.deepEqual(read(order), ['linux-box/shop', 'linux-box/api', 'dev-box/docs']);
  const reopened = open();
  assert.deepEqual(read(reopened), ['linux-box/shop', 'linux-box/api', 'dev-box/docs']);
  reopened.see(snap('mac', 2, '0:my-app'));
  assert.deepEqual(read(reopened), ['linux-box/shop', 'linux-box/api', 'mac/my-app', 'dev-box/docs']);
});

test('after a reboot the restored spaces take their places again, also across a hub restart', (t) => {
  const { open } = hub(t);
  mixed(open());
  // No tmux server yet: nothing of it is listed, and it is still the same restart.
  open().see(snap('linux-box', 2));
  const order = open();
  assert.deepEqual(read(order), ['mac/my-app']);
  assert.equal(order.see(snap('linux-box', 2)), false);
  order.see(snap('linux-box', 2, '0:api', '1:shop'));
  assert.deepEqual(read(order), MIXED);
});

test('spaces restored in two readings take their places', (t) => {
  const order = hub(t).open();
  mixed(order);
  order.see(snap('linux-box', 2, '0:shop'));
  assert.deepEqual(read(order), ['linux-box/shop', 'mac/my-app']);
  order.see(snap('linux-box', 2, '0:shop', '1:api'));
  assert.deepEqual(read(order), MIXED);
});

test('a temporary space open before the restore does not disturb the places', (t) => {
  const order = hub(t).open();
  mixed(order);
  order.see(snap('linux-box', 2, '0:0'));
  assert.deepEqual(read(order), ['mac/my-app', 'linux-box/0']);
  order.see(snap('linux-box', 2, '1:shop', '2:api'));
  assert.deepEqual(read(order), MIXED);
});

test('a space not back when the tmux restarts once more loses its place', (t) => {
  const order = hub(t).open();
  mixed(order);
  order.see(snap('linux-box', 2, '0:api'));
  order.see(snap('linux-box', 3, '0:api'));
  order.see(snap('linux-box', 3, '0:api', '1:shop'));
  assert.deepEqual(read(order), ['mac/my-app', 'linux-box/api', 'linux-box/shop']);
});

test('a space not back when that tmux ends loses its place', (t) => {
  const order = hub(t).open();
  mixed(order);
  order.see(snap('linux-box', 2, '0:api'));
  order.see(snap('linux-box', 2));
  order.see(snap('linux-box', 3, '0:shop', '1:api'));
  assert.deepEqual(read(order), ['mac/my-app', 'linux-box/api', 'linux-box/shop']);
});

test('a space renamed to the name of one that did not come back keeps its own place', (t) => {
  const order = hub(t).open();
  mixed(order);
  order.see(snap('linux-box', 2, '0:api'));
  order.see(snap('linux-box', 2, '0:shop'));
  order.see(snap('linux-box', 3, '0:shop'));
  assert.deepEqual(read(order), ['mac/my-app', 'linux-box/shop']);
});

test('a space is moved among the spaces of another machine, for good', (t) => {
  const { open } = hub(t);
  const order = open();
  order.see(snap('linux-box', 1, '0:shop', '1:api'));
  order.see(snap('mac', 1, '0:my-app'));
  assert.equal(order.move(ref('mac/my-app'), ref('linux-box/api')), true);
  assert.deepEqual(read(order), MIXED);
  assert.deepEqual(read(open()), MIXED);
  assert.equal(order.move(ref('linux-box/shop'), null), true);
  assert.deepEqual(read(order), ['mac/my-app', 'linux-box/api', 'linux-box/shop']);
});

test('a move of or before a space that closed is refused and changes nothing', (t) => {
  const order = hub(t).open();
  mixed(order);
  order.see(snap('linux-box', 1, '1:api'));
  assert.throws(() => order.move(ref('linux-box/api'), ref('linux-box/shop')), CHANGED);
  assert.throws(() => order.move(ref('linux-box/shop'), null), CHANGED);
  assert.deepEqual(read(order), ['mac/my-app', 'linux-box/api']);
});

test('a move of or before a space a restart took away is refused', (t) => {
  const order = hub(t).open();
  mixed(order);
  order.see(snap('linux-box', 2));
  assert.throws(() => order.move(ref('linux-box/api'), ref('mac/my-app')), CHANGED);
  assert.throws(() => order.move(ref('mac/my-app'), ref('linux-box/shop')), CHANGED);
});

test('a move still works with a space the panel has not heard of', (t) => {
  const order = hub(t).open();
  mixed(order);
  order.see(snap('mac', 1, '0:my-app', '1:docs'));
  order.move(ref('linux-box/api'), ref('linux-box/shop'));
  assert.deepEqual(read(order), ['linux-box/api', 'linux-box/shop', 'mac/my-app', 'mac/docs']);
});

test('a move that leaves the order as it was succeeds without writing', (t) => {
  const { file, open } = hub(t);
  const order = open();
  mixed(order);
  rmSync(file);
  assert.equal(order.move(ref('mac/my-app'), ref('linux-box/api')), false);
  assert.equal(order.move(ref('linux-box/api'), null), false);
  assert.equal(existsSync(file), false);
});

test('a reading that changes no space says so and writes nothing', (t) => {
  const { file, open } = hub(t);
  const order = open();
  mixed(order);
  rmSync(file);
  assert.equal(order.see(snap('linux-box', 1, '0:shop', '1:api')), false);
  assert.equal(existsSync(file), false);
});

test('a file that cannot be read starts an empty order, which the readings fill', (t) => {
  for (const saved of ['{ not json', 'null', '{"entries":[null,{"host":1,"name":"shop"}],"seen":"mac"}']) {
    const { file, open } = hub(t);
    writeFileSync(file, saved);
    const order = open();
    assert.deepEqual(read(order), [], saved);
    order.see(snap('mac', 1, '0:my-app'));
    order.see(snap('linux-box', 1, '0:shop'));
    assert.deepEqual(read(open()), ['linux-box/shop', 'mac/my-app'], saved);
  }
});

/** No write of the order succeeds until `fix`: a directory sits where its temporary file goes. */
function unwritable(t: TestContext, file: string) {
  mkdirSync(`${file}.tmp`);
  const warn = t.mock.method(console, 'warn', () => {});
  return {
    warned: () => {
      assert.equal(warn.mock.callCount(), 1);
      assert.match(String(warn.mock.calls[0].arguments[0]), /^\[space-order\] no se pudo guardar .*space-order\.json: /);
    },
    fix: () => rmdirSync(`${file}.tmp`),
  };
}

test('a reading that cannot be written stays in memory, and the next change writes it all', (t) => {
  const { file, open } = hub(t);
  const order = open();
  mixed(order);
  const disk = unwritable(t, file);
  assert.equal(order.see(snap('linux-box', 1, '0:shop', '1:api', '2:tests')), true);
  assert.deepEqual(read(order), [...MIXED, 'linux-box/tests']);
  disk.warned();
  disk.fix();
  order.see(snap('mac', 1, '0:my-app', '1:docs'));
  assert.deepEqual(read(open()), [...MIXED, 'linux-box/tests', 'mac/docs']);
});

test('a move that cannot be written stays in memory, and the next change writes it all', (t) => {
  const { file, open } = hub(t);
  const order = open();
  mixed(order);
  const disk = unwritable(t, file);
  assert.equal(order.move(ref('linux-box/api'), ref('linux-box/shop')), true);
  assert.deepEqual(read(order), ['linux-box/api', 'linux-box/shop', 'mac/my-app']);
  disk.warned();
  disk.fix();
  order.see(snap('mac', 1, '0:my-app', '1:docs'));
  assert.deepEqual(read(open()), ['linux-box/api', 'linux-box/shop', 'mac/my-app', 'mac/docs']);
});

test('a machine removed while the order cannot be written leaves it, and the next change writes it all', (t) => {
  const { file, open } = hub(t);
  const order = open();
  mixed(order);
  const disk = unwritable(t, file);
  order.forget('mac');
  assert.deepEqual(read(order), ['linux-box/shop', 'linux-box/api']);
  disk.warned();
  disk.fix();
  order.see(snap('linux-box', 1, '0:shop', '1:api', '2:tests'));
  assert.deepEqual(read(open()), ['linux-box/shop', 'linux-box/api', 'linux-box/tests']);
});

const elsewhere = (order: SpaceOrder, id: string) => [...order.namesElsewhere(id)].sort();

test("the names elsewhere are those of the other machines' spaces: one of the machine's own counts only when another has it", (t) => {
  const order = hub(t).open();
  order.see(snap('linux-box', 1, '0:shop', '1:api'));
  order.see(snap('mac', 1, '0:my-app', '1:shop'));
  order.see(snap('dev-box', 1, '0:docs'));
  assert.deepEqual(elsewhere(order, 'linux-box'), ['docs', 'my-app', 'shop']);
  assert.deepEqual(elsewhere(order, 'dev-box'), ['api', 'my-app', 'shop']);
  order.see(snap('mac', 1, '0:my-app', '1:web'));
  assert.deepEqual(elsewhere(order, 'linux-box'), ['docs', 'my-app', 'web']);
});

test('a machine off since before the hub restarted still counts among the names elsewhere', (t) => {
  const { open } = hub(t);
  mixed(open());
  const order = open();
  order.see(snap('linux-box', 1, '0:shop', '1:api'));
  order.see({ ...snap('mac', 1), status: 'error', error: 'timeout' });
  assert.deepEqual(elsewhere(order, 'linux-box'), ['my-app']);
});

test('the spaces a restarted tmux has not restored yet still count among the names elsewhere', (t) => {
  const { open } = hub(t);
  mixed(open());
  open().see(snap('linux-box', 2));
  const order = open();
  assert.deepEqual(elsewhere(order, 'mac'), ['api', 'shop']);
  order.see(snap('linux-box', 2, '0:shop'));
  assert.deepEqual(elsewhere(order, 'mac'), ['api', 'shop']);
});

test('the spaces of a machine that left the hub count no more among the names elsewhere', (t) => {
  const { open } = hub(t);
  const order = open();
  mixed(order);
  // One of them waiting to come back.
  order.see(snap('linux-box', 2, '0:api'));
  order.forget('linux-box');
  assert.deepEqual(elsewhere(order, 'mac'), []);
  assert.deepEqual(elsewhere(open(), 'mac'), []);
});

const known = (id: string) => id === 'linux-box' || id === 'mac';

test('a move message gives the space and the one it goes before, or last', () => {
  const msg = { t: 'moveSpace', id: 7, host: 'mac', session: 'my-app', before: { host: 'linux-box', name: 'api', extra: 1 } };
  assert.deepEqual(spaceMove(msg, known), { space: ref('mac/my-app'), before: ref('linux-box/api') });
  assert.deepEqual(spaceMove({ host: 'mac', session: 'x'.repeat(256), before: null }, known), { space: ref(`mac/${'x'.repeat(256)}`), before: null });
});

test('a move message of an unknown machine, a bad name or a malformed destination is refused', () => {
  const ok = { host: 'mac', session: 'my-app', before: null };
  const bad: { host?: unknown; session?: unknown; before?: unknown }[] = [
    { ...ok, host: 'gone' },
    { ...ok, host: 3 },
    { ...ok, session: '' },
    { ...ok, session: 'x'.repeat(257) },
    { ...ok, session: ['my-app'] },
    { ...ok, before: undefined },
    { ...ok, before: 'api' },
    { ...ok, before: {} },
    { ...ok, before: { host: 'gone', name: 'api' } },
    { ...ok, before: { host: 'linux-box', name: '' } },
    { ...ok, before: { host: 'linux-box', name: 'x'.repeat(257) } },
    { ...ok, before: { host: 'linux-box' } },
  ];
  for (const msg of bad) assert.equal(spaceMove(msg, known), null, JSON.stringify(msg));
});

// A space twb opens for an agent goes next to that agent's (design D15).

test('a space opened for an agent goes below its space and those already opened for it there, seen before or after it is recorded', (t) => {
  const { open } = hub(t);
  const order = open();
  order.see(snap('linux-box', 1, '0:plan', '1:docs'));
  // Recorded before any reading shows it.
  assert.equal(order.placeAfter(ref('mac/shop'), ref('linux-box/plan')), false);
  order.see(snap('mac', 1, '0:shop'));
  assert.deepEqual(read(order), ['linux-box/plan', 'mac/shop', 'linux-box/docs']);
  // Recorded once a reading has shown it, by a hub started again in between.
  const later = open();
  later.see(snap('linux-box', 1, '0:plan', '1:docs', '2:api'));
  assert.equal(later.placeAfter(ref('linux-box/api'), ref('linux-box/plan')), true);
  const PLACED = ['linux-box/plan', 'mac/shop', 'linux-box/api', 'linux-box/docs'];
  assert.deepEqual(read(later), PLACED);
  assert.deepEqual(read(open()), PLACED);
});

test('a space opened for an agent is placed once: where the owner then puts it, it stays', (t) => {
  const { open } = hub(t);
  const order = open();
  order.placeAfter(ref('linux-box/shop'), ref('linux-box/plan'));
  order.see(snap('linux-box', 1, '0:plan', '1:docs'));
  order.see(snap('linux-box', 1, '0:plan', '1:docs', '2:shop'));
  assert.deepEqual(read(order), ['linux-box/plan', 'linux-box/shop', 'linux-box/docs']);
  order.move(ref('linux-box/shop'), null);
  const later = open();
  later.see(snap('linux-box', 1, '0:plan', '1:docs', '2:shop'));
  assert.deepEqual(read(later), ['linux-box/plan', 'linux-box/docs', 'linux-box/shop']);
});

test('a space opened for an agent that no reading shows within a few minutes is not placed by it any more', (t) => {
  let now = 0;
  const order = hub(t).open(() => now);
  order.see(snap('linux-box', 1, '0:plan', '1:docs'));
  order.placeAfter(ref('linux-box/shop'), ref('linux-box/plan'));
  order.placeAfter(ref('linux-box/api'), ref('linux-box/plan'));
  now = 9 * 60_000;
  order.see(snap('linux-box', 1, '0:plan', '1:docs', '2:shop'));
  assert.deepEqual(read(order), ['linux-box/plan', 'linux-box/shop', 'linux-box/docs']);
  // A space of that name opened long after is nobody's.
  now = 11 * 60_000;
  order.see(snap('linux-box', 1, '0:plan', '1:docs', '2:shop', '3:api'));
  assert.deepEqual(read(order), ['linux-box/plan', 'linux-box/shop', 'linux-box/docs', 'linux-box/api']);
});

test('the spaces opened for an agent stay theirs when its space is renamed', (t) => {
  const order = hub(t).open();
  order.see(snap('linux-box', 1, '0:plan', '1:docs', '2:shop'));
  order.placeAfter(ref('linux-box/shop'), ref('linux-box/plan'));
  order.see(snap('linux-box', 1, '0:design', '1:docs', '2:shop'));
  order.see(snap('linux-box', 1, '0:design', '1:docs', '2:shop', '3:api'));
  order.placeAfter(ref('linux-box/api'), ref('linux-box/design'));
  assert.deepEqual(read(order), ['linux-box/design', 'linux-box/shop', 'linux-box/api', 'linux-box/docs']);
});

for (const recorded of ['before', 'after'] as const) {
  test(`a place waiting for its name wins over the one next to its agent, recorded ${recorded} the reading`, (t) => {
    const order = hub(t).open();
    order.see(snap('linux-box', 1, '0:plan', '1:docs', '2:shop'));
    // Its tmux starts again: «shop» is not back yet, and keeps its place.
    order.see(snap('linux-box', 2, '0:plan', '1:docs'));
    const record = () => order.placeAfter(ref('linux-box/shop'), ref('linux-box/plan'));
    if (recorded === 'before') record();
    order.see(snap('linux-box', 2, '0:plan', '1:docs', '2:shop'));
    if (recorded === 'after') record();
    assert.deepEqual(read(order), ['linux-box/plan', 'linux-box/docs', 'linux-box/shop']);
  });
}

test('the space of an agent that asked is the one its window is in now, or its old name while that is the same space', () => {
  // Spaces are created in seconds, a little after the machine's boot number; the agent asked at 200 s.
  const info: HostInfo = { ...snap('linux-box', 1, '0:shop', '1:api'), serverPid: 100 };
  const window = (id: string) => ({ id }) as HostInfo['sessions'][number]['windows'][number];
  info.sessions[0]!.windows = [window('@1')];
  info.sessions[1]!.windows = [window('@1'), window('@2')];
  const from: Parameters<typeof spaceOfAgent>[1] = { serverPid: 100, window: '@1', space: 'api' };
  const of = (over: Partial<typeof from>, machine: HostInfo | undefined = info) => spaceOfAgent(machine, { ...from, ...over }, 200_000);
  // A window in two spaces is taken in the one it was in.
  assert.deepEqual(of({}), { host: 'linux-box', name: 'api' });
  assert.deepEqual(of({ space: 'gone' }), { host: 'linux-box', name: 'shop' });
  // Another tmux server: its window ids name other windows.
  assert.deepEqual(of({ serverPid: 99, window: '@2', space: 'shop' }), { host: 'linux-box', name: 'shop' });
  assert.deepEqual(of({ window: '@9', space: 'shop' }), { host: 'linux-box', name: 'shop' });
  assert.equal(of({ window: null, space: 'gone' }), null);
  assert.equal(spaceOfAgent(info, { ...from, window: null, space: 'shop' }, 50_000), null);
  assert.equal(of({}, { ...info, status: 'error' }), null);
  assert.equal(spaceOfAgent(undefined, from, 200_000), null);
});
