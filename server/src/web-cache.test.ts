import assert from 'node:assert/strict';
import { test } from 'node:test';
import { webCacheControl, webHeaders } from './web-cache.js';

test('the panel shell is never stored, so a restored page cannot bring back an old build', () => {
  assert.equal(webCacheControl('index.html'), 'no-store');
  assert.equal(webCacheControl('sw.js'), 'no-store');
  assert.equal(webCacheControl('manifest.webmanifest'), 'no-store');
});

test('a hashed built file is kept for a year and never revalidated', () => {
  assert.equal(webCacheControl('assets/index-1a2b3c.js'), 'public, max-age=31536000, immutable');
  assert.equal(webCacheControl('assets/index-1a2b3c.css'), 'public, max-age=31536000, immutable');
  assert.equal(webCacheControl('assets\\Markdown-9f8e7d.js'), 'public, max-age=31536000, immutable');
});

test('fonts and icons are kept but checked with the hub before each use', () => {
  assert.equal(webCacheControl('icons/icon-192.png'), 'no-cache');
  assert.equal(webCacheControl('fonts/JetBrainsMonoNerdFontMono-Regular.woff2'), 'no-cache');
  assert.equal(webCacheControl('fonts\\OFL.txt'), 'no-cache');
});

test('only the shell at the top of the panel is never stored, not a file of the same name below it', () => {
  assert.equal(webCacheControl('icons/index.html'), 'no-cache');
});

test('the launch dialog is never stored, so a client cannot show the dialog of an older build', () => {
  assert.equal(webCacheControl('launch-dialog.html'), 'no-store');
});

// Pins the policy: each directive is what keeps the page from reaching the hub or anything else.
test('the launch dialog carries a policy that forbids it any request but for its own files', () => {
  assert.deepEqual(webHeaders('launch-dialog.html'), {
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'",
  });
});

test('the panel carries no policy: only the dialog at the top of the panel does', () => {
  assert.deepEqual(webHeaders('index.html'), { 'Cache-Control': 'no-store' });
  assert.deepEqual(webHeaders('assets/launch-dialog-1a2b3c.js'), { 'Cache-Control': 'public, max-age=31536000, immutable' });
  assert.deepEqual(webHeaders('icons/launch-dialog.html'), { 'Cache-Control': 'no-cache' });
});
