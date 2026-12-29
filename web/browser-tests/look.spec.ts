// How the dialog looks over its client's page: twb's colours in the theme the client says, its lists
// and sheets, and what it leaves alone of the panel on the same browser.

import type { Frame, Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { HOSTS, TARGETS } from './samples';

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

/**
 * Where a text inside an element is drawn: the box around its characters, and the one of what
 * holds them, which is narrower when it cuts them.
 */
const drawn = (of: Locator, text: string) =>
  of.evaluate((el, text) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent!.indexOf(text);
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + text.length);
      const holder = node.parentElement!;
      const { left, right, top, bottom, width, height } = range.getBoundingClientRect();
      const held = holder.getBoundingClientRect();
      const style = getComputedStyle(holder);
      return {
        left,
        right,
        top,
        bottom,
        width,
        height,
        held: { left: held.left, right: held.right, width: held.width },
        cut: holder.scrollWidth > holder.clientWidth,
        ellipsis: style.textOverflow === 'ellipsis',
        colour: style.color,
        weight: style.fontWeight,
      };
    }
    throw new Error(`no «${text}» in «${el.textContent}»`);
  }, text);

const sides = (of: Locator) => of.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);
const option = (frame: Frame, text: string | RegExp) => frame.getByRole('option').filter({ hasText: text }).first();

/** Where the detail of an option ends, from the right edge of its row: after it only come the tick's room and the padding. */
const TAIL = 31;
/** The same in the closed drop-down: the arrow's room and the border. */
const ARROW = 39;

test('with a mouse, shows the name of an option at the left and what it adds at the right, in line with the others', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded();
  const folder = combobox(frame, 'Carpeta');
  const machine = combobox(frame, 'Máquina');
  const apart = async (rows: [string, string][]) => {
    for (const [name, detail] of rows) {
      const row = option(frame, name);
      const of = await sides(row);
      expect((await drawn(row, name)).left - of.left, name).toBeCloseTo(10, 0);
      expect(of.right - (await drawn(row, detail)).right, detail).toBeCloseTo(TAIL, 0);
      expect(await row.textContent()).not.toContain('·');
    }
  };
  const closed = async (of: Locator, name: string, detail: string) => {
    const box = await sides(of);
    // The border and the padding of a field.
    expect((await drawn(of, name)).left - box.left, name).toBeCloseTo(15, 0);
    expect(box.right - (await drawn(of, detail)).right, detail).toBeCloseTo(ARROW, 0);
    expect(await of.textContent()).not.toContain('·');
  };
  const folders: [string, string][] = [['shop', '2 máquinas'], ['blog', 'linux-box'], ['notes', 'mac']];

  await folder.click();
  await apart(folders);
  // Read apart, not as one word.
  await expect(frame.getByRole('option', { name: 'shop 2 máquinas' })).toBeVisible();
  await option(frame, 'shop').click();
  await closed(folder, 'shop', '2 máquinas');
  await closed(machine, 'linux-box', '3/10 en curso');

  // The chosen one, with its tick, stays in line.
  await folder.click();
  await apart(folders);
  await folder.press('Escape');
  await machine.click();
  await apart([['linux-box', '3/10 en curso'], ['mac', '2/4 en curso']]);
});

test('shows a machine over its limit in the warning colour, in the list and in the closed drop-down', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded();
  await combobox(frame, 'Carpeta').click();
  await option(frame, 'shop').click();
  const usual = await drawn(combobox(frame, 'Máquina'), '3/10 en curso');
  await combobox(frame, 'Carpeta').click();
  await option(frame, /^api/).click();
  const machine = combobox(frame, 'Máquina');
  const closed = await drawn(machine, '12/10 en curso');
  await machine.click();
  const listed = await drawn(option(frame, 'studio'), '12/10 en curso');

  // The list's one row is highlighted, so its red is darker than the closed one's.
  const red = ({ colour }: { colour: string }) => {
    const [r, g] = colour.match(/[\d.]+/g)!.map(Number);
    return r > 1.5 * g;
  };
  expect([usual, closed, listed].map(red)).toEqual([false, true, true]);
  expect([closed.weight, listed.weight]).toEqual(['600', '600']);
});

