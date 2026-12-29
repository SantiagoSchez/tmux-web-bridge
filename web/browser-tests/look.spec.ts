// How the dialog looks over its client's page: twb's colours in the theme the client says, its lists
// and sheets, and what it leaves alone of the panel on the same browser.

import type { Frame, Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** The panel's card colour (`--mantle`) of each theme. */
const CARD = { light: 'rgb(230, 233, 239)', dark: 'rgb(41, 44, 60)' };

const card = (frame: Frame) => frame.locator('.ld-card');
const scheme = (of: Locator) => of.evaluate((el) => getComputedStyle(el).colorScheme);
const combobox = (frame: Frame, name: string) => frame.getByRole('combobox', { name });
/** The mascots of the closed agent drop-down. */
const mascots = (frame: Frame) => combobox(frame, 'Agente').locator('svg.mascot');

test('changes theme with the dialog open, keeping what was written and the focus', async ({ client, page }) => {
  await client.load('light');
  const frame = await client.openLoaded();
  const prompt = frame.getByRole('textbox', { name: 'Prompt' });
  await prompt.fill('A medio escribir');
  await prompt.focus();
  await expect(card(frame)).toHaveCSS('background-color', CARD.light);

  await client.tell({ type: 'update', theme: 'dark' });

  await expect(card(frame)).toHaveCSS('background-color', CARD.dark);
  expect(await scheme(card(frame))).toBe('dark');
  // The document keeps the frame element's scheme: with another, the browser would paint it opaque.
  expect(await scheme(frame.locator('html'))).toBe('light');
  await expect(prompt).toHaveValue('A medio escribir');
  await page.keyboard.type(' y más');
  await expect(prompt).toHaveValue('A medio escribir y más');
});

test('takes the mascots off when its client says so, at once or with the dialog open', async ({ client }) => {
  await client.load(undefined, { options: { mascots: false } });
  let frame = await client.openLoaded();
  await expect(combobox(frame, 'Agente')).toContainText('Claude Code');
  await expect(mascots(frame)).toHaveCount(0);

  await client.tell({ type: 'update', mascots: true });
  await expect(mascots(frame)).toHaveCount(1);
  await client.tell({ type: 'update', mascots: false });
  await expect(mascots(frame)).toHaveCount(0);

  await client.load();
  frame = await client.openLoaded();
  await expect(mascots(frame)).toHaveCount(1);
});

test('shows its client\'s notice with its button, and takes it away or changes it when told', async ({ client, page }) => {
  await client.load(undefined, { options: { notice: { text: 'Hay una versión nueva del programa.', action: { id: 'reload', label: 'Recargar' } } } });
  const frame = await client.openLoaded();
  const notice = frame.locator('.ld-notice');

  await expect(notice).toContainText('Hay una versión nueva del programa.');
  await frame.getByRole('button', { name: 'Recargar' }).click();
  await expect(page.getByRole('status')).toHaveText('Acción pedida: reload');

  await client.tell({ type: 'update', theme: 'light' });
  await expect(card(frame)).toHaveCSS('background-color', CARD.light);
  await expect(notice).toBeVisible();
  await client.tell({ type: 'update', notice: null });
  await expect(notice).toHaveCount(0);
  await client.tell({ type: 'update', notice: { text: 'Se ha perdido la conexión.' } });
  await expect(notice).toHaveText('Se ha perdido la conexión.');
});

test('marks the button to press with the panel\'s accent: «Ejecutar ya», «Guardar» and the client\'s own', async ({ client }) => {
  const background = (of: Locator) => of.evaluate((el) => getComputedStyle(el).backgroundColor);
  await client.load(undefined, { options: { notice: { text: 'Hay una versión nueva del programa.', action: { id: 'reload', label: 'Recargar' } } } });
  let frame = await client.openLoaded();
  const plain = await background(frame.getByRole('button', { name: 'Cancelar' }));
  const accent = await background(frame.getByRole('button', { name: 'Ejecutar ya' }));
  expect(accent).not.toBe(plain);
  await expect(frame.getByRole('button', { name: 'Recargar' })).toHaveCSS('background-color', accent);
  await expect(frame.getByRole('button', { name: 'A la cola' })).toHaveCSS('background-color', plain);

  await client.load(undefined, { options: { mode: 'destination' } });
  frame = await client.openLoaded('Elegir destino');
  await expect(frame.getByRole('button', { name: 'Guardar' })).toHaveCSS('background-color', accent);
});

/** Where an element is on the window of the client, whose frame covers it. */
const box = async (of: Locator) => (await of.boundingBox())!;

for (const theme of ['light', 'dark'] as const) {
  test(`opens the machine list whole beside its drop-down near the lower edge, in ${theme}`, async ({ client, page }) => {
    await page.setViewportSize({ width: 1000, height: 360 });
    await page.emulateMedia({ colorScheme: theme === 'light' ? 'dark' : 'light' });
    await client.load(theme);
    const frame = await client.openLoaded();
    await combobox(frame, 'Carpeta').click();
    await frame.getByRole('option').filter({ hasText: 'shop' }).click();
    const machine = combobox(frame, 'Máquina');
    // The dialog is taller than the window: the drop-down is brought to its lower edge.
    await machine.evaluate((el) => el.scrollIntoView({ block: 'end' }));

    await machine.click();

    const list = frame.getByRole('listbox');
    await expect(list).toBeVisible();
    await expect(list).toHaveCSS('color-scheme', theme);
    const [of, shown] = [await box(machine), await box(list)];
    expect(shown.y).toBeGreaterThanOrEqual(0);
    expect(shown.y + shown.height).toBeLessThanOrEqual(360);
    expect(shown.y + shown.height <= of.y + 1 || shown.y >= of.y + of.height - 1).toBe(true);
    await frame.getByRole('option').filter({ hasText: 'mac' }).click();
    await expect(machine).toContainText('mac');
  });
}

/** A client on a phone, with a page of `colorScheme`. */
async function phonePage(browser: import('@playwright/test').Browser, colorScheme: 'light' | 'dark'): Promise<Page> {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, colorScheme });
  return context.newPage();
}

