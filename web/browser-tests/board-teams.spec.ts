// The teams of the «Agentes» board (specs agent-families and task-board): an orchestrator's card holds
// the agents it opened as rows, and one that waits for the owner leaves for a card of its own.

import type { Locator, Page } from '@playwright/test';
import { beside, crowd, finished, launched, LONG, moved, openBoard, teamBoard, under } from './board-fleet';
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

/** What each row says of where it runs, by the card of its agent: null for a row with no such line. */
const wheres = (of: Locator) =>
  of.evaluate((el) => Object.fromEntries([...el.querySelectorAll('.tb-team-row')].map((line) => [line.getAttribute('data-task'), line.querySelector('.tb-team-where')?.textContent ?? null])));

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

    await column(page, 'working').locator('.tb-column-scroll').evaluate((el) => (el.scrollTop = 0));
    await expect(gap(page, 'lint')).not.toBeInViewport();
    await chip(page, 'lint').click();
    await shown(gap(page, 'lint'));
    await expect(page.locator('.tb-detail')).toHaveCount(0);
    await expect(page.locator('.tb-unfilter')).toHaveCount(0);
  });

  test('goes to the tab of what it shows on a phone', async ({ panel, page }) => {
    await crowded(panel, page, { width: 390, height: 600 });
    const tab = (name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) });
    await tab('Trabajando').click();
    await gap(page, 'lint').scrollIntoViewIfNeeded();

    await gap(page, 'lint').click();
    await expect(tab('Te esperan')).toHaveAttribute('aria-selected', 'true');
    await shown(card(page, 'lint'), card(page, 'lint').locator('.tb-card-hit'));

    await chip(page, 'lint').click();
    await expect(tab('Trabajando')).toHaveAttribute('aria-selected', 'true');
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

  test('dims the mascots of a folded team by the machine of each agent, not by that of the orchestrator', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard(), { prefs: { foldedBoardTeams: ['plan'] } });
    const mini = (id: string) => team(page, 'plan').locator(`.tb-team-mini > [data-mini="${id}"] .mascot`);

    const fleet = teamBoard();
    fleet.hosts[1]!.status = 'error';
    panel.show(fleet);
    await expect(mini('review')).toHaveCSS('opacity', '0.4');
    await expect(mini('endpoints')).toHaveCSS('filter', 'grayscale(1)');
    await expect(mini('tests')).toHaveCSS('opacity', '1');

    fleet.hosts[1]!.status = 'ok';
    fleet.hosts[0]!.status = 'error';
    panel.show(fleet);
    await expect(card(page, 'plan')).toHaveClass(/\baway\b/);
    await expect(mini('tests')).toHaveCSS('opacity', '0.4');
    await expect(mini('review')).toHaveCSS('opacity', '1');
    await expect(mini('endpoints')).toHaveCSS('filter', 'none');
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
  await page.setViewportSize({ width: 1280, height: 250 });
  await openBoard(panel, page, teamBoard());
  const mascot = row(page, 'review').locator('.mascot');
  const head = card(page, 'plan').locator('.tb-card-top .mascot');
  const scroll = column(page, 'working').locator('.tb-column-scroll');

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

