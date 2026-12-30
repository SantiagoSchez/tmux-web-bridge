// The teams of the «Agentes» board (specs agent-families and task-board): an orchestrator's card holds
// the agents it opened as rows, and one that waits for the owner leaves for a card of its own.

import type { Locator, Page } from '@playwright/test';
import { crowd, LONG, openBoard, teamBoard } from './board-fleet';
import { expect, test, type Panel } from './panel';

const card = (page: Page, id: string) => page.locator(`.tb-card[data-task="${id}"]`);
const column = (page: Page, id: string) => page.locator(`#tb-panel-${id}`);
const team = (page: Page, id: string) => card(page, id).locator('.tb-team');
const row = (within: Locator | Page, id: string) => within.locator(`.tb-team-row[data-task="${id}"]`);

/** The lines of a team as read, indented as they hang: a row as «name · state», a gap in brackets. */
const lines = (of: Locator) =>
  of.evaluate((el) =>
    [...el.querySelectorAll('.tb-team-row, .tb-team-gap')].map((line) => {
      let depth = -1;
      for (let up = line.parentElement; up && up !== el; up = up.parentElement) if (up.matches('.tb-team-tree')) depth++;
      const text = (selector: string) => line.querySelector(selector)!.textContent!.trim();
      const read = line.matches('.tb-team-gap') ? `(${text('.tb-team-name')} ${text('.tb-team-state')})` : `${text('.tb-team-name')} · ${text('.tb-team-state b')}`;
      return '  '.repeat(Math.max(0, depth)) + read;
    }),
  );

test.describe('the ways between a team, its cards and their details', () => {
  const chip = (page: Page, id: string) => card(page, id).getByRole('button', { name: 'Del equipo de plan' });
  const gap = (page: Page, id: string) => team(page, 'plan').locator(`.tb-team-gap[data-gap="${id}"]`);

  /** Shown to the owner who asked for it: in view, with the focus and a mark that then goes. */
  async function shown(element: Locator, focused = element) {
    await expect(element).toHaveAttribute('data-found', '');
    await expect(element).toBeInViewport();
    await expect(focused).toBeFocused();
    await expect(element).not.toHaveAttribute('data-found');
  }

  /** The gap of «endpoints» is at the bottom of its team, and its card under all those that ask. */
  async function crowded(panel: Panel, page: Page, size: { width: number; height: number }) {
    await page.setViewportSize(size);
    await openBoard(panel, page, crowd(teamBoard({ lint: 'attention', docs: 'busy' }), 6));
  }

  test('opens the detail of the agent whose row is pressed, not that of the card', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard());
    await row(page, 'tests').click();

    const detail = page.locator('.tb-detail');
    await expect(detail).toHaveAccessibleName('tests');
    await expect(detail.locator('.tb-parent')).toHaveText('Abierto por plan');
    await expect(row(page, 'tests')).toHaveAttribute('aria-current', 'true');
    await expect(card(page, 'plan').locator('.tb-card-hit')).not.toHaveAttribute('aria-current');
  });

  test('gives the focus back to the row when its detail closes', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard());
    await row(page, 'tests').focus();
    await page.keyboard.press('Enter');
    // The detail takes the focus once it also hears Escape.
    await expect(page.getByRole('button', { name: 'Cerrar el detalle' })).toBeFocused();
    await page.keyboard.press('Escape');

    await expect(row(page, 'tests')).toBeFocused();
  });

  test('takes the owner from a gap to the card of its agent, and from «Del equipo de» to the gap', async ({ panel, page }) => {
    await crowded(panel, page, { width: 1280, height: 420 });
    const asks = card(page, 'lint');
    await gap(page, 'lint').scrollIntoViewIfNeeded();
    await expect(asks).not.toBeInViewport();

    await gap(page, 'lint').click();
    await shown(asks, asks.locator('.tb-card-hit'));

    await column(page, 'resting').locator('.tb-column-scroll').evaluate((el) => (el.scrollTop = 0));
    await expect(gap(page, 'lint')).not.toBeInViewport();
    await chip(page, 'lint').click();
    await shown(gap(page, 'lint'));
    await expect(page.locator('.tb-detail')).toHaveCount(0);
    await expect(page.locator('.tb-unfilter')).toHaveCount(0);
  });

  test('goes to the tab of what it shows on a phone', async ({ panel, page }) => {
    await crowded(panel, page, { width: 390, height: 600 });
    const tab = (name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) });
    await tab('En reposo').click();
    await gap(page, 'lint').scrollIntoViewIfNeeded();

    await gap(page, 'lint').click();
    await expect(tab('Te esperan')).toHaveAttribute('aria-selected', 'true');
    await shown(card(page, 'lint'), card(page, 'lint').locator('.tb-card-hit'));

    await chip(page, 'lint').click();
    await expect(tab('En reposo')).toHaveAttribute('aria-selected', 'true');
    await shown(gap(page, 'lint'));
  });

  test('goes there with no animation when the device asks for reduced motion', async ({ panel, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await crowded(panel, page, { width: 1280, height: 420 });
    await gap(page, 'lint').scrollIntoViewIfNeeded();

    // Two frames after the press: a smooth scroll of this length would still be on its way.
    const there = await gap(page, 'lint').evaluate(async (el: HTMLElement) => {
      el.click();
      await new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn)));
      const found = document.querySelector('.tb-card[data-task="lint"]')!;
      const view = found.closest('.tb-column-scroll')!.getBoundingClientRect();
      const box = found.getBoundingClientRect();
      return { inView: box.top >= view.top - 1 && box.top < view.bottom, animation: getComputedStyle(found).animationName, marked: found.hasAttribute('data-found') };
    });
    expect(there).toEqual({ inView: true, animation: 'none', marked: true });
  });
});

