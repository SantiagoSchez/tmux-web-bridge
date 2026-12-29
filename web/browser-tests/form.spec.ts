// The form that adds a task: what the client gives it, what it proposes, what it sends and what it
// gives the client to keep.

import type { Frame } from '@playwright/test';
import { AGENTS } from '../../shared/agents';
import { expect, test, type Client } from './fixtures';
import { BRANCHES, HOSTS, OLDER_TARGETS, TARGETS } from './samples';

const field = (frame: Frame) => ({
  prompt: frame.getByRole('textbox', { name: 'Prompt' }),
  folder: frame.getByRole('combobox', { name: 'Carpeta' }),
  machine: frame.getByRole('combobox', { name: 'Máquina' }),
  agent: frame.getByRole('combobox', { name: 'Agente' }),
  worktree: frame.getByRole('checkbox', { name: 'En un worktree nuevo' }),
  name: frame.getByRole('textbox', { name: 'Worktree (y rama)' }),
  base: frame.getByRole('combobox', { name: 'Rama base' }),
  skip: frame.getByRole('checkbox', { name: 'Saltar permisos' }),
  queue: frame.getByRole('button', { name: 'A la cola' }),
  run: frame.getByRole('button', { name: 'Ejecutar ya' }),
});

/** Chooses the option of a drop-down whose text starts with `text`. */
async function choose(frame: Frame, name: string, text: string | RegExp) {
  await frame.getByRole('combobox', { name }).click();
  await frame.getByRole('option').filter({ hasText: text }).first().click();
}

const added = async (client: Client) => {
  await expect.poll(() => client.added().length).toBe(1);
  return client.added()[0];
};

test('draws the client\'s texts and starts from its values', async ({ client }) => {
  await client.load(undefined, {
    options: { subtitle: 'Correo de un cliente', promptHelp: 'El correo va adjunto a la tarea' },
    item: { prompt: 'Responde a este correo' },
  });
  const frame = await client.openLoaded();
  const f = field(frame);

  await expect(frame.getByRole('heading', { name: 'Añadir tarea a twb' })).toBeVisible();
  await expect(frame.getByText('Correo de un cliente')).toBeVisible();
  await expect(frame.getByText('El correo va adjunto a la tarea')).toBeVisible();
  await expect(f.prompt).toHaveValue('Responde a este correo');
  await f.prompt.pressSequentially(' con un borrador');
  await choose(frame, 'Carpeta', 'shop');
  await f.queue.click();

  expect(await added(client)).toMatchObject({ prompt: 'Responde a este correo con un borrador' });
});

test('says the subtitle that comes with the context, and the item\'s worktree name', async ({ client }) => {
  await client.load(undefined, {
    options: { subtitle: 'Sin cargar' },
    item: { subtitle: 'Arreglar el menú en el móvil', worktree: 'feature/12-arreglar-menu' },
  });
  const frame = await client.openLoaded();
  const f = field(frame);

  await expect(frame.getByText('Arreglar el menú en el móvil')).toBeVisible();
  await expect(frame.getByText('Sin cargar')).toHaveCount(0);
  await f.worktree.check();
  await expect(f.name).toHaveValue('feature/12-arreglar-menu');
});

test('with only a title, has an empty prompt, an empty worktree name and no other text', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded();
  const f = field(frame);

  await expect(f.prompt).toHaveValue('');
  await expect(frame.locator('.ld-head p')).toHaveCount(0);
  await expect(frame.locator('.ld-help')).toHaveCount(0);
  await f.worktree.check();
  await expect(f.name).toHaveValue('');
});

test('keeps what was typed before the context arrived, after the prompt the context brings', async ({ client, page }) => {
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await client.load(undefined, {
    context: async () => {
      await held;
      return { json: { targets: TARGETS, item: { prompt: 'La tarjeta dice esto' } } };
    },
  });
  const frame = await client.open();

  await page.keyboard.type('y esto');
  release();

  await expect(field(frame).prompt).toHaveValue('La tarjeta dice esto\ny esto');
});

test('adds the task to the queue with its folder, machine, prompt and agent, and says where it went', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const f = field(frame);
  await f.prompt.fill('  Arregla el menú  ');
  await choose(frame, 'Carpeta', 'shop');
  await expect(f.machine).toContainText('linux-box');
  await expect(f.agent).toContainText('Claude Code');

  await f.queue.click();

  expect(await added(client)).toEqual({ host: 'linux-box', target: { folder: '/home/dev/shop' }, prompt: 'Arregla el menú', skipPermissions: false, agent: 'claude', run: 'queue' });
  await expect(page.getByRole('status')).toHaveText('En la cola de linux-box: puesto 2');
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await client.messages('done')).toEqual([{ twb: 'launch-dialog', type: 'done', notices: [{ text: 'En la cola de linux-box: puesto 2', kind: 'ok' }] }]);
});

