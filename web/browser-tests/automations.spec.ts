// The tab «Automatizaciones» of the right column (spec automations, project-tree, palette): its
// list, the history of each one, the form of all of them, what the palette does with them, and
// how their messages are named elsewhere in the panel.

import type { Locator, Page } from '@playwright/test';
import { rowWords } from '../../shared/automation-list';
import { windowHref } from '../../shared/panel-links';
import { describeSchedule, limitSuggestions, whenText } from '../../shared/schedule';
import type { AccountsInfo, ActivityEvent, AgentRef, AutomationInfo, AutomationRun, ExtTargets } from '../../shared/types';
import { openBoard } from './board-fleet';
import { expect, machine, space, test, win, type Fleet, type Panel } from './panel';
import { carrying, mail, message as sentMessage, shop } from './shop-fleet';

const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [win('@1', 1, 'notes'), win('@2', 2, 'checkout', { agent: 'claude', state: 'idle' })])]);
const mac = machine('mac', 200, [space('$2', 'docs', 2, [win('@3', 1, 'writer', { agent: 'claude', state: 'busy' })])]);
const fleet: Fleet = { hosts: [linux, mac], order: [['linux-box', 'shop'], ['mac', 'docs']] };

const TARGETS: ExtTargets = {
  agents: ['claude', 'agy'],
  hosts: [
    { id: 'linux-box', name: 'linux-box', status: 'ok', agent: 'claude', spaces: [], folders: [{ name: 'shop', path: '/home/dev/shop', missing: false, children: [] }] },
    { id: 'mac', name: 'mac', status: 'ok', agent: 'claude', spaces: [], folders: [{ name: 'notes', path: '/Users/dev/notes', missing: false, children: [] }] },
  ],
};

/** `days` from now at `hour` o'clock, local time. */
const inDays = (days: number, hour = 3): number => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
};

/** The value of a date and time field for an epoch. */
const fieldValue = (t: number): string => {
  const d = new Date(t);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
};

type Launch = Extract<AutomationInfo, { does?: 'launch' }>;
type Message = Extract<AutomationInfo, { does: 'message' }>;

const launch = (name: string, more: Partial<Launch> = {}): Launch => ({
  id: name,
  name,
  enabled: true,
  host: 'linux-box',
  target: { folder: '/home/dev/shop' },
  prompt: 'sube las dependencias',
  worktree: false,
  skipPermissions: false,
  agent: 'claude',
  schedule: { kind: 'days', time: '03:00', days: [1, 2, 3, 4, 5] },
  nextRun: inDays(1),
  runs: [],
  ...more,
});

const WRITER: AgentRef = { host: 'mac', hostName: 'mac', space: 'docs', window: '@3', windowName: 'writer', pane: '%3', agent: 'claude', serverPid: 200 };

const message = (name: string, more: Partial<Message> = {}): Message => ({
  id: name,
  name,
  enabled: true,
  does: 'message',
  host: 'mac',
  to: WRITER,
  prompt: 'sigue con la tarea',
  schedule: { kind: 'days', time: '09:00', days: [1] },
  nextRun: inDays(2, 9),
  runs: [],
  ...more,
});

const ran = (more: Partial<AutomationRun> = {}): AutomationRun => ({ at: inDays(-1), status: 'launched', ...more });

const tab = (page: Page) => page.getByRole('tab', { name: 'Automatizaciones' });
const row = (page: Page, name: string | RegExp) => page.locator('.auto-row').filter({ has: page.getByRole('heading', { name, exact: typeof name === 'string' }) });
const names = (page: Page) => page.locator('.auto-row').getByRole('heading');
const newButton = (page: Page) => page.getByRole('button', { name: 'Nueva automatización' });
const actions = (page: Page, name: string) => page.getByRole('button', { name: `Acciones de ${name}`, exact: true });
const menuItem = (page: Page, label: string) => page.locator('.menu .menu-item').filter({ hasText: label });
const form = (page: Page, title = 'Nueva automatización') => page.getByRole('dialog', { name: title, exact: true });
const saveButton = (of: Locator) => of.getByRole('button', { name: 'Guardar', exact: true });
const does = (of: Locator, name: 'Lanzar un agente nuevo' | 'Escribir a un agente abierto') => of.getByRole('radiogroup', { name: 'Qué hace' }).getByRole('radio', { name });
const closeSwitch = (of: Locator) => of.getByRole('switch', { name: 'Cerrar las ejecuciones anteriores' });
const toastText = (page: Page) => page.locator('.toast-text');
const posted = (panel: Panel) => panel.posted.filter((p) => p.path.startsWith('/api/automations'));

/** Picks the option that reads `option` in the drop-down `name`. */
async function choose(page: Page, of: Locator, name: string, option: string | RegExp): Promise<void> {
  await of.getByRole('combobox', { name }).click();
  await page.getByRole('option').filter({ hasText: option }).click();
}

/** What the drop-down `name` offers. */
async function offered(page: Page, of: Locator, name: string): Promise<string[]> {
  await of.getByRole('combobox', { name }).click();
  const texts = await page.getByRole('option').allTextContents();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('option')).toHaveCount(0);
  return texts;
}

/** The panel with the right column on «Automatizaciones», and the machines and folders of the form. */
async function showing(panel: Panel, automations: AutomationInfo[] | null, { prefs = {}, path = '', hosts = fleet.hosts }: { prefs?: Record<string, unknown>; path?: string; hosts?: Fleet['hosts'] } = {}): Promise<void> {
  panel.answers['/api/targets'] = TARGETS;
  await panel.open({ ...fleet, hosts, automations }, { prefs: { padsTab: 'automations', ...prefs }, path });
}

