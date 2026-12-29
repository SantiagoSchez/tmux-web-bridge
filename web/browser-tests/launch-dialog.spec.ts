import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';

const VERSION = readFileSync(new URL('../../VERSION', import.meta.url), 'utf8').trim();

test('tells its client it is ready, with the version of the hub', async ({ client }) => {
  await client.load();
  await client.open();

  expect(await client.received()).toContainEqual({ twb: 'launch-dialog', type: 'ready', version: VERSION });
});

test('loads under the hub\'s policy with no error', async ({ client, page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await client.load();
  const frame = await client.open();
  // The stylesheet and the script are in: the card has the panel's colours.
  await expect(frame.getByRole('dialog')).toHaveCSS('background-color', /^rgb/);
  await frame.evaluate(() => document.fonts.ready);

  expect(errors).toEqual([]);
});

test('takes what is typed right after opening, with no press on it first', async ({ client, page }) => {
  await client.load();
  const frame = await client.open();

  await page.keyboard.type('hola');

  await expect(frame.getByRole('textbox', { name: 'Prompt' })).toHaveValue('hola');
});

test('has the focus on its prompt once open', async ({ client, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit ignores the focus() of a frame of another origin until something in it is pressed (design D6)');
  await client.load();
  const frame = await client.open();

  await expect(frame.getByRole('textbox', { name: 'Prompt' })).toBeFocused();
});

test('takes the focus to its prompt only for a key that writes, with nothing else focused', async ({ client, page }) => {
  await client.load();
  const frame = await client.open();
  const prompt = frame.getByRole('textbox', { name: 'Prompt' });
  const unfocus = () => frame.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  // The keys Playwright cannot press: a dead key and, as Windows reports it, one of AltGr.
  const keydown = (init: { key: string; ctrlKey?: boolean; altKey?: boolean; modifierAltGraph?: boolean }) =>
    frame.evaluate((given) => void document.body.dispatchEvent(new KeyboardEvent('keydown', { ...given, bubbles: true })), init);

  await unfocus();
  for (const key of ['Shift', 'ArrowDown', 'Enter', 'F2', 'Control+b', 'Alt+b', 'Meta+b']) await page.keyboard.press(key);
  await expect(prompt).not.toBeFocused();

  // A Spanish accent starts with a dead key.
  await keydown({ key: 'Dead' });
  await expect(prompt).toBeFocused();

  await unfocus();
  await keydown({ key: '@', ctrlKey: true, altKey: true, modifierAltGraph: true });
  await expect(prompt).toBeFocused();

  // With something else of the dialog focused, writing leaves the focus there.
  await frame.evaluate(() => {
    const other = document.createElement('button');
    other.textContent = 'Otro';
    document.querySelector('.ld-card')!.append(other);
    other.focus();
  });
  await page.keyboard.press('a');
  await expect(frame.getByRole('button', { name: 'Otro' })).toBeFocused();
});

test('keeps one-letter keys and Escape inside its frame', async ({ client, page }) => {
  await client.load();
  const frame = await client.open();
  const prompt = frame.getByRole('textbox', { name: 'Prompt' });
  await expect(prompt).toBeVisible();
  const heard = await page.evaluateHandle(() => {
    const events: string[] = [];
    for (const type of ['keydown', 'keypress', 'keyup'] as const) window.addEventListener(type, (ev) => events.push(`${type} ${ev.key}`), true);
    document.querySelector('dialog')!.addEventListener('cancel', () => events.push('cancel'));
    return events;
  });
  const pressKeys = async () => {
    await page.keyboard.type('q');
    await page.keyboard.press('ArrowDown');
    // More than once: a browser closes a modal dialog on a repeated Escape whatever its page does.
    for (let press = 0; press < 3; press++) await page.keyboard.press('Escape');
  };

  // Just opened, and again while writing in its field.
  await pressKeys();
  await prompt.click();
  await pressKeys();

  expect(await heard.jsonValue()).toEqual([]);
  await expect(page.getByRole('dialog', { name: 'Añadir tarea a twb' })).toBeVisible();
});

/** The panel's card colour (`--mantle`) of each theme. */
const CARD = { light: 'rgb(230, 233, 239)', dark: 'rgb(41, 44, 60)' };

for (const pageTheme of ['light', 'dark'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`shows the client's page around its card: a ${theme} dialog over a ${pageTheme} page`, async ({ client, page }) => {
      await page.emulateMedia({ colorScheme: pageTheme });
      await client.load(theme);
      const frame = await client.open();
      await expect(frame.getByRole('dialog')).toHaveCSS('background-color', CARD[theme]);
      const channels = (colour: string) => colour.match(/[\d.]+/g)!.map(Number);
      const under = channels(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
      const veil = channels(await frame.evaluate(() => getComputedStyle(document.querySelector('.ld-veil')!).backgroundColor));
      const alpha = veil[3];

      // A corner, under the veil and outside the card: the page's colour dimmed, with nothing solid between.
      const seen = await client.pixel(8, 8);

      expect(alpha).toBeLessThan(1);
      for (const [i, value] of seen.entries()) expect(Math.abs(value - (veil[i] * alpha + under[i] * (1 - alpha)))).toBeLessThanOrEqual(3);
    });
  }
}

test('takes no init from a window other than the one that holds it', async ({ client, page }) => {
  await client.load();
  // A frame the client's own script adds, with nobody answering it, and a second window beside it.
  await page.evaluate((hub) => {
    const frame = document.createElement('iframe');
    frame.src = `${hub}/launch-dialog.html`;
    document.body.append(frame);
  }, client.hub);
  await expect.poll(() => client.received()).toHaveLength(1);
  const frame = await client.frame();
  const init = (title: string) => ({ twb: 'launch-dialog', type: 'init', title, theme: 'dark' });
  await page.evaluate((message) => {
    const other = document.createElement('iframe');
    other.srcdoc = `<script>parent.frames[0].postMessage(${JSON.stringify(message)}, '*')</scr` + 'ipt>';
    document.body.append(other);
    return new Promise((done) => other.addEventListener('load', done));
  }, init('De otra ventana'));
  // Messages arrive in order: once the holder's own is taken, the other one has been seen and dropped.
  await expect(frame.getByRole('dialog')).toHaveCount(0);
  await page.evaluate((message) => document.querySelector('iframe')!.contentWindow!.postMessage(message, '*'), init('De quien la muestra'));

  await expect(frame.getByRole('dialog', { name: 'De quien la muestra' })).toBeVisible();
});
