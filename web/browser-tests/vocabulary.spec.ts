// What the panel calls a tmux window (spec vocabulary): an agent while one of its panes holds one, a
// terminal otherwise, in its menu, its closing, the counts of a space and the board.

import { card, expect, machine, space, test, win, type Fleet, type Panel } from './panel';

/** «shop» has two agents and a shell; «api», one window with an agent. */
function fleet(): Fleet {
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [
      win('@1', 1, 'plan', { agent: 'claude', state: 'busy' }),
      win('@2', 2, 'tests', { agent: 'claude', state: 'done' }),
      win('@3', 3, 'logs', { command: 'tail' }),
    ]),
    space('$2', 'api', 2, [win('@4', 1, 'endpoints', { agent: 'claude', state: 'busy' })]),
  ]);
  return { hosts: [linux], order: [['linux-box', 'shop'], ['linux-box', 'api']] };
}

/** The entries of a window's menu that name it. */
const named = (menu: string[]) => menu.filter((entry) => /^(Nuevo (agente|terminal)|Renombrar (agente|terminal|ventana)|Recargar|Cerrar (agente|terminal|ventana))/.test(entry));

async function openMenu(panel: Panel, row: string, button: string) {
  await panel.row(row).hover();
  await panel.page.getByRole('button', { name: button, exact: true }).click();
}

test('names the menu of a window after the agent it holds', async ({ panel }) => {
  await panel.open(fleet());

  await openMenu(panel, 'tests', 'Acciones del agente tests');

  expect(named(await panel.menu())).toEqual(['Recargar agente (.zshrc y el agente)', 'Renombrar agente', 'Nuevo terminal en este espacio', 'Cerrar agente']);
});

test('names the menu of a window with only a shell a terminal', async ({ panel }) => {
  await panel.open(fleet());

  await openMenu(panel, 'logs', 'Acciones del terminal logs');

  expect(named(await panel.menu())).toEqual(['Recargar terminal (.zshrc)', 'Renombrar terminal', 'Nuevo terminal en este espacio', 'Cerrar terminal']);
});