/** The contrast of a text of an element against what is painted behind it (WCAG). */
const contrast = (of: Locator, text: string) =>
  of.evaluate((el, text) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && !node.textContent!.includes(text)) node = walker.nextNode();
    const holder = node!.parentElement!;
    // `rgb(...)` in 0-255, or the `color(srgb ...)` of a mix in 0-1.
    const parse = (css: string) => {
      const n = css.match(/[\d.]+/g)!.map(Number);
      const rgb = n.slice(0, 3).map((v) => (css.startsWith('color(') ? v : v / 255));
      return { rgb, alpha: n[3] ?? 1 };
    };
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let behind: Element | null = holder;
    while (behind && !parse(getComputedStyle(behind).backgroundColor).alpha) behind = behind.parentElement;
    const [a, b] = [getComputedStyle(holder).color, getComputedStyle(behind!).backgroundColor].map((c) => luminance(parse(c).rgb));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }, text);

for (const theme of ['light', 'dark'] as const) {
  test(`what an option adds to its name reads well in ${theme}, also under the highlight and as a warning`, async ({ client, page }) => {
    await client.load(theme);
    const frame = await client.openLoaded();
    const read = async (of: Locator, text: string) => expect(await contrast(of, text), text).toBeGreaterThanOrEqual(4.5);
    const listed = async (name: string, detail: string) => {
      const row = option(frame, name);
      // Away from the list, then over the row: without the highlight and with it.
      await page.keyboard.press('Home');
      await read(row, detail);
      await row.hover();
      await read(row, detail);
    };

    await combobox(frame, 'Carpeta').click();
    await listed('blog', 'linux-box');
    await option(frame, 'shop').click();
    await read(combobox(frame, 'Carpeta'), '2 máquinas');
    await combobox(frame, 'Carpeta').click();
    await option(frame, /^api/).click();
    await read(combobox(frame, 'Máquina'), '12/10 en curso');
    await combobox(frame, 'Máquina').click();
    await listed('studio', '12/10 en curso');
  });
}

const LONG_NAME = 'quarterly-reporting-dashboard-for-the-finance-department-v2';
const LONG_HOST = 'studio-workstation-in-the-back-room';
/** A long name that only a machine of a long name has, with a short one beside it, and another machine: with one, no folder says which. */
const LONG_TARGETS = {
  ...TARGETS,
  hosts: [
    { ...HOSTS[0], folders: [HOSTS[0].folders![1]] },
    { ...HOSTS[2], folders: [{ ...HOSTS[0].folders![0], name: LONG_NAME, path: `/srv/${LONG_NAME}` }, ...HOSTS[2].folders!] },
  ],
};

test('with a mouse, shows a long name and a long detail whole, each on its own side', async ({ client, page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await client.load(undefined, { targets: LONG_TARGETS });
  const frame = await client.openLoaded();
  await combobox(frame, 'Carpeta').click();

  const row = option(frame, LONG_NAME);
  const [name, detail, of] = [await drawn(row, LONG_NAME), await drawn(row, LONG_HOST), await sides(row)];
  expect([name.cut, detail.cut]).toEqual([false, false]);
  expect(name.right).toBeLessThanOrEqual(detail.left);
  expect(of.right - detail.held.right).toBeCloseTo(TAIL, 0);
  // Neither is squeezed to a sliver.
  for (const side of [name, detail]) expect(side.held.width).toBeGreaterThan(of.width * 0.3);
  // A short name leaves the room to its detail.
  const short = option(frame, 'api');
  expect((await drawn(short, 'api')).height).toBeLessThan(25);
  expect((await drawn(short, LONG_HOST)).right).toBeLessThanOrEqual((await sides(short)).right - TAIL + 1);
});

test('closed and 360 px wide, keeps one line where the name and the detail end in «…» on their own sides', async ({ client, page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await client.load(undefined, { targets: LONG_TARGETS });
  const frame = await client.openLoaded();
  const folder = combobox(frame, 'Carpeta');
  const { height } = await sides(folder);

  await folder.click();
  await option(frame, LONG_NAME).click();

  const [name, detail, of] = [await drawn(folder, LONG_NAME), await drawn(folder, LONG_HOST), await sides(folder)];
  expect((await sides(folder)).height).toBe(height);
  for (const side of [name, detail]) {
    expect([side.cut, side.ellipsis]).toEqual([true, true]);
    expect(side.height).toBeLessThan(25);
  }
  expect(name.held.right).toBeLessThanOrEqual(detail.held.left);
  expect(of.right - detail.held.right).toBeCloseTo(ARROW, 0);
  expect(name.held.width).toBeGreaterThan(detail.held.width);

  // A short name is whole, and its detail takes the rest.
  await folder.click();
  await option(frame, 'api').click();
  const [short, long] = [await drawn(folder, 'api'), await drawn(folder, LONG_HOST)];
  expect(short.cut).toBe(false);
  expect(long.held.width).toBeGreaterThan(of.width * 0.5);
});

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