for (const theme of ['light', 'dark'] as const) {
  test(`on a touch screen, opens a list in a ${theme} sheet from the bottom`, async ({ client, browser, browserName }) => {
    test.skip(browserName === 'firefox', 'Playwright emulates no touch screen in Firefox');
    const page = await phonePage(browser, theme === 'light' ? 'dark' : 'light');
    const phone = client.on(page);
    await phone.load(theme);
    const frame = await phone.openLoaded();

    await combobox(frame, 'Carpeta').tap();

    const sheet = frame.getByRole('dialog', { name: 'Carpeta' });
    await expect(sheet).toBeVisible();
    await expect.poll(async () => Math.round((await box(sheet)).y + (await box(sheet)).height)).toBe(844);
    expect(Math.round((await box(sheet)).width)).toBe(390);
    expect(await scheme(sheet)).toBe(theme);
    await expect(sheet).toHaveCSS('background-color', CARD[theme]);
    await frame.getByRole('option').filter({ hasText: 'shop' }).tap();
    await expect(sheet).toHaveCount(0);
    await expect(combobox(frame, 'Carpeta')).toContainText('shop');
    await page.context().close();
  });
}

test('neither follows nor changes the panel\'s settings on the same browser, and stores nothing', async ({ client, page }) => {
  const settings = JSON.stringify({ theme: 'light', mascots: false });
  // The panel's own settings, as it keeps them at the hub's origin.
  await page.addInitScript(
    ({ hub, settings }) => {
      if (location.origin === hub && !localStorage.getItem('tmux-web-bridge:prefs')) localStorage.setItem('tmux-web-bridge:prefs', settings);
    },
    { hub: client.hub, settings },
  );
  await client.load('dark');
  const frame = await client.openLoaded();
  await expect(card(frame)).toHaveCSS('background-color', CARD.dark);
  await expect(mascots(frame)).toHaveCount(1);
  await frame.getByRole('textbox', { name: 'Prompt' }).fill('Haz esto');
  await combobox(frame, 'Carpeta').click();
  await frame.getByRole('option').filter({ hasText: 'shop' }).click();
  await combobox(frame, 'Agente').click();
  await frame.getByRole('option').filter({ hasText: 'Antigravity' }).click();
  await client.tell({ type: 'update', theme: 'light', mascots: false });

  const stored = () => frame.evaluate(() => [{ ...localStorage }, { ...sessionStorage }, document.cookie] as const);
  expect(await stored()).toEqual([{ 'tmux-web-bridge:prefs': settings }, {}, '']);

  await client.tell({ type: 'update', theme: 'dark', mascots: true });
  await frame.getByRole('button', { name: 'A la cola' }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  const again = await client.openLoaded();
  expect(await again.evaluate(() => [{ ...localStorage }, { ...sessionStorage }, document.cookie])).toEqual([{ 'tmux-web-bridge:prefs': settings }, {}, '']);
});