test('launches at once with «Ejecutar ya», with the permissions, the agent, the worktree and its base chosen', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded();
  const f = field(frame);
  await f.prompt.fill('Haz esto');
  await choose(frame, 'Carpeta', 'globex-api');
  await choose(frame, 'Agente', 'Antigravity');
  await f.worktree.check();
  await f.name.fill('feature/esto');
  await expect(f.base).toContainText('master');
  await choose(frame, 'Rama base', 'develop');
  await f.skip.check();

  await f.run.click();

  expect(await added(client)).toEqual({
    host: 'linux-box',
    target: { folder: '/home/dev/clients', sub: 'globex-api' },
    prompt: 'Haz esto',
    skipPermissions: true,
    agent: 'agy',
    run: 'now',
    worktree: 'feature/esto',
    base: 'develop',
  });
});

for (const combo of ['Control+Enter', 'Meta+Enter']) {
  test(`launches at once with ${combo}, from the prompt and with a drop-down focused`, async ({ client, page }) => {
    await client.load();
    const frame = await client.openLoaded();
    const f = field(frame);
    await f.prompt.fill('Haz esto');
    await choose(frame, 'Carpeta', 'shop');
    await f.machine.focus();

    await page.keyboard.press(combo);

    expect(await added(client)).toMatchObject({ run: 'now', prompt: 'Haz esto' });
  });
}

test('lists the folders of every connected machine by heading, and says which are missing', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded();

  await expect(frame.getByText('No se listan las carpetas de old-nas porque no está conectada.')).toBeVisible();
  await field(frame).folder.click();
  await expect(frame.getByRole('option').first()).toHaveText('Elige una carpeta…');
  await expect(frame.getByRole('option', { name: /^Carpeta temporal/ })).toBeVisible();
  await expect(frame.getByRole('group', { name: 'clients' }).getByRole('option')).toHaveCount(2);
  await expect(frame.getByRole('option', { name: 'shop · 2 máquinas' })).toBeVisible();
});

test('sends the owner to the folder settings of twb when there are no folders', async ({ client }) => {
  await client.load(undefined, { targets: { hosts: [{ ...HOSTS[0], folders: [] }] } });
  const frame = await client.openLoaded();

  await expect(frame.getByText('Ninguna máquina conectada tiene carpetas: añádelas en Ajustes › Carpetas de twb.')).toBeVisible();
});

test('proposes the least loaded machine, and says in red and in words that one is over its limit, without blocking', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded();
  const f = field(frame);
  await f.prompt.fill('Haz esto');
  await choose(frame, 'Carpeta', 'shop');

  await expect(f.machine).toContainText('linux-box · 3/10 en curso');
  await expect(frame.getByText('/home/dev/shop')).toBeVisible();
  await choose(frame, 'Carpeta', /^api/);
  const load = frame.locator('.machine-load-line');
  await expect(load).toHaveText('12/10 en curso · por encima de su límite');
  await expect(load.locator('span')).toHaveClass(/full/);
  await expect(f.run).toBeEnabled();
  await expect(f.queue).toBeEnabled();
});

test('shows no load and offers the agents for targets with neither', async ({ client }) => {
  await client.load(undefined, { targets: OLDER_TARGETS });
  const frame = await client.openLoaded();
  const f = field(frame);
  await choose(frame, 'Carpeta', 'shop');

  await expect(f.machine).toHaveText('linux-box');
  await expect(frame.locator('.machine-load-line')).toHaveText('');
  await expect(f.agent).toContainText('Claude Code');
  // Such a hub has no temporary folder.
  await f.folder.click();
  await expect(frame.getByRole('option', { name: /^Carpeta temporal/ })).toHaveCount(0);
});

test('offers every agent of its hub, whatever the client has of the targets', async ({ client }) => {
  await client.load(undefined, { targets: { ...TARGETS, agents: ['claude'] } });
  const frame = await client.openLoaded();

  await field(frame).agent.click();

  await expect(frame.getByRole('option')).toHaveText(AGENTS.map((a) => a.name));
});