/** Opens a window from the list: on a phone the list, which the fake panel waits for, is not on its route. */
async function goTo(page: Page, hash: string): Promise<void> {
  await page.evaluate((to) => {
    location.hash = to;
  }, hash);
}

/** Swipes the drawer of the right column in, from the right edge of the screen. */
async function swipeInColumn(page: Page): Promise<void> {
  // Events of our own: Playwright's touch screen only taps.
  await page.evaluate(() => {
    const edge = innerWidth - 5;
    for (const [type, x] of [['touchstart', edge], ['touchmove', edge - 100], ['touchmove', edge - 300], ['touchend', edge - 300]] as const) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : [{ clientX: x, clientY: 200 }] });
      document.body.dispatchEvent(event);
    }
  });
}

const phone = { hasTouch: true, viewport: { width: 390, height: 844 } };
const checkoutRoute = windowHref('linux-box', '@2');

test.describe('the tab of the right column', () => {
  test('is the third, holds the list and is kept on a reload, while «Notas» keeps only the notes', async ({ panel, page }) => {
    await panel.open({ ...fleet, automations: [launch('Deps')] });
    const tabs = page.getByRole('tablist', { name: 'Columna derecha' }).getByRole('tab');
    await expect(tabs).toHaveCount(3);
    await expect(page.getByRole('tab', { name: /^Notas/ })).toHaveAttribute('aria-selected', 'true');
    await expect(row(page, 'Deps')).toHaveCount(0);
    await expect(page.locator('.side-panel')).not.toContainText('Programados');

    await tab(page).click();

    await expect(tab(page)).toHaveAttribute('aria-selected', 'true');
    await expect(row(page, 'Deps')).toBeVisible();

    await page.reload();

    await expect(tab(page)).toHaveAttribute('aria-selected', 'true');
  });

  test('has its three buttons on the folded strip, and unfolds on the one pressed', async ({ panel, page }) => {
    await panel.open({ ...fleet, automations: [launch('Deps')] }, { prefs: { scratchpadsCollapsed: true } });
    const strip = page.getByRole('navigation', { name: 'Columna derecha plegada' });
    await expect(strip.locator('.pads-rail-btn')).toHaveCount(3);

    await strip.getByRole('button', { name: 'Automatizaciones' }).click();

    await expect(tab(page)).toHaveAttribute('aria-selected', 'true');
    await expect(row(page, 'Deps')).toBeVisible();
  });

  test('fits its three tabs in the narrowest column', async ({ panel, page }) => {
    await showing(panel, [launch('Dependencias nocturnas de todos los proyectos de la tienda en línea')], { prefs: { padsWidth: 240 } });

    await expect(tab(page)).toBeVisible();
    await expect(row(page, /Dependencias nocturnas/)).toBeVisible();
    const column = page.locator('.side-col');
    expect((await column.boundingBox())!.width).toBeLessThanOrEqual(241);
    expect(await column.evaluate((el) => [...el.querySelectorAll('*')].filter((c) => c.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).map((c) => c.className))).toEqual([]);
  });

  test.describe('on a phone', () => {
    test.use(phone);

    test('is in the drawer of the right column', async ({ panel, page }) => {
      await panel.open({ ...fleet, automations: [launch('Deps')] });
      await goTo(page, checkoutRoute);

      await swipeInColumn(page);
      await tab(page).tap();

      const drawer = page.locator('.drawer-scratchpads');
      await expect(drawer).toHaveClass(/open/);
      await expect(drawer.locator('.auto-row')).toBeInViewport();
    });

    test('is what the drawer opens on once it was the last tab shown', async ({ panel, page }) => {
      await panel.open({ ...fleet, automations: [launch('Deps')] }, { prefs: { padsTab: 'automations' } });
      await goTo(page, checkoutRoute);

      await swipeInColumn(page);

      const drawer = page.locator('.drawer-scratchpads');
      await expect(drawer).toHaveClass(/open/);
      await expect(tab(page)).toHaveAttribute('aria-selected', 'true');
      await expect(drawer.locator('.auto-row')).toBeInViewport();
    });
  });
});