test.describe('the team of an orchestrator at work', () => {
  test('holds its agents at work as rows, one nested under the agent that opened it, and they have no card', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard());

    await expect(column(page, 'working').locator('.tb-card')).toHaveCount(1);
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
    await expect(tests.locator('.tb-team-where')).toHaveText('shop-tests');
    await expect(row(page, 'endpoints').locator('.tb-team-where')).toHaveText('macapi-endpoints');
  });

  test('says on the row of a queued agent that it is in the queue, and its place', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ docs: 'queued', lint: 'queued' }));

    await expect(row(page, 'lint').locator('.tb-team-state b')).toHaveText('En cola');
    await expect(row(page, 'docs').locator('.tb-team-queue')).toHaveText('Puesto 1 de la cola de linux-box');
    await expect(row(page, 'lint').locator('.tb-team-queue')).toHaveText('Puesto 2 de la cola de linux-box');
  });

  test('says on the row of a launched agent what the others of its window do, on the card and in the detail, and keeps it while its machine does not answer', async ({ panel, page }) => {
    const fleet = beside(beside(teamBoard(), 'tests', 'agy', 'question'), 'tests', 'copilot', 'busy');
    await openBoard(panel, page, fleet);
    const also = 'En otros paneles: Antigravity, te pregunta; GitHub Copilot CLI, trabajando';
    const onCard = row(team(page, 'plan'), 'tests');

    // It stays a row, at work: the other agents of its window take it out of no team.
    await expect(onCard.locator('.tb-team-also')).toHaveText(also);
    await expect(onCard.locator('.tb-team-state b')).toHaveText('Trabajando');
    await expect(onCard).toHaveAccessibleName(new RegExp(also));
    await expect(onCard.locator('.mascot')).toHaveCount(1);
    await expect(page.locator('.tb-card')).toHaveCount(1);
    await expect(row(page, 'endpoints').locator('.tb-team-also')).toHaveCount(0);

    await card(page, 'plan').locator('.tb-card-hit').click({ position: { x: 6, y: 6 } });
    const inDetail = row(page.locator('.tb-detail .tb-family-detail'), 'tests');
    await expect(inDetail.locator('.tb-team-also')).toHaveText(also);

    fleet.hosts[0]!.status = 'error';
    panel.show(fleet);
    await expect(onCard).toHaveClass(/\baway\b/);
    await expect(onCard.locator('.tb-team-also')).toHaveText(also);
    await expect(inDetail.locator('.tb-team-also')).toHaveText(also);
  });

  test('counts cards in its columns and agents in its header, and says where those of an empty column are', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ tests: 'idle', endpoints: 'idle', review: 'idle' }));

    await expect(column(page, 'working').locator('.tb-column-head')).toHaveText('Trabajando 1');
    await expect(column(page, 'resting').locator('.tb-column-head')).toHaveText('En reposo 0');
    await expect(column(page, 'resting').locator('.tb-empty')).toHaveText('3 agentes en reposo, en sus equipos.');
    await expect(page.locator('.tb .wv-sub')).toHaveText('1 trabajando');
    await expect(column(page, 'queued').locator('.tb-empty')).toContainText('Nada en la cola');
  });

  test('says that nobody works when no agent does', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ plan: 'idle', tests: 'idle', endpoints: 'idle', review: 'idle' }));

    await expect(column(page, 'working').locator('.tb-empty')).toHaveText('Nadie trabajando ahora mismo.');
    await expect(column(page, 'resting').locator('.tb-column-head')).toHaveText('En reposo 1');
  });
});

test.describe('the machine on the rows of a team', () => {
  const onCard = (page: Page) => team(page, 'plan');
  const inDetail = (page: Page) => page.locator('.tb-detail .tb-family-detail');
  const openPlan = (page: Page) => card(page, 'plan').locator('.tb-card-hit').click({ position: { x: 6, y: 6 } });

  test('is said only by the row of an agent in another space than the line above, on the card and under «Sus agentes»', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ docs: 'busy', lint: 'busy' }));
    // «docs» and «tests» are in the space of «plan», «lint» in another one of its machine, and «review»
    // in that of «endpoints», on the mac. A row with neither machine nor branch has no line for them.
    const said = { tests: 'shop-tests', endpoints: 'macapi-endpoints', review: null, docs: null, lint: 'linux-box' };

    await expect.poll(() => wheres(onCard(page))).toEqual(said);
    await openPlan(page);
    await expect.poll(() => wheres(inDetail(page))).toEqual(said);
  });

  test('is compared with the line right above, not with the top of the team', async ({ panel, page }) => {
    // Under «tests», which leaves it out too.
    await openBoard(panel, page, under(teamBoard({ docs: 'busy' }), 'docs', 'tests'));
    await expect.poll(async () => (await wheres(onCard(page))).docs).toBeNull();

    // In the space of «plan», but under «endpoints», on the mac: a row that said nothing would read as being there.
    panel.show(under(teamBoard({ docs: 'busy' }), 'docs', 'endpoints'));
    await expect.poll(async () => (await wheres(onCard(page))).docs).toBe('linux-box');
  });

  test('is said under a gap, which does not say it, and not under the row the detail has in its place', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ endpoints: 'attention' }));

    await expect.poll(() => wheres(onCard(page))).toEqual({ tests: 'shop-tests', review: 'mac' });
    await openPlan(page);
    await expect.poll(() => wheres(inDetail(page))).toEqual({ tests: 'shop-tests', endpoints: 'macapi-endpoints', review: null });
  });

  test('follows a launched agent whose window is moved to another space with tmux, and is left out once back', async ({ panel, page }) => {
    const said = async () => (await wheres(onCard(page))).tests;
    await openBoard(panel, page, launched(teamBoard(), 'tests'));
    await expect.poll(said).toBe('shop-tests');

    // To «web», the other space of its machine; its card goes on saying «shop».
    panel.show(moved(teamBoard(), 'tests', '$2'));
    await expect.poll(said).toBe('linux-boxshop-tests');

    panel.show(launched(teamBoard(), 'tests'));
    await expect.poll(said).toBe('shop-tests');
  });

  test('is said by the row of a queued agent, whose space is not known yet', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ docs: 'queued' }));

    await expect.poll(async () => (await wheres(onCard(page))).docs).toBe('linux-box');
  });
});

