// The dialog as a client's settings open it: a folder, its machine and its agent are chosen and
// saved, and nothing is added.

import type { Frame } from '@playwright/test';
import { expect, test } from './fixtures';

const BUTTON = 'Elegir destino';

const combobox = (frame: Frame, name: string) => frame.getByRole('combobox', { name });

/** What a client kept of «shop» on «linux-box», with a worktree from develop. */
const KEPT = {
  place: { host: 'linux-box', folder: 'folder:/home/dev/shop', name: 'shop', base: 'develop' },
  agents: { 'linux-box\tfolder:/home/dev/shop': 'copilot' },
  worktree: true,
  skipPermissions: true,
};

test('offers the folder, the machine and the agent alone, as saved, with «Guardar»', async ({ client, browserName }) => {
  await client.load(undefined, { remembered: KEPT, options: { mode: 'destination' } });
  const frame = await client.openLoaded(BUTTON);

  await expect(combobox(frame, 'Carpeta')).toContainText('shop');
  // WebKit ignores the focus() of a frame of another origin until something in it is pressed.
  if (browserName !== 'webkit') await expect(combobox(frame, 'Carpeta')).toBeFocused();
  await expect(combobox(frame, 'Máquina')).toContainText('linux-box');
  await expect(combobox(frame, 'Agente')).toContainText('Copilot');
  await expect(frame.getByRole('textbox')).toHaveCount(0);
  await expect(frame.getByRole('checkbox')).toHaveCount(0);
  await expect(frame.locator('.sheet-actions button')).toHaveText(['Cancelar', 'Guardar']);
  // Ctrl+Enter adds in the other mode, not here.
  await frame.page().keyboard.press('Control+Enter');
  expect(client.added()).toEqual([]);
  expect(client.asked.map((a) => a.path)).toEqual(['/twb/context']);
});

test('gives its client the destination chosen and what to keep of it, and adds nothing', async ({ client, page }) => {
  await client.load(undefined, { remembered: KEPT });
  let frame = await client.openLoaded(BUTTON);
  await combobox(frame, 'Carpeta').click();
  await frame.getByRole('option').filter({ hasText: 'blog' }).click();
  await combobox(frame, 'Agente').click();
  await frame.getByRole('option').filter({ hasText: 'Antigravity' }).click();

  await frame.getByRole('button', { name: 'Guardar' }).click();

  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await client.messages('done')).toEqual([
    {
      twb: 'launch-dialog',
      type: 'done',
      notices: [],
      saved: {
        host: 'linux-box',
        hostName: 'linux-box',
        target: { folder: '/home/dev/blog' },
        name: 'blog',
        agent: 'agy',
        remember: {
          place: { host: 'linux-box', folder: 'folder:/home/dev/blog', name: 'blog', base: 'develop' },
          agents: { ...KEPT.agents, 'linux-box\tfolder:/home/dev/blog': 'agy' },
          worktree: true,
          skipPermissions: true,
        },
      },
    },
  ]);
  expect(client.added()).toEqual([]);

  frame = await client.openLoaded(BUTTON);
  await expect(combobox(frame, 'Carpeta')).toContainText('blog');
  await expect(combobox(frame, 'Agente')).toContainText('Antigravity');
});

test('with nothing saved, saves once a folder is chosen', async ({ client }) => {
  await client.load();
  const frame = await client.openLoaded(BUTTON);
  const save = frame.getByRole('button', { name: 'Guardar' });

  await expect(combobox(frame, 'Carpeta')).toContainText('Elige una carpeta…');
  await expect(save).toBeDisabled();
  await combobox(frame, 'Carpeta').click();
  await frame.getByRole('option').filter({ hasText: 'Carpeta temporal' }).click();
  await save.click();

  await expect.poll(async () => (await client.messages('done')).map((m) => m.saved)).toEqual([
    expect.objectContaining({ host: 'linux-box', target: { temp: true }, name: 'Carpeta temporal' }),
  ]);
});

for (const [name, place, machine, target] of [
  ['removed since', { host: 'gone-box', folder: 'folder:/home/dev/app', name: 'app' }, 'gone-box (sin conexión)', { folder: '/home/dev/app' }],
  ['out of reach', { host: 'old-nas', folder: 'folder:/srv/shop', name: 'shop' }, 'old-nas (sin conexión)', { folder: '/srv/shop' }],
] as const) {
  test(`keeps a saved destination on a machine ${name}, shown as not connected and still chosen`, async ({ client }) => {
    await client.load(undefined, { remembered: { place } });
    const frame = await client.openLoaded(BUTTON);

    await expect(combobox(frame, 'Carpeta')).toContainText(place.name);
    await expect(combobox(frame, 'Máquina')).toContainText(machine);
    await frame.getByRole('button', { name: 'Guardar' }).click();

    await expect.poll(async () => (await client.messages('done')).map((m) => m.saved)).toEqual([
      expect.objectContaining({ host: place.host, target, name: place.name }),
    ]);
  });
}