test.describe('the list', () => {
  test('has those with a next run first, then those of a limit, the paused and the finished, each with its words', async ({ panel, page }) => {
    const limits = { kind: 'limits', hours: 6, left: 20 } as const;
    const list = [
      launch('Terminada', { schedule: { kind: 'once', at: inDays(-2) }, runs: [ran()], nextRun: null }),
      launch('Pausada', { enabled: false, nextRun: null }),
      message('Despues'),
      launch('Cupo', { schedule: limits, nextRun: null }),
      launch('Antes', { worktree: true, base: 'develop', runs: [ran({ status: 'error', message: 'La máquina no está conectada' })] }),
    ];
    await showing(panel, list);

    await expect(names(page)).toHaveText(['Antes', 'Despues', 'Cupo', 'Pausada', 'Terminada']);
    for (const a of list) {
      const words = rowWords(a, a.host);
      for (const line of [words.when, words.next, words.action]) await expect(row(page, a.name)).toContainText(line);
    }
    const failed = row(page, 'Antes').locator('.auto-last');
    await expect(failed).toContainText('Falló');
    await expect(failed).toContainText('La máquina no está conectada');
  });

  test('says what an automation is for while there is none, with the button of a new one', async ({ panel, page }) => {
    await showing(panel, []);

    await expect(page.locator('.side-panel')).toContainText('lanzan un agente o escriben a uno abierto');
    await expect(newButton(page)).toHaveCount(1);

    await newButton(page).click();

    await expect(form(page)).toBeVisible();
  });

  test('waits for the hub to send it, and follows what another device does', async ({ panel, page }) => {
    await showing(panel, null);
    await expect(page.locator('.side-panel')).toContainText('Cargando…');

    panel.show({ ...fleet, automations: [launch('Deps')] });
    await expect(names(page)).toHaveText(['Deps']);

    panel.show({ ...fleet, automations: [launch('Deps'), message('Seguir')] });

    await expect(names(page)).toHaveText(['Deps', 'Seguir']);
  });

  test('pauses and resumes a row with its switch, which is all it posts', async ({ panel, page }) => {
    await showing(panel, [launch('Deps'), message('Seguir', { enabled: false, nextRun: null })]);
    const on = (name: string) => page.getByRole('switch', { name: `${name} activa`, exact: true });
    await expect(on('Deps')).toBeChecked();
    await expect(on('Seguir')).not.toBeChecked();

    await on('Deps').click();
    await on('Seguir').press('Space');

    await expect.poll(() => posted(panel)).toEqual([
      { path: '/api/automations/Deps/enabled', body: { enabled: false } },
      { path: '/api/automations/Seguir/enabled', body: { enabled: true } },
    ]);
  });

  test('asks for a new time to resume a one-off whose time passed', async ({ panel, page }) => {
    await showing(panel, [launch('Vieja', { enabled: false, schedule: { kind: 'once', at: inDays(-1) }, nextRun: null })]);

    await page.getByRole('switch', { name: 'Vieja activa' }).click();

    const dialog = form(page, 'Editar automatización');
    await expect(dialog.getByLabel('Fecha y hora')).toHaveValue('');
    expect(posted(panel)).toEqual([]);
  });

  test('runs one now after confirming, saying where it launches, and says what became of it', async ({ panel, page }) => {
    await showing(panel, [launch('Deps')]);
    panel.answers['/api/automations/Deps/run'] = ran({ status: 'skipped', manual: true, message: 'La anterior seguía trabajando' });

    await actions(page, 'Deps').click();
    expect(await panel.menu()).toEqual(['Ejecutar ahora', 'Editar', 'Duplicar', 'Borrar']);
    await menuItem(page, 'Ejecutar ahora').click();

    const confirm = page.getByRole('dialog', { name: '¿Ejecutar «Deps» ahora?' });
    await expect(confirm).toContainText('Se lanza ahora en linux-box › /home/dev/shop.');
    expect(posted(panel)).toEqual([]);
    await confirm.getByRole('button', { name: 'Ejecutar' }).click();

    await expect(toastText(page)).toHaveText('«Deps» · Saltada: La anterior seguía trabajando');
    expect(posted(panel)).toEqual([{ path: '/api/automations/Deps/run', body: {} }]);
  });

  test('says of the last run that it is being launched, and keeps the warning of one that was, also when run by hand', async ({ panel, page }) => {
    const notice = 'twb no ha reconocido el agente en el terminal: comprueba en él que ha arrancado';
    await showing(panel, [launch('Deps', { runs: [ran({ status: 'launching', manual: true })] }), launch('Tests', { runs: [ran({ notice })] })]);

    await expect(row(page, 'Deps').locator('.auto-last')).toContainText('Lanzándose');
    await expect(row(page, 'Tests').locator('.auto-last')).toContainText(notice);

    panel.answers['/api/automations/Deps/run'] = ran({ manual: true, notice });
    await actions(page, 'Deps').click();
    await menuItem(page, 'Ejecutar ahora').click();
    await page.getByRole('dialog', { name: '¿Ejecutar «Deps» ahora?' }).getByRole('button', { name: 'Ejecutar' }).click();

    await expect(page.locator('.toast-text')).toHaveText(`«Deps» · Lanzada: ${notice}`);
  });

  test('says that a message is written to its agent when it runs one now, and its failure', async ({ panel, page }) => {
    await showing(panel, [message('Seguir')]);
    panel.answers['/api/automations/Seguir/run'] = ran({ status: 'error', manual: true, message: 'La máquina no está conectada' });

    await actions(page, 'Seguir').click();
    await menuItem(page, 'Ejecutar ahora').click();

    const confirm = page.getByRole('dialog', { name: '¿Ejecutar «Seguir» ahora?' });
    await expect(confirm).toContainText('Se escribe ahora a «writer», del espacio «docs» en mac.');
    await confirm.getByRole('button', { name: 'Ejecutar' }).click();

    await expect(page.locator('.toast-error .toast-text')).toHaveText('«Seguir» · Falló: La máquina no está conectada');
  });

  test('deletes one after confirming', async ({ panel, page }) => {
    await showing(panel, [launch('Deps')]);

    await actions(page, 'Deps').click();
    await menuItem(page, 'Borrar').click();
    const confirm = page.getByRole('dialog', { name: '¿Borrar «Deps»?' });
    await expect(confirm).toBeVisible();
    expect(posted(panel)).toEqual([]);
    await confirm.getByRole('button', { name: 'Borrar' }).click();

    await expect.poll(() => posted(panel)).toEqual([{ path: '/api/automations/Deps/delete', body: {} }]);
  });

  test('offers only to duplicate or delete a one-off that has run, whose copy asks for a new time', async ({ panel, page }) => {
    await showing(panel, [launch('Informe', { schedule: { kind: 'once', at: inDays(-1) }, runs: [ran()], nextRun: null })]);
    await expect(row(page, 'Informe').getByRole('switch')).toHaveCount(0);

    await actions(page, 'Informe').click();
    expect(await panel.menu()).toEqual(['Duplicar', 'Borrar']);
    await menuItem(page, 'Duplicar').click();

    const dialog = form(page);
    await expect(dialog.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Informe');
    await expect(dialog.getByRole('textbox', { name: 'Prompt' })).toHaveValue('sube las dependencias');
    await expect(dialog.getByRole('combobox', { name: 'Cuándo' })).toContainText('Una vez');
    await expect(dialog.getByLabel('Fecha y hora')).toHaveValue('');
    await expect(saveButton(dialog)).toBeDisabled();

    const at = inDays(3, 10);
    await dialog.getByLabel('Fecha y hora').fill(fieldValue(at));
    await saveButton(dialog).click();

    await expect.poll(() => posted(panel)).toHaveLength(1);
    expect(posted(panel)[0]!.body).toMatchObject({ name: 'Informe', enabled: true, schedule: { kind: 'once', at } });
    expect(posted(panel)[0]!.body).not.toHaveProperty('id');
    await expect(dialog).toHaveCount(0);
  });

  test('closes its form with an Escape pressed as soon as it shows', async ({ panel, page }) => {
    await showing(panel, [launch('Deps')]);
    // Before any frame: the observer runs as soon as the form is in the page.
    await page.evaluate(() => {
      new MutationObserver((_, observer) => {
        if (!document.querySelector('[role="dialog"][aria-label="Editar automatización"]')) return;
        observer.disconnect();
        dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      }).observe(document.body, { childList: true, subtree: true });
    });

    await actions(page, 'Deps').click();
    await menuItem(page, 'Editar').click();

    await expect(form(page, 'Editar automatización')).toHaveCount(0);
  });

  test('is all reached with the keyboard', async ({ panel, page }) => {
    await showing(panel, [launch('Deps', { runs: [ran()] })]);

    await actions(page, 'Deps').focus();
    await page.keyboard.press('Enter');
    await menuItem(page, 'Editar').focus();
    await page.keyboard.press('Enter');
    await expect(form(page, 'Editar automatización')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(form(page, 'Editar automatización')).toHaveCount(0);

    const history = row(page, 'Deps').getByRole('button', { name: 'Historial (1)' });
    await history.focus();
    await page.keyboard.press('Enter');

    await expect(history).toHaveAttribute('aria-expanded', 'true');
  });

  test.describe('on a phone', () => {
    test.use(phone);

    test('is all reached with a finger, on targets a finger hits', async ({ panel, page }) => {
      await showing(panel, [launch('Deps', { runs: [ran()] })]);
      await goTo(page, checkoutRoute);
      await swipeInColumn(page);
      const own = row(page, 'Deps');
      await expect(own).toBeInViewport();

      for (const target of [own.getByRole('switch'), actions(page, 'Deps'), own.getByRole('button', { name: 'Historial (1)' }), newButton(page)]) {
        const box = (await target.boundingBox())!;
        // Firefox gives a height of 44 px as 43.99998.
        expect(Math.round(box.height)).toBeGreaterThanOrEqual(44);
        expect(Math.round(box.width)).toBeGreaterThanOrEqual(44);
      }
      await actions(page, 'Deps').tap();
      await menuItem(page, 'Editar').tap();

      await expect(form(page, 'Editar automatización')).toBeVisible();
    });
  });
});

test.describe('the history', () => {
  const runs: AutomationRun[] = [
    ran({ at: inDays(-1), status: 'skipped', message: 'La anterior seguía trabajando', session: '$1', window: '@2', pane: '%2', host: 'linux-box', serverPid: 100 }),
    ran({ at: inDays(-2), status: 'error', message: 'La máquina no está conectada' }),
    ran({ at: inDays(-3), manual: true, window: '@2', pane: '%2', serverPid: 100, host: 'linux-box' }),
    ran({ at: inDays(-4), window: '@9', serverPid: 100, closed: true }),
    ran({ at: inDays(-5), window: '@1', serverPid: 100, kept: 'tiene 2 commits sin subir' }),
    // Of an earlier tmux server, which gave the window '@1' to another agent.
    ran({ at: inDays(-6), window: '@1', serverPid: 99 }),
  ];

  const open = async (panel: Panel) => {
    await showing(panel, [launch('Deps', { runs })]);
    await row(panel.page, 'Deps').getByRole('button', { name: 'Historial (6)' }).click();
    return panel.page.getByRole('list', { name: 'Historial de Deps' }).getByRole('listitem');
  };

  test('says of each run when it was, how it ended and what became of its window', async ({ panel }) => {
    const entries = await open(panel);

    await expect(entries).toHaveCount(6);
    await expect(entries.nth(0)).toContainText(`Saltada ${whenText(runs[0]!.at)}: La anterior seguía trabajando`);
    await expect(entries.nth(1)).toContainText(`Falló ${whenText(runs[1]!.at)}: La máquina no está conectada`);
    await expect(entries.nth(2)).toContainText(`Lanzada ${whenText(runs[2]!.at)} (a mano)`);
    await expect(entries.nth(3)).toContainText('Cerrada por una ejecución posterior');
    await expect(entries.nth(4)).toContainText('Se ha dejado abierta: tiene 2 commits sin subir');
  });

  test('goes to the window of a run that is still open', async ({ panel, page }) => {
    const entries = await open(panel);
    const go = (i: number) => entries.nth(i).getByRole('button', { name: /^Ir al/ });
    await expect(go(1)).toHaveCount(0);
    await expect(go(3)).toHaveCount(0);
    await expect(go(5)).toHaveCount(0);
    await expect(go(4)).toHaveText('Ir al terminal');
    await expect(go(2)).toHaveText('Ir al agente');

    await go(2).click();

    await expect.poll(() => page.evaluate(() => location.hash)).toBe(windowHref('linux-box', '@2', '%2'));
  });

  /** A run skipped as the agent of an earlier one was at work, as the hub sends it: with that agent's window. */
  const skipped = (more: Partial<AutomationRun>) => ran({ status: 'skipped', message: 'La anterior seguía trabajando', session: '$1', window: '@2', pane: '%2', host: 'linux-box', serverPid: 100, ...more });

  const historyOf = async (panel: Panel, automation: AutomationInfo) => {
    await showing(panel, [automation]);
    await row(panel.page, 'Deps').getByRole('button', { name: /^Historial/ }).click();
    return panel.page.getByRole('list', { name: 'Historial de Deps' }).getByRole('listitem');
  };

  test('gives a skipped run no button once its tmux server has gone, nor when it does not say which it was', async ({ panel }) => {
    // Another server now, and one kept before the server of a skip was.
    const entries = await historyOf(panel, launch('Deps', { runs: [skipped({ window: '@1', pane: '%1', serverPid: 99 }), skipped({ serverPid: undefined })] }));

    await expect(entries).toHaveCount(2);
    await expect(entries.getByRole('button', { name: /^Ir al/ })).toHaveCount(0);
  });

  test('goes from a skipped run to the machine of its window, not to the one the automation has moved to', async ({ panel, page }) => {
    const entries = await historyOf(panel, launch('Deps', { host: 'mac', target: { folder: '/Users/dev/notes' }, runs: [skipped({})] }));

    await entries.nth(0).getByRole('button', { name: 'Ir al agente' }).click();

    await expect.poll(() => page.evaluate(() => location.hash)).toBe(windowHref('linux-box', '@2', '%2'));
  });

  test.describe('on a phone', () => {
    test.use(phone);

    test('closes the drawer on the way to the window', async ({ panel, page }) => {
      await showing(panel, [launch('Deps', { runs })]);
      await goTo(page, windowHref('linux-box', '@1'));
      await swipeInColumn(page);
      await row(page, 'Deps').getByRole('button', { name: 'Historial (6)' }).tap();

      await page.getByRole('list', { name: 'Historial de Deps' }).getByRole('listitem').nth(2).getByRole('button', { name: 'Ir al agente' }).tap();

      await expect(page.locator('.drawer-scratchpads')).not.toHaveClass(/open/);
      await expect.poll(() => page.evaluate(() => location.hash)).toBe(windowHref('linux-box', '@2', '%2'));
    });
  });
});

test.describe('the form', () => {
  const opened = async (panel: Panel, automations: AutomationInfo[] = [], prefs: Record<string, unknown> = {}) => {
    await showing(panel, automations, { prefs });
    await newButton(panel.page).click();
    return form(panel.page);
  };

  /** Fills what a launch needs, on the folder of `linux-box`. */
  const fill = async (page: Page, dialog: Locator) => {
    await dialog.getByRole('textbox', { name: 'Nombre' }).fill('Repaso');
    await choose(page, dialog, 'Carpeta', 'shop');
    await dialog.getByRole('textbox', { name: 'Prompt' }).fill('repasa los tests');
  };

  const BASE = { name: 'Repaso', enabled: true, does: 'launch', host: 'linux-box', target: { folder: '/home/dev/shop' }, prompt: 'repasa los tests', worktree: false, skipPermissions: false, agent: 'claude' };

  test('starts a new one launching once, with no folder nor machine, and saves a one-off', async ({ panel, page }) => {
    const dialog = await opened(panel);
    await expect(does(dialog, 'Lanzar un agente nuevo')).toBeChecked();
    await expect(dialog.getByRole('combobox', { name: 'Cuándo' })).toContainText('Una vez');
    await expect(dialog.getByRole('combobox', { name: 'Carpeta' })).toContainText('Elige una carpeta…');
    await expect(closeSwitch(dialog)).toHaveCount(0);

    await fill(page, dialog);
    await expect(saveButton(dialog)).toBeDisabled();
    const at = inDays(2, 10);
    await dialog.getByLabel('Fecha y hora').fill(fieldValue(at));
    await expect(dialog).toContainText(`Se ejecutará el ${whenText(at)}.`);
    await saveButton(dialog).click();

    await expect.poll(() => posted(panel)).toEqual([{ path: '/api/automations', body: { ...BASE, schedule: { kind: 'once', at } } }]);
    await expect(dialog).toHaveCount(0);
  });

  test('says that a time already passed, and saves nothing', async ({ panel, page }) => {
    const dialog = await opened(panel);
    await fill(page, dialog);

    await dialog.getByLabel('Fecha y hora').fill(fieldValue(inDays(-1)));

    await expect(dialog).toContainText('Esa hora ya ha pasado');
    await expect(saveButton(dialog)).toBeDisabled();
  });

  test('has days and a time, every N hours and cron, with the next runs in words', async ({ panel, page }) => {
    const dialog = await opened(panel);
    await fill(page, dialog);
    const when = (option: string) => choose(page, dialog, 'Cuándo', option);

    await when('Días y hora');
    await expect(dialog).toContainText(/Próximas: .+ · .+ · .+/);
    await expect(closeSwitch(dialog)).toBeChecked();
    await dialog.getByRole('group', { name: 'Días' }).getByRole('button', { pressed: true }).first().click();
    await dialog.getByLabel('Hora', { exact: true }).fill('07:30');
    await saveButton(dialog).click();
    await expect.poll(() => posted(panel).at(-1)?.body).toEqual({ ...BASE, schedule: { kind: 'days', days: [2, 3, 4, 5], time: '07:30' }, closeEarlier: true });

    await newButton(page).click();
    await fill(page, dialog);
    await when('Cada N horas');
    await choose(page, dialog, 'Horas', /^8 h/);
    await dialog.getByLabel('Minuto').fill('15');
    await closeSwitch(dialog).click();
    await saveButton(dialog).click();
    await expect.poll(() => posted(panel).at(-1)?.body).toEqual({ ...BASE, schedule: { kind: 'every', hours: 8, minute: 15 } });

    await newButton(page).click();
    await fill(page, dialog);
    await when('Cron');
    const cron = dialog.getByRole('textbox', { name: 'Expresión cron' });
    await cron.fill('0 25 * * *');
    await expect(dialog.locator('.settings-state')).toContainText(/hora/i);
    await expect(saveButton(dialog)).toBeDisabled();
    await cron.fill('30 2 * * 0');
    await expect(dialog).toContainText(/Próximas: /);
    await saveButton(dialog).click();
    await expect.poll(() => posted(panel).at(-1)?.body).toEqual({ ...BASE, schedule: { kind: 'cron', expr: '30 2 * * 0' }, closeEarlier: true });
  });

  test('has «Antes del reinicio semanal», with its hours and what is left', async ({ panel, page }) => {
    const dialog = await opened(panel);
    await fill(page, dialog);

    await choose(page, dialog, 'Cuándo', 'Antes del reinicio semanal');
    const hours = dialog.getByLabel('Horas antes del reinicio');
    const left = dialog.getByLabel('Porcentaje que debe quedar');
    await expect(hours).toHaveValue('6');
    await expect(left).toHaveValue('20');
    await hours.fill('12');
    await left.fill('30');
    const schedule = { kind: 'limits', hours: 12, left: 30 } as const;
    await expect(dialog).toContainText(`Se ejecutará ${describeSchedule(schedule)}.`);
    await expect(closeSwitch(dialog)).toBeChecked();
    await hours.fill('');
    await expect(saveButton(dialog)).toBeDisabled();
    await hours.fill('12');
    await saveButton(dialog).click();

    await expect.poll(() => posted(panel).at(-1)?.body).toEqual({ ...BASE, schedule, closeEarlier: true });
  });

  test('does not offer the limits with Antigravity', async ({ panel, page }) => {
    const dialog = await opened(panel);
    await fill(page, dialog);
    await choose(page, dialog, 'Cuándo', 'Antes del reinicio semanal');

    await choose(page, dialog, 'Agente', 'Antigravity');

    await expect(dialog.getByRole('combobox', { name: 'Cuándo' })).toContainText('Días y hora');
    await expect(dialog).toContainText('solo con Claude Code');
    expect((await offered(page, dialog, 'Cuándo')).join()).not.toContain('reinicio semanal');
  });

  test('suggests times for a one-off from the limits of the account of the machine, and only fills them in', async ({ panel, page }) => {
    const now = Date.now();
    const resets = { five: Math.round((now + 5 * 3_600_000) / 1000), seven: Math.round((now + 72 * 3_600_000) / 1000) };
    const accounts: AccountsInfo = {
      list: [{ id: 'a:1', alias: 'work', email: 'dev@example.test', activeOn: ['linux-box'], mislabelledOn: [], spare: 0, needsLogin: false, usage: { t: Math.round(now / 1000), fiveHour: { pct: 10, resetsAt: resets.five }, sevenDay: { pct: 20, resetsAt: resets.seven } } }],
      hosts: [],
      switching: [],
    } as unknown as AccountsInfo;
    const dialog = await opened(panel);
    panel.showAccounts(accounts);
    await fill(page, dialog);
    const suggestions = dialog.getByRole('group', { name: 'Horas sugeridas por los límites de la cuenta' }).getByRole('button');
    const expected = limitSuggestions(now, resets.five * 1000, resets.seven * 1000);
    await expect(suggestions).toHaveCount(expected.length);

    await suggestions.first().click();

    await expect(dialog.getByLabel('Fecha y hora')).toHaveValue(fieldValue(expected[0]!.at));
    await expect(dialog.getByRole('combobox', { name: 'Cuándo' })).toContainText('Una vez');
    expect(posted(panel)).toEqual([]);
  });

  test('writes to an agent chosen among those open on two machines', async ({ panel, page }) => {
    const dialog = await opened(panel);
    await does(dialog, 'Escribir a un agente abierto').click();
    await expect(dialog.getByRole('combobox', { name: 'Carpeta' })).toHaveCount(0);
    const agents = await offered(page, dialog, 'Agente');
    expect(agents.join('\n')).toContain('checkout');
    expect(agents.join('\n')).toContain('writer');
    expect(agents.join('\n')).not.toContain('notes');

    await dialog.getByRole('textbox', { name: 'Nombre' }).fill('Seguir');
    await choose(page, dialog, 'Agente', 'writer');
    await expect(dialog.getByRole('combobox', { name: 'Agente' })).toContainText('writer');
    await dialog.getByRole('textbox', { name: 'Mensaje' }).fill('sigue con la tarea');
    await choose(page, dialog, 'Cuándo', 'Días y hora');
    await expect(closeSwitch(dialog)).toHaveCount(0);
    await saveButton(dialog).click();

    await expect.poll(() => posted(panel).at(-1)?.body).toEqual({
      name: 'Seguir',
      enabled: true,
      does: 'message',
      host: 'mac',
      to: WRITER,
      prompt: 'sigue con la tarea',
      schedule: { kind: 'days', days: [1, 2, 3, 4, 5], time: '18:00' },
    });
  });

  test('refuses a message that the agents could not take', async ({ panel, page }) => {
    const dialog = await opened(panel);
    await does(dialog, 'Escribir a un agente abierto').click();
    await dialog.getByRole('textbox', { name: 'Nombre' }).fill('Seguir');
    await choose(page, dialog, 'Agente', 'writer');
    await dialog.getByLabel('Fecha y hora').fill(fieldValue(inDays(1)));

    await dialog.getByRole('textbox', { name: 'Mensaje' }).fill('[twb] no');

    await expect(dialog.locator('.settings-state')).toContainText('[twb]');
    await expect(saveButton(dialog)).toBeDisabled();
  });

  test('keeps the agent that has closed, which it says will be opened again', async ({ panel, page }) => {
    const closed: AgentRef = { ...WRITER, window: null, pane: null, windowName: 'tests', closed: { serverPid: 200, window: '@7' } };
    await showing(panel, [message('Seguir', { to: closed })]);

    await actions(page, 'Seguir').click();
    await menuItem(page, 'Editar').click();
    const dialog = form(page, 'Editar automatización');
    await expect(dialog.getByRole('combobox', { name: 'Agente' })).toContainText('tests');
    await expect(dialog).toContainText('Está cerrado: al ejecutarse se volverá a abrir.');
    await dialog.getByRole('textbox', { name: 'Mensaje' }).fill('retómalo');
    await saveButton(dialog).click();

    await expect.poll(() => posted(panel).at(-1)?.body).toMatchObject({ id: 'Seguir', does: 'message', host: 'mac', to: closed, prompt: 'retómalo' });
  });

  const notOpen: [string, Fleet['hosts'][number], string][] = [
    ['its machine is not connected', { ...mac, status: 'error' }, 'Su máquina no está conectada ahora.'],
    ['no agent runs in its window', { ...mac, sessions: [space('$2', 'docs', 2, [win('@3', 1, 'writer')])] }, 'En su ventana no hay ningún agente ahora.'],
  ];
  for (const [why, now, said] of notOpen) {
    test(`keeps an agent that is not open as ${why}, and says so`, async ({ panel, page }) => {
      await showing(panel, [message('Seguir')], { hosts: [linux, now] });

      await actions(page, 'Seguir').click();
      await menuItem(page, 'Editar').click();
      const dialog = form(page, 'Editar automatización');
      await expect(dialog.getByRole('combobox', { name: 'Agente' })).toContainText('writer');
      await expect(dialog.locator('.settings-state')).toHaveText(said);
      await saveButton(dialog).click();

      await expect.poll(() => posted(panel).at(-1)?.body).toMatchObject({ id: 'Seguir', to: WRITER });
    });
  }

  test('keeps the identity and the switch off of what is edited, as stored', async ({ panel, page }) => {
    await showing(panel, [launch('Deps', { enabled: false, nextRun: null, schedule: { kind: 'once', at: inDays(4) } })]);

    await actions(page, 'Deps').click();
    await menuItem(page, 'Editar').click();
    const dialog = form(page, 'Editar automatización');
    await expect(dialog.getByLabel('Fecha y hora')).toHaveValue(fieldValue(inDays(4)));
    await expect(dialog.getByRole('combobox', { name: 'Carpeta' })).toContainText('shop');
    await choose(page, dialog, 'Cuándo', 'Días y hora');
    await expect(closeSwitch(dialog)).not.toBeChecked();
    await saveButton(dialog).click();

    await expect.poll(() => posted(panel).at(-1)?.body).toEqual({
      ...BASE,
      id: 'Deps',
      name: 'Deps',
      enabled: false,
      prompt: 'sube las dependencias',
      schedule: { kind: 'days', days: [1, 2, 3, 4, 5], time: '18:00' },
    });
  });

  test('saves over what another device and the hub changed meanwhile, without undoing it', async ({ panel, page }) => {
    await showing(panel, [message('Seguir')]);
    await actions(page, 'Seguir').click();
    await menuItem(page, 'Editar').click();
    const dialog = form(page, 'Editar automatización');
    await dialog.getByRole('textbox', { name: 'Mensaje' }).fill('retómalo');

    const renamed = { ...WRITER, windowName: 'redactor' };
    panel.show({ ...fleet, automations: [message('Seguir', { enabled: false, nextRun: null, to: renamed })] });
    await expect(row(page, 'Seguir')).toContainText('Pausada');
    await saveButton(dialog).click();

    await expect.poll(() => posted(panel).at(-1)?.body).toMatchObject({ id: 'Seguir', enabled: false, to: renamed, prompt: 'retómalo' });
  });

  test('shows why the hub refuses it, and stays open', async ({ panel, page }) => {
    const dialog = await opened(panel);
    await page.route('**/api/automations', (route) => route.fulfill({ status: 400, json: { error: 'Esa carpeta ya no está en los Ajustes de la máquina' } }));
    await fill(page, dialog);
    await dialog.getByLabel('Fecha y hora').fill(fieldValue(inDays(1)));

    await saveButton(dialog).click();

    await expect(dialog.getByRole('alert')).toHaveText('Esa carpeta ya no está en los Ajustes de la máquina');
    await expect(saveButton(dialog)).toBeEnabled();
  });
});

test.describe('the palette', () => {
  const palette = async (page: Page) => {
    await page.getByRole('button', { name: 'Buscar' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Buscar' });
    await dialog.getByRole('tab', { name: 'Acciones' }).click();
    return dialog;
  };
  const item = (of: Locator, label: string) => of.locator('.menu-item').filter({ hasText: label });

  test('runs an automation that is not finished, after confirming', async ({ panel, page }) => {
    await panel.open({ ...fleet, automations: [launch('Deps'), launch('Informe', { schedule: { kind: 'once', at: inDays(-1) }, runs: [ran()], nextRun: null })] });
    panel.answers['/api/automations/Deps/run'] = ran({ manual: true });

    const dialog = await palette(page);
    await expect(item(dialog, 'Ejecutar «Informe»')).toHaveCount(0);
    await item(dialog, 'Ejecutar «Deps»').click();
    await page.getByRole('dialog', { name: '¿Ejecutar «Deps» ahora?' }).getByRole('button', { name: 'Ejecutar' }).click();

    await expect(toastText(page)).toHaveText('«Deps» · Lanzada');
  });

  test('opens the form of a new one', async ({ panel, page }) => {
    panel.answers['/api/targets'] = TARGETS;
    await panel.open(fleet);

    await item(await palette(page), 'Nueva automatización').click();

    await expect(form(page)).toBeVisible();
  });

  test('shows the tab, unfolding the column', async ({ panel, page }) => {
    await panel.open({ ...fleet, automations: [launch('Deps')] }, { prefs: { scratchpadsCollapsed: true } });

    await item(await palette(page), 'Ver las automatizaciones').click();

    await expect(tab(page)).toHaveAttribute('aria-selected', 'true');
    await expect(row(page, 'Deps')).toBeVisible();
  });

  test('has its other actions before the hub sends the list', async ({ panel, page }) => {
    await panel.open({ ...fleet, automations: null });

    const dialog = await palette(page);

    await expect(item(dialog, 'Nueva automatización')).toBeVisible();
    await expect(item(dialog, 'Nuevo espacio')).toBeVisible();
  });

  test.describe('on a phone', () => {
    test.use(phone);

    test('shows the tab in the drawer of the right column', async ({ panel, page }) => {
      await panel.open({ ...fleet, automations: [launch('Deps')] });

      await item(await palette(page), 'Ver las automatizaciones').click();

      await expect(page.locator('.drawer-scratchpads')).toHaveClass(/open/);
      await expect(page.locator('.drawer-scratchpads .auto-row')).toBeInViewport();
    });
  });
});

test('does not load a new build over the open form', async ({ panel, page, hub }) => {
  await showing(panel, []);
  await newButton(page).click();
  await form(page).getByRole('textbox', { name: 'Nombre' }).fill('Repaso');
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  let asked = 0;
  await page.route(`${hub.origin}/`, (route) => {
    asked++;
    return route.fulfill({ contentType: 'text/html', body: '<script type="module" src="/assets/index-another.js"></script>' });
  });
  await page.evaluate(() => {
    (window as unknown as { kept: boolean }).kept = true;
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  });
  const kept = () => page.evaluate(() => !!(window as unknown as { kept?: boolean }).kept);

  panel.drop();
  await expect.poll(() => asked).toBeGreaterThan(0);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
  await expect(form(page)).toBeVisible();
  expect(await kept()).toBe(true);

  // With the form closed nothing holds it.
  await form(page).getByRole('button', { name: 'Cancelar' }).click();

  await expect.poll(kept).toBe(false);
});

test.describe('the automation as the sender of a message', () => {
  const from = { automation: 'a1', name: 'Seguir' };
  const card = (page: Page) => page.locator('.tb-card[data-task="tests"]');
  const received = (page: Page) => card(page).locator(':scope > button.tb-msg');

  /** The board of the shop with a message of the automation delivered to «tests». */
  async function delivered(panel: Panel, page: Page): Promise<void> {
    const fleet = shop();
    panel.talks.tests = [sentMessage(fleet, 4, 'checkout', 'tests', { from, text: 'Sigue con la lista', status: 'delivered', decidedAt: Date.now(), endedAt: Date.now(), by: 'automation' })];
    await openBoard(panel, page, carrying(fleet, mail(fleet, 4, 'checkout', 'tests', { from, text: 'Sigue con la lista' })));
    // A phone shows one column at a time.
    await expect(received(page)).toBeVisible();
  }

  test('is named on the card of the agent that received it', async ({ panel, page }) => {
    await delivered(panel, page);

    await expect(received(page).locator('.tb-msg-who')).toHaveText('De Seguir');
  });

  test('is named in the conversation, with no mascot, nothing to answer and no card that is missing', async ({ panel, page }) => {
    await delivered(panel, page);
    await received(page).click();

    const talk = page.getByRole('dialog', { name: 'Conversación de tests' });
    const said = talk.locator('.tb-talk-row');
    await expect(said).toHaveCount(1);
    await expect(said.locator('.tb-talk-head b')).toHaveText('Seguir');
    await expect(said.locator('.tb-talk-head')).toHaveAttribute('title', 'automatización «Seguir»');
    await expect(said.getByRole('img')).toHaveCount(0);
    await expect(said.locator('.agent-btns')).toHaveCount(0);
    await expect(talk.locator('.tb-talk-note')).toHaveCount(0);
  });

  test('is named by «Actividad» when it could not deliver it', async ({ panel, page }) => {
    const failed: ActivityEvent = { id: 1, at: Date.now(), kind: 'error', source: 'automation', host: 'mac', hostName: 'mac', windowName: 'Seguir', text: 'La máquina no está conectada' };
    await panel.open({ ...fleet, activity: [failed] });

    await page.getByRole('button', { name: 'Buscar' }).first().click();
    await page.getByRole('tab', { name: 'Acciones' }).click();
    await page.getByRole('dialog', { name: 'Buscar' }).locator('.menu-item', { hasText: 'Actividad' }).click();

    const entry = page.locator('.activity-row');
    await expect(entry).toContainText('Seguir');
    await expect(entry).toContainText('Automatización fallida: La máquina no está conectada');
  });
});