test.describe('what a team shows, and what the board keeps of it', () => {
  const fold = (page: Page) => team(page, 'plan').locator('.tb-team-fold');
  const names = (page: Page) => team(page, 'plan').locator('.tb-team-name');
  const old = (page: Page) => team(page, 'plan').locator('.tb-team-old');

  test('folds to its count, the mascots of those inside and its gaps, and stays so after a reload', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ lint: 'attention' }));
    await expect(fold(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(team(page, 'plan').locator('.tb-team-mini')).toHaveCount(0);

    await fold(page).click();
    await expect(fold(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(fold(page)).toContainText('4 agentes: 1 te espera, 3 trabajando');
    await expect(row(page, 'tests')).toHaveCount(0);
    await expect(team(page, 'plan').locator('.tb-team-mini').locator('.mascot')).toHaveCount(3);
    await expect(team(page, 'plan').locator('.tb-team-gap[data-gap="lint"]')).toBeVisible();
    await expect(page.locator('.tb-detail')).toHaveCount(0);
    // The side list folds its own teams.
    await page.evaluate(() => (location.hash = ''));
    await expect(panel.teamLine()).toHaveAttribute('aria-expanded', 'true');
    await page.evaluate(() => (location.hash = '#/tasks'));
    await expect(fold(page)).toHaveAttribute('aria-expanded', 'false');

    await page.reload();
    await expect(fold(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(row(page, 'tests')).toHaveCount(0);
    await fold(page).click();
    await expect(row(page, 'tests')).toBeVisible();
  });

  test('keeps those done behind «Ver 2 hechos», and counts them all the while', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ docs: 'done', lint: 'done' }));
    await expect(team(page, 'plan').locator('.tb-team-sum')).toHaveText('5 agentes: 3 trabajando, 2 hechos');
    await expect(names(page)).toHaveText(['tests', LONG, 'review']);
    await expect(column(page, 'done').locator('.tb-empty')).toHaveText('2 agentes hechos, en sus equipos.');

    await expect(old(page)).toHaveText('Ver 2 hechos');
    await old(page).click();
    await expect(names(page)).toHaveText(['tests', LONG, 'review', 'docs', 'lint']);
    await expect(row(page, 'docs').locator('.tb-team-state b')).toHaveText('Hecha');
    await expect(old(page)).toHaveText('Ocultar los hechos');
    await old(page).click();
    await expect(names(page)).toHaveText(['tests', LONG, 'review']);
    await expect(page.locator('.tb-detail')).toHaveCount(0);
  });

  test('keeps in view one that is done while an agent it opened is not', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ endpoints: 'done' }));

    expect(await lines(team(page, 'plan'))).toEqual(['tests · Trabajando', `${LONG} · Hecha`, '  review · Trabajando']);
    await expect(old(page)).toHaveCount(0);
  });

  test('leaves only that family on the board with «Ver solo este equipo»', async ({ panel, page }) => {
    await openBoard(panel, page, crowd(teamBoard({ endpoints: 'attention' }), 1));
    await expect(page.locator('.tb-card')).toHaveCount(3);

    await team(page, 'plan').getByRole('button', { name: 'Ver solo este equipo' }).click();
    await expect(page.locator('.tb-card')).toHaveCount(2);
    await expect(card(page, 'asks-1')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Familia de plan: quitar el filtro' })).toBeVisible();
    await expect(page.locator('.tb-detail')).toHaveCount(0);
  });

  test('gives its own card to an agent whose orchestrator is of another project, whose name filters to the family', async ({ panel, page }) => {
    const fleet = teamBoard();
    for (const t of fleet.tasks) t.repo = t.id === 'plan' ? 'github.com/acme/web' : 'github.com/acme/shop';
    await openBoard(panel, page, fleet);

    await page.getByRole('combobox', { name: 'Proyecto' }).click();
    await page.getByRole('option', { name: 'acme/shop' }).click();
    const tests = column(page, 'working').locator('.tb-card[data-task="tests"]');
    await expect(tests.locator('.tb-parent')).toHaveText('Abierto por plan');
    await expect(card(page, 'plan')).toHaveCount(0);

    await tests.getByRole('button', { name: 'Abierto por plan' }).click();
    await expect(team(page, 'plan').locator('.tb-team-sum')).toHaveText('3 agentes: 3 trabajando');
    await expect(page.locator('.tb-card')).toHaveCount(1);
  });
});

