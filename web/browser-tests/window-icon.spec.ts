// What the panel draws where a window has no mascot: the icon of a terminal for a window where no
// agent runs, and nothing for an agent that has no state yet.

import type { Locator, Page } from '@playwright/test';
import { expect, machine, space, test, win, type Fleet, type Panel } from './panel';

/** «server» and the one window of «logs» have only a shell; «agent» and «api» run Claude Code. */
function fleet(): Fleet {
  const linux = machine('linux-box', 100, [
    space('$1', 'api', 1, [win('@1', 1, 'api', { agent: 'claude', state: 'busy' })]),
    space('$2', 'shop', 2, [win('@2', 1, 'agent', { agent: 'claude', state: 'busy' }), win('@3', 2, 'server')]),
    space('$3', 'logs', 3, [win('@4', 1, 'logs', { command: 'tail' })]),
  ]);
  return { hosts: [linux], order: linux.sessions.map((s) => ['linux-box', s.name]) };
}

/** Puts `window` in the place of «server», window 2 of «shop». */
function swapServer(fleet: Fleet, window: ReturnType<typeof win>): Fleet {
  fleet.hosts[0]!.sessions[1]!.windows[1] = window;
  return fleet;
}

const terminal = (within: Locator) => within.getByRole('img', { name: 'Terminal', exact: true });
const mascot = (within: Locator) => within.getByRole('img', { name: /^Claude Code/ });
const box = async (el: Locator) => (await el.boundingBox())!;
const height = async (el: Locator) => (await box(el)).height;
/** The box of an icon, placed from the top of what holds it, to a tenth of a pixel: browsers add their own rounding. */
async function placed(icon: Locator, within: Locator) {
  const [own, outer] = await Promise.all([icon, within].map(box));
  return [own!.y - outer!.y, own!.width, own!.height].map((n) => Math.round(n * 10) / 10);
}

/** Where the three other places of a window are, each by the window's name. */
const header = (page: Page) => page.locator('.wv-name');
const tileHead = (page: Page, name: string) => page.locator('.tile-head').filter({ has: page.locator('.tile-name').getByText(name, { exact: true }) });
async function searchLine(panel: Panel, title: string): Promise<Locator> {
  await panel.page.getByRole('button', { name: 'Buscar', exact: true }).click();
  return panel.page.locator('.palette .menu-item').filter({ hasText: title });
}

