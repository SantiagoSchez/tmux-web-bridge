// The shortcut of a space (Ctrl+Shift+N): its first agent from outside, then round its windows.

import type { Page } from '@playwright/test';
import { expect, machine, Panel, space, test, win, type Fleet } from './panel';
import { teamFleet } from './side-list-fleet';

/**
 * On «linux-box»: 1 «shop»; 2 «api», whose «shell» (no agent, the active one) is followed by «plan»
 * and «tests», each with an agent; 3 «docs», with no agent and «logs» active; and 4 «web», one
 * window of two panes. On «mac», 5 «ios», whose window has the same tmux id as «plan».
 */
function fleet(): Fleet {
  const web = win('@7', 1, 'web');
  web.panes.push({ ...web.panes[0]!, id: '%8', index: 1, active: false, left: 101 });
  web.panes[0]!.width = 100;
  const docs = [win('@5', 1, 'guide'), win('@6', 2, 'logs')];
  activate(docs, 'logs');
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [win('@1', 1, 'shop')]),
    space('$2', 'api', 2, [win('@2', 1, 'shell'), win('@3', 2, 'plan', { agent: 'claude', state: 'busy' }), win('@4', 3, 'tests', { agent: 'claude', state: 'done' })]),
    space('$3', 'docs', 3, docs),
    space('$4', 'web', 4, [web]),
  ]);
  const mac = machine('mac', 200, [space('$1', 'ios', 1, [win('@3', 1, 'ios')])]);
  return {
    hosts: [linux, mac],
    order: [
      ['linux-box', 'shop'],
      ['linux-box', 'api'],
      ['linux-box', 'docs'],
      ['linux-box', 'web'],
      ['mac', 'ios'],
    ],
  };
}

/** 1 «shop» and 3 «api» on «linux-box», and 2 «my-app» on «mac». */
function acrossMachines(): Fleet {
  const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [win('@1', 1, 'shop')]), space('$2', 'api', 2, [win('@2', 1, 'api')])]);
  const mac = machine('mac', 200, [space('$1', 'my-app', 1, [win('@3', 1, 'my-app')])]);
  return {
    hosts: [linux, mac],
    order: [
      ['linux-box', 'shop'],
      ['mac', 'my-app'],
      ['linux-box', 'api'],
    ],
  };
}

/** Makes `name` the active window of its space, as tmux does when it is opened. */
function activate(windows: Fleet['hosts'][number]['sessions'][number]['windows'], name: string): void {
  for (const w of windows) w.active = w.name === name;
}

/** What the panel types into its terminals, which the test plays. Call before the panel loads. */
async function terminals(page: Page): Promise<{ typed: () => string; opened: () => number }> {
  let typed = '';
  let opened = 0;
  await page.routeWebSocket(/\/ws\/term/, (socket) => {
    opened++;
    socket.onMessage((data) => {
      const msg = JSON.parse(String(data)) as { t: string; d?: string };
      if (msg.t === 'i') typed += msg.d;
    });
  });
  return { typed: () => typed, opened: () => opened };
}

const at = (window: number, host = 'linux-box') => new RegExp(`#/h/${host}/w/${window}(/|$)`);
const keyboard = (page: Page) => page.locator('.xterm-helper-textarea');

/** Loads the panel with `window` open. */
async function openAt(panel: Panel, window: number, host = 'linux-box'): Promise<void> {
  await panel.open(fleet(), { path: `#/h/${host}/w/${window}` });
  await expect(panel.row('tests')).toBeVisible();
}

test('opens an agent of the space that hangs from another space', async ({ panel, page }) => {
  await panel.open(teamFleet(), { path: '#/h/linux-box/w/1' });
  await expect(panel.row('review')).toBeVisible();

  await page.keyboard.press('Control+Shift+Digit3');

  await expect(page).toHaveURL(at(4));
});

test('opens the active window of a space with no agent', async ({ panel, page }) => {
  await openAt(panel, 1);

  await page.keyboard.press('Control+Shift+Digit3');

  await expect(page).toHaveURL(at(6));
});

test('opens the first agent of the space, then goes round its windows', async ({ panel, page }) => {
  await openAt(panel, 1);

  for (const window of [3, 4, 2, 3]) {
    await page.keyboard.press('Control+Shift+Digit2');
    await expect(page).toHaveURL(at(window));
  }
});

