import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atNumber, hiddenSpaces, listSpaces, moveSpaceBefore, numberOfWindow, parseSpaceNumber, placeAfter, type SpaceRef } from '../../shared/space-order.js';
import type { HostInfo, SessionInfo } from '../../shared/types.js';

const space = (name: string, num: number): SessionInfo => ({ id: `$${num}`, name, created: 1, num, icon: '', attached: 0, windows: [] });
const machine = (id: string, names: string[], over: Partial<HostInfo> = {}): HostInfo => ({ id, name: id, status: 'ok', sessions: names.map((n, i) => space(n, i + 1)), ...over });
const ref = (host: string, name: string): SpaceRef => ({ host, name });

/** What the side list would read: «number machine/space». */
const read = (order: SpaceRef[], hosts: HostInfo[]) => listSpaces(order, hosts).map((s) => `${s.num} ${s.host.id}/${s.session.name}`);

const ORDER = [ref('linux-box', 'shop'), ref('mac', 'my-app'), ref('linux-box', 'api')];

test('the spaces are numbered down one list across every machine, in the order given', () => {
  const hosts = [machine('linux-box', ['api', 'shop']), machine('mac', ['my-app'])];
  assert.deepEqual(read(ORDER, hosts), ['1 linux-box/shop', '2 mac/my-app', '3 linux-box/api']);
});

test('the spaces of a machine out of reach keep their numbers without being listed', () => {
  const linux = machine('linux-box', ['shop', 'api']);
  const listed = ['1 linux-box/shop', '3 linux-box/api'];
  assert.deepEqual(read(ORDER, [linux, machine('mac', [], { status: 'error' })]), listed);
  assert.deepEqual(read(ORDER, [linux, machine('mac', [], { status: 'connecting' })]), listed);
});

test('a machine in error whose sessions are still held lists them', () => {
  const hosts = [machine('linux-box', ['shop', 'api']), machine('mac', ['my-app'], { status: 'error' })];
  assert.deepEqual(read(ORDER, hosts), ['1 linux-box/shop', '2 mac/my-app', '3 linux-box/api']);
});

test('a space a connected machine no longer has, and one of a machine the hub does not have, take no number', () => {
  const order = [ref('gone', 'docs'), ...ORDER];
  const hosts = [machine('linux-box', ['shop', 'api']), machine('mac', [])];
  assert.deepEqual(read(order, hosts), ['1 linux-box/shop', '2 linux-box/api']);
});

test("spaces the order does not name go last, by machine and each machine's own numbers", () => {
  const linux = machine('linux-box', [], { sessions: [space('tests', 4), space('shop', 1), space('web', 2), space('api', 3)] });
  const hosts = [linux, machine('mac', ['my-app', 'docs'])];
  assert.deepEqual(read(ORDER, hosts), ['1 linux-box/shop', '2 mac/my-app', '3 linux-box/api', '4 linux-box/web', '5 linux-box/tests', '6 mac/docs']);
});

test('the spaces of a machine that do not show are counted', () => {
  assert.equal(hiddenSpaces(ORDER, machine('linux-box', [], { status: 'error' })), 2);
  assert.equal(hiddenSpaces(ORDER, machine('mac', [], { status: 'error' })), 1);
  assert.equal(hiddenSpaces(ORDER, machine('dev-box', [], { status: 'error' })), 0);
});

test('a machine that still shows its spaces, or is connected, has none hidden', () => {
  assert.equal(hiddenSpaces(ORDER, machine('linux-box', ['shop', 'api'], { status: 'error' })), 0);
  assert.equal(hiddenSpaces(ORDER, machine('linux-box', [])), 0);
});

const names = (list: SpaceRef[] | null) => list?.map((r) => r.name) ?? null;
const LIST = [ref('linux-box', 'api'), ref('mac', 'web'), ref('linux-box', 'docs'), ref('mac', 'shop')];

test('a space moves up or down to just ahead of another, whatever their machines', () => {
  assert.deepEqual(names(moveSpaceBefore(LIST, ref('linux-box', 'docs'), ref('linux-box', 'api'))), ['docs', 'api', 'web', 'shop']);
  assert.deepEqual(names(moveSpaceBefore(LIST, ref('linux-box', 'api'), ref('mac', 'shop'))), ['web', 'docs', 'api', 'shop']);
});

test('a space moves to the end of the list', () => {
  assert.deepEqual(names(moveSpaceBefore(LIST, ref('linux-box', 'api'), null)), ['web', 'docs', 'shop', 'api']);
});

test('a move to its own place, or of or before a space not in the list, moves nothing', () => {
  assert.equal(moveSpaceBefore(LIST, ref('mac', 'web'), ref('mac', 'web')), null);
  assert.equal(moveSpaceBefore(LIST, ref('mac', 'web'), ref('linux-box', 'docs')), null);
  assert.equal(moveSpaceBefore(LIST, ref('mac', 'shop'), null), null);
  assert.equal(moveSpaceBefore(LIST, ref('mac', 'api'), null), null);
  assert.equal(moveSpaceBefore(LIST, ref('linux-box', 'api'), ref('mac', 'docs')), null);
});

/** A list written as «linux-box/plan linux-box/docs», and read back. */
const refs = (text: string) => text.split(' ').map((s) => ref(...(s.split('/') as [string, string])));
const written = (list: SpaceRef[] | null) => list?.map((s) => `${s.host}/${s.name}`).join(' ') ?? null;
const [plan, shop, api] = refs('linux-box/plan mac/shop linux-box/api');

test("a space opened for an agent goes right below the agent's, after those already opened for it", () => {
  const first = placeAfter(refs('linux-box/plan linux-box/docs'), shop, plan, []);
  assert.equal(written(first), 'linux-box/plan mac/shop linux-box/docs');
  assert.equal(written(placeAfter(first!, api, plan, [shop])), 'linux-box/plan mac/shop linux-box/api linux-box/docs');
});