for (const listView of ['detailed', 'compact'] as const)
  test(`draws a terminal in the box of the mascots, under the number, in the ${listView} list`, async ({ panel }) => {
    await panel.open(fleet(), { prefs: { listView } });
    const row = panel.row('server');
    const icon = terminal(row.locator('.win-icon'));
    const number = row.locator('.win-num');
    await expect(icon).toBeVisible();
    await expect(number).toHaveText('2.2');

    expect(await placed(icon, row)).toEqual(await placed(mascot(panel.row('agent')), panel.row('agent')));
    expect(await height(row)).toBe(await height(panel.row('agent')));
    const [own, drawing, badge] = await Promise.all([icon, icon.locator('svg'), number].map(box));
    // Smaller than the box, and in its middle.
    expect(drawing!.width).toBeLessThan(own!.width);
    expect(Math.abs(drawing!.x + drawing!.width / 2 - (own!.x + own!.width / 2))).toBeLessThan(1);
    expect(Math.abs(drawing!.y + drawing!.height / 2 - (own!.y + own!.height / 2))).toBeLessThan(1);
    // The number covers the box's top-left corner.
    expect(badge!.x).toBeLessThan(own!.x + own!.width / 2);
    expect(badge!.y).toBeLessThan(own!.y + own!.height / 2);
    expect(badge!.x + badge!.width).toBeGreaterThan(own!.x);
    // At least touching it: a whole number sits higher than a lone one, as it does over a mascot.
    expect(badge!.y + badge!.height).toBeGreaterThanOrEqual(own!.y);
    expect(await icon.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  });

test('draws a terminal on the row of a one-window space with a shell', async ({ panel }) => {
  await panel.open(fleet());
  const row = panel.row('logs');

  await expect(terminal(row.locator('.win-icon'))).toBeVisible();
  await expect(row.locator('.win-num')).toHaveText('3');
  expect(await height(row)).toBe(await height(panel.row('api')));
});

test('draws a terminal in the header of the open window, no taller than with a mascot', async ({ panel, page }) => {
  await panel.open(fleet(), { path: '#/h/linux-box/w/2' });
  await expect(mascot(header(page))).toBeVisible();
  const withMascot = await height(page.locator('.wv-head'));
  const mascotBox = await placed(mascot(header(page)), page.locator('.wv-head'));

  await panel.row('server').locator('.win').click();

  await expect(terminal(header(page))).toBeVisible();
  expect(await height(page.locator('.wv-head'))).toBe(withMascot);
  expect(await placed(terminal(header(page)), page.locator('.wv-head'))).toEqual(mascotBox);
});

test('draws a terminal on the line of the window search, no taller than with a mascot', async ({ panel }) => {
  await panel.open(fleet());
  const line = await searchLine(panel, 'shop › server');

  await expect(terminal(line)).toBeVisible();
  await expect(line).not.toContainText('▸');
  expect(await height(line)).toBe(await height(panel.page.locator('.palette .menu-item').filter({ hasText: 'shop › agent' })));
});

test('draws a terminal on the tile of the windows view, no taller than with a mascot', async ({ panel, page }) => {
  await panel.open(fleet(), { path: '#/grid' });

  const head = tileHead(page, 'server');
  const other = tileHead(page, 'agent');
  await expect(terminal(head)).toBeVisible();
  expect(await height(head)).toBe(await height(other));
  expect(await placed(terminal(head), head)).toEqual(await placed(mascot(other), other));
});

test('draws a terminal before an agent starts and after it ends, and its mascot meanwhile', async ({ panel }) => {
  const shop = fleet();
  await panel.open(shop);
  const icon = panel.row('server').locator('.win-icon');
  await expect(terminal(icon)).toBeVisible();

  panel.show(swapServer(shop, win('@3', 2, 'server', { agent: 'claude', state: 'idle' })));
  await expect(mascot(icon)).toBeVisible();
  await expect(terminal(icon)).toHaveCount(0);

  panel.show(swapServer(shop, win('@3', 2, 'server')));
  await expect(terminal(icon)).toBeVisible();
});

/** «server» runs Claude Code, whose session has not begun. */
const starting = () => swapServer(fleet(), win('@3', 2, 'server', { agent: 'claude' }));

test('shows no icon for an agent with no state yet, on its row, its header and its line of the search', async ({ panel, page }) => {
  await panel.open(starting(), { path: '#/h/linux-box/w/3' });
  const row = panel.row('server');
  await expect(row).toBeVisible();
  await expect(row.locator('.win-icon').getByRole('img')).toHaveCount(0);

  // The name starts where the header's line does: no room is kept for an icon.
  const name = header(page).getByText('server', { exact: true });
  await expect(name).toBeVisible();
  await expect(header(page).getByRole('img')).toHaveCount(0);
  expect((await box(name)).x).toBe((await box(header(page))).x);

  const line = await searchLine(panel, 'shop › server');
  await expect(line.locator('.menu-icon')).toHaveText('');
  await expect(line.getByRole('img')).toHaveCount(0);
});

test('shows no icon on the tile of an agent with no state yet', async ({ panel, page }) => {
  await panel.open(starting(), { path: '#/grid' });

  const head = tileHead(page, 'server');
  await expect(head).toBeVisible();
  await expect(head.getByRole('img')).toHaveCount(0);
  expect((await box(head.locator('.tile-name'))).x - (await box(head)).x).toBe(8);
});

test('draws the terminal, and no emoji, with the mascots turned off', async ({ panel }) => {
  await panel.open(fleet(), { prefs: { mascots: false } });
  await expect(panel.row('agent').locator('.win-icon')).toHaveText('🔨');

  const icon = panel.row('server').locator('.win-icon');
  await expect(terminal(icon)).toBeVisible();
  await expect(icon).toHaveText('');
});

test('draws no terminal for an ssh window, nor for a state whose agent nobody knows', async ({ panel }) => {
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [win('@1', 1, 'remote', { state: 'ssh', command: 'ssh' }), win('@2', 2, 'finished', { state: 'done' })]),
  ]);
  await panel.open({ hosts: [linux], order: [['linux-box', 'shop']] });

  const remote = panel.row('remote').locator('.win-icon');
  await expect(remote).toHaveText('📡');
  await expect(terminal(remote)).toHaveCount(0);
  const finished = panel.row('finished').locator('.win-icon');
  await expect(finished.getByRole('img', { name: 'Claude Code: terminado' })).toBeVisible();
  await expect(terminal(finished)).toHaveCount(0);
});
