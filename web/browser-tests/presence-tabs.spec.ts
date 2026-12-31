// The settings of a device with the panel open in two tabs: what one changes stays when the other
// changes something else, and «Silenciar mientras lo uso» holds in both.

import type { Page } from '@playwright/test';
import { expect, Panel, test } from './panel';
import { teamFleet } from './side-list-fleet';

const KEY = 'tmux-web-bridge:prefs';

const stored = (page: Page): Promise<Record<string, unknown>> => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), KEY);

async function openSettings(page: Page, section: string): Promise<void> {
  await page.getByRole('button', { name: /^Más/ }).click();
  await page.locator('.menu .menu-item', { hasText: 'Ajustes' }).click();
  await page.getByRole('tab', { name: section }).click();
}

const machines = (page: Page) => page.getByRole('button', { name: /^Máquinas/ });

/** The next write of the tab finds the storage full. */
const refuseNextWrite = (page: Page) =>
  page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      Storage.prototype.setItem = setItem;
      throw new DOMException('full', 'QuotaExceededError');
    };
  });

test.describe('a setting changed in two tabs', () => {
  test('keeps the change of each one', async ({ page, context, hub }) => {
    const first = new Panel(page, hub.origin);
    const second = new Panel(await context.newPage(), hub.origin);
    await first.open(teamFleet());
    await second.open(teamFleet());

    await openSettings(first.page, 'Apariencia');
    await first.page.getByRole('radio', { name: 'Claro' }).click();
    // The second tab's storage has heard of it before that tab writes.
    await expect.poll(() => stored(second.page)).toMatchObject({ theme: 'light' });
    await machines(second.page).click();
    await expect.poll(() => stored(first.page)).toMatchObject({ machinesFolded: true });

    const third = new Panel(await context.newPage(), hub.origin);
    await third.open(teamFleet());
    await expect(machines(third.page)).toHaveAttribute('aria-expanded', 'false');
    await openSettings(third.page, 'Apariencia');
    await expect(third.page.getByRole('radio', { name: 'Claro' })).toBeChecked();
  });

  test('is kept with the next one when the storage was full', async ({ page, hub }) => {
    const panel = new Panel(page, hub.origin);
    await panel.open(teamFleet());
    await refuseNextWrite(page);

    await machines(page).click();
    await openSettings(page, 'Apariencia');
    await page.getByRole('radio', { name: 'Claro' }).click();

    await expect.poll(() => stored(page)).toMatchObject({ machinesFolded: true, theme: 'light' });
  });

  test('still works in a tab whose storage refuses it, as in private browsing', async ({ page, hub }) => {
    await page.addInitScript(() => {
      Storage.prototype.getItem = Storage.prototype.setItem = () => {
        throw new DOMException('refused', 'SecurityError');
      };
    });
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    const panel = new Panel(page, hub.origin);
    await panel.open(teamFleet());

    await machines(page).click();
    await openSettings(page, 'Apariencia');
    await page.getByRole('radio', { name: 'Claro' }).click();

    await expect(page.getByRole('radio', { name: 'Claro' })).toBeChecked();
    await expect(machines(page)).toHaveAttribute('aria-expanded', 'false');
    expect(errors).toEqual([]);
  });
});

// What the test touches of the Idle Detection API, which TypeScript's DOM library does not know.
declare const IdleDetector: {
  prototype: EventTarget & { start(options: object): Promise<void> };
  requestPermission(): Promise<PermissionState>;
};

/** What a tab asked of the browser, as the test counts it, and the hold on its detector. */
interface Spy {
  asked: number;
  detectors: EventTarget[];
  writes: number;
  release(): void;
  /** The next change of the storage made in another tab, once a test waits for it. */
  heard?: Promise<unknown>;
}

declare global {
  interface Window {
    spy: Spy;
  }
}

