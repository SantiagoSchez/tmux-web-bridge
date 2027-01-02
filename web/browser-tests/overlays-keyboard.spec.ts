// What opens over the panel answers the keyboard as it shows: each test presses its keys while the
// effects that wait for the paint are held back, as on a machine with no time to spare.

import type { Page } from '@playwright/test';
import { openBoard } from './board-fleet';
import { expect, machine, space, terminals, test, win, type Fleet, type Panel } from './panel';
import { carrying, mail, message, shop } from './shop-fleet';

const HELD_MS = 1000;

/** Preact runs `useEffect` at the next frame, or 35 ms later with none: both wait `HELD_MS`. Before the panel loads. */
const holdEffects = (page: Page) =>
  page.addInitScript((ms) => {
    const frame = window.requestAnimationFrame.bind(window);
    const later = window.setTimeout.bind(window);
    window.requestAnimationFrame = (run) => frame(() => later(run, ms));
    window.setTimeout = ((run: TimerHandler, wait?: number, ...args: unknown[]) => later(run, wait === 35 ? ms : wait, ...args)) as typeof window.setTimeout;
  }, HELD_MS);

/** Until the effects held back so far have run, and those they set off. */
const effectsRun = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
  });

test.beforeEach(({ page }) => holdEffects(page));

const detail = (page: Page) => page.locator('.tb-detail');

async function openDetail(panel: Panel, page: Page): Promise<void> {
  await openBoard(panel, page, shop());
  await page.locator('.tb-card[data-task="checkout"] > .tb-card-hit').click();
  await expect(detail(page)).toBeVisible();
}

test.describe('the search', () => {
  const search = async (panel: Panel, page: Page) => {
    await panel.open(shop());
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.locator('.palette input')).toBeVisible();
  };

  test('closes with Escape the moment it shows', async ({ panel, page }) => {
    await search(panel, page);
    await page.keyboard.press('Escape');

    await expect(page.locator('.palette')).toHaveCount(0);
  });

  test('takes what is typed the moment it shows', async ({ panel, page }) => {
    await search(panel, page);
    await page.keyboard.type('pagos');

    await expect(page.locator('.palette input')).toHaveValue('pagos');
  });
});

test('the «Más» menu closes with Escape the moment it shows, and the list answers', async ({ panel, page }) => {
  await panel.open(shop());
  await page.getByRole('button', { name: 'Más' }).click();
  await expect(page.locator('.menu')).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(page.locator('.menu')).toHaveCount(0);
  await panel.row('tests').click();
  await expect(page).toHaveURL(/w\/2/);
});

test.describe('the detail of a task', () => {
  test('closes with Escape the moment it shows', async ({ panel, page }) => {
    await openDetail(panel, page);
    await page.keyboard.press('Escape');

    await expect(detail(page)).toHaveCount(0);
  });

  test('leaves the focus in the field written in right after it shows, whose Enter sends', async ({ panel, page }) => {
    await openDetail(panel, page);
    const field = detail(page).getByPlaceholder('Escríbele algo');
    await field.fill('mira los pagos');
    await effectsRun(page);
    await page.keyboard.press('Enter');

    await expect.poll(() => panel.posted).toContainEqual({ path: '/api/tasks/checkout/message', body: expect.objectContaining({ text: 'mira los pagos' }) });
    await expect(detail(page)).toBeVisible();
  });
});

test('the conversation of an agent closes with Enter the moment it shows, its button already in focus', async ({ panel, page }) => {
  const fleet = carrying(shop(), mail(shop(), 4, 'checkout', 'tests'));
  panel.talks.tests = [message(fleet, 4, 'checkout', 'tests', { status: 'delivered' })];
  await openBoard(panel, page, fleet);
  await page.locator('.tb-card[data-task="tests"] > button.tb-msg').click();
  const conversation = page.getByRole('dialog', { name: /^Conversaci(ón|ones) de tests$/ });
  await expect(conversation).toBeVisible();

  await page.keyboard.press('Enter');

  await expect(conversation).toHaveCount(0);
});

test('the rename of an agent takes what is typed the moment it shows, over its old name', async ({ panel, page }) => {
  await panel.open(shop());
  await panel.row('checkout').hover();
  await page.getByRole('button', { name: 'Acciones del agente checkout' }).click();
  await page.locator('.menu .menu-item').filter({ hasText: 'Renombrar agente' }).click();
  const dialog = page.getByRole('dialog', { name: 'Renombrar agente' });
  await expect(dialog).toBeVisible();

  await page.keyboard.type('carro');

  await expect(dialog.getByRole('textbox')).toHaveValue('carro');
});