test.describe('an orchestrator at rest with its agents at work', () => {
  const inWorking = (page: Page, id: string) => column(page, 'working').locator(`.tb-card[data-task="${id}"]`);

  test('gives each a card in «Trabajando» that says whose team it is of, and keeps its gap in the team', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ plan: 'idle', docs: 'idle' }));

    await expect(column(page, 'resting').locator('.tb-card')).toHaveCount(1);
    for (const id of ['tests', 'endpoints']) await expect(inWorking(page, id).getByRole('button', { name: 'Del equipo de plan' })).toBeVisible();
    // The agent that one of them opened goes with its card.
    expect(await lines(team(page, 'endpoints'))).toEqual(['review · Trabajando']);
    await expect(team(page, 'plan').locator('.tb-team-sum')).toHaveText('3 agentes: 2 trabajando, 1 en reposo');
    expect(await lines(team(page, 'plan'))).toEqual(['(tests Está en «Trabajando»)', `(${LONG} Está en «Trabajando»)`, 'docs · Turno terminado']);
    await expect(column(page, 'working').locator('.tb-column-head')).toHaveText('Trabajando 2');
    await expect(page.locator('.tb .wv-sub')).toHaveText('3 trabajando');
  });

  test('has as many cards in «Trabajando» as agents of its team at work', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ plan: 'idle', review: undefined, docs: 'busy' }));

    await expect(column(page, 'working').locator('.tb-card')).toHaveCount(3);
    await expect(column(page, 'working').locator('.tb-column-head')).toHaveText('Trabajando 3');
    await expect(column(page, 'resting').locator('.tb-column-head')).toHaveText('En reposo 1');
    await expect(page.locator('.tb .wv-sub')).toHaveText('3 trabajando');
  });

  test('does the same while it waits with its turn finished', async ({ panel, page }) => {
    await openBoard(panel, page, finished(teamBoard(), 'plan'));

    await expect(column(page, 'needsOwner').locator('.tb-card[data-task="plan"]')).toBeVisible();
    expect(await lines(team(page, 'plan'))).toEqual(['(tests Está en «Trabajando»)', `(${LONG} Está en «Trabajando»)`]);
    await expect(column(page, 'working').locator('.tb-card')).toHaveCount(2);
    await expect(column(page, 'needsOwner').locator('.tb-column-head')).toHaveText('Te esperan 1');
  });

  test('leads from a gap to the card of its agent, and from «Del equipo de» back to the gap', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ plan: 'idle' }));
    const gap = team(page, 'plan').locator('.tb-team-gap[data-gap="tests"]');

    await gap.click();
    await expect(inWorking(page, 'tests')).toHaveAttribute('data-found', '');
    await expect(inWorking(page, 'tests').locator('.tb-card-hit')).toBeFocused();

    await inWorking(page, 'tests').getByRole('button', { name: 'Del equipo de plan' }).click();
    await expect(gap).toHaveAttribute('data-found', '');
    await expect(gap).toBeFocused();
    await expect(page.locator('.tb-detail')).toHaveCount(0);
  });

  test('shows the gaps of those at work while its team is folded', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ plan: 'idle', docs: 'idle' }), { prefs: { foldedBoardTeams: ['plan'] } });

    await expect(team(page, 'plan').locator('.tb-team-fold')).toContainText('3 agentes: 2 trabajando, 1 en reposo');
    expect(await lines(team(page, 'plan'))).toEqual(['(tests Está en «Trabajando»)', `(${LONG} Está en «Trabajando»)`]);
    await expect(team(page, 'plan').locator('.tb-team-mini .mascot')).toHaveCount(1);
    await expect(inWorking(page, 'tests')).toBeVisible();
  });

  test('gives a card to one at work under a row at rest, with its gap under that row', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ plan: 'idle', endpoints: 'idle' }));

    await expect(inWorking(page, 'review').getByRole('button', { name: `Del equipo de ${LONG}` })).toBeVisible();
    expect(await lines(team(page, 'plan'))).toEqual(['(tests Está en «Trabajando»)', `${LONG} · Turno terminado`, '  (review Está en «Trabajando»)']);
  });
});

