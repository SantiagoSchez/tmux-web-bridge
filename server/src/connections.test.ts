import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConnectionRegistry } from './connections.js';

const MAC = 'https://push.example/mac';
const PHONE = 'https://push.example/phone';
const subscribed = (endpoints: string[]) => (e: string) => endpoints.includes(e);

/** A connection of the app at a device: whether its window is on screen and whether you are working there. */
function connect(conns: ConnectionRegistry, opts: { visible: boolean; present: boolean; endpoint?: string }) {
  const c = conns.add({});
  conns.update(c.id, { visible: opts.visible, present: opts.present });
  if (opts.endpoint) conns.setPushEndpoint(c.id, opts.endpoint);
  return c;
}

test('with nobody at a device, a push goes to every device', () => {
  const conns = new ConnectionRegistry();
  connect(conns, { visible: false, present: false, endpoint: MAC });
  assert.deepEqual(conns.pushRoute(subscribed([MAC]), true), { to: 'all' });
});

test('with the app on screen at the device you are using, a notice the app shows is pushed nowhere', () => {
  const conns = new ConnectionRegistry();
  const mac = connect(conns, { visible: true, present: true, endpoint: MAC });
  assert.deepEqual(conns.pushRoute(subscribed([MAC]), true), { to: 'none', at: conns.get(mac.id) });
});

test('with the app hidden at the device you are using, the push goes only to that device', () => {
  const conns = new ConnectionRegistry();
  const mac = connect(conns, { visible: false, present: true, endpoint: MAC });
  connect(conns, { visible: false, present: false, endpoint: PHONE });
  assert.deepEqual(conns.pushRoute(subscribed([MAC, PHONE]), true), { to: 'devices', endpoints: [MAC], at: [conns.get(mac.id)] });
});

test('another window of the app on screen at that device still silences a notice it shows', () => {
  const conns = new ConnectionRegistry();
  connect(conns, { visible: false, present: true, endpoint: MAC });
  const tab = connect(conns, { visible: true, present: true, endpoint: MAC });
  assert.deepEqual(conns.pushRoute(subscribed([MAC]), true), { to: 'none', at: conns.get(tab.id) });
});

test('with the app on screen at the device you are using, a notice the app does not show goes to that device', () => {
  const conns = new ConnectionRegistry();
  const mac = connect(conns, { visible: true, present: true, endpoint: MAC });
  connect(conns, { visible: false, present: false, endpoint: PHONE });
  assert.deepEqual(conns.pushRoute(subscribed([MAC, PHONE]), false), { to: 'devices', endpoints: [MAC], at: [conns.get(mac.id)] });
});

test('with the app on screen and no subscription there, a notice it shows is pushed nowhere and one it does not goes to every device', () => {
  const conns = new ConnectionRegistry();
  const mac = connect(conns, { visible: true, present: true });
  connect(conns, { visible: false, present: false, endpoint: PHONE });
  assert.deepEqual(conns.pushRoute(subscribed([PHONE]), true), { to: 'none', at: conns.get(mac.id) });
  assert.deepEqual(conns.pushRoute(subscribed([PHONE]), false), { to: 'all' });
});

test('working at two devices with the app on screen at one, only a notice it does not show is pushed, to both', () => {
  const conns = new ConnectionRegistry();
  const mac = connect(conns, { visible: false, present: true, endpoint: MAC });
  const phone = connect(conns, { visible: true, present: true, endpoint: PHONE });
  assert.deepEqual(conns.pushRoute(subscribed([MAC, PHONE]), true), { to: 'none', at: conns.get(phone.id) });
  assert.deepEqual(conns.pushRoute(subscribed([MAC, PHONE]), false), { to: 'devices', endpoints: [MAC, PHONE], at: [conns.get(mac.id), conns.get(phone.id)] });
});

test('when the device you are using cannot get pushes, they go to every device', () => {
  const conns = new ConnectionRegistry();
  connect(conns, { visible: false, present: true });
  connect(conns, { visible: false, present: true, endpoint: 'https://push.example/forgotten' });
  assert.deepEqual(conns.pushRoute(subscribed([MAC]), true), { to: 'all' });
});

test('once a device turns its notifications off, pushes go to every device again', () => {
  const conns = new ConnectionRegistry();
  const mac = connect(conns, { visible: false, present: true, endpoint: MAC });
  conns.setPushEndpoint(mac.id, null);
  assert.deepEqual(conns.pushRoute(subscribed([MAC]), true), { to: 'all' });
});

test('the devices named are those that get the push', () => {
  const conns = new ConnectionRegistry();
  connect(conns, { visible: false, present: true });
  const mac = connect(conns, { visible: false, present: true, endpoint: MAC });
  const route = conns.pushRoute(subscribed([MAC]), true);
  assert.deepEqual(route.to === 'devices' && route.at.map((c) => c.id), [mac.id]);
});

test('two windows of one browser are one recipient, named once', () => {
  const conns = new ConnectionRegistry();
  const mac = connect(conns, { visible: false, present: true, endpoint: MAC });
  connect(conns, { visible: false, present: true, endpoint: MAC });
  assert.deepEqual(conns.pushRoute(subscribed([MAC]), true), { to: 'devices', endpoints: [MAC], at: [conns.get(mac.id)] });
});

test('the push endpoint is not shown to the other devices', () => {
  const conns = new ConnectionRegistry();
  connect(conns, { visible: false, present: true, endpoint: MAC });
  assert.doesNotMatch(JSON.stringify(conns.list()), /push\.example/);
});
