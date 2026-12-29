// Folding a team of agents, and what a folded team and a folded space still show of their states.

import { card, expect, test, win } from './panel';
import { teamFleet } from './side-list-fleet';

test('folds a team from its line, which then says how many agents there are and their mascots', async ({ panel }) => {
  await panel.open(teamFleet());
  const line = panel.teamLine();
  await expect(line).toHaveAttribute('aria-expanded', 'true');

  await line.click();

  await expect(line).toHaveAttribute('aria-expanded', 'false');
  await expect(line.locator('.team-text')).toHaveText('3 agentes');
  await expect(line.locator('[role="img"]')).toHaveCount(3);
  await expect(line.getByRole('img', { name: /pregunta/i })).toHaveCount(1);
  await expect(panel.page.locator('.spaces .team-tree')).toHaveCount(0);
  await expect(panel.row('plan')).toBeVisible();
});

test('keeps a team folded on this device, also with a new agent in it', async ({ panel }) => {
  const fleet = teamFleet();
  await panel.open(fleet);
  await panel.teamLine().click();

  await panel.page.reload();

  await expect(panel.teamLine()).toHaveAttribute('aria-expanded', 'false');
  const linux = fleet.hosts[0]!;
  linux.sessions[0]!.windows.push(win('@5', 3, 'fixtures', { agent: 'claude', state: 'busy' }));
  fleet.tasks!.push(card('fixtures', linux, '@5', 'plan'));
  panel.show(fleet);

  await expect(panel.teamLine().locator('.team-text')).toHaveText('4 agentes');
  await expect(panel.teamLine()).toHaveAttribute('aria-expanded', 'false');
  await expect(panel.page.locator('.spaces .team-tree')).toHaveCount(0);
  await panel.teamLine().click();
  await expect(panel.row('fixtures')).toBeVisible();
});

test('drops the folds of cards that left the board when it writes them', async ({ panel }) => {
  await panel.open(teamFleet(), { prefs: { foldedTeams: ['gone'] } });

  await panel.teamLine().click();

  await expect.poll(() => panel.page.evaluate(() => JSON.parse(localStorage.getItem('tmux-web-bridge:prefs')!).foldedTeams)).toEqual(['plan']);
});

test('shows in the header of a folded space the mascots of its team, and that it holds the current window', async ({ panel }) => {
  await panel.open(teamFleet(), { path: '#/h/mac/w/1' });
  const card = panel.page.locator('.spaces > .session').first();
  await expect(card).not.toHaveClass(/holds-current/);

  await card.locator('.session-toggle').click();

  // «plan» works, «tests» has finished and «endpoints» asks: «review» works, like «plan».
  await expect(card.locator('.session-states [role="img"]')).toHaveCount(3);
  await expect(card.getByRole('img', { name: /pregunta/i })).toHaveCount(1);
  await expect(card.locator('.session-summary')).toContainText('2');
  await expect(card).toHaveClass(/holds-current/);
  await expect(panel.teamLine()).toHaveCount(0);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('gives the team line a target of 44 px', async ({ panel, browserName }) => {
    test.skip(browserName === 'firefox', 'Playwright emulates no touch screen in Firefox');
    await panel.open(teamFleet());

    expect((await panel.teamLine().boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});