test('a space the list already holds moves there, whatever it was', () => {
  assert.equal(written(placeAfter(refs('linux-box/plan linux-box/docs mac/shop'), shop, plan, [])), 'linux-box/plan mac/shop linux-box/docs');
  assert.equal(written(placeAfter(refs('mac/shop linux-box/plan linux-box/docs'), shop, plan, [])), 'linux-box/plan mac/shop linux-box/docs');
  assert.equal(written(placeAfter(refs('linux-box/plan linux-box/api mac/shop'), api, plan, [shop])), 'linux-box/plan mac/shop linux-box/api');
});

test('a space the owner moved away from its orchestrator no longer holds the next one there', () => {
  assert.equal(written(placeAfter(refs('linux-box/plan linux-box/docs mac/shop'), api, plan, [shop])), 'linux-box/plan linux-box/api linux-box/docs mac/shop');
});

test('there is nothing to place already in its spot, on itself or below a space the list does not have', () => {
  const list = refs('linux-box/plan mac/shop linux-box/docs');
  assert.equal(placeAfter(list, shop, plan, []), null);
  assert.equal(placeAfter(list, plan, plan, [shop]), null);
  assert.equal(placeAfter(list, api, ref('mac', 'plan'), []), null);
});

test('a number reads as a space, or as a space and a window', () => {
  assert.deepEqual(parseSpaceNumber('4'), { space: 4 });
  assert.deepEqual(parseSpaceNumber('4.3'), { space: 4, window: 3 });
  assert.deepEqual(parseSpaceNumber('1234.0'), { space: 1234, window: 0 });
});

test('anything but one or two groups of up to four digits, joined by a point, is no number', () => {
  for (const raw of ['', '4.', '.3', '4.3.1', ' 4', '4 ', '4\n', '4.3\n', '12345', '1.12345', '-1', '4,3', '4a', 'mac:%2', '%2', '٤'])
    assert.equal(parseSpaceNumber(raw), null, JSON.stringify(raw));
});

/** A space of tmux with a window at each of `indices`, named after the space and its index. */
const windowed = (name: string, indices: number[]): SessionInfo => ({
  ...space(name, 1),
  windows: indices.map((index) => ({ id: `@${name}${index}`, index, name: `${name}${index}`, active: false, icon: '', state: null, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes: [] })),
});
const holding = (id: string, sessions: SessionInfo[], over: Partial<HostInfo> = {}) => machine(id, [], { sessions, ...over });
/** «1 shop» and «2 api» on linux-box, «3 docs» on mac: `api` has the windows 1 and 3, the others one each. */
const NUMBERED = [ref('linux-box', 'shop'), ref('linux-box', 'api'), ref('mac', 'docs')];
const numbered = (mac: Partial<HostInfo> = {}) =>
  listSpaces(NUMBERED, [holding('linux-box', [windowed('shop', [2]), windowed('api', [1, 3])]), holding('mac', [windowed('docs', [1])], mac)]);

/** What a number answers: its kind and, when a space has it, the machine, the space and the window. */
const at = (list: ReturnType<typeof listSpaces>, raw: string) => {
  const found = atNumber(list, parseSpaceNumber(raw)!);
  if (found.kind === 'no-space') return found.kind;
  return `${found.kind} ${found.host.id}/${found.session.name}${found.kind === 'found' ? ` ${found.window.name}` : ''}`;
};

test('a number with a window finds the window of that index in the space of that number', () => {
  assert.equal(at(numbered(), '2.3'), 'found linux-box/api api3');
  assert.equal(at(numbered(), '1.2'), 'found linux-box/shop shop2');
  assert.equal(at(numbered(), '3.1'), 'found mac/docs docs1');
});

test('the number of a space finds its window when it has one', () => {
  assert.equal(at(numbered(), '1'), 'found linux-box/shop shop2');
});

test('the number of a space with several windows, with none named, names the space', () => {
  assert.equal(at(numbered(), '2'), 'several linux-box/api');
});

test('a window the space does not have is told apart from a space nobody has', () => {
  assert.equal(at(numbered(), '2.2'), 'no-window linux-box/api');
  assert.equal(at(numbered(), '1.1'), 'no-window linux-box/shop');
  for (const raw of ['0', '4', '4.1', '9999']) assert.equal(at(numbered(), raw), 'no-space', raw);
});

test('no space has the number of one of a machine that does not answer, whether it still lists it or not', () => {
  assert.equal(at(numbered({ status: 'error' }), '3.1'), 'no-space');
  assert.equal(at(numbered({ status: 'error', sessions: [] }), '3'), 'no-space');
  // The number stays taken, so the others keep theirs.
  assert.equal(at(numbered({ status: 'error', sessions: [] }), '2.1'), 'found linux-box/api api1');
});

test('a window has the number of its space and its own, also in a space with one window', () => {
  const list = numbered();
  assert.equal(numberOfWindow(list, 'linux-box', '@api3'), '2.3');
  assert.equal(numberOfWindow(list, 'linux-box', '@shop2'), '1.2');
  assert.equal(numberOfWindow(list, 'mac', '@docs1'), '3.1');
});

test('a window is told by its machine and its id, and one that is not listed has no number', () => {
  const list = listSpaces([], [holding('linux-box', [windowed('api', [1])]), holding('mac', [windowed('api', [1])])]);
  assert.equal(numberOfWindow(list, 'mac', '@api1'), '2.1');
  assert.equal(numberOfWindow(list, 'mac', '@api9'), null);
  assert.equal(numberOfWindow(list, 'dev-box', '@api1'), null);
});