for (const [name, noun] of [
  ['tests', 'agente'],
  ['logs', 'terminal'],
] as const)
  test(`asks before closing the ${noun} «${name}» by that word`, async ({ panel, page }) => {
    await panel.open(fleet());
    await panel.row(name).hover();

    await page.getByRole('button', { name: `Cerrar el ${noun} ${name}` }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(`¿Cerrar el ${noun} «${name}»?`);
    await expect(dialog).toContainText('Se terminará lo que se esté ejecutando en él.');
    await expect(dialog.getByRole('button', { name: `Cerrar ${noun}` })).toBeVisible();
  });

test('counts the agents and the terminals of a space being closed', async ({ panel, page }) => {
  await panel.open(fleet());

  await page.locator('.spaces .session-head').filter({ hasText: 'shop' }).hover();
  await page.getByRole('button', { name: 'Acciones de shop' }).click();
  await page.getByRole('button', { name: /Cerrar espacio$/ }).click();

  await expect(page.getByRole('dialog')).toContainText('Se cerrarán sus 2 agentes y 1 terminal y todo lo que se esté ejecutando en ellos.');
});

const headerTip = async (panel: Panel, name: string) => {
  await panel.page.locator('.spaces .session-head').filter({ hasText: name }).hover();
  return panel.page.getByRole('tooltip');
};

test('counts the agents and the terminals of a space in the tooltip of its header', async ({ panel }) => {
  await panel.open(fleet());

  const tip = await headerTip(panel, 'shop');

  await expect(tip.locator('.tip-name')).toHaveText('shop');
  await expect(tip.locator('.tip-meta span')).toHaveText(['2 agentes y 1 terminal']);
});

test('names the machine of a space in the tooltip of its header when there are several', async ({ panel }) => {
  const { hosts, order } = fleet();
  const mac = machine('mac', 200, [space('$3', 'web', 1, [win('@5', 1, 'build', { command: 'make' })])]);
  await panel.open({ hosts: [...hosts, mac], order: [...order, ['mac', 'web']] });

  const tip = await headerTip(panel, 'shop');

  await expect(tip.locator('.tip-name')).toHaveText('shop');
  await expect(tip.locator('.tip-meta span')).toHaveText(['2 agentes y 1 terminal', 'linux-box']);
});

test('names no terminal when closing a space that has none', async ({ panel, page }) => {
  await panel.open(fleet());

  await panel.row('endpoints').hover();
  await page.getByRole('button', { name: 'Cerrar el espacio api' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Se cerrará 1 agente y todo lo que se esté ejecutando en él.');
  await expect(dialog).not.toContainText('terminal');
});

test('calls the windows view the grid, and the open windows of the search «Abiertos»', async ({ panel, page }) => {
  await panel.open(fleet());

  await page.getByRole('button', { name: 'Más' }).click();
  await page.getByRole('button', { name: /Cuadrícula$/ }).click();

  await expect(page.locator('.wv-name')).toHaveText('Cuadrícula');
  await expect(page.locator('.wv-sub')).toHaveText('4 abiertos');

  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.locator('.palette').getByRole('tab', { name: 'Abiertos' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.palette input')).toHaveAttribute('placeholder', 'Espacio, agente, comando o carpeta');
  await page.keyboard.press('Escape');
  await expect(page.locator('.palette')).toHaveCount(0);

  await page.getByRole('button', { name: 'Más' }).click();
  await expect(page.locator('.menu').getByRole('button', { name: /Cerrar la cuadrícula$/ })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test.skip(({ browserName }) => browserName === 'firefox', 'Playwright emulates no touch screen in Firefox');

  const folders = { settings: { commands: {}, folders: { 'linux-box': [{ name: 'shop', path: '/srv/shop' }] } } };

  test('offers «Terminal» for a window with no folder nor agent in «Nuevo agente», the three ways in one row', async ({ panel, page }) => {
    await panel.open({ ...fleet(), ...folders });

    await page.getByRole('button', { name: 'Nuevo agente en shop' }).click();

    const dialog = page.getByRole('dialog', { name: 'Nuevo agente' });
    const terminal = dialog.getByRole('button', { name: 'Terminal', exact: true });
    await expect(terminal).toHaveText('Terminal');
    await expect(terminal).toHaveAttribute('title', 'Un terminal sin carpeta ni agente');
    await expect(dialog.getByRole('button', { name: 'Carpeta temporal' })).toHaveAttribute('title', 'Para usar y tirar: se borra al cerrar el agente');
    const ways = await dialog.locator('.project-ways .btn').evaluateAll((buttons) => buttons.map((b) => ({ top: b.getBoundingClientRect().top, cut: b.scrollWidth > b.clientWidth })));
    expect(ways).toHaveLength(3);
    expect(new Set(ways.map((w) => w.top)).size).toBe(1);
    expect(ways.filter((w) => w.cut)).toEqual([]);
  });

  test('offers «Nuevo terminal» for a machine with no folders, which asks only for its name', async ({ panel, page }) => {
    await panel.open(fleet());

    await page.getByRole('button', { name: 'Nuevo terminal en shop' }).click();

    await expect(page.getByRole('dialog', { name: 'Nuevo terminal' })).toBeVisible();
  });
});

test.describe('on the board', () => {
  /** A card under way on the window «tests», whose agent goes on or has exited. */
  async function detail(panel: Panel, running: boolean) {
    const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [win('@2', 1, 'tests', running ? { agent: 'claude', state: 'busy' } : {})])]);
    await panel.open({ hosts: [linux], order: [['linux-box', 'shop']], tasks: [card('tests', linux, '@2')] });
    await panel.page.evaluate(() => (location.hash = '#/tasks'));
    await panel.page.locator('[data-task="tests"] .tb-card-hit').click();
    return panel.page.locator('.tb-detail');
  }

  test('offers «Ver agente» on a task whose window holds one, and calls its origin «Agente»', async ({ panel }) => {
    const open = await detail(panel, true);

    await expect(open.getByRole('button', { name: 'Ver agente' })).toBeVisible();
    await expect(open).toContainText('Agente · shop');
  });

  test('offers «Ver terminal» once its window holds no agent', async ({ panel }) => {
    const open = await detail(panel, false);

    await expect(open.getByRole('button', { name: 'Ver terminal' })).toBeVisible();
    await expect(open.getByRole('button', { name: 'Ver agente' })).toHaveCount(0);
  });
});
