// The dialog's page is one file that carries its own policy: what that policy refuses, and what
// putting the page's script and style inside it keeps.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'vite';
import { oneFile } from '../one-file';
import { expect, test } from './fixtures';

test('runs no inline script and takes no style but its own, and no script of another site', async ({ client, servers }) => {
  await client.load();
  const frame = await client.openLoaded();

  const outcome = await frame.evaluate(async (elsewhere) => {
    document.head.append(Object.assign(document.createElement('script'), { textContent: 'document.documentElement.dataset.ran = "inline"' }));
    // Only a file of the hub may be asked for: the dictation's worklet is one.
    const file = Object.assign(document.createElement('script'), { src: `${elsewhere}/script.js` });
    const loaded = await new Promise((done) => {
      file.onload = () => done('ran');
      file.onerror = () => done('refused');
      document.head.append(file);
    });
    document.head.append(Object.assign(document.createElement('style'), { textContent: '.ld-card { display: none }' }));
    return { inline: document.documentElement.dataset.ran ?? 'refused', loaded };
  }, servers.client.origin);

  expect(outcome).toEqual({ inline: 'refused', loaded: 'refused' });
  expect(servers.client.asked).not.toContain('/script.js');
  await expect(frame.getByRole('dialog')).toBeVisible();
});

test('connects to the hub it comes from, its websockets included, and to nowhere else', async ({ client, servers }) => {
  await client.load();
  const frame = await client.open();

  const outcome = await frame.evaluate(async (elsewhere) => {
    const socket = (origin: string) =>
      new Promise((done) => {
        try {
          const ws = new WebSocket(`${origin.replace(/^http/, 'ws')}/ws/ext/dictate`, ['twb-dictate', 'permit']);
          ws.onopen = () => {
            done(`open, ${ws.protocol}`);
            ws.close();
          };
          ws.onerror = () => done('refused');
        } catch {
          done('refused');
        }
      });
    const page = (url: string) => fetch(url).then(() => 'answered', () => 'refused');
    return { hub: await page('/launch-dialog.html'), its: await socket(location.origin), other: await page(`${elsewhere}/other`), otherSocket: await socket(elsewhere) };
  }, servers.client.origin);

  expect(outcome).toEqual({ hub: 'answered', its: 'open, twb-dictate', other: 'refused', otherSocket: 'refused' });
  expect(servers.hub.upgrades.map((u) => [u.path, u.origin])).toEqual([['/ws/ext/dictate', servers.hub.origin]]);
  expect(servers.client.upgrades).toEqual([]);
  expect(servers.client.asked).not.toContain('/other');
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