// The team watches itself: a long one is in view while the head of its card is not, and the other way round.
test('keeps the mascots of a team moving while any of it is in view, and stops them when none is', async ({ panel, page }) => {
  await page.setViewportSize({ width: 1280, height: 270 });
  await openBoard(panel, page, teamBoard());
  const mascot = row(page, 'review').locator('.mascot');
  const head = card(page, 'plan').locator('.tb-card-top .mascot');
  const scroll = column(page, 'resting').locator('.tb-column-scroll');

  await row(page, 'review').scrollIntoViewIfNeeded();
  await expect(head).not.toBeInViewport();
  await expect(mascot).not.toHaveClass(/mascot-frozen/);

  await scroll.evaluate((el) => (el.scrollTop = 0));
  await expect(team(page, 'plan')).not.toBeInViewport();
  await expect(mascot).toHaveClass(/mascot-frozen/);
});

test('lists in the detail of the orchestrator a row for each of its agents, wherever the board has it, each opening its detail', async ({ panel, page }) => {
  await openBoard(panel, page, teamBoard({ endpoints: 'attention', docs: 'done' }));
  await card(page, 'plan').locator('.tb-card-hit').click({ position: { x: 6, y: 6 } });

  const agents = page.locator('.tb-detail .tb-family-detail');
  await expect(agents.getByRole('heading', { name: 'Sus agentes' })).toBeVisible();
  await expect(agents.locator('.tb-card-meta')).toHaveText('4 agentes: 1 te espera, 2 trabajando, 1 hecho');
  expect(await lines(agents)).toEqual(['tests · Trabajando', `${LONG} · Pide permiso`, '  review · Trabajando', 'docs · Hecha']);
  await expect(row(agents, 'tests').getByRole('img', { name: '7/23 (30 %)' })).toBeVisible();
  await expect(row(agents, 'tests').getByRole('img').first()).toHaveCSS('width', '34px');

  await row(agents, 'review').click();
  await expect(page.locator('.tb-detail')).toHaveAccessibleName('review');
});