// What moves as an agent leaves its team or goes back to it (spec board-jumps).
test.describe('an agent that leaves its team or goes back to it', () => {
  /** Lets the grace the board gives itself as it appears pass: a change within it moves nothing. */
  const pastGrace = (page: Page) => page.waitForTimeout(1_100);
  const head = (page: Page, id: string) => column(page, id).locator('.tb-column-head');

  /**
   * Notes from now on, on the board: where each jump lands, as the kind of the element and its agent
   * («card tests», «row tests», «mini tests», «head plan»), where each mascot leaves from, and what
   * fades from where it was. `stopping`: every movement of the jump stops as its mascot leaves, until
   * `resume`, so that what is read mid-jump does not race the clock. The page's CSS animations go on:
   * WebKit takes seconds to pause the hundreds of the mascots and the background.
   */
  async function watch(page: Page, { stopping = false } = {}): Promise<void> {
    await page.evaluate((stopping) => {
      const seen: Moves = (window.moves = { landing: [], leaving: [], fading: [] });
      const name = (el: Element) => {
        const [kind, agent] = el.matches('.tb-card') ? ['card', el] : el.matches('.tb-team-row') ? ['row', el] : el.matches('[data-mini]') ? ['mini', el] : ['head', el.closest('.tb-card')!];
        return `${kind} ${agent.getAttribute('data-task') ?? agent.getAttribute('data-mini')}`;
      };
      new MutationObserver((changes) => {
        for (const change of changes) {
          const el = change.target as Element;
          if (change.type === 'attributes' && el.hasAttribute('data-arriving')) seen.landing.push(name(el));
          for (const added of change.addedNodes) {
            if (!(added instanceof Element)) continue;
            if (added.matches('.tb-jumps-clip')) seen.fading.push(added.firstElementChild!.matches('.tb-card') ? 'card' : 'row');
            if (!added.matches('.tb-flyer')) continue;
            const { x, y, width, height } = added.getBoundingClientRect();
            seen.leaving.push({ x: x + width / 2, y: y + height / 2 });
            if (!stopping) continue;
            const running = document.getAnimations().filter((a) => a.playState === 'running' && !(a instanceof CSSAnimation));
            running.forEach((a) => a.pause());
            (window.stopped ??= []).push(...running);
          }
        }
      }).observe(document.querySelector('.tb')!, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-arriving'] });
    }, stopping);
  }
  /** Notes from now on what the board shows its owner, as it is marked: a card may go back right after. */
  const noteFound = (page: Page) =>
    page.evaluate(() => {
      const found: string[] = (window.found = []);
      new MutationObserver((changes) => {
        for (const { target } of changes) {
          const el = target as Element;
          if (el.hasAttribute('data-found')) found.push(`${el.classList[0]} ${el.getAttribute('data-task')}`);
        }
      }).observe(document.querySelector('.tb')!, { subtree: true, attributes: true, attributeFilter: ['data-found'] });
    });
  const found = (page: Page) => page.evaluate(() => window.found);
  const resume = (page: Page) => page.evaluate(() => window.stopped!.splice(0).forEach((a) => a.play()));
  const moves = (page: Page) => page.evaluate(() => window.moves!);
  const centre = async (of: Locator) => {
    const { x, y, width, height } = (await of.boundingBox())!;
    return { x: x + width / 2, y: y + height / 2 };
  };
  /** The mascot left from the middle of `from`, a few pixels aside. */
  const leftFrom = (seen: Moves, from: { x: number; y: number }) => {
    expect(Math.abs(seen.leaving[0]!.x - from.x)).toBeLessThan(3);
    expect(Math.abs(seen.leaving[0]!.y - from.y)).toBeLessThan(3);
  };

  test('leaps from its row to a card in «Te esperan» and back, the count and the focus going with it', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard());
    await pastGrace(page);
    await watch(page, { stopping: true });
    await row(page, 'tests').focus();

    panel.show(teamBoard({ tests: 'attention' }));
    await expect(card(page, 'tests').locator('.tb-card-hit')).toBeFocused();
    // In the air: a column counts its cards, and the card it leaves from a row of is still there.
    await expect(page.locator('.tb-flyer')).toHaveCount(1);
    await expect(head(page, 'needsOwner')).toHaveText('Te esperan 0');
    await expect(head(page, 'working')).toHaveText('Trabajando 1');
    await resume(page);
    await expect(head(page, 'needsOwner')).toHaveText('Te esperan 1');
    expect((await moves(page)).landing).toEqual(['card tests']);

    panel.show(teamBoard());
    await expect(row(page, 'tests')).toBeFocused();
    // The row takes the place of the gap at once, only its mascot to come: no hole until it lands.
    await expect(page.locator('.tb-flyer')).toHaveCount(1);
    await expect(row(page, 'tests')).toHaveCSS('clip-path', 'none');
    // Where its mascot goes is bare meanwhile: what is painted there is what is painted with nothing in it.
    const landing = row(page, 'tests').locator('.tb-team-mascot');
    const jumps = page.locator('.tb-jumps');
    await jumps.evaluate((el: HTMLElement) => (el.style.opacity = '0'));
    const painted = await landing.screenshot();
    await landing.evaluate((el: HTMLElement) => (el.style.opacity = '0'));
    expect(painted.equals(await landing.screenshot())).toBe(true);
    await landing.evaluate((el: HTMLElement) => (el.style.opacity = ''));
    await jumps.evaluate((el: HTMLElement) => (el.style.opacity = ''));
    await resume(page);
    await expect(head(page, 'needsOwner')).toHaveText('Te esperan 0');
    expect((await moves(page)).landing).toEqual(['card tests', 'row tests']);
  });

  test('fades from its row with nothing crossing the board when the device asks for reduced motion', async ({ panel, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openBoard(panel, page, teamBoard());
    await pastGrace(page);
    await watch(page);

    panel.show(teamBoard({ tests: 'attention' }));
    await expect(card(page, 'tests')).toBeVisible();

    await expect.poll(() => moves(page)).toEqual({ landing: [], leaving: [], fading: ['row'] });
  });

  test('leaves a folded team from its line, and goes back to it', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard(), { prefs: { foldedBoardTeams: ['plan'] } });
    await pastGrace(page);
    await watch(page);
    const mini = team(page, 'plan').locator('.tb-team-mini > [data-mini="tests"]');
    const was = await centre(mini);

    panel.show(teamBoard({ tests: 'attention' }));
    await expect(head(page, 'needsOwner')).toHaveText('Te esperan 1');
    expect((await moves(page)).landing).toEqual(['card tests']);
    leftFrom(await moves(page), was);

    panel.show(teamBoard());
    await expect(head(page, 'needsOwner')).toHaveText('Te esperan 0');
    expect((await moves(page)).landing).toEqual(['card tests', 'mini tests']);
    await expect(mini.locator('.mascot')).toBeVisible();
  });

  test('goes into the head of its team when it is done, behind «Ver 2 hechos»', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ docs: 'attention', lint: 'done' }));
    await pastGrace(page);
    await watch(page);

    panel.show(teamBoard({ docs: 'done', lint: 'done' }));
    await expect(team(page, 'plan').locator('.tb-team-old')).toHaveText('Ver 2 hechos');
    await expect.poll(async () => (await moves(page)).landing).toEqual(['head plan']);
    await expect(page.locator('.tb-flyer')).toHaveCount(0);
  });

  test('drops the jump into a team whose card moves on meanwhile', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ docs: 'attention' }));
    await pastGrace(page);
    // Stopped, so that only the next change can take it off the board.
    await watch(page, { stopping: true });

    panel.show(teamBoard({ docs: 'done' }));
    const flying = await page.locator('.tb-flyer').elementHandle();
    // The orchestrator is done in turn, with the mascot of `docs` still on its way into its team.
    panel.show(teamBoard({ docs: 'done', plan: 'done' }));
    await expect(column(page, 'done').locator('.tb-card[data-task="plan"]')).toBeVisible();

    expect(await flying!.evaluate((el) => el.isConnected)).toBe(false);
  });

  test('leaps from its row to its card, below that of «plan» that began to work later, when the owner separates it', async ({ panel, page }) => {
    const fleet = teamBoard();
    fleet.tasks.find((t) => t.id === 'plan')!.doingAt = 50;
    await openBoard(panel, page, fleet);
    await pastGrace(page);
    await watch(page);
    const was = await centre(row(page, 'tests').locator('.mascot'));

    const separated = structuredClone(fleet);
    delete separated.tasks.find((t) => t.id === 'tests')!.parent;
    panel.show(separated);

    await expect(column(page, 'working').locator('.tb-card').nth(1)).toHaveAttribute('data-task', 'tests');
    await expect(column(page, 'working').locator('.tb-card').first()).toHaveAttribute('data-task', 'plan');
    await expect.poll(async () => (await moves(page)).landing).toEqual(['card tests']);
    leftFrom(await moves(page), was);
    await expect(head(page, 'working')).toHaveText('Trabajando 2');
  });

  test('moves nothing as a filter takes its orchestrator away', async ({ panel, page }) => {
    const fleet = teamBoard();
    for (const t of fleet.tasks) t.repo = t.id === 'plan' ? 'github.com/acme/web' : 'github.com/acme/shop';
    await openBoard(panel, page, fleet);
    await pastGrace(page);
    await watch(page);

    await page.getByRole('combobox', { name: 'Proyecto' }).click();
    await page.getByRole('option', { name: 'acme/shop' }).click();
    await expect(column(page, 'working').locator('.tb-card[data-task="tests"]')).toBeVisible();
    // The hub's next board is compared under the filter too: the agent had its card already.
    panel.show({ ...fleet, tasks: fleet.tasks.map((t) => ({ ...t, addedAt: t.addedAt + 1 })) });
    await page.waitForTimeout(200);

    expect(await moves(page)).toEqual({ landing: [], leaving: [], fading: [] });
  });

  test('jumps alone when it changes column, the agents of its team going along inside the card', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ tests: 'idle', endpoints: 'idle' }));
    await pastGrace(page);
    await watch(page);

    // The last agent at work goes to rest too, which moves no mascot of the team.
    panel.show(teamBoard({ plan: 'idle', tests: 'idle', endpoints: 'idle', review: 'idle' }));
    await expect(column(page, 'resting').locator('.tb-card[data-task="plan"]')).toBeVisible();

    await expect.poll(async () => (await moves(page)).landing).toEqual(['card plan']);
    await expect(page.locator('.tb-flyer')).toHaveCount(0);
    expect((await moves(page)).leaving).toHaveLength(1);
    expect((await moves(page)).fading).toEqual(['card']);
  });

  test('moves «plan» to «Trabajando» as it starts, and its agent at work from its card to its row, the focus with it', async ({ panel, page }) => {
    const does = { endpoints: undefined, review: undefined, docs: 'idle' } as const;
    await openBoard(panel, page, teamBoard({ plan: 'idle', ...does }));
    await pastGrace(page);
    await watch(page);
    const plan = await centre(card(page, 'plan').locator(':scope > .tb-card-top > .mascot'));
    const tests = await centre(card(page, 'tests').locator(':scope > .tb-card-top > .mascot'));
    await card(page, 'tests').locator('.tb-card-hit').focus();

    panel.show(teamBoard(does));

    await expect(row(page, 'tests')).toBeFocused();
    await expect(card(page, 'tests')).toHaveCount(0);
    // The agent at rest goes inside the card of «plan».
    await expect.poll(async () => (await moves(page)).landing).toEqual(['card plan', 'row tests']);
    const { leaving } = await moves(page);
    expect(leaving).toHaveLength(2);
    leftFrom(await moves(page), plan);
    expect(Math.hypot(leaving[1]!.x - tests.x, leaving[1]!.y - tests.y)).toBeLessThan(3);
    await expect(page.locator('.tb-jumps')).toHaveCount(0);
  });

  test('takes «plan» to «Te esperan» as its turn finishes, and its agent at work from its row to a card', async ({ panel, page }) => {
    const does = { endpoints: undefined, review: undefined, docs: 'idle' } as const;
    await openBoard(panel, page, teamBoard(does));
    await pastGrace(page);
    await watch(page);
    const tests = await centre(row(page, 'tests').locator('.mascot'));

    panel.show(finished(teamBoard(does), 'plan'));

    await expect(column(page, 'working').locator('.tb-card[data-task="tests"]')).toBeVisible();
    await expect(column(page, 'needsOwner').locator('.tb-card[data-task="plan"] .tb-team-row[data-task="docs"]')).toBeVisible();
    await expect.poll(async () => (await moves(page)).landing).toEqual(['card plan', 'card tests']);
    const { leaving } = await moves(page);
    expect(leaving).toHaveLength(2);
    // From the row, indented from where a card has its mascot: its state line moves the row down first.
    expect(Math.abs(leaving[1]!.x - tests.x)).toBeLessThan(3);
    await expect(page.locator('.tb-jumps')).toHaveCount(0);
  });

  test('jumps as many as «Mascotas que saltan a la vez», «plan» first, and fades the others into their cards', async ({ panel, page }) => {
    const does = { review: undefined, docs: 'busy', lint: 'busy' } as const;
    await openBoard(panel, page, teamBoard(does), { prefs: { mascotJumps: 2 } });
    await pastGrace(page);
    await watch(page);

    panel.show(finished(teamBoard(does), 'plan'));

    await expect(column(page, 'working').locator('.tb-card')).toHaveCount(4);
    await expect.poll(async () => (await moves(page)).landing).toEqual(['card plan', 'card tests']);
    expect((await moves(page)).leaving).toHaveLength(2);
    // The card «plan» leaves and the four rows.
    expect((await moves(page)).fading.sort()).toEqual(['card', 'row', 'row', 'row', 'row']);
    await expect(page.locator('.tb-jumps')).toHaveCount(0);
  });

  test('takes the focus from the gap to the row as the agent comes back', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ tests: 'attention' }));
    await pastGrace(page);
    await team(page, 'plan').locator('.tb-team-gap[data-gap="tests"]').focus();

    panel.show(teamBoard());

    await expect(row(page, 'tests')).toBeFocused();
  });

  test('keeps a pressed row and its card where they are until the press ends, which opens its detail', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard());
    await pastGrace(page);
    const was = await centre(row(page, 'tests').locator('.mascot'));
    await page.mouse.move(was.x, was.y);
    await page.mouse.down();

    // Longer than a change waits before it moves what it changed.
    const settled = () => page.waitForTimeout(1_500);
    panel.show(teamBoard({ tests: 'attention' }));
    await settled();
    await expect(card(page, 'tests')).toHaveCount(0);
    expect(await centre(row(page, 'tests').locator('.mascot'))).toEqual(was);
    panel.show(teamBoard({ tests: 'attention', plan: 'idle' }));
    await settled();
    await expect(column(page, 'working').locator('.tb-card[data-task="plan"]')).toBeVisible();

    await page.mouse.up();
    await expect(page.locator('.tb-detail')).toHaveAccessibleName('tests');
    await expect(column(page, 'needsOwner').locator('.tb-card[data-task="tests"]')).toBeVisible();
  });

  test('opens the detail of a pressed row when what was under the finger goes meanwhile', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard());
    const bar = row(page, 'tests').getByRole('img', { name: '7/23 (30 %)' });
    const was = await centre(bar);
    await page.mouse.move(was.x, was.y);
    await page.mouse.down();

    // The change of its repository is gone, and its bar with it: the row stays as tall as it was.
    const fleet = teamBoard();
    for (const window of fleet.hosts[0]!.sessions[0]!.windows) window.panes[0]!.changes = undefined;
    panel.show(fleet);
    await expect(bar).toHaveCount(0);
    await page.mouse.up();

    await expect(page.locator('.tb-detail')).toHaveAccessibleName('tests');
  });

  test('keeps a pressed gap and its card where they are until the press ends, which shows the card', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ tests: 'attention' }));
    await pastGrace(page);
    await noteFound(page);
    const gap = team(page, 'plan').locator('.tb-team-gap[data-gap="tests"]');
    // On the words of why it waits, on a second line in a column this wide: the gap keeps them while it is there.
    const was = await centre(gap.locator('b'));
    await page.mouse.move(was.x, was.y);
    await page.mouse.down();

    panel.show(teamBoard());
    // Longer than a change waits before it moves what it changed.
    await page.waitForTimeout(1_500);
    await expect(card(page, 'tests')).toBeVisible();
    await expect(gap).toBeVisible();
    await expect(row(page, 'tests')).toHaveCount(0);

    await page.mouse.up();
    await expect.poll(() => found(page)).toEqual(['tb-card tests']);
    await expect(row(page, 'tests')).toBeVisible();
    await expect(card(page, 'tests')).toHaveCount(0);
    await expect(page.locator('.tb-detail')).toHaveCount(0);
  });

  /** Longer than a change waits before it moves what it changed. */
  const settledFor = (page: Page) => page.waitForTimeout(1_500);
  /** Presses near the top corner of `of`, clear of its buttons, and leaves the finger down. */
  async function holdDown(page: Page, of: Locator) {
    const { x, y } = (await of.boundingBox())!;
    await page.mouse.move(x + 6, y + 6);
    await page.mouse.down();
  }

  test('keeps a pressed card at work and that of its team where they are as «plan» starts to work, and the press opens its detail', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ plan: 'idle' }));
    await pastGrace(page);
    const was = await card(page, 'tests').boundingBox();
    await holdDown(page, card(page, 'tests'));

    panel.show(teamBoard());
    await settledFor(page);
    await expect(column(page, 'resting').locator('.tb-card[data-task="plan"]')).toBeVisible();
    expect(await card(page, 'tests').boundingBox()).toEqual(was);

    await page.mouse.up();
    await expect(page.locator('.tb-detail')).toHaveAccessibleName('tests');
    await expect(column(page, 'working').locator('.tb-card[data-task="plan"]')).toBeVisible();
    await expect(row(page.locator('.tb-columns'), 'tests')).toBeVisible();
  });

  test('keeps them there too while the menu of the card at work is open', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ plan: 'idle' }));
    await pastGrace(page);
    await card(page, 'tests').locator('.tb-more').click();
    await expect(page.locator('.menu')).toBeVisible();

    panel.show(teamBoard());
    await settledFor(page);
    await expect(column(page, 'resting').locator('.tb-card[data-task="plan"]')).toBeVisible();
    await expect(column(page, 'working').locator('.tb-card[data-task="tests"]')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(column(page, 'working').locator('.tb-card[data-task="plan"]')).toBeVisible();
    await expect(card(page, 'tests')).toHaveCount(0);
  });

  test('keeps a pressed gap under a row where it is as that row starts to work, and the press shows its card', async ({ panel, page }) => {
    const does = { plan: 'idle', endpoints: 'idle', review: 'question' } as const;
    await openBoard(panel, page, teamBoard(does));
    await pastGrace(page);
    await noteFound(page);
    const gap = team(page, 'plan').locator('.tb-team-gap[data-gap="review"]');
    await holdDown(page, gap);

    panel.show(teamBoard({ ...does, endpoints: 'busy' }));
    await settledFor(page);
    await expect(gap).toBeVisible();
    await expect(card(page, 'endpoints')).toHaveCount(0);

    await page.mouse.up();
    await expect.poll(() => found(page)).toEqual(['tb-card review']);
    await expect(column(page, 'working').locator('.tb-card[data-task="endpoints"] .tb-team-gap[data-gap="review"]')).toBeVisible();
  });

  test('keeps a pressed card whose orchestrator is a row where it is as that row starts to work', async ({ panel, page }) => {
    await openBoard(panel, page, teamBoard({ plan: 'idle', endpoints: 'idle' }));
    await pastGrace(page);
    const was = await card(page, 'review').boundingBox();
    await holdDown(page, card(page, 'review'));

    panel.show(teamBoard({ plan: 'idle' }));
    await settledFor(page);
    await expect(row(team(page, 'plan'), 'endpoints')).toBeVisible();
    await expect(card(page, 'endpoints')).toHaveCount(0);
    expect(await card(page, 'review').boundingBox()).toEqual(was);

    await page.mouse.up();
    await expect(page.locator('.tb-detail')).toHaveAccessibleName('review');
    await expect(column(page, 'working').locator('.tb-card[data-task="endpoints"] .tb-team-row[data-task="review"]')).toBeVisible();
  });

  test('lets «plan» start to work while an agent of its team that asks has an answer half written', async ({ panel, page }) => {
    const fleet = teamBoard({ plan: 'idle', tests: 'question' });
    await openBoard(panel, page, fleet);
    const pane = fleet.hosts[0]!.sessions[0]!.windows.find((w) => w.id === '@2')!.panes[0]!.id;
    const question = { fingerprint: 'q', pane, kind: 'question', text: '¿Seguimos?', options: [{ key: '1', label: 'Sí' }], multiple: false, freeText: true };
    await page.route('**/api/tasks/questions', (route) => route.fulfill({ json: { questions: { [`tests ${pane}`]: question } } }));
    await card(page, 'tests').getByRole('button', { name: 'Otra respuesta…' }).click({ timeout: 10_000 });
    const answer = card(page, 'tests').getByRole('textbox');
    await answer.fill('Solo el carro');

    panel.show(teamBoard({ tests: 'question' }));

    await expect(column(page, 'working').locator('.tb-card[data-task="plan"]')).toBeVisible();
    await expect(column(page, 'needsOwner').locator('.tb-card[data-task="tests"]')).toBeVisible();
    await expect(answer).toHaveValue('Solo el carro');
  });

  test('jumps from its row to the tab «Te esperan» of a phone, the board staying where it was', async ({ panel, page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await openBoard(panel, page, teamBoard());
    const tab = (name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) });
    await tab('Trabajando').click();
    await expect(row(page, 'tests')).toBeInViewport();
    await pastGrace(page);
    await watch(page);
    const was = await centre(row(page, 'tests').locator('.mascot'));

    panel.show(teamBoard({ tests: 'attention' }));

    await expect(tab('Te esperan')).toContainText('1');
    await expect.poll(async () => (await moves(page)).landing).toEqual(['card tests']);
    leftFrom(await moves(page), was);
    await expect(tab('Trabajando')).toHaveAttribute('aria-selected', 'true');
  });
});

interface Moves {
  landing: string[];
  leaving: { x: number; y: number }[];
  fading: string[];
}

declare global {
  interface Window {
    moves?: Moves;
    found?: string[];
    stopped?: Animation[];
  }
}
