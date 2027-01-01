// The side list with teams of agents: the rows that hang from their orchestrator and what is left
// of their spaces.

import { card, expect, machine, space, test, win } from './panel';
import { teamFleet } from './side-list-fleet';

test('hangs each agent from its orchestrator, with its number, its machine if the row above is on another and its space if that is another, and leaves its space what does not hang', async ({ panel }) => {
  await panel.open(teamFleet());

  await expect
    .poll(() => panel.outline())
    .toEqual([
      '1 shop @linux-box',
      '  1.1 plan',
      '  [1 te espera, 1 ha terminado, 1 trabajando]',
      '    1.2 tests',
      '    2 endpoints @mac (api)',
      '      3.2 review @linux-box (docs)',
      '3 docs @linux-box',
      '  3.1 guide',
      '  [1 más con 1.1 plan]',
      '4 home @mac (web)',
    ]);
});

test('counts beside «Espacios» every space, also those whose windows all hang', async ({ panel, page }) => {
  await panel.open(teamFleet());

  await expect(page.getByRole('button', { name: /^Espacios/ })).toContainText('4');
  await expect(page.locator('.spaces > .session')).toHaveCount(3);
});

test('opens the window of a row that hangs, and marks it and its row as current', async ({ panel, page }) => {
  await panel.open(teamFleet());

  await page.getByRole('button', { name: /endpoints/ }).first().click();

  await expect(page).toHaveURL(/#\/h\/mac\/w\/1\b/);
  await expect(page.locator('.team-tree .win.current')).toContainText('endpoints');
  await expect(page.locator('.spaces .win.current')).toHaveCount(1);
});

test('says in a second line the space of a row that hangs, before its worktree', async ({ panel }) => {
  await panel.open(teamFleet());

  await expect(panel.row('endpoints').locator('.win-where')).toHaveText('api·payments-api');
  await expect(panel.row('guide').locator('.win-space')).toHaveCount(0);

});

test('has no second line for the space of a row that hangs in the compact list', async ({ panel }) => {
  await panel.open(teamFleet(), { prefs: { listView: 'compact' } });

  await expect(panel.page.locator('.tree.compact')).toHaveCount(1);
  await expect(panel.row('endpoints')).toBeVisible();
  await expect(panel.page.locator('.spaces .win-where')).toHaveCount(0);
});

test('has no badge in the compact list on a row in the space of the one above', async ({ panel }) => {
  await panel.open(teamFleet(), { prefs: { listView: 'compact' } });

  await expect(panel.row('endpoints').locator('.machine-badge')).toHaveText('mac');
  await expect(panel.row('tests').locator('.machine-badge')).toHaveCount(0);
});

test('starts the second line at the branch, with no «·», on a row in the space of the one above', async ({ panel }) => {
  const fleet = teamFleet();
  const tests = fleet.hosts[0]!.sessions[0]!.windows[1]!;
  tests.panes[0]!.git = { branch: 'fix-totals' };
  await panel.open(fleet);

  await expect(panel.row('tests').locator('.win-where')).toHaveText('fix-totals');
});

test('says the space and no machine of a row in another space of the same machine, under the orchestrator and under a row that hangs', async ({ panel }) => {
  const fleet = teamFleet();
  const [linux, mac] = fleet.hosts;
  // «plan», of «shop», opened «guide» too, of «docs», both on «linux-box»; «endpoints», of «api», which
  // hangs from «plan», opened «home», of «web», both on «mac».
  fleet.tasks!.push(card('guide', linux!, '@3', 'plan'), card('home', mac!, '@2', 'endpoints'));
  await panel.open(fleet);

  for (const [name, spaceName] of [
    ['guide', 'docs'],
    ['home', 'web'],
  ] as const) {
    await expect(panel.row(name).locator('.win-space'), name).toHaveText(spaceName);
    await expect(panel.row(name).locator('.machine-badge'), name).toHaveCount(0);
  }
});

test('tells on hover the space and the machine of a row that says neither', async ({ panel, page }) => {
  await panel.open(teamFleet());

  await panel.row('tests').hover();

  const tip = page.getByRole('tooltip');
  await expect(tip.locator('.tip-space')).toHaveText('shop');
  await expect(tip.locator('.tip-meta')).toContainText('linux-box');
});

test('shows no machine badge with a single machine, and the space only of a row in another than the one above', async ({ panel }) => {
  const { hosts, tasks, order } = teamFleet();
  const [linux] = hosts;
  await panel.open({ hosts: [linux!], tasks, order: order.filter(([host]) => host === 'linux-box') });

  // With no «endpoints», on the other machine, «review» hangs from «plan», which opened it.
  await expect
    .poll(() => panel.outline())
    .toEqual(['1 shop', '  1.1 plan', '  [1 ha terminado, 1 trabajando]', '    1.2 tests', '    2.2 review (docs)', '2 docs', '  2.1 guide', '  [1 más con 1.1 plan]']);
});

test('brings the card of a space back to its place once a window of it stops hanging', async ({ panel }) => {
  const fleet = teamFleet();
  await panel.open(fleet);
  await expect(panel.row('endpoints')).toBeVisible();

  const mac = fleet.hosts[1]!;
  mac.sessions[0]!.windows.push(win('@5', 2, 'logs'));
  panel.show(fleet);

  await expect
    .poll(async () => (await panel.outline()).filter((line) => !line.startsWith(' ')))
    .toEqual(['1 shop @linux-box', '2 api @mac', '3 docs @linux-box', '4 home @mac (web)']);
  await expect.poll(() => panel.outline()).toContain('  2.2 logs');
});

test('keeps «12.10» in the corner of its row, without moving the name', async ({ panel }) => {
  const fillers = Array.from({ length: 11 }, (_, i) => space(`$${i + 2}`, `filler-${i + 1}`, i + 1, [win(`@${i + 10}`, 1, `filler-${i + 1}`)]));
  const linux = machine('linux-box', 100, [...fillers, space('$1', 'shop', 12, [win('@1', 1, 'first', { agent: 'claude', state: 'question' }), win('@2', 10, 'tenth', { agent: 'claude', state: 'question' })])]);
  await panel.open({ hosts: [linux], order: linux.sessions.map((s) => ['linux-box', s.name]) });

  const badge = panel.row('tenth').locator('.win-num');
  await expect(badge).toHaveText('12.10');
  const [number, name, other, row] = await Promise.all([badge, panel.row('tenth').locator('.win-name'), panel.row('first').locator('.win-name'), panel.row('tenth')].map(async (el) => (await el.boundingBox())!));
  expect(name!.x).toBe(other!.x);
  expect(number!.x).toBeGreaterThan(row!.x);
  expect(number!.x + number!.width).toBeLessThan(name!.x);
  expect(await badge.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

for (const listView of ['detailed', 'compact'] as const)
  test(`keeps «12.10» off the bubble of every mascot and off the bar of the open window, in the ${listView} list`, async ({ panel, page }) => {
    // Still, so that the bubble is measured at rest.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const agents = ['claude', 'agy', 'copilot'] as const;
    const fillers = Array.from({ length: 11 }, (_, i) => space(`$${i + 2}`, `filler-${i + 1}`, i + 1, [win(`@${i + 20}`, 1, `filler-${i + 1}`)]));
    const windows = agents.map((agent, i) => win(`@${i + 1}`, 10 + i, agent, { agent, state: 'attention' }));
    const linux = machine('linux-box', 100, [...fillers, space('$1', 'shop', 12, windows)]);
    await panel.open({ hosts: [linux], order: linux.sessions.map((s) => ['linux-box', s.name]) }, { prefs: { listView } });

    for (const [i, agent] of agents.entries()) {
      const row = panel.row(agent);
      const label = row.locator('.win-num');
      await expect(label).toHaveText(`12.${10 + i}`);
      const [number, bubble, button] = await Promise.all([label, row.locator('.mascot-bubble'), row.locator('.win')].map(async (el) => (await el.boundingBox())!));
      const [over, beside] = [bubble!.y - number!.y - number!.height, bubble!.x - number!.x - number!.width];
      // Half a pixel is less than the bubble's own outline.
      expect(Math.max(over, beside), agent).toBeGreaterThan(-0.5);
      // The bar of the open window takes the first 3px of its row.
      expect(number!.x - button!.x, agent).toBeGreaterThanOrEqual(3);
      expect(number!.y, agent).toBeGreaterThan(button!.y);
    }
  });

test('keeps the list without teams as it was, but for the whole number of each window', async ({ panel }) => {
  await panel.open({ ...teamFleet(), tasks: [] });

  await expect
    .poll(() => panel.outline())
    .toEqual(['1 shop @linux-box', '  1.1 plan', '  1.2 tests', '2 endpoints @mac (api)', '3 docs @linux-box', '  3.1 guide', '  3.2 review', '4 home @mac (web)']);
});