/** Watches the tab from before its page loads; with `hold`, its first detector waits for `release` to start. */
function watch([hold, key]: [boolean, string]): void {
  let release = () => {};
  let held: Promise<void> | null = hold ? new Promise<void>((done) => (release = done)) : null;
  const spy: Spy = (window.spy = { asked: 0, detectors: [], writes: 0, release: () => release() });
  const setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (name: string, value: string) {
    if (name === key) spy.writes++;
    setItem.call(this, name, value);
  };
  const request = IdleDetector.requestPermission;
  IdleDetector.requestPermission = () => {
    spy.asked++;
    return request.call(IdleDetector);
  };
  const start = IdleDetector.prototype.start;
  IdleDetector.prototype.start = async function (options: object) {
    spy.detectors.push(this);
    const wait = held;
    held = null;
    await wait;
    return start.call(this, options);
  };
}

/** A tab of the panel with the owner at the keyboard. */
async function tab(page: Page, origin: string, { hold = false } = {}): Promise<Panel> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setIdleOverride', { isUserActive: true, isScreenUnlocked: true });
  await page.addInitScript(watch, [hold, KEY] as [boolean, string]);
  return new Panel(page, origin);
}

/** Answers for the owner what the browser asks of idle detection, for every tab: headless shows no prompt. */
async function browserPermission(page: Page, origin: string) {
  const { targetInfo } = await (await page.context().newCDPSession(page)).send('Target.getTargetInfo');
  const browser = await page.context().browser()!.newBrowserCDPSession();
  return async (setting: 'granted' | 'prompt' | 'denied') => {
    await browser.send('Browser.setPermission', { permission: { name: 'idle-detection' }, setting, origin, browserContextId: targetInfo.browserContextId });
  };
}

/** Opens a window in the tab and waits for the hub to hear of it: all the tab said before is in by then. */
async function heardAll(panel: Panel): Promise<void> {
  const views = panel.messages('view').length;
  await panel.page.keyboard.press('Escape');
  await panel.row('tests').click();
  await expect.poll(() => panel.messages('view').length).toBeGreaterThan(views);
}

/** Loads the tab with «Ajustes › Notificaciones» on screen, `on` being what the device kept, and gives its switch. */
async function open(panel: Panel, on?: boolean) {
  await panel.open(teamFleet(), { prefs: on === undefined ? undefined : { silenceWhilePresent: on } });
  await openSettings(panel.page, 'Notificaciones');
  return panel.page.getByRole('switch', { name: 'Silenciar mientras lo uso' });
}

/**
 * What the tab told the hub of the owner being there, in order and without repetitions: the detector's
 * first event says again what its start had said.
 */
const told = (panel: Panel) => () => panel.messages('presence').map((m) => m.present).filter((present, i, all) => present !== all[i - 1]);
const detectors = (panel: Panel) => panel.page.evaluate(() => window.spy.detectors.length);

