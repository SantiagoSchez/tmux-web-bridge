// Dictating the prompt of a launch form of the panel (prompt-dictation): the 🎤 beside its label,
// the keys while a form is open, the wait before it launches and what a failed dictation leaves.
// The hub is the test's, and the microphone the browser's fake one.

import type { Locator, Page } from '@playwright/test';
import { NO_STATS_SHOWN } from '../../shared/machine-stats';
import type { AutomationInfo, BoardTask, HubSettings, ScheduledMessage } from '../../shared/types';
import { blockedMicrophone, microphone, playDictation, type PlayedDictation } from './dictation-hub';
import { expect, machine, space, test, terminals, win, type Fleet, type Panel } from './panel';

const FOLDER = { name: 'my-app', path: '/srv/my-app', missing: false, children: [] };
const place = { host: 'linux-box', target: { folder: '/srv/my-app' } };
const launched = { skipPermissions: false, agent: 'claude' as const };

const card: BoardTask = {
  id: 'card',
  origin: { kind: 'trello', card: 'c1', shortLink: 'AbC', idShort: 12, board: { id: 'b1', name: 'Shop' }, title: 'Add the dark mode', url: 'https://trello.com/c/AbC' },
  ...place,
  ...launched,
  prompt: 'Empieza por el servidor.',
  column: 'inbox',
  addedAt: 1,
  warnings: [],
};
const message: ScheduledMessage = { id: 's1', name: 'Repasar', ...place, ...launched, prompt: 'Repasa los tests.', worktree: false, at: Date.UTC(2099, 0, 1), status: 'pending' };
const automation: AutomationInfo = { id: 'a1', name: 'Dependencias', enabled: true, ...place, ...launched, prompt: 'Sube las dependencias.', worktree: false, schedule: { kind: 'days', days: [1], time: '18:00' }, nextRun: null, runs: [] };

/** On «linux-box», the space «shop» with Claude Code waiting, and what the forms read. */
function fleet(): Fleet {
  const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [win('@1', 1, 'shop', { agent: 'claude', state: 'done' })])]);
  return { hosts: [linux], order: [['linux-box', 'shop']], tasks: [card], scheduled: [message] };
}

/** The panel at `path`, with the dictation ready and on unless `settings` says otherwise. */
async function start(panel: Panel, { path = '', settings = {}, heldMicrophone = false }: { path?: string; settings?: Partial<HubSettings>; heldMicrophone?: boolean } = {}) {
  panel.answers['/api/targets'] = { hosts: [{ id: 'linux-box', name: 'linux-box', status: 'ok', spaces: [{ id: '$1', name: 'shop', windows: 1 }], folders: [FOLDER] }] };
  panel.answers['/api/automations'] = [automation];
  panel.actions.listProjects = { folders: [FOLDER], home: '/home/demo' };
  panel.actions.listWorktrees = { repo: true, branch: 'main', worktrees: [] };
  panel.actions.listBranches = { repo: true, base: 'main', branches: ['main'] };
  const sockets = await playDictation(panel.page);
  const mics = await microphone(panel.page, { held: heldMicrophone });
  const term = await terminals(panel.page);
  await panel.open(fleet(), { path });
  // With a folder of its own, «Nuevo espacio» is the list of folders; «Ajustes» reads what the load shows.
  const folders = { 'linux-box': [{ name: FOLDER.name, path: FOLDER.path }] };
  const show = (more: Partial<HubSettings>) =>
    panel.showSettings({ folders, machineStatsShow: NO_STATS_SHOWN, dictation: true, dictationButton: 'toggle', ...settings, ...more });
  panel.showDictation({ state: 'ready', llm: 'unset' });
  show({});
  return { sockets, mics, term, show };
}

interface Form {
  form: Locator;
  prompt: Locator;
  /** What launches, adds or saves. */
  launches: Locator[];
}

function formOf(form: Locator, label: string, launches: string[]): Form {
  return { form, prompt: form.getByRole('textbox', { name: label, exact: true }), launches: launches.map((name) => form.getByRole('button', { name, exact: true })) };
}

async function choose(page: Page, form: Locator, name: string, option: string): Promise<void> {
  await form.getByRole('combobox', { name }).click();
  await page.getByRole('option').filter({ hasText: option }).first().click();
}

