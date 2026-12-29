import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hiddenSpaces, listSpaces, moveSpaceBefore, placeAfter, type SpaceRef } from '../../shared/space-order.js';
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
