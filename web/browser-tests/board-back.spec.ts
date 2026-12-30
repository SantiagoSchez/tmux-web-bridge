// Going back from the «Agentes» board: on a phone the back button lands on the list of spaces,
// wherever the board was opened from; on a computer, and with the board's shortcut, where it was.

import type { Page } from '@playwright/test';
import { card, expect, machine, Panel, space, test, win, type Fleet } from './panel';

/** A second pane in the window, running vim: its tab shows the window in place of the page it is on. */
function split(window: ReturnType<typeof win>, id: string): ReturnType<typeof win> {
  window.panes.push({ ...window.panes[0]!, id, index: 1, active: false, command: 'vim', left: 101 });
  return window;
}

/** «shop» and «blog», each a window of two panes; the agent of «blog» has its task on the board. */
function fleet(): Fleet {
  const shop = split(win('@1', 1, 'shop'), '%8');
  const blog = split(win('@2', 1, 'blog', { agent: 'claude', state: 'busy' }), '%9');
  const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [shop]), space('$2', 'blog', 2, [blog])]);
  return {
    hosts: [linux],
    order: [
      ['linux-box', 'shop'],
      ['linux-box', 'blog'],
    ],
    tasks: [card('blog', linux, '@2')],
  };
}

const SHOP = /#\/h\/linux-box\/w\/1$/;
const BLOG = /#\/h\/linux-box\/w\/2\/p\/\d+$/;
const BOARD = /#\/tasks$/;
// The page the panel loaded at has no hash when nothing has replaced it.
const LIST = /index\.html(#\/)?$/;
/** A page visited before the app: going back that far has left it. Firefox keeps none for `about:blank`. */
const LEFT = 'data:text/html,before';

const board = (page: Page) => page.locator('.tb');
const detail = (page: Page) => page.getByRole('dialog', { name: 'blog' });

/** Waits for the board; the URL changes before it is drawn. */
async function onBoard(page: Page): Promise<void> {
  await expect(page).toHaveURL(BOARD);
  await expect(board(page)).toBeVisible();
}

/** Waits for the list of spaces as the whole screen. */
async function onList(page: Page): Promise<void> {
  await expect(page).toHaveURL(LIST);
  await expect(page.locator('.layout > .tree .spaces')).toBeVisible();
  await expect(board(page)).toHaveCount(0);
}

/** A swipe in from the left edge of the screen, which opens the drawer of the list. */
async function openDrawer(page: Page): Promise<void> {
  // The drawer closes itself a frame after its window or pane changes: not before the swipe.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50))));
  // Events of our own: Playwright's touch screen only taps.
  await page.evaluate(() => {
    for (const [type, x] of [['touchstart', 5], ['touchmove', 100], ['touchmove', 300], ['touchend', 300]] as const) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : [{ clientX: x, clientY: 200 }] });
      document.body.dispatchEvent(event);
    }
  });
  await expect(page.locator('.drawer-list')).toHaveClass(/open/);
}

/** Opens the board over the window on screen, as a phone does: from the list's drawer. */
async function openBoardFromDrawer(page: Page): Promise<void> {
  await openDrawer(page);
  await page.locator('.drawer-list').getByRole('button', { name: 'Agentes' }).click();
  await onBoard(page);
}

/** Loads the panel on the list, after another page. */
async function openPanel(panel: Panel, page: Page): Promise<void> {
  await page.goto(LEFT);
  await panel.open(fleet());
}

/** Loads the panel on the list and opens «shop» from it. */
async function openShopFromList(panel: Panel, page: Page): Promise<void> {
  await openPanel(panel, page);
  await panel.row('shop').click();
  await expect(page).toHaveURL(SHOP);
}

/** Whether a window is drawn from now on, however briefly. */
async function watchWindows(page: Page): Promise<() => Promise<boolean>> {
  const seen = await page.evaluateHandle(() => {
    const seen = { window: false };
    new MutationObserver((changes) => {
      for (const node of changes.flatMap((c) => [...c.addedNodes])) {
        if (node instanceof Element && (node.matches('.wv') || node.querySelector('.wv'))) seen.window = true;
      }
    }).observe(document.body, { childList: true, subtree: true });
    return seen;
  });
  return () => seen.evaluate((s) => s.window);
}

/** The detail of the task of «blog», from its column: a phone shows one column at a time. */
async function openDetail(page: Page): Promise<void> {
  await page.getByRole('tab', { name: /^Trabajando/ }).click();
  await page.locator('.tb-card-hit').click();
  await expect(detail(page)).toBeVisible();
}