/** Each form of the panel with a prompt, opened as its owner does. */
const FORMS = {
  'a new task': async (page: Page): Promise<Form> => {
    await page.evaluate(() => (location.hash = '#/tasks'));
    await page.getByRole('button', { name: 'Añadir', exact: true }).click();
    return formOf(page.locator('.sheet.tb-new'), 'Qué hay que hacer', ['A la cola', 'Ejecutar ya']);
  },
  'the task of a card': async (page: Page): Promise<Form> => {
    await page.evaluate(() => (location.hash = '#/tasks'));
    await page.locator('[data-task="card"] .tb-card-hit').click();
    await page.getByRole('button', { name: 'Editar', exact: true }).click();
    return formOf(page.locator('.sheet.task-form-sheet'), 'Prompt', ['Guardar']);
  },
  'a scheduled message': async (page: Page): Promise<Form> => {
    await page.getByRole('button', { name: 'Programar mensaje', exact: true }).click();
    const form = formOf(page.getByRole('dialog', { name: 'Programar mensaje' }), 'Prompt', ['Programar']);
    await form.form.getByRole('textbox', { name: 'Nombre' }).fill('Repasar');
    await choose(page, form.form, 'Carpeta', 'my-app');
    await form.form.getByLabel('Cuándo').fill('2099-01-01T10:00');
    await form.prompt.fill('Repasa.');
    return form;
  },
  'an automation': async (page: Page): Promise<Form> => {
    await page.getByRole('button', { name: 'Más', exact: true }).click();
    await page.getByRole('button', { name: 'Ajustes', exact: true }).click();
    // A tab on a computer, a row on a phone.
    await page.getByRole('tab', { name: 'Automatizaciones' }).or(page.getByRole('button', { name: 'Automatizaciones' })).click();
    await page.locator('section.automation').getByRole('button', { name: 'Editar', exact: true }).click();
    return formOf(page.locator('section.setting', { has: page.locator('form') }), 'Prompt', ['Guardar']);
  },
  'a new worktree': async (page: Page): Promise<Form> => {
    await page.getByRole('button', { name: 'Nuevo espacio', exact: true }).first().click();
    await page.locator('.project-list').getByRole('button', { name: /my-app/ }).first().click();
    await page.getByRole('button', { name: /Nuevo worktree…/ }).click();
    const form = formOf(page.getByRole('dialog', { name: 'Nuevo worktree' }), 'Prompt (opcional)', ['Lanzar']);
    await form.form.getByRole('textbox', { name: /^Nombre/ }).fill('142-login');
    await expect(form.launches[0]!).toBeEnabled();
    return form;
  },
};

const mic = (form: Form) => form.form.getByRole('button', { name: 'Dictar', exact: true });

/** The 🎤 is beside the label: over none of the field, and inside the page. */
async function besideTheLabel(page: Page, form: Form): Promise<void> {
  await expect(mic(form)).toBeVisible();
  const [button, field] = await Promise.all([mic(form).boundingBox(), form.prompt.boundingBox()]);
  expect(button!.y + button!.height).toBeLessThanOrEqual(field!.y);
  expect(button!.x).toBeGreaterThanOrEqual(0);
  expect(button!.x + button!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
}

for (const [name, openForm] of Object.entries(FORMS)) {
  test(`the 🎤 beside the prompt of ${name} comes and goes with the setting`, async ({ panel, page }) => {
    const { show } = await start(panel, { settings: { dictation: false } });

    const form = await openForm(page);

    await expect(form.prompt).toBeVisible();
    await expect(mic(form)).toHaveCount(0);
    show({ dictation: true });
    await besideTheLabel(page, form);
    show({ dictation: false });
    await expect(mic(form)).toHaveCount(0);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 } });

  for (const [name, openForm] of Object.entries(FORMS)) {
    test(`the 🎤 of ${name} covers no text`, async ({ panel, page }) => {
      await start(panel);

      await besideTheLabel(page, await openForm(page));
    });
  }
});

test('says what is dictated in the prompt, and types nothing into any pane', async ({ panel, page }) => {
  const { sockets, term } = await start(panel, { path: '#/h/linux-box/w/1' });
  const form = await FORMS['a new task'](page);

  await mic(form).click();
  await expect(form.form.getByRole('button', { name: 'Parar el dictado' })).toBeVisible();
  sockets[0]!.phrase('añade el modo oscuro');

  await expect(form.prompt).toHaveValue('añade el modo oscuro');
  expect(sockets[0]!.url.pathname + sockets[0]!.url.search).toBe('/ws/dictate?to=text');
  expect(term.typed()).toBe('');
});