test('gives an agent that asks a card of its own and keeps its place, with the agents it opened under it', async ({ panel, page }) => {
  await openBoard(panel, page, teamBoard({ endpoints: 'attention' }));

  const asks = column(page, 'needsOwner').locator('.tb-card[data-task="endpoints"]');
  await expect(asks).toContainText('Pide permiso');
  await expect(asks.getByRole('button', { name: 'Del equipo de plan' })).toBeVisible();
  await expect(asks.locator('.tb-team')).toHaveCount(0);
  await expect(team(page, 'plan').locator('.tb-team-sum')).toHaveText('3 agentes: 1 te espera, 2 trabajando');
  expect(await lines(team(page, 'plan'))).toEqual(['tests · Trabajando', `(${LONG} Está en «Te esperan»: pide permiso)`, '  review · Trabajando']);
  await expect(row(page, 'endpoints')).toHaveCount(0);
});

test('keeps the team on an orchestrator in «Hechas», with a gap for the agent still at work', async ({ panel, page }) => {
  await openBoard(panel, page, teamBoard({ plan: 'done', endpoints: undefined, review: undefined }));

  await expect(column(page, 'done').locator('.tb-card[data-task="plan"] .tb-team-sum')).toHaveText('1 agente: 1 trabajando');
  expect(await lines(team(page, 'plan'))).toEqual(['(tests Está en «Trabajando»)']);
  await expect(column(page, 'working').locator('.tb-card[data-task="tests"]').getByRole('button', { name: 'Del equipo de plan' })).toBeVisible();
});

test('dims the row of an agent whose machine does not answer, and counts it so', async ({ panel, page }) => {
  const fleet = teamBoard();
  fleet.hosts[1]!.status = 'error';
  await openBoard(panel, page, fleet);

  await expect(team(page, 'plan').locator('.tb-team-sum')).toHaveText('3 agentes: 1 trabajando, 2 sin conexión');
  await expect(row(page, 'endpoints').locator('.tb-team-state b')).toHaveText('sin conexión');
  await expect(row(page, 'endpoints')).toHaveClass(/\baway\b/);
  await expect(row(page, 'endpoints').getByRole('img').first()).toHaveCSS('opacity', '0.4');
  await expect(row(page, 'tests')).not.toHaveClass(/\baway\b/);
});

test.describe('an orchestrator at rest with its agents at work', () => {
  test('holds them as rows, one nested under the agent that opened it, and they have no card', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard());

    await expect(column(page, 'resting').locator('.tb-card')).toHaveCount(1);
    await expect(page.locator('.tb-card')).toHaveCount(1);
    await expect(team(page, 'plan').locator('.tb-team-sum')).toHaveText('3 agentes: 3 trabajando');
    expect(await lines(team(page, 'plan'))).toEqual(['tests · Trabajando', `${LONG} · Trabajando`, '  review · Trabajando']);
  });

  test('says on each row what the agent does, for how long, its progress and where it runs', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard());

    const tests = row(team(page, 'plan'), 'tests');
    await expect(tests.locator('.tb-team-state b')).toHaveText('Trabajando');
    await expect(tests.locator('.tb-team-state > span').first()).toHaveText('4 min');
    await expect(tests.getByRole('img', { name: '7/23 (30 %)' })).toHaveText('7/23');
    await expect(tests.locator('.tb-team-where')).toHaveText('linux-boxshop-tests');
    await expect(row(page, 'review').locator('.tb-team-where')).toHaveText('mac');
  });

  test('counts cards in its columns and agents in its header, and says where those of an empty column are', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard());

    await expect(column(page, 'resting').locator('.tb-column-head')).toHaveText('En reposo 1');
    await expect(column(page, 'working').locator('.tb-column-head')).toHaveText('Trabajando 0');
    await expect(column(page, 'working').locator('.tb-empty')).toHaveText('3 agentes trabajan en sus equipos.');
    await expect(page.locator('.tb .wv-sub')).toHaveText('3 trabajando');
    await expect(column(page, 'queued').locator('.tb-empty')).toContainText('Nada en la cola');
  });

  test('says that nobody works when no agent does', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ tests: 'idle', endpoints: 'idle', review: 'idle' }));

    await expect(column(page, 'working').locator('.tb-empty')).toHaveText('Nadie trabajando ahora mismo.');
    await expect(column(page, 'resting').locator('.tb-column-head')).toHaveText('En reposo 1');
  });
});
