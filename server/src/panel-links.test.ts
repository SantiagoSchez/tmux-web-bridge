import assert from 'node:assert/strict';
import { test } from 'node:test';
import { folderHref, launchHash, parseFolderHref, protocolLink } from '../../shared/panel-links.js';

const ORIGIN = 'https://hub.example';

test("a link of the panel's own origin gives its hash", () => {
  assert.equal(launchHash('https://hub.example/#/h/dev-box/w/3/p/12', ORIGIN), '#/h/dev-box/w/3/p/12');
  assert.equal(launchHash('https://hub.example/#/tasks', ORIGIN), '#/tasks');
});

test("the app's own address, with no hash or an empty one, moves nothing", () => {
  assert.equal(launchHash('https://hub.example/', ORIGIN), null);
  assert.equal(launchHash('https://hub.example/#', ORIGIN), null);
});

test('the list is a place too', () => {
  assert.equal(launchHash('https://hub.example/#/', ORIGIN), '#/');
});

test("another origin's link, or no address, goes nowhere", () => {
  assert.equal(launchHash('https://evil.example/#/tasks', ORIGIN), null);
  assert.equal(launchHash('not a url', ORIGIN), null);
});

const opened = (link: string) => `https://hub.example/?open=${encodeURIComponent(link)}`;

test('a web+twb link the app was launched with gives the place it names', () => {
  assert.equal(launchHash(opened('web+twb://panel/#/tasks'), ORIGIN), '#/tasks');
  assert.equal(launchHash(opened('web+twb://panel/#/h/dev-box/w/3/p/12'), ORIGIN), '#/h/dev-box/w/3/p/12');
});

test('a web+twb link that names no place moves nothing', () => {
  assert.equal(launchHash(opened('web+twb://panel/'), ORIGIN), null);
  assert.equal(launchHash(opened('web+twb://panel/#'), ORIGIN), null);
});

test('an open parameter that is not a web+twb link, or on another origin, goes nowhere', () => {
  assert.equal(launchHash(opened('https://evil.example/#/tasks'), ORIGIN), null);
  assert.equal(launchHash(opened('javascript:alert(1)//#/tasks'), ORIGIN), null);
  assert.equal(launchHash(opened('not a url'), ORIGIN), null);
  assert.equal(launchHash(`https://evil.example/?open=${encodeURIComponent('web+twb://panel/#/tasks')}`, ORIGIN), null);
});

test('the web+twb link built for a panel link lands on that place', () => {
  for (const link of ['#/tasks', '#/h/dev-box/w/3/p/12', '#/h/my%20box/w/1'])
    assert.equal(launchHash(opened(protocolLink(link)), ORIGIN), link);
});

test("a folder's link names its machine and its folder, and a subfolder when there is one", () => {
  assert.equal(folderHref('dev-box', '~/shop'), '#/h/dev-box/open?folder=~%2Fshop');
  assert.equal(folderHref('dev-box', '~/work', 'api'), '#/h/dev-box/open?folder=~%2Fwork&sub=api');
});

test("a folder's link is read back as it was built, whatever its characters", () => {
  for (const [host, folder, sub] of [
    ['dev-box', '~/shop', undefined],
    ['mac mini', '/Users/ana/Mis proyectos/web & app', 'café?#1'],
    ['dev-box', '~/work', 'api'],
  ] as const)
    assert.deepEqual(parseFolderHref(folderHref(host, folder, sub)), { host, folder, ...(sub !== undefined && { sub }) });
});

test('any other hash is no folder link', () => {
  for (const hash of ['', '#/', '#/tasks', '#/h/dev-box/w/3/p/12', '#/h/dev-box/open', '#/h/dev-box/open?sub=api', '#/h/dev-box/open?folder=', '#/h//open?folder=~%2Fshop'])
    assert.equal(parseFolderHref(hash), null, hash);
});