const types = (socket: PlayedDictation) => socket.messages.map((m) => m.t);

/** What the page does after it draws (its effects) is over. */
const settled = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50)))));

/** The window of the pane is drawn with its 🎤, and its shortcut is listened to. */
async function paneReady(page: Page): Promise<void> {
  await expect(page.locator('.term-mic .mic')).toBeVisible();
  // The listener is attached once the 🎤 has been drawn.
  await settled(page);
}

/** The 🎤 of the form, dictating. */
const recording = (form: Form) => form.form.getByRole('button', { name: 'Parar el dictado' });
const finishing = (form: Form) => form.form.getByRole('button', { name: 'Terminando el dictado' });

async function holdShortcut(page: Page): Promise<void> {
  for (const key of ['Control', 'Shift', 'Space']) await page.keyboard.down(key);
}

async function releaseShortcut(page: Page): Promise<void> {
  for (const key of ['Space', 'Shift', 'Control']) await page.keyboard.up(key);
}

/** Opens the search and runs one of its «Acciones». */
async function action(page: Page, name: string): Promise<void> {
  await page.keyboard.press('Control+Shift+K');
  const search = page.locator('.sheet.palette');
  await search.getByRole('tab', { name: 'Acciones' }).click();
  await search.getByRole('button', { name }).click();
}

test('the shortcut dictates into a form over a window, and into its pane once the form is closed', async ({ panel, page }) => {
  const { sockets, term } = await start(panel, { path: '#/h/linux-box/w/1', settings: { dictationButton: 'hold' } });
  const form = await FORMS['a scheduled message'](page);
  await form.form.getByRole('textbox', { name: 'Nombre' }).click();

  await holdShortcut(page);
  await expect(form.form.locator('.mic.rec')).toBeVisible();
  sockets[0]!.phrase('añade el modo oscuro');
  await expect(form.prompt).toHaveValue('Repasa. añade el modo oscuro');
  // Longer than a press too short to say anything.
  await page.waitForTimeout(600);
  await releaseShortcut(page);
  await expect.poll(() => types(sockets[0]!)).toEqual(['stop']);
  sockets[0]!.done('añade el modo oscuro');
  await expect(finishing(form)).toHaveCount(0);

  expect(sockets[0]!.url.searchParams.get('to')).toBe('text');
  await page.keyboard.press('Escape');
  await expect(form.form).toHaveCount(0);
  await holdShortcut(page);
  await expect.poll(() => sockets.length).toBe(2);
  expect(sockets[1]!.url.searchParams.get('pane')).toBeTruthy();
  await releaseShortcut(page);
  expect(term.typed()).toBe('');
});

test('with one form over another, the shortcut dictates into the one on top', async ({ panel, page }) => {
  const { sockets } = await start(panel);
  const under = await FORMS['a new task'](page);
  await action(page, 'Nuevo espacio');
  await page.locator('.project-list').getByRole('button', { name: /my-app/ }).first().click();
  await page.getByRole('button', { name: /Nuevo worktree…/ }).click();
  const over = formOf(page.getByRole('dialog', { name: 'Nuevo worktree' }), 'Prompt (opcional)', ['Lanzar']);

  await page.keyboard.press('Control+Shift+Space');
  await expect(recording(over)).toBeVisible();
  sockets[0]!.phrase('en el de arriba');
  await expect(over.prompt).toHaveValue('en el de arriba');
  await expect(under.prompt).toHaveValue('');
  await page.keyboard.press('Control+Shift+Space');
  sockets[0]!.done('en el de arriba');
  await expect(finishing(over)).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(over.form).toHaveCount(0);
  await page.keyboard.press('Control+Shift+Space');
  await expect(recording(under)).toBeVisible();
});

