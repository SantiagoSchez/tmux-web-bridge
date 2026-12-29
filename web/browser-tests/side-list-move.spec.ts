// Moving spaces and windows over the rows the list shows, by dragging and from their menus.

import { card, expect, machine, space, test, win, type Fleet } from './panel';

/** «1 plan», «2 shop» and «3 docs», the only window of «shop» opened by «plan». */
function spaces(): Fleet {
  const linux = machine('linux-box', 100, [
    space('$1', 'plan', 1, [win('@1', 1, 'plan', { agent: 'claude', state: 'busy' })]),
    space('$2', 'shop', 2, [win('@2', 1, 'shop', { agent: 'claude', state: 'busy' })]),
    space('$3', 'docs', 3, [win('@3', 1, 'docs')]),
  ]);
  return {
    hosts: [linux],
    order: linux.sessions.map((s) => ['linux-box', s.name]),
    tasks: [card('plan', linux, '@1'), card('shop', linux, '@2', 'plan')],
  };
}

/** One space with «plan», «tests», which it opened, «logs» and «docs». */
function windows(): Fleet {
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [
      win('@1', 1, 'plan', { agent: 'claude', state: 'busy' }),
      win('@2', 2, 'tests', { agent: 'claude', state: 'busy' }),
      win('@3', 3, 'logs'),
      win('@4', 4, 'docs'),
    ]),
  ]);
  return { hosts: [linux], order: [['linux-box', 'shop']], tasks: [card('plan', linux, '@1'), card('tests', linux, '@2', 'plan')] };
}

test('moves a space over the cards shown, taking its team with it on the screen', async ({ panel }) => {
  await panel.open(spaces());
  const docs = (await panel.row('docs').boundingBox())!;

  await panel.drag(panel.row('plan'), docs.y + docs.height - 2);

  await expect.poll(() => panel.messages('moveSpace')).toMatchObject([{ session: 'plan', before: null }]);
  await expect.poll(() => panel.outline()).toEqual(['2 docs', '3 plan', '  [1 trabajando]', '  1 shop']);
});

test('neither lifts a row that hangs nor drops a space among its team', async ({ panel }) => {
  await panel.open(spaces());
  const docs = (await panel.row('docs').boundingBox())!;

  await panel.drag(panel.row('shop'), docs.y + docs.height - 2);

  await expect(panel.page.locator('.dragged, .drop-before, .drop-after')).toHaveCount(0);
  expect(panel.messages('moveSpace')).toEqual([]);
  // The press opened nothing else either: the order on screen is the one before.
  await expect.poll(async () => (await panel.outline())[0]).toBe('1 plan');
});

test('drops a window right before the row under it, past those the card does not show', async ({ panel }) => {
  await panel.open(windows());
  const logs = (await panel.row('logs').boundingBox())!;

  await panel.drag(panel.row('docs'), logs.y + 4);

  await expect.poll(() => panel.messages('action')).toMatchObject([{ op: 'orderWindows', windows: ['@1', '@2', '@4', '@3'] }]);
  await expect.poll(() => panel.outline()).toEqual(['1 shop', '  1.1 plan', '  [1 trabajando]', '    1.2 tests (shop)', '  1.3 docs', '  1.4 logs']);
});

test("shows no drop place over another space's windows, and moves none when dropped there", async ({ panel }) => {
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [win('@1', 1, 'server'), win('@2', 2, 'logs')]),
    space('$2', 'docs', 2, [win('@3', 1, 'guide'), win('@4', 2, 'notes')]),
  ]);
  await panel.open({ hosts: [linux], order: [['linux-box', 'shop'], ['linux-box', 'docs']] });
  const before = await panel.outline();
  const notes = (await panel.row('notes').boundingBox())!;

  // «server» could go to the end of its own space, and is held over the other one.
  await panel.lift(panel.row('server'), notes.y + 4);

  await expect(panel.page.locator('.dragged')).toHaveCount(1);
  await expect(panel.page.locator('.drop-before, .drop-after')).toHaveCount(0);
  await panel.page.mouse.up();
  await expect(panel.page.locator('.dragged')).toHaveCount(0);
  expect(panel.messages('action')).toEqual([]);
  expect(panel.messages('moveSpace')).toEqual([]);
  expect(await panel.outline()).toEqual(before);
});

test('renumbers the rows of a space with several windows that moves', async ({ panel, page }) => {
  const linux = machine('linux-box', 100, [
    space('$1', 'plan', 1, [win('@1', 1, 'plan')]),
    space('$2', 'shop', 2, [win('@2', 1, 'server'), win('@3', 2, 'logs')]),
    space('$3', 'docs', 3, [win('@4', 1, 'docs')]),
  ]);
  await panel.open({ hosts: [linux], order: linux.sessions.map((s) => ['linux-box', s.name]) });
  await expect.poll(() => panel.outline()).toEqual(['1 plan', '2 shop', '  2.1 server', '  2.2 logs', '3 docs']);

  await page.locator('.spaces .session-head').filter({ hasText: 'shop' }).hover();
  await page.getByRole('button', { name: 'Acciones de shop' }).click();
  await page.getByRole('button', { name: /Bajar$/ }).click();

  await expect.poll(() => panel.outline()).toEqual(['1 plan', '2 docs', '3 shop', '  3.1 server', '  3.2 logs']);
});

test('moves a space from its menu past one without a card', async ({ panel, page }) => {
  await panel.open(spaces());

  await panel.row('docs').hover();
  await page.getByRole('button', { name: 'Acciones de docs' }).click();
  await page.getByRole('button', { name: /Subir$/ }).click();

  await expect.poll(() => panel.messages('moveSpace')).toMatchObject([{ session: 'docs', before: { name: 'plan' } }]);
  await expect.poll(async () => (await panel.outline())[0]).toBe('1 docs');
});

test('disables the moves of a space that would not move it past a card shown', async ({ panel, page }) => {
  // «shop», which shows no card, is the last one: there is nothing under «docs» to move it past.
  const fleet = spaces();
  await panel.open({ ...fleet, order: ['plan', 'docs', 'shop'].map((name) => ['linux-box', name]) });

  await panel.row('docs').hover();
  await page.getByRole('button', { name: 'Acciones de docs' }).click();

  expect((await panel.menu()).filter((entry) => /^(Subir|Bajar|Poner)/.test(entry))).toEqual(['Subir', 'Bajar (off)', 'Poner arriba del todo']);
});

test('moves a window from its menu over the rows of its card', async ({ panel, page }) => {
  await panel.open(windows());

  await panel.row('plan').hover();
  await page.getByRole('button', { name: 'Acciones de la ventana plan' }).click();
  await page.getByRole('button', { name: /Bajar$/ }).click();

  await expect.poll(() => panel.messages('action')).toMatchObject([{ op: 'orderWindows', windows: ['@2', '@3', '@1', '@4'] }]);
});
