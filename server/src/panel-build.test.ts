import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildKey, builtFiles, otherBuild, reloadFor, reloadWhen } from '../../shared/panel-build.js';

/** A shell shaped like the one Vite writes into web/dist. */
function shell(js: string, css: string, extra = ''): string {
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>twb</title>
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/icons/icon-192.png" />
    <script type="module" crossorigin src="/assets/${js}"></script>
    ${extra}
    <link rel="stylesheet" crossorigin href="/assets/${css}">
  </head>
  <body>
    <div id="app"></div>
  </body>
</html>
`;
}

const OLD = shell('index-zDUU9nQB.js', 'index-D9WdZ6_U.css');
const NEW = shell('index-Q1w2E3r4.js', 'index-D9WdZ6_U.css');

test('a shell names the hashed files of its build: the entry script, its preloads and its stylesheet', () => {
  const html = shell('index-zDUU9nQB.js', 'index-D9WdZ6_U.css', '<link rel="modulepreload" crossorigin href="/assets/vendor-a1b2c3.js">');
  assert.deepEqual(builtFiles(html).sort(), ['/assets/index-D9WdZ6_U.css', '/assets/index-zDUU9nQB.js', '/assets/vendor-a1b2c3.js']);
});

test('the manifest, the icons and the development server page name no built file', () => {
  assert.deepEqual(builtFiles(shell('x.js', 'y.css').replace(/<script[^>]*><\/script>|<link rel="stylesheet"[^>]*>/g, '')), []);
  const dev = '<script type="module" src="/@vite/client"></script><script type="module" src="/src/main.tsx"></script>';
  assert.deepEqual(builtFiles(dev), []);
});

test('the same build is not another one, whatever the order of its tags', () => {
  const reordered = OLD.replace(/(<script[^>]*><\/script>)([\s\S]*?)(<link rel="stylesheet"[^>]*>)/, '$3$2$1');
  assert.equal(otherBuild(builtFiles(OLD), builtFiles(reordered)), false);
});

test('a new entry script, or only a new stylesheet, is another build', () => {
  assert.equal(otherBuild(builtFiles(OLD), builtFiles(NEW)), true);
  assert.equal(otherBuild(builtFiles(OLD), builtFiles(shell('index-zDUU9nQB.js', 'index-NeWcSs00.css'))), true);
});

test('a served page that names no built file never counts as another build', () => {
  assert.equal(otherBuild(builtFiles(OLD), []), false);
  assert.equal(otherBuild(builtFiles(OLD), builtFiles('<h1>502 Bad Gateway</h1>')), false);
});

test('a build is remembered by the same key whatever the order of its files', () => {
  assert.equal(buildKey(['/assets/b.css', '/assets/a.js']), buildKey(['/assets/a.js', '/assets/b.css']));
  assert.notEqual(buildKey(builtFiles(OLD)), buildKey(builtFiles(NEW)));
});

test('the panel does not reload again for the build it last reloaded for', () => {
  const own = builtFiles(OLD);
  const served = builtFiles(NEW);
  assert.equal(reloadFor(own, served, null), buildKey(served));
  assert.equal(reloadFor(own, served, buildKey(served)), null, 'already reloaded for it: the browser handed back the old copy again');
  const newer = builtFiles(shell('index-Z9x8C7v6.js', 'index-D9WdZ6_U.css'));
  assert.equal(reloadFor(own, newer, buildKey(served)), buildKey(newer), 'a later build gets its own reload');
  assert.equal(reloadFor(own, builtFiles(OLD), null), null, 'the same build');
  assert.equal(reloadFor(own, [], null), null, 'the hub cannot say');
});

test('a hub that goes back to an earlier build, and forward again, gets a reload each time', () => {
  // A tab loaded with A reloaded for B (a branch trial); the hub goes back to A (the release), then B again.
  const a = builtFiles(OLD);
  const b = builtFiles(NEW);
  assert.equal(reloadFor(b, a, buildKey(b)), buildKey(a), 'back to the earlier build');
  assert.equal(reloadFor(a, b, buildKey(a)), buildKey(b), 'forward to B again');
});

test('something the owner would lose holds the reload whatever else holds', () => {
  assert.equal(reloadWhen({ first: true, hidden: true, unsaved: true }), 'when-saved');
  assert.equal(reloadWhen({ first: false, hidden: false, unsaved: true }), 'when-saved');
});

test('the first connection after loading, or a page in the background, reloads at once', () => {
  assert.equal(reloadWhen({ first: true, hidden: false, unsaved: false }), 'now');
  assert.equal(reloadWhen({ first: false, hidden: true, unsaved: false }), 'now');
});

test('a later connection with the page in front waits for the page to go to the background', () => {
  assert.equal(reloadWhen({ first: false, hidden: false, unsaved: false }), 'when-hidden');
});