for (const [name, openForm] of Object.entries(FORMS)) {
  test(`Escape is the dictation's in the form of ${name}, which stays open`, async ({ panel, page }) => {
    const { sockets, mics } = await start(panel);
    const form = await openForm(page);
    const written = await form.prompt.inputValue();
    const dictated = written ? `${written} y los tests` : 'y los tests';

    await mic(form).click();
    await expect(recording(form)).toBeVisible();
    sockets[0]!.phrase('y los tests');
    await expect(form.prompt).toHaveValue(dictated);
    // Held: the repeats are the dictation's too, and so is the release.
    await page.keyboard.down('Escape');
    await page.keyboard.down('Escape');
    await page.keyboard.up('Escape');

    await expect(mic(form)).toBeVisible();
    await expect.poll(() => types(sockets[0]!)).toEqual(['cancel']);
    expect(await mics.live()).toBe(0);
    await expect(form.prompt).toHaveValue(dictated);

    // With the hub finishing, Escape neither discards nor closes.
    await mic(form).click();
    await recording(form).click();
    await expect(finishing(form)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(finishing(form)).toBeVisible();
    await expect(form.prompt).toHaveValue(dictated);
    expect(types(sockets[1]!)).toEqual(['stop']);
    sockets[1]!.done('y la documentación');
    await expect(form.prompt).toHaveValue(`${dictated} y la documentación`);
    await expect(form.form).toBeVisible();
  });
}

test('Escape discards the dictation of a task of a card and leaves its detail open', async ({ panel, page }) => {
  await start(panel);
  const form = await FORMS['the task of a card'](page);

  await mic(form).click();
  await expect(recording(form)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(mic(form)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(form.form).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Editar', exact: true })).toBeVisible();
});

test('a dictation into the pane, recording as a form opens over it, is the one the keys stop or discard', async ({ panel, page }) => {
  const { sockets } = await start(panel, { path: '#/h/linux-box/w/1' });
  await paneReady(page);
  await page.keyboard.press('Control+Shift+Space');
  await expect.poll(() => sockets.length).toBe(1);
  await expect(page.getByRole('button', { name: 'Parar y enviar el dictado' })).toBeVisible();
  const form = await FORMS['a scheduled message'](page);

  await page.keyboard.press('Escape');
  await expect.poll(() => types(sockets[0]!)).toEqual(['cancel']);
  await expect(form.form).toBeVisible();

  await page.keyboard.press('Control+Shift+Space');
  await expect(recording(form)).toBeVisible();
  expect(sockets[1]!.url.searchParams.get('to')).toBe('text');
});

test('a dictation into the pane, recording as a form opens over it, ends with the next press of the shortcut', async ({ panel, page }) => {
  const { sockets } = await start(panel, { path: '#/h/linux-box/w/1' });
  await paneReady(page);
  await page.keyboard.press('Control+Shift+Space');
  await expect(page.getByRole('button', { name: 'Parar y enviar el dictado' })).toBeVisible();
  const form = await FORMS['a scheduled message'](page);

  await page.keyboard.press('Control+Shift+Space');

  await expect.poll(() => types(sockets[0]!)).toEqual(['stop']);
  expect(sockets.length).toBe(1);
  sockets[0]!.done('sigue');
  await expect(mic(form)).toBeVisible();
});

test('a dictation into the pane, recording as a form opens over it, shows on the 🎤 of the form, which a tap ends', async ({ panel, page }) => {
  const { sockets } = await start(panel, { path: '#/h/linux-box/w/1' });
  await paneReady(page);
  await page.keyboard.press('Control+Shift+Space');
  await expect(page.getByRole('button', { name: 'Parar y enviar el dictado' })).toBeVisible();
  const form = await FORMS['a scheduled message'](page);
  const ofThePane = form.form.getByRole('button', { name: 'Parar y enviar el dictado' });

  await expect(ofThePane).toContainText('●');
  await expect(form.form.getByRole('button', { name: 'Descartar el dictado' })).toBeVisible();
  await expect(form.launches[0]!).toBeEnabled();
  await ofThePane.click();

  await expect.poll(() => types(sockets[0]!)).toEqual(['stop']);
  await expect(finishing(form)).toBeVisible();
  await expect(form.launches[0]!).toBeEnabled();
  sockets[0]!.done('sigue');
  await mic(form).click();
  await expect(recording(form)).toBeVisible();
  expect(sockets[1]!.url.searchParams.get('to')).toBe('text');
});

test('a dictation into the pane that ends with a form over its window leaves the keyboard in the form', async ({ panel, page }) => {
  const { sockets, term } = await start(panel, { path: '#/h/linux-box/w/1' });
  await paneReady(page);
  await page.keyboard.press('Control+Shift+Space');
  await expect(page.getByRole('button', { name: 'Parar y enviar el dictado' })).toBeVisible();
  const form = await FORMS['a scheduled message'](page);
  await form.prompt.click();
  await form.prompt.press('End');

  await form.form.getByRole('button', { name: 'Parar y enviar el dictado' }).click();
  await expect.poll(() => types(sockets[0]!)).toEqual(['stop']);
  sockets[0]!.done('sigue');
  await expect(mic(form)).toBeVisible();
  await settled(page);
  await page.keyboard.type('hola');
  await page.keyboard.press('Enter');

  await expect(form.prompt).toHaveValue('Repasa.hola\n');
  expect(term.typed()).toBe('');
});

test('in hold mode, a press on the 🎤 of a form ends the dictation into the pane that it shows', async ({ panel, page }) => {
  const { sockets } = await start(panel, { path: '#/h/linux-box/w/1', settings: { dictationButton: 'hold' } });
  await paneReady(page);
  // Its key stays down, which keeps it recording while the form opens.
  await holdShortcut(page);
  for (const key of ['Shift', 'Control']) await page.keyboard.up(key);
  await expect(page.locator('.term-mic .mic.rec')).toBeVisible();
  const form = await FORMS['a scheduled message'](page);
  const button = form.form.getByRole('button', { name: 'Mantén pulsado para dictar' });

  await expect(button).toContainText('●');
  await expect(button).toHaveAttribute('title', /suelta para enviar/);
  await button.hover();
  await page.mouse.down();
  await expect.poll(() => types(sockets[0]!)).toEqual(['stop']);
  await expect(finishing(form)).toBeVisible();
  await page.mouse.up();
  await expect(form.launches[0]!).toBeEnabled();
  await page.keyboard.up('Space');
  sockets[0]!.done('sigue');
  await expect(button).toContainText('🎤');
  expect(types(sockets[0]!)).toEqual(['stop']);
  expect(sockets.length).toBe(1);

  await button.hover();
  await page.mouse.down();
  // Its own dictation now, in the words of a field's.
  await expect(form.form.getByRole('button', { name: 'Suelta para terminar el dictado' })).toContainText('●');
  expect(sockets[1]!.url.searchParams.get('to')).toBe('text');
  // Longer than a press too short to say anything.
  await page.waitForTimeout(600);
  await page.mouse.up();
  await expect.poll(() => types(sockets[1]!)).toEqual(['stop']);
});

/** What the page asked the hub to do: requests that write, and actions on a machine but the reading ones. */
function orders(panel: Panel, page: Page): () => string[] {
  const posts: string[] = [];
  page.on('request', (r) => r.method() !== 'GET' && posts.push(new URL(r.url()).pathname));
  return () => [...posts, ...panel.messages('action').flatMap((m) => (m.op.startsWith('list') ? [] : [m.op]))];
}

for (const [name, openForm] of Object.entries(FORMS)) {
  test(`${name} is not launched, added or saved while its prompt is dictated`, async ({ panel, page }) => {
    const { sockets, mics } = await start(panel, { heldMicrophone: true });
    const form = await openForm(page);
    // Whatever else the form asks for before it launches.
    if (!(await form.prompt.inputValue())) await form.prompt.fill('Repasa.');
    if (name === 'a new task') await choose(page, form.form, 'Carpeta', 'my-app');
    for (const button of form.launches) await expect(button).toBeEnabled();
    const ordered = orders(panel, page);
    const disabled = async () => {
      for (const button of form.launches) await expect(button).toBeDisabled();
      // Enter in a one line field submits a form, unless its button is disabled.
      const field = form.form.locator('input.text-input:not([type="datetime-local"])').first();
      if (await field.count()) await field.press('Enter');
      await form.prompt.press('Control+Enter');
      await expect(form.form).toBeVisible();
    };

    // Before the microphone opens, what is said next would be lost with the form.
    await mic(form).click();
    await disabled();
    await mics.open();
    await expect(recording(form)).toBeVisible();
    await disabled();
    await recording(form).click();
    await expect(finishing(form)).toBeVisible();
    await disabled();
    expect(ordered()).toEqual([]);

    sockets[0]!.done('y los tests');
    for (const button of form.launches) await expect(button).toBeEnabled();
  });

  test(`closing the form of ${name} while it dictates releases the microphone`, async ({ panel, page }) => {
    const { sockets, mics } = await start(panel);
    const form = await openForm(page);
    await mic(form).click();
    await expect(recording(form)).toBeVisible();

    await page.mouse.click(5, 5);

    await expect(form.form).toHaveCount(0);
    await expect.poll(() => types(sockets[0]!)).toEqual(['cancel']);
    expect(await mics.live()).toBe(0);
  });
}

test('a form closed while the microphone opens leaves it closed, and the next one free to launch', async ({ panel, page }) => {
  const { sockets, mics } = await start(panel, { heldMicrophone: true });
  const form = await FORMS['a scheduled message'](page);
  await mic(form).click();
  await expect.poll(() => sockets.length).toBe(1);

  await page.goBack();
  await expect(form.form).toHaveCount(0);
  await mics.open();

  await expect.poll(() => mics.opened()).toBe(1);
  await expect.poll(() => mics.live()).toBe(0);
  const again = await FORMS['a scheduled message'](page);
  await expect(again.launches[0]!).toBeEnabled();
});

test('what was dictated in «Nueva tarea» is there when it is opened again', async ({ panel, page }) => {
  const { sockets } = await start(panel);
  const form = await FORMS['a new task'](page);
  await mic(form).click();
  await expect(recording(form)).toBeVisible();
  sockets[0]!.phrase('añade el modo oscuro');
  await expect(form.prompt).toHaveValue('añade el modo oscuro');

  await page.mouse.click(5, 5);
  await expect(form.form).toHaveCount(0);
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();

  await expect(form.prompt).toHaveValue('añade el modo oscuro');
  await expect(mic(form)).toBeVisible();
});

/** How far the field is from showing its last line, and from showing its first. */
const scrolled = (prompt: Locator) => prompt.evaluate((el: HTMLTextAreaElement) => ({ below: el.scrollHeight - el.clientHeight - el.scrollTop, top: el.scrollTop }));

const LINES = Array.from({ length: 12 }, (_, i) => `Línea ${i + 1}.`).join('\n');

for (const focused of [true, false]) {
  test(`phrases that go at the end of a field too short for them are seen, ${focused ? 'with' : 'without'} its focus`, async ({ panel, page }) => {
    const { sockets } = await start(panel);
    const form = await FORMS['a new task'](page);
    await form.prompt.fill(LINES);
    if (!focused) await form.prompt.blur();
    await form.prompt.evaluate((el) => (el.scrollTop = 0));

    await mic(form).click();
    await expect(recording(form)).toBeVisible();
    sockets[0]!.phrase('y los tests');

    await expect(form.prompt).toHaveValue(`${LINES} y los tests`);
    await expect.poll(async () => (await scrolled(form.prompt)).below).toBeLessThanOrEqual(1);
  });
}

test('phrases that go in the middle of a text leave it where it is read', async ({ panel, page }) => {
  const { sockets } = await start(panel);
  const form = await FORMS['a new task'](page);
  await form.prompt.fill(LINES);
  await form.prompt.evaluate((el: HTMLTextAreaElement) => {
    el.setSelectionRange(8, 8);
    el.scrollTop = 0;
  });

  await mic(form).click();
  await expect(recording(form)).toBeVisible();
  sockets[0]!.phrase('y los tests');

  await expect(form.prompt).toHaveValue(LINES.replace('Línea 1.', 'Línea 1. y los tests'));
  expect((await scrolled(form.prompt)).top).toBe(0);
});

test('a selection of the prompt takes in nothing of what is dictated', async ({ panel, page }) => {
  const { sockets } = await start(panel);
  const form = await FORMS['a new task'](page);
  await form.prompt.fill('Arregla el login.');
  await form.prompt.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(8, el.value.length));

  await mic(form).click();
  await expect(recording(form)).toBeVisible();
  sockets[0]!.phrase('y los tests');
  await expect(form.prompt).toHaveValue('Arregla el login. y los tests');
  await recording(form).click();
  sockets[0]!.done('y los tests');
  await expect(mic(form)).toBeVisible();
  await page.keyboard.type('!');

  await expect(form.prompt).toHaveValue('Arregla ! y los tests');
});

test('the whole prompt stays selected when the cleaned text only adds to what was dictated', async ({ panel, page }) => {
  const { sockets } = await start(panel);
  const form = await FORMS['a new task'](page);
  await form.prompt.fill('Antes. Después.');
  await form.prompt.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(6, 6));
  await mic(form).click();
  await expect(recording(form)).toBeVisible();
  sockets[0]!.phrase('quita el test ahora');
  await expect(form.prompt).toHaveValue('Antes. quita el test ahora Después.');
  await recording(form).click();
  await form.prompt.press('ControlOrMeta+a');

  sockets[0]!.done('quita el test ahora.');
  await expect(form.prompt).toHaveValue('Antes. quita el test ahora. Después.');
  await page.keyboard.press('Delete');

  await expect(form.prompt).toHaveValue('');
});

/** A notice of the panel, on top of whatever is open: what is at its middle is the notice itself. */
async function said(page: Page, text: string): Promise<void> {
  const notice = page.getByText(text, { exact: true });
  await expect(notice).toBeVisible();
  await expect
    .poll(() =>
      notice.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }),
    )
    .toBe(true);
}