test.describe('«Silenciar mientras lo uso» in two tabs', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Firefox and WebKit have no Idle Detection API, and only Chromium takes its permission from the test');

  test('turned off in one, the other tells the hub that nobody is there and shows it off, writing nothing', async ({ page, context, hub }) => {
    await (await browserPermission(page, hub.origin))('granted');
    const first = await tab(page, hub.origin);
    const second = await tab(await context.newPage(), hub.origin);
    const here = await open(first, true);
    const there = await open(second);
    await expect.poll(told(first)).toEqual([true]);
    await expect.poll(told(second)).toEqual([true]);
    await second.page.evaluate(() => (window.spy.writes = 0));

    await here.click();

    await expect.poll(told(second)).toEqual([true, false]);
    await expect(there).not.toBeChecked();
    await expect(here).not.toBeChecked();
    await expect.poll(told(first)).toEqual([true, false]);
    expect(await second.page.evaluate(() => window.spy.writes)).toBe(0);
    await here.click();
    await expect.poll(told(second)).toEqual([true, false, true]);
    // A change the first detector had queued when it was stopped says nothing over the one that runs now.
    await second.page.evaluate(() => window.spy.detectors[0]!.dispatchEvent(new Event('change')));
    await heardAll(second);
    expect(told(second)()).toEqual([true, false, true]);
  });

  test('turned on in one, the other starts without asking, and another setting restarts neither', async ({ page, context, hub }) => {
    await (await browserPermission(page, hub.origin))('granted');
    const first = await tab(page, hub.origin);
    const second = await tab(await context.newPage(), hub.origin);
    const here = await open(first, false);
    const there = await open(second);
    await expect(there).toBeEnabled();
    await second.page.evaluate(() => (window.spy.writes = 0));

    await here.click();

    await expect.poll(told(second)).toEqual([true]);
    await expect(there).toBeChecked();
    await expect(here).toBeChecked();
    await expect.poll(told(first)).toEqual([true]);
    expect(await second.page.evaluate(() => [window.spy.asked, window.spy.writes])).toEqual([0, 0]);

    await second.page.keyboard.press('Escape');
    await machines(second.page).click();
    await first.page.getByRole('tab', { name: 'Apariencia' }).click();
    await first.page.getByRole('radio', { name: 'Claro' }).click();
    await first.page.getByRole('tab', { name: 'Notificaciones' }).click();
    expect(await detectors(first)).toBe(1);
    expect(await detectors(second)).toBe(1);
    await here.click();
    await expect.poll(told(first)).toEqual([true, false]);
    await expect.poll(told(second)).toEqual([true, false]);
  });

  test('stays off after a tab with the panel open since before changes another setting', async ({ page, context, hub }) => {
    await (await browserPermission(page, hub.origin))('granted');
    const first = await tab(page, hub.origin);
    const second = await tab(await context.newPage(), hub.origin);
    const here = await open(first, true);
    await open(second);
    await expect.poll(told(second)).toEqual([true]);

    await here.click();
    await expect.poll(() => stored(second.page)).toMatchObject({ silenceWhilePresent: false });
    await second.page.keyboard.press('Escape');
    await machines(second.page).click();

    await expect.poll(() => stored(first.page)).toMatchObject({ machinesFolded: true, silenceWhilePresent: false });
    const third = await tab(await context.newPage(), hub.origin);
    await expect(await open(third)).not.toBeChecked();
  });

  test('stays off in the tab that could not store turning it off, after another tab changes something else', async ({ page, context, hub }) => {
    await (await browserPermission(page, hub.origin))('granted');
    const first = await tab(page, hub.origin);
    const second = await tab(await context.newPage(), hub.origin);
    const here = await open(first, true);
    await open(second);
    await expect.poll(told(first)).toEqual([true]);
    await expect.poll(told(second)).toEqual([true]);
    await refuseNextWrite(first.page);
    await here.click();
    await expect.poll(told(first)).toEqual([true, false]);
    expect(await stored(first.page)).toMatchObject({ silenceWhilePresent: true });
    // Listens after the panel, so it has taken the change in once this hears it.
    await first.page.evaluate(() => {
      window.spy.heard = new Promise((done) => window.addEventListener('storage', done, { once: true }));
    });

    await second.page.getByRole('tab', { name: 'Apariencia' }).click();
    await second.page.getByRole('radio', { name: 'Claro' }).click();
    await first.page.evaluate(() => window.spy.heard);

    await heardAll(first);
    expect(told(first)()).toEqual([true, false]);
    await openSettings(first.page, 'Notificaciones');
    await expect(here).not.toBeChecked();
  });

  test('turned off elsewhere while this tab is starting as it loads, it stays off with no error', async ({ page, context, hub }) => {
    await (await browserPermission(page, hub.origin))('granted');
    const first = await tab(page, hub.origin, { hold: true });
    const second = await tab(await context.newPage(), hub.origin);
    const here = await open(first, true);
    const there = await open(second);
    await expect.poll(() => detectors(first)).toBe(1);
    await expect.poll(told(second)).toEqual([true]);

    await there.click();
    await expect.poll(told(first)).toEqual([false]);
    await first.page.evaluate(() => window.spy.release());

    await expect(here).not.toBeChecked();
    await heardAll(first);
    expect(told(first)()).toEqual([false]);
    await expect(first.page.locator('.toast')).toHaveCount(0);
    // Turned on again, it starts as any tab.
    await there.click();
    await expect.poll(told(first)).toEqual([false, true]);
  });

  test('turned on here and off in another tab before the detector starts, it stays off and is not kept on', async ({ page, context, hub }) => {
    await (await browserPermission(page, hub.origin))('granted');
    const first = await tab(page, hub.origin, { hold: true });
    const second = await tab(await context.newPage(), hub.origin);
    const here = await open(first, false);
    const there = await open(second);

    await here.click();
    await expect.poll(() => detectors(first)).toBe(1);
    await there.click();
    await expect(there).toBeChecked();
    await there.click();
    await expect.poll(told(first)).toEqual([false]);
    await first.page.evaluate(() => window.spy.release());

    await expect(here).not.toBeChecked();
    await expect(there).not.toBeChecked();
    await heardAll(first);
    expect(told(first)()).toEqual([false]);
    expect(await stored(first.page)).toMatchObject({ silenceWhilePresent: false });
    await expect(first.page.locator('.toast')).toHaveCount(0);
    // Turned on again, it starts as any tab.
    await there.click();
    await expect.poll(told(first)).toEqual([false, true]);
  });

  test('starts in every tab once the browser grants the permission, and stops when it takes it away', async ({ page, context, hub }) => {
    const permission = await browserPermission(page, hub.origin);
    await permission('denied');
    const first = await tab(page, hub.origin);
    const second = await tab(await context.newPage(), hub.origin);
    const here = await open(first, true);
    const there = await open(second);
    await expect(here).toBeDisabled();
    await expect(there).toBeDisabled();

    await permission('granted');

    for (const [panel, toggle] of [[first, here], [second, there]] as const) {
      await expect.poll(told(panel)).toEqual([true]);
      await expect(toggle).toBeChecked();
      expect(await panel.page.evaluate(() => window.spy.asked)).toBe(0);
    }

    await permission('denied');

    for (const [panel, toggle] of [[first, here], [second, there]] as const) {
      await expect.poll(told(panel)).toEqual([true, false]);
      await expect(toggle).toBeDisabled();
      await expect(toggle).not.toBeChecked();
      await expect(panel.page.getByText('Has bloqueado la detección de actividad')).toBeVisible();
    }

    // The block lifted, with nothing granted yet: the switch can be pressed again.
    await permission('prompt');
    await expect(here).toBeEnabled();
    await expect(here).not.toBeChecked();
    await permission('granted');
    await expect.poll(told(first)).toEqual([true, false, true]);
  });

  test('keeps saying it is blocked when another tab turns it off', async ({ page, context, hub }) => {
    await (await browserPermission(page, hub.origin))('denied');
    const first = await tab(page, hub.origin);
    const second = await tab(await context.newPage(), hub.origin);
    const here = await open(first, true);
    await open(second);
    await expect(here).toBeDisabled();
    // Listens after the panel, so it has taken the change in once this hears it.
    await first.page.evaluate(() => {
      window.spy.heard = new Promise((done) => window.addEventListener('storage', done, { once: true }));
    });

    await second.page.evaluate(() => localStorage.clear());
    await first.page.evaluate(() => window.spy.heard);

    await expect(here).toBeDisabled();
    await expect(first.page.getByText('Has bloqueado la detección de actividad')).toBeVisible();
  });

  test('is turned off by another tab clearing the storage', async ({ page, context, hub }) => {
    await (await browserPermission(page, hub.origin))('granted');
    const first = await tab(page, hub.origin);
    const second = await tab(await context.newPage(), hub.origin);
    const here = await open(first, true);
    await open(second);
    await expect.poll(told(first)).toEqual([true]);

    await second.page.evaluate(() => localStorage.clear());

    await expect.poll(told(first)).toEqual([true, false]);
    await expect(here).not.toBeChecked();
  });
});