test('shows the same to two clients that give it the same', async ({ client, browser }) => {
  const shown = async () => {
    const context = await browser.newContext({ viewport: { width: 1000, height: 900 } });
    const other = client.on(await context.newPage());
    await other.load('dark', { remembered: KEPT, options: { subtitle: 'Correo de un cliente' }, item: { prompt: 'Responde' } });
    const frame = await other.openLoaded();
    await expect(field(frame).base).toContainText('develop');
    const card = frame.locator('.ld-card');
    // The fields with their values and proposals, the card's size and its colour.
    const look = { fields: await card.ariaSnapshot(), size: await card.boundingBox(), colour: await card.evaluate((el) => getComputedStyle(el).backgroundColor) };
    await context.close();
    return look;
  };

  expect(await shown()).toEqual(await shown());
});

test('sends a temporary folder with no worktree, whose fields it hides', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded();
  const f = field(frame);
  await f.prompt.fill('Prueba');
  await choose(frame, 'Carpeta', 'shop');
  await f.worktree.check();
  await f.name.fill('feature/prueba');
  await expect(f.base).toContainText('master');

  await choose(frame, 'Carpeta', 'Carpeta temporal');
  await expect(f.worktree).toBeHidden();
  await expect(f.name).toBeHidden();
  await expect(f.base).toBeHidden();
  await f.queue.click();

  const task = await added(client);
  expect(task).toMatchObject({ target: { temp: true } });
  expect(task).not.toHaveProperty('worktree');
  expect(task).not.toHaveProperty('base');
});

test('adds only with a folder, something to do, a valid worktree name and its branches read', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded();
  const f = field(frame);
  const blocked = async () => {
    await expect(f.queue).toBeDisabled();
    await expect(f.run).toBeDisabled();
  };

  await blocked();
  await choose(frame, 'Carpeta', 'shop');
  await blocked();
  await f.prompt.fill('   ');
  await blocked();
  // A new worktree with its name is something to do.
  await f.worktree.check();
  await blocked();
  await expect(frame.getByText('Falta el nombre del worktree')).toBeVisible();
  await f.name.fill('-mal');
  await blocked();
  await expect(frame.getByText('El nombre del worktree no puede empezar por «-»')).toBeVisible();
  await f.name.fill('feature/bien');
  await expect(f.queue).toBeEnabled();
  await f.worktree.uncheck();
  await blocked();
});

test('blocks a worktree on a folder that is not a git repository, and adds without base when its branches cannot be read', async ({ client }) => {
  let git = false;
  await client.load(undefined, {
    branches: () => (git ? { status: 502, json: { error: 'La máquina no responde.' } } : { json: { repo: false } }),
  });
  const frame = await client.openLoaded();
  const f = field(frame);
  await f.prompt.fill('Haz esto');
  await choose(frame, 'Carpeta', 'shop');
  await f.worktree.check();
  await f.name.fill('feature/x');

  await expect(frame.getByText('La carpeta no es un repositorio git: no se puede lanzar en un worktree.')).toBeVisible();
  await expect(f.queue).toBeDisabled();

  git = true;
  await choose(frame, 'Carpeta', 'blog');
  await expect(frame.getByText('No se han podido leer las ramas: La máquina no responde. Puedes lanzar igualmente, sin rama base.')).toBeVisible();
  await f.queue.click();

  const task = await added(client);
  expect(task).toMatchObject({ worktree: 'feature/x' });
  expect((task as { base?: string }).base ?? '').toBe('');
});

test('reads the branches of the folder chosen and drops an answer that comes late', async ({ client }) => {
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await client.load(undefined, {
    branches: async ({ target }) => {
      if ((target as { folder: string }).folder !== '/home/dev/shop') return { json: { repo: true, base: 'trunk', branches: ['trunk'] } };
      await held;
      return { json: BRANCHES };
    },
  });
  const frame = await client.openLoaded();
  const f = field(frame);
  await choose(frame, 'Carpeta', 'shop');
  await f.worktree.check();
  await expect(f.base).toContainText('Cargando ramas…');

  await choose(frame, 'Carpeta', 'blog');
  await expect(f.base).toContainText('trunk');
  // The answers the page is sent from now on. Its own listener came first: one seen here, it has taken.
  const answers = await frame.evaluateHandle(() => {
    const seen: unknown[] = [];
    addEventListener('message', (ev) => ev.data?.type === 'answer' && seen.push(ev.data));
    return seen;
  });
  release();
  await expect.poll(async () => (await answers.jsonValue()).length).toBe(1);
  expect(client.asked.filter((a) => a.path === '/twb/branches').map((a) => a.body)).toEqual([
    { host: 'linux-box', target: { folder: '/home/dev/shop' } },
    { host: 'linux-box', target: { folder: '/home/dev/blog' } },
  ]);
  // Seen in the dialog, so it has been drawn again since that answer.
  await client.tell({ type: 'update', notice: { text: 'Después de la respuesta' } });
  await expect(frame.getByText('Después de la respuesta')).toBeVisible();
  await expect(f.base).toContainText('trunk');
});