const BEFORE = 'Repasa.';

/** What goes wrong in a dictation that has one phrase in, and what the form says of it. */
const CUT: { what: string; cut: (socket: PlayedDictation) => void; notice: string }[] = [
  { what: 'the connection is lost', cut: (socket) => socket.drop(), notice: 'Se ha cortado el dictado' },
  { what: 'the voice process fails', cut: (socket) => socket.refuse('el modelo de voz ha fallado'), notice: 'Dictado: el modelo de voz ha fallado' },
];

for (const { what, cut, notice } of CUT) {
  test(`when ${what}, the form says so, keeps its text and dictates again`, async ({ panel, page }) => {
    const { sockets, mics } = await start(panel);
    const form = await FORMS['a scheduled message'](page);
    await mic(form).click();
    await expect(recording(form)).toBeVisible();
    sockets[0]!.phrase('y los tests');
    await expect(form.prompt).toHaveValue(`${BEFORE} y los tests`);

    cut(sockets[0]!);

    await said(page, notice);
    await expect(mic(form)).toBeVisible();
    await expect(form.prompt).toHaveValue(`${BEFORE} y los tests`);
    await expect(form.launches[0]!).toBeEnabled();
    expect(await mics.live()).toBe(0);
    await mic(form).click();
    await expect(recording(form)).toBeVisible();
  });
}

