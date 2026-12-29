// The keys of the dialog, inside a client's modal `<dialog>`: none reaches the client's page, and
// Escape closes the open list first and the dialog then. And the list the client hears about, to
// close it with a phone's back button.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** The keys the client's page hears from now on, and whether its modal dialog is asked to close. */
const listen = (page: Page) =>
  page.evaluateHandle(() => {
    const events: string[] = [];
    for (const type of ['keydown', 'keypress', 'keyup'] as const) window.addEventListener(type, (ev) => events.push(`${type} ${ev.key}`), true);
    document.querySelector('dialog')!.addEventListener('cancel', () => events.push('cancel'));
    return events;
  });

test('keeps one-letter keys and the arrows inside its frame, with a list open too', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const heard = await listen(page);
  const prompt = frame.getByRole('textbox', { name: 'Prompt' });

  // Just opened, before any press on the dialog.
  await page.keyboard.type('q');
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  const highlighted = () => frame.locator('.dropdown-option.active').textContent();
  const first = await highlighted();
  await page.keyboard.press('ArrowDown');

  await expect.poll(highlighted).not.toBe(first);
  await expect(prompt).toHaveValue('q');
  expect(await heard.jsonValue()).toEqual([]);
});

test('closes the open list with the first Escape and the dialog with the next', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const heard = await listen(page);
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await expect(frame.getByRole('listbox')).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(frame.getByRole('listbox')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Añadir tarea a twb' })).toBeVisible();
  expect(await client.messages('close')).toEqual([]);

  await page.keyboard.press('Escape');

  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await client.messages('close')).toEqual([{ twb: 'launch-dialog', type: 'close', pending: false }]);
  expect(await heard.jsonValue()).toEqual([]);
});

test('posts one close for two Escapes on the list and the dialog, also with nothing focused', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const heard = await listen(page);
  await frame.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  // Heard after the page's own listener: whether the key is taken from the browser, which with
  // nothing focused may otherwise close the client's modal dialog itself.
  const taken = frame.evaluate(() => new Promise<boolean>((done) => addEventListener('keydown', (ev) => done(ev.defaultPrevented), { capture: true, once: true })));

  await page.keyboard.press('Escape');

  expect(await taken).toBe(true);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await client.messages('close')).toHaveLength(1);
  expect(await heard.jsonValue()).toEqual([]);
});

test('says when a list opens and closes, and closes it when its client asks', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const lists = async () => (await client.messages('list')).map((m) => m.open);
  expect(await lists()).toEqual([]);

  await frame.getByRole('combobox', { name: 'Agente' }).click();
  await expect.poll(lists).toEqual([true]);
  // The back button of a phone: the client's page hears it and tells the dialog.
  await page.goBack();

  await expect(frame.getByRole('listbox')).toHaveCount(0);
  await expect.poll(lists).toEqual([true, false]);
  await expect(page.getByRole('dialog', { name: 'Añadir tarea a twb' })).toBeVisible();
  await expect(frame.getByRole('dialog')).toBeVisible();
});

test('on a touch screen, says when a sheet opens and closes it when its client asks', async ({ client, browser, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright emulates no touch screen in Firefox');
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const phone = client.on(page);
  await phone.load();
  const frame = await phone.openLoaded();

  await frame.getByRole('combobox', { name: 'Carpeta' }).tap();
  const sheet = frame.getByRole('dialog', { name: 'Carpeta' });
  await expect(sheet).toBeVisible();
  await expect.poll(async () => (await phone.messages('list')).map((m) => m.open)).toEqual([true]);
  await page.goBack();

  await expect(sheet).toHaveCount(0);
  await expect.poll(async () => (await phone.messages('list')).map((m) => m.open)).toEqual([true, false]);
  await expect(frame.getByRole('dialog', { name: 'Añadir tarea a twb' })).toBeVisible();
  await context.close();
});