/** What a client kept after a task on «shop» of the mac with a worktree from develop and Antigravity. */
const KEPT = {
  place: { host: 'mac', folder: 'folder:/Users/dev/shop', name: 'shop', base: 'develop' },
  agents: { 'linux-box\tfolder:/home/dev/shop': 'agy' },
  worktree: true,
  skipPermissions: true,
};

test('proposes what its client kept: the folder by name, its base, the agent of that machine\'s folder and both boxes', async ({ client }) => {
  await client.load(undefined, { remembered: KEPT, item: { worktree: 'feature/otra' } });
  const frame = await client.openLoaded();
  const f = field(frame);

  await expect(f.folder).toContainText('shop');
  // The machine is the least loaded one, not the one of the last time.
  await expect(f.machine).toContainText('linux-box');
  await expect(f.agent).toContainText('Antigravity');
  await expect(f.worktree).toBeChecked();
  await expect(f.base).toContainText('develop');
  await expect(f.skip).toBeChecked();
  await expect(f.name).toHaveValue('feature/otra');
});

test('gives its client what to keep with each task, and proposes it the next time', async ({ client, page }) => {
  await client.load();
  let frame = await client.openLoaded();
  let f = field(frame);
  await f.prompt.fill('Primera');
  await choose(frame, 'Carpeta', 'shop');
  await choose(frame, 'Agente', 'Antigravity');
  await f.worktree.check();
  await f.name.fill('feature/primera');
  await expect(f.base).toContainText('master');
  await choose(frame, 'Rama base', 'develop');
  await f.queue.click();
  await expect(page.locator('iframe')).toHaveCount(0);

  const [request] = (await client.messages('request')).filter((m) => m.what === 'add');
  expect(request.remember).toEqual({
    place: { host: 'linux-box', folder: 'folder:/home/dev/shop', name: 'shop', base: 'develop' },
    agents: { 'linux-box\tfolder:/home/dev/shop': 'agy' },
    worktree: true,
    skipPermissions: false,
  });

  frame = await client.openLoaded();
  f = field(frame);
  await expect(f.folder).toContainText('shop');
  await expect(f.agent).toContainText('Antigravity');
  await expect(f.worktree).toBeChecked();
  await expect(f.base).toContainText('develop');
  await expect(f.skip).not.toBeChecked();
});

test('keeps the worktree box of before when the task goes to a temporary folder', async ({ client }) => {
  await client.load(undefined, { remembered: KEPT });
  const frame = await client.openLoaded();
  const f = field(frame);
  await f.prompt.fill('Prueba');
  await choose(frame, 'Carpeta', 'Carpeta temporal');
  await f.queue.click();

  await expect.poll(async () => (await client.messages('request')).filter((m) => m.what === 'add').map((m) => m.remember)).toEqual([
    expect.objectContaining({ worktree: true, place: { host: 'linux-box', folder: '', temp: true, name: 'Carpeta temporal', base: 'develop' } }),
  ]);
});

for (const [name, kept] of Object.entries({
  'a folder that is not text': { place: { host: 'mac', folder: 7 }, agents: 'x', worktree: 'yes', skipPermissions: 1 },
  'no object': 'garbage',
  'another version\'s': { place: null, agents: { 'linux-box\tfolder:/home/dev/shop': 'other-agent' }, extra: true },
})) {
  test(`takes a damaged memory as nothing remembered: ${name}`, async ({ client }) => {
    await client.load(undefined, { remembered: kept });
    const frame = await client.openLoaded();
    const f = field(frame);

    await expect(f.folder).toContainText('Elige una carpeta…');
    await expect(f.worktree).not.toBeChecked();
    await expect(f.skip).not.toBeChecked();
    await choose(frame, 'Carpeta', 'shop');
    await expect(f.agent).toContainText('Claude Code');
  });
}