test('with the microphone blocked, the form says where to allow it and keeps its text', async ({ panel, page }) => {
  await blockedMicrophone(page);
  await start(panel);
  const form = await FORMS['a scheduled message'](page);

  await mic(form).click();

  await said(page, 'Has bloqueado el micrófono para este sitio. Actívalo en los ajustes del navegador.');
  await expect(mic(form)).toBeVisible();
  await expect(form.prompt).toHaveValue(BEFORE);
  await expect(form.launches[0]!).toBeEnabled();
});

test('with the voice model downloading, the form says so and records nothing', async ({ panel, page }) => {
  const { sockets, mics } = await start(panel);
  const form = await FORMS['a scheduled message'](page);
  panel.showDictation({ state: 'downloading', progress: 0.4, llm: 'unset' });

  // The 🎤 stays where it is while the model is on its way.
  await expect(async () => {
    await mic(form).click();
    await expect(page.getByText('Descargando el modelo de voz: 40 %')).toBeVisible({ timeout: 500 });
  }).toPass();

  expect(sockets).toHaveLength(0);
  expect(await mics.opened()).toBe(0);
  await expect(form.prompt).toHaveValue(BEFORE);
});

test('when the cleanup fails, the phrases stay and the form says they go as heard', async ({ panel, page }) => {
  const { sockets } = await start(panel);
  const form = await FORMS['a scheduled message'](page);
  await mic(form).click();
  await expect(recording(form)).toBeVisible();
  sockets[0]!.phrase('eh pues quita el test');
  await recording(form).click();

  sockets[0]!.done('eh pues quita el test', 'error');

  await said(page, 'No se pudo limpiar: va tal y como se oyó');
  await expect(form.prompt).toHaveValue(`${BEFORE} eh pues quita el test`);
});

test('when the dictated text was changed, the cleaned one leaves it alone and the form says so', async ({ panel, page }) => {
  const { sockets } = await start(panel);
  const form = await FORMS['a scheduled message'](page);
  await mic(form).click();
  await expect(recording(form)).toBeVisible();
  sockets[0]!.phrase('eh pues quita el test');
  await expect(form.prompt).toHaveValue(`${BEFORE} eh pues quita el test`);
  await form.prompt.fill(`${BEFORE} eh pues quita los dos test`);
  await recording(form).click();

  sockets[0]!.done('Quita el test.');

  await said(page, 'Has cambiado lo dictado: va tal y como se oyó');
  await expect(form.prompt).toHaveValue(`${BEFORE} eh pues quita los dos test`);
});