async function openBlogFromTask(page: Page): Promise<void> {
  await openDetail(page);
  await detail(page).getByRole('button', { name: 'Ver ventana' }).click();
  await expect(page).toHaveURL(BLOG);
  await expect(page.locator('.wv')).toBeVisible();
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('shows the list, and never the window under the board, and leaves the app on the next press', async ({ panel, page }) => {
    await openShopFromList(panel, page);
    await openBoardFromDrawer(page);
    const windowDrawn = await watchWindows(page);

    await page.goBack();

    await onList(page);
    expect(await windowDrawn()).toBe(false);
    await page.goBack();
    await expect(page).toHaveURL(LEFT);
  });

  test('puts the list in the place of a window the app was opened on', async ({ panel, page }) => {
    await openPanel(panel, page);
    // The page the app is opened at, with no list under it.
    await page.evaluate(() => history.replaceState(null, '', '#/h/linux-box/w/1'));
    await page.reload();
    await expect(page.locator('.wv')).toBeVisible();
    await openBoardFromDrawer(page);
    const windowDrawn = await watchWindows(page);

    await page.goBack();

    await onList(page);
    expect(await windowDrawn()).toBe(false);
    await page.goBack();
    await expect(page).toHaveURL(LEFT);
  });

  test('knows the list is under a window that took the place of another', async ({ panel, page }) => {
    await openShopFromList(panel, page);
    await page.getByRole('tab', { name: /vim/ }).click();
    await expect(page).toHaveURL(/#\/h\/linux-box\/w\/1\/p\/8$/);
    await openBoardFromDrawer(page);

    await page.goBack();

    await onList(page);
    await page.goBack();
    await expect(page).toHaveURL(LEFT);
  });

  test('leaves no press that does nothing when a layer of the drawer was closed by hand before', async ({ panel, page }) => {
    await openShopFromList(panel, page);
    await openDrawer(page);
    await page.locator('.drawer-list').getByRole('button', { name: /^Más/ }).click();
    await expect(page.locator('.menu')).toBeVisible();
    // A tap outside the sheet of the menu.
    await page.locator('.sheet-backdrop').click({ position: { x: 10, y: 10 } });
    await expect(page.locator('.menu')).toHaveCount(0);
    await page.locator('.drawer-list').getByRole('button', { name: 'Agentes' }).click();
    await onBoard(page);
    const windowDrawn = await watchWindows(page);

    await page.goBack();

    await onList(page);
    expect(await windowDrawn()).toBe(false);
    await page.goBack();
    await expect(page).toHaveURL(LEFT);
  });

  test('closes a layer over the board first, and then shows the list', async ({ panel, page }) => {
    await openShopFromList(panel, page);
    await openBoardFromDrawer(page);
    await openDetail(page);

    await page.goBack();

    await expect(detail(page)).toHaveCount(0);
    await onBoard(page);
    await page.goBack();
    await onList(page);
  });

  test('shows the list after a layer over the board was closed by hand', async ({ panel, page }) => {
    await openShopFromList(panel, page);
    await openBoardFromDrawer(page);
    await openDetail(page);
    await detail(page).getByRole('button', { name: 'Cerrar el detalle' }).click();
    await expect(detail(page)).toHaveCount(0);

    await page.goBack();

    await onList(page);
  });

  test('shows the list when the board was opened from it', async ({ panel, page }) => {
    await openPanel(panel, page);
    await page.getByRole('button', { name: 'Agentes' }).click();
    await onBoard(page);

    await page.goBack();

    await onList(page);
    await page.goBack();
    await expect(page).toHaveURL(LEFT);
  });

  test('goes back from a window opened from the board to the board, and then to the list', async ({ panel, page }) => {
    await openShopFromList(panel, page);
    await openBoardFromDrawer(page);
    await openBlogFromTask(page);

    await page.goBack();
    await onBoard(page);
    await page.goBack();

    await onList(page);
  });

  test('goes forward from the board to the window that was opened from it', async ({ panel, page }) => {
    await openShopFromList(panel, page);
    await openBoardFromDrawer(page);
    await openBlogFromTask(page);
    // Another pane of the window takes the place of its page.
    await page.getByRole('tab', { name: /vim/ }).click();
    await expect(page).toHaveURL(/#\/h\/linux-box\/w\/2\/p\/9$/);
    await page.goBack();
    await onBoard(page);

    await page.goForward();

    await expect(page).toHaveURL(BLOG);
    await expect(page.locator('.wv')).toBeVisible();
  });

  test('returns to the window with the shortcut of the board', async ({ panel, page }) => {
    await openShopFromList(panel, page);
    await openBoardFromDrawer(page);

    const mac = await page.evaluate(() => /Mac/.test(navigator.platform));
    await page.keyboard.press(mac ? 'Control+Alt+t' : 'Control+Shift+L');

    await expect(page).toHaveURL(SHOP);
    await expect(page.locator('.wv')).toBeVisible();
  });
});

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  // The router hears a link of the page as it hears going back.
  test('follows the link of a window that is gone to the list', async ({ panel, page }) => {
    await panel.open(fleet(), { path: '#/h/linux-box/w/99' });

    await page.getByRole('link', { name: 'Volver a la lista' }).click();

    await expect(page.getByText('Elige una ventana a la izquierda.')).toBeVisible();
  });

  test('goes back from the board to the window it was opened over', async ({ panel, page }) => {
    await openShopFromList(panel, page);
    await page.locator('.sidebar').getByRole('button', { name: 'Agentes' }).click();
    await onBoard(page);
    const windowDrawn = await watchWindows(page);

    await page.goBack();

    await expect(page).toHaveURL(SHOP);
    await expect(page.locator('.wv')).toBeVisible();
    // The watch that says on a phone that no window was drawn does see one.
    expect(await windowDrawn()).toBe(true);
  });
});