test('starts at the first agent from a window of another machine with the same id as one of the space', async ({ panel, page }) => {
  await openAt(panel, 3, 'mac');

  await page.keyboard.press('Control+Shift+Digit2');

  await expect(page).toHaveURL(at(3));
});

test('opens a space of another machine by its number in the list', async ({ panel, page }) => {
  await panel.open(acrossMachines(), { path: '#/h/linux-box/w/1' });
  await expect(panel.row('my-app')).toBeVisible();

  await page.keyboard.press('Control+Shift+Digit2');

  await expect(page).toHaveURL(at(3, 'mac'));
});

test('opens nothing for the number of a space out of reach, and the next number opens its own space', async ({ panel, page }) => {
  const shown = acrossMachines();
  const [linux, mac] = shown.hosts;
  await panel.open({ ...shown, hosts: [linux!, { ...mac!, status: 'error', sessions: [] }] }, { path: '#/h/linux-box/w/1' });
  await expect(panel.row('api')).toBeVisible();

  await page.keyboard.press('Control+Shift+Digit2');
  // Read at once: the panel has moved by the time the key press returns, if it is to move.
  expect(await page.evaluate(() => location.hash)).toBe('#/h/linux-box/w/1');
  await page.keyboard.press('Control+Shift+Digit3');

  await expect(page).toHaveURL(at(2));
});

test('goes on from a window of the space opened with a click', async ({ panel, page }) => {
  const shown = fleet();
  await panel.open(shown, { path: '#/h/linux-box/w/1' });
  await panel.row('tests').click();
  await expect(page).toHaveURL(at(4));
  activate(shown.hosts[0]!.sessions[1]!.windows, 'tests');
  panel.show(shown);

  await page.keyboard.press('Control+Shift+Digit2');

  await expect(page).toHaveURL(at(2));
});

test('keeps the only window of a space at its pane, and gives its terminal the keyboard', async ({ panel, page }) => {
  const terminal = await terminals(page);
  await panel.open(fleet(), { path: '#/h/linux-box/w/7/p/8' });
  await expect(keyboard(page)).toBeFocused();
  const button = page.getByRole('button', { name: /^Espacios/ });
  await button.focus();
  await expect(button).toBeFocused();

  await page.keyboard.press('Control+Shift+Digit4');
  await expect(keyboard(page)).toBeFocused();
  await page.keyboard.press('x');

  await expect.poll(terminal.typed).toBe('x');
  await expect(page).toHaveURL(/#\/h\/linux-box\/w\/7\/p\/8$/);
});

test('counts keys held down as one press, and types nothing', async ({ panel, page }) => {
  const terminal = await terminals(page);
  await openAt(panel, 1);
  await expect(keyboard(page)).toBeFocused();

  await page.keyboard.down('Control');
  await page.keyboard.down('Shift');
  await page.keyboard.down('Digit2');
  await expect(page).toHaveURL(at(3));
  // The terminal of the space opened has the keyboard by the time the keys repeat.
  await expect.poll(terminal.opened).toBe(2);
  await expect(keyboard(page)).toBeFocused();
  // Down again with no release: each one is a repeat. Two of them would end at another window.
  await page.keyboard.down('Digit2');
  await page.keyboard.down('Digit2');
  await page.keyboard.up('Digit2');
  await page.keyboard.up('Shift');
  await page.keyboard.up('Control');
  await page.keyboard.press('x');

  await expect.poll(terminal.typed).toBe('x');
  await expect(page).toHaveURL(at(3));
});

test('says in the settings that repeating the shortcut of a space goes round its windows, with no way to change it', async ({ panel, page }) => {
  await panel.open(fleet());
  await page.getByRole('button', { name: /^Más/ }).click();
  await page.locator('.menu .menu-item', { hasText: 'Ajustes' }).click();
  await page.getByRole('tab', { name: 'Atajos' }).click();

  const row = page.locator('.shortcut-fixed li', { hasText: 'Ir al espacio N' });

  await expect(row).toContainText('Ir al espacio N; al repetirlo, recorre sus ventanas');
  await expect(row.locator('kbd')).toHaveText(/^(Ctrl\+Shift\+|⌃⇧)1…9$/);
  await expect(row.getByRole('button')).toHaveCount(0);
});
