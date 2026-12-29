// The dialog's page is one file that carries its own policy: what that policy refuses, and what
// putting the page's script and style inside it keeps.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'vite';
import { oneFile } from '../one-file';
import { expect, test } from './fixtures';

test('runs no script and takes no style but its own, not even a file of the hub', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded();

  const outcome = await frame.evaluate(async () => {
    document.head.append(Object.assign(document.createElement('script'), { textContent: 'document.documentElement.dataset.ran = "inline"' }));
    // A file of the hub itself: a policy of origins would run it, one of texts does not.
    const file = Object.assign(document.createElement('script'), { src: '/dictation-worklet.js' });
    const loaded = await new Promise((done) => {
      file.onload = () => done('ran');
      file.onerror = () => done('refused');
      document.head.append(file);
    });
    document.head.append(Object.assign(document.createElement('style'), { textContent: '.ld-card { display: none }' }));
    return { inline: document.documentElement.dataset.ran ?? 'refused', loaded };
  });

  expect(outcome).toEqual({ inline: 'refused', loaded: 'refused' });
  await expect(frame.getByRole('dialog')).toBeVisible();
});

test('connects to nothing, the hub it comes from included', async ({ client }) => {
  await client.load();
  const frame = await client.open();

  expect(await frame.evaluate(() => fetch('/launch-dialog.html').then(() => 'answered', () => 'refused'))).toBe('refused');
});

test('keeps a text that would close its script or its style, and runs under its own policy', async ({ page }, testInfo) => {
  const root = testInfo.outputPath('one-file');
  await mkdir(root, { recursive: true });
  await writeFile(join(root, 'index.html'), '<!doctype html><html><head><meta charset="UTF-8" /><title>-</title></head><body><script type="module" src="/main.js"></script></body></html>');
  await writeFile(join(root, 'main.js'), "import './main.css';\ndocument.title = '</script><b>';\n");
  await writeFile(join(root, 'main.css'), "body::after { content: '</style><i>'; }\n");
  await build({ root, configFile: false, logLevel: 'silent', ...oneFile(join(root, 'index.html')) });
  const html = await readFile(join(root, 'dist/index.html'), 'utf8');
  await page.route('http://one-file.test/', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));

  await page.goto('http://one-file.test/');

  await expect.poll(() => page.title()).toBe('</script><b>');
  expect(await page.evaluate(() => getComputedStyle(document.body, '::after').content)).toBe('"</style><i>"');
});
