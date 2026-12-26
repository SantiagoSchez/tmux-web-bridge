import assert from 'node:assert/strict';
import { test } from 'node:test';
import { connectedSummary, machineStatusText, offlineNoticeText, schedulingMachine, showsOfflineNotice, spaceMoveTo } from '../../shared/space-list.js';
import type { HostStatus, SessionInfo } from '../../shared/types.js';

const NOW = 1_800_000_000_000;
const offline = (ago?: number) => machineStatusText({ status: 'error', ...(ago !== undefined && { offlineSince: NOW - ago }) }, NOW);

test("a machine's line says how it is while it shows no load", () => {
  assert.equal(machineStatusText({ status: 'ok' }, NOW), 'conectada');
  assert.equal(machineStatusText({ status: 'connecting' }, NOW), 'conectando…');
});

test('an offline machine says for how long from the first minute on', () => {
  assert.equal(offline(), 'sin conexión');
  assert.equal(offline(59_000), 'sin conexión');
  assert.equal(offline(3 * 60_000), 'sin conexión hace 3 min');
  assert.equal(offline(2 * 3_600_000), 'sin conexión hace 2 h');
  // The device's clock reads every 30 s, so it can be behind the moment the machine dropped.
  assert.equal(offline(-20_000), 'sin conexión');
});

test('the notice of a machine out of reach counts the spaces that left the list', () => {
  assert.equal(offlineNoticeText(2), 'sin conexión: sus 2 espacios no se ven');
  assert.equal(offlineNoticeText(1), 'sin conexión: su espacio no se ve');
  assert.equal(offlineNoticeText(0), 'sin conexión');
});

const SHOP: SessionInfo = { id: '$0', name: 'shop', created: 1, num: 1, icon: '', attached: 0, windows: [] };

test('a machine out of reach shows its notice once its spaces left the list', () => {
  assert.equal(showsOfflineNotice({ status: 'error', sessions: [] }), true);
  // A drop shorter than the hub's grace: the spaces are still listed.
  assert.equal(showsOfflineNotice({ status: 'error', sessions: [SHOP] }), false);
  assert.equal(showsOfflineNotice({ status: 'ok', sessions: [] }), false);
  assert.equal(showsOfflineNotice({ status: 'connecting', sessions: [] }), false);
});

test('a notice the owner closed does not show', () => {
  assert.equal(showsOfflineNotice({ status: 'error', sessions: [], offlineNoticeClosed: true }), false);
});

test('the folded «Máquinas» says how many machines are connected', () => {
  const of = (...status: HostStatus[]) => connectedSummary(status.map((s) => ({ status: s })));
  assert.equal(of('ok', 'ok', 'ok'), '3 conectadas');
  assert.equal(of('ok', 'error', 'ok'), '2 de 3 conectadas');
  assert.equal(of('ok', 'connecting'), '1 de 2 conectadas');
});

/** Which machine «Programar mensaje» starts on, among these as «machine status», with a window of `open` shown. */
const scheduling = (open: string | null, ...machines: [string, HostStatus][]) => schedulingMachine(machines.map(([id, status]) => ({ id, status })), open)?.id;

test("«Programar mensaje» starts on the open window's machine, connected or not", () => {
  assert.equal(scheduling('mac', ['linux-box', 'ok'], ['mac', 'ok']), 'mac');
  assert.equal(scheduling('mac', ['linux-box', 'ok'], ['mac', 'error']), 'mac');
  assert.equal(scheduling('mac', ['linux-box', 'ok'], ['mac', 'connecting']), 'mac');
});

test('with no window open, or one of a machine no longer there, it starts on the first connected one', () => {
  assert.equal(scheduling(null, ['linux-box', 'error'], ['mac', 'ok'], ['dev-box', 'ok']), 'mac');
  assert.equal(scheduling('old-box', ['linux-box', 'connecting'], ['mac', 'ok']), 'mac');
});

test('with none connected it starts on the first machine', () => {
  assert.equal(scheduling(null, ['linux-box', 'error'], ['mac', 'connecting']), 'linux-box');
  assert.equal(scheduling('old-box', ['linux-box', 'error'], ['mac', 'error']), 'linux-box');
  assert.equal(scheduling(null), undefined);
});

const LIST = [
  { host: 'linux-box', name: 'shop' },
  { host: 'mac', name: 'my-app' },
  { host: 'linux-box', name: 'api' },
];
const [shop, myApp, api] = LIST;

test('a drop asks for the space listed right after the new place, or for none at the end', () => {
  assert.deepEqual(spaceMoveTo(LIST, api, 0), { before: shop });
  assert.deepEqual(spaceMoveTo(LIST, api, 1), { before: myApp });
  assert.deepEqual(spaceMoveTo(LIST, shop, 2), { before: api });
  assert.deepEqual(spaceMoveTo(LIST, shop, 3), { before: null });
});

test('a drop that leaves the space where it was asks for nothing', () => {
  assert.equal(spaceMoveTo(LIST, myApp, 1), null);
  assert.equal(spaceMoveTo(LIST, myApp, 2), null);
  assert.equal(spaceMoveTo(LIST, api, 3), null);
  // The menu's «Subir» on the first space, and «Bajar» on the last.
  assert.equal(spaceMoveTo(LIST, shop, -1), null);
  assert.equal(spaceMoveTo(LIST, api, 4), null);
});

test('a space is told apart from one of the same name on another machine', () => {
  const two = [...LIST, { host: 'mac', name: 'shop' }];
  assert.deepEqual(spaceMoveTo(two, { host: 'mac', name: 'shop' }, 0), { before: shop });
  assert.equal(spaceMoveTo(two, { host: 'mac', name: 'docs' }, 0), null);
});
