// The colours the mascots wear, those of the palette of their space by its name, whatever machine it is
// on, and «Colores de las mascotas», the dialog that chooses it.

import type { Locator, Page } from '@playwright/test';
import { MASCOT_PALETTES } from '../../shared/mascot-palettes';
import { openBoard } from './board-fleet';
import { card, expect, machine, space, test, win, type Fleet, type Panel } from './panel';

/** «shop» on two machines, and a team across them: «plan», of «shop», opened «writer» in «blog», which opened «tests» in the «shop» of the other machine. */
function shops(): Fleet {
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [win('@1', 1, 'plan', { agent: 'claude', state: 'busy' })]),
    space('$2', 'blog', 2, [win('@2', 1, 'writer', { agent: 'claude', state: 'busy' })]),
  ]);
  const mac = machine('mac', 200, [space('$1', 'shop', 1, [win('@1', 1, 'tests', { agent: 'claude', state: 'busy' })])]);
  return {
    hosts: [linux, mac],
    order: [
      ['linux-box', 'shop'],
      ['linux-box', 'blog'],
      ['mac', 'shop'],
    ],
    tasks: [card('plan', linux, '@1'), card('writer', linux, '@2', 'plan'), card('tests', mac, '@1', 'writer')],
    settings: { commands: {}, folders: {}, spacePalettes: { shop: 7, blog: 3 } },
  };
}

/** A hex colour as the browser says what it painted. */
const painted = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

const BODIES = MASCOT_PALETTES.map((p) => painted(p.claude.body));

/** The palettes whose body colour any cell of the mascot of Claude Code in `within` is painted with. */
const worn = (within: Locator) =>
  within.getByRole('img', { name: /^Claude Code/ }).evaluate((mascot, bodies) => {
    const fills = new Set([...mascot.querySelectorAll('rect')].map((cell) => getComputedStyle(cell).fill));
    return bodies.flatMap((body, i) => (fills.has(body) ? [i + 1] : []));
  }, BODIES);

/** What the mascot of each of `those` wears. */
const wornBy = async (those: Record<string, Locator>) =>
  Object.fromEntries(await Promise.all(Object.entries(those).map(async ([name, within]) => [name, await worn(within)] as const)));

test('draws the mascots of a space in its palette on every machine of the list', async ({ panel }) => {
  await panel.open(shops());

  await expect
    .poll(() => wornBy({ plan: panel.row('plan'), tests: panel.row('tests'), writer: panel.row('writer') }))
    .toEqual({ plan: [7], tests: [7], writer: [3] });
});

test('draws each agent of a team on the board in the palette of its own space, on whatever machine', async ({ panel, page }) => {
  await openBoard(panel, page, shops());
  const plan = page.locator('.tb-card[data-task="plan"]');
  const row = (id: string) => plan.locator(`.tb-team-row[data-task="${id}"]`);

  await expect
    .poll(() => wornBy({ plan: plan.locator('.tb-card-top'), tests: row('tests'), writer: row('writer') }))
    .toEqual({ plan: [7], tests: [7], writer: [3] });
});

/** «Colores de las mascotas», opened from the menu of the row named `name`. */
async function colours(panel: Panel, page: Page, name: string): Promise<Locator> {
  await panel.row(name).hover();
  await panel.row(name).getByRole('button', { name: /^Acciones/ }).click();
  await page.getByRole('button', { name: /Colores de las mascotas$/ }).click();
  return page.getByRole('dialog', { name: 'Colores de las mascotas' });
}

test('says under its title that a palette is for every machine, and sends the name of the space and the palette alone', async ({ panel, page }) => {
  await panel.open(shops());
  const dialog = await colours(panel, page, 'tests');

  await expect(dialog.getByText('shop · en todas las máquinas', { exact: true })).toBeVisible();

  await dialog.getByRole('button', { name: 'Paleta 5: Lavanda' }).click();

  await expect(dialog).toHaveCount(0);
  expect(panel.messages('spacePalette')).toStrictEqual([{ t: 'spacePalette', session: 'shop', palette: 5 }]);
});

test('names the space alone under its title with one machine', async ({ panel, page }) => {
  const { hosts, order } = shops();
  await panel.open({ hosts: hosts.slice(0, 1), order: order.filter(([host]) => host === 'linux-box') });

  const dialog = await colours(panel, page, 'plan');

  await expect(dialog.getByText('shop', { exact: true })).toBeVisible();
});