test.describe('the steps of «Nuevo agente»', () => {
  async function project(panel: Panel, page: Page): Promise<void> {
    panel.results.listProjects = { home: '/home/me', folders: [{ name: 'shop', path: '/srv/shop', missing: false, children: [] }] };
    panel.results.listWorktrees = { repo: true, branch: 'main', worktrees: [] };
    panel.answers['/api/dir'] = { path: '/srv', parent: '/', dirs: ['shop'], files: [] };
    await panel.open({ ...shop(), settings: { commands: {}, folders: { 'linux-box': [{ name: 'shop', path: '/srv/shop' }] } } });
    await page.locator('.session-toggle').filter({ hasText: 'shop' }).hover();
    await page.getByRole('button', { name: 'Nuevo agente en shop' }).click();
    // The folders in place: as they arrive, what is above them moves, and a press on its way is lost.
    await expect(page.locator('.project-list .menu-item').filter({ hasText: 'shop' })).toBeVisible();
  }

  test('a new worktree takes its name as it shows', async ({ panel, page }) => {
    await project(panel, page);
    await page.locator('.project-list .menu-item').filter({ hasText: 'shop' }).click();
    await page.locator('.menu-item').filter({ hasText: 'Nuevo worktree…' }).click();
    const name = page.getByRole('textbox', { name: /^Nombre/ });
    await expect(name).toBeVisible();

    await page.keyboard.type('pagos');

    await expect(name).toHaveValue('pagos');
  });

  test('a new folder takes its name as it shows', async ({ panel, page }) => {
    await project(panel, page);
    await page.getByRole('button', { name: 'Otra carpeta' }).click();
    await page.getByRole('button', { name: 'Nueva aquí…' }).click();
    const name = page.getByRole('textbox', { name: 'Nombre de la carpeta' });
    await expect(name).toBeVisible();

    await page.keyboard.type('pagos');

    await expect(name).toHaveValue('pagos');
  });
});

test('the quick note takes what is typed the moment it shows', async ({ panel, page }) => {
  await panel.open(shop());
  await page.keyboard.press('Control+Alt+n');
  const note = page.getByRole('dialog', { name: 'Nota rápida' });
  await expect(note).toBeVisible();

  await page.keyboard.type('apunte');

  await expect(note.locator('textarea')).toHaveValue('apunte');
});

/** «shop» with its agent's window on the screen. */
async function openWindow(panel: Panel, page: Page, agent: Fleet['hosts'][number]['sessions'][number]['windows'][number]): Promise<void> {
  const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [agent])]);
  await terminals(page);
  await panel.open({ hosts: [linux], order: [['linux-box', 'shop']] }, { path: '#/h/linux-box/w/1' });
}

test('the preview of a file closes with Escape the moment it shows', async ({ panel, page }) => {
  panel.answers['/api/dir'] = { path: '/srv/demo', parent: '/srv', dirs: [], files: [{ name: 'notes.md', size: 2 }] };
  await openWindow(panel, page, win('@1', 1, 'checkout', { agent: 'claude', state: 'busy' }));
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await page.getByRole('tab', { name: 'Acciones' }).click();
  await page.locator('.palette').getByText('Explorar la carpeta del agente').click();
  await page.locator('[data-file="notes.md"]').click();
  await expect(page.locator('.explorer-preview')).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(page.locator('.explorer-preview')).toHaveCount(0);
});

test('the details of a step of a change close with Escape the moment they show', async ({ panel, page }) => {
  const path = '/srv/demo/openspec/changes/checkout';
  const step = { id: 'g1', kind: 'group', lane: 'implementation', number: '1', title: 'Pagos', line: 3, done: 1, total: 2, state: 'doing', text: '- [x] uno' };
  panel.answers['/api/openspec/changes'] = { root: '/srv/demo', changes: [{ name: 'checkout', path, graph: { nodes: [step], edges: [] } }] };
  await openWindow(panel, page, win('@1', 1, 'checkout', { agent: 'claude', state: 'busy', changes: [{ name: 'checkout', path, tasks: { done: 1, total: 2 }, proposal: true }] }));
  await page.getByRole('button', { name: /^Grafo de checkout/ }).click();
  await page.locator('.cg-node').filter({ hasText: 'Pagos' }).click();
  const close = page.getByRole('button', { name: 'Cerrar los detalles' });
  await expect(close).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(close).toHaveCount(0);
});

test.describe('one Escape with a dialog over the settings', () => {
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Cambiar el nombre' });

  async function renaming(panel: Panel, page: Page): Promise<void> {
    // The desktop's first section reads the load of the machines: the settings carry what of it shows.
    const settings = { commands: {}, folders: { 'linux-box': [{ name: 'shop', path: '/srv/shop' }] }, machineStatsShow: { cpu: false, mem: false, temp: false, disk: false } };
    await panel.open({ ...shop(), settings });
    await page.getByRole('button', { name: 'Más' }).click();
    await page.locator('.menu .menu-item').filter({ hasText: 'Ajustes' }).click();
    await page.getByRole('tab', { name: 'Carpetas' }).click();
    await page.getByRole('button', { name: 'Cambiar el nombre de shop' }).click();
    await expect(dialog(page)).toBeVisible();
  }

  test('closes the dialog alone', async ({ panel, page }) => {
    await renaming(panel, page);
    await page.keyboard.press('Escape');

    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Carpetas' })).toBeVisible();
  });

  test('closes the dialog alone after the screen turned under it', async ({ panel, page }) => {
    await renaming(panel, page);
    // The settings are drawn again for the narrow screen, and listen after the dialog from now on.
    await page.setViewportSize({ width: 600, height: 900 });
    await expect(page.getByRole('button', { name: 'Volver a Ajustes' })).toBeVisible();
    await effectsRun(page);

    await page.keyboard.press('Escape');

    await expect(dialog(page)).toHaveCount(0);
    // The page still open: the list behind it stays out of reach.
    await expect(page.locator('.settings-home[inert]')).toHaveCount(1);
  });
});
