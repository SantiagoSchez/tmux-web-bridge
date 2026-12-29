// The «⋯» menu of a row that hangs from its orchestrator.

import { card, expect, test } from './panel';
import { teamFleet } from './side-list-fleet';

/** The entries that move a row, separate it, or act on its space. */
const kept = (menu: string[]) => menu.filter((entry) => /^(Subir|Bajar|Poner|Separar|Renombrar|Colores|Cerrar (ventana|espacio))/.test(entry));

test('offers «Separar» instead of the moves, and what closes and renames a space left without a card', async ({ panel, page }) => {
  await panel.open(teamFleet());

  await panel.row('endpoints').hover();
  await page.getByRole('button', { name: 'Acciones de api' }).click();

  expect(kept(await panel.menu())).toEqual(['Renombrar espacio', 'Colores de las mascotas', 'Renombrar ventana', 'Separar', 'Cerrar espacio']);
});

test('separates the card of the row, which then shows in its own space', async ({ panel, page }) => {
  const fleet = teamFleet();
  await panel.open(fleet);

  await panel.row('endpoints').hover();
  await page.getByRole('button', { name: 'Acciones de api' }).click();
  await page.getByRole('button', { name: /Separar$/ }).click();

  await expect.poll(() => panel.posted).toEqual([{ path: '/api/tasks/endpoints/separate', body: {} }]);

  // The hub's board with the card on its own: «endpoints» keeps «review», which it opened.
  panel.show({ ...fleet, tasks: fleet.tasks!.map((t) => (t.id === 'endpoints' ? { ...t, parent: undefined } : t)) });

  await expect
    .poll(() => panel.outline())
    .toEqual([
      '1 shop @linux-box',
      '  1.1 plan',
      '  [1 ha terminado]',
      '    1.2 tests @linux-box (shop)',
      '2 endpoints @mac (api)',
      '  [1 trabajando]',
      '  3.2 review @linux-box (docs)',
      '3 docs @linux-box',
      '  3.1 guide',
      '  [1 más con 2 endpoints]',
      '4 home @mac (web)',
    ]);
});

test('leaves the entries of the space to the header of one that has a card', async ({ panel, page }) => {
  await panel.open(teamFleet());

  await panel.row('review').hover();
  await page.getByRole('button', { name: 'Acciones de la ventana review' }).click();

  expect(kept(await panel.menu())).toEqual(['Renombrar ventana', 'Separar', 'Cerrar ventana']);
});

test('offers those of a space with several windows on each of its rows when it has no card', async ({ panel, page }) => {
  const fleet = teamFleet();
  const linux = fleet.hosts[0]!;
  // «guide» too is an agent «plan» opened: nothing is left in «docs».
  fleet.tasks!.push(card('guide', linux, '@3', 'plan'));
  await panel.open(fleet);

  await panel.row('review').hover();
  await page.getByRole('button', { name: 'Acciones de la ventana review' }).click();

  expect(kept(await panel.menu())).toEqual(['Renombrar espacio', 'Colores de las mascotas', 'Renombrar ventana', 'Separar', 'Cerrar ventana', 'Cerrar espacio']);
});

test('keeps the entries of the window opened elsewhere, with the moves off where it has no row to pass', async ({ panel, page }) => {
  await panel.open(teamFleet(), { path: '#/h/linux-box/w/2' });

  await page.getByRole('button', { name: 'Acciones de la ventana', exact: true }).click();

  expect(kept(await panel.menu())).toEqual(['Renombrar ventana', 'Subir (off)', 'Bajar (off)', 'Poner arriba del todo (off)', 'Cerrar ventana']);
});
