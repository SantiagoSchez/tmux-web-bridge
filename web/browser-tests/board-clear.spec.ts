// «Limpiar» of «Hechas» (spec task-board): where the button is, what it asks before, what it sends and
// where it leaves the focus. Which tasks may leave is shared/board-clear.ts, tested beside it.

import type { Page } from '@playwright/test';
import type { BoardTask, ClearDoneResult } from '../../shared/types';
import { openBoard, teamBoard } from './board-fleet';
import { card, expect, machine, space, test, win, type Fleet, type Panel } from './panel';

const COMPUTER = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 780 };

const button = (page: Page) => page.getByRole('button', { name: 'Limpiar «Hechas»' });
const done = (page: Page) => page.locator('#tb-panel-done');
/** What scrolls in «Hechas», which takes the focus when «Limpiar» goes. */
const scroller = (page: Page) => page.getByRole('group', { name: 'Hechas', exact: true });
const cardOf = (page: Page, id: string) => page.locator(`.tb-card[data-task="${id}"]`);
const dialog = (page: Page) => page.getByRole('dialog', { name: '¿Limpiar «Hechas»?' });
const confirm = (page: Page) => dialog(page).getByRole('button', { name: 'Limpiar' });
const cancel = (page: Page) => dialog(page).getByRole('button', { name: 'Cancelar' });
const requests = (panel: Panel) => panel.posted.filter((p) => p.path === '/api/tasks/clear-done').map((p) => (p.body as { ids: string[] }).ids.toSorted());
const answers = (panel: Panel, result: ClearDoneResult) => (panel.answers['/api/tasks/clear-done'] = result);

/** A task that finished a while ago and whose window is gone. */
function finished(id: string, more: Partial<BoardTask> = {}): BoardTask {
  const at = Date.now() - 60 * 60_000;
  return { id, origin: { kind: 'agent', title: `Task ${id}` }, host: 'linux-box', target: { folder: '/srv/demo' }, prompt: '', skipPermissions: false, agent: 'claude', column: 'done', addedAt: 1, doingAt: 1, doneAt: at, warnings: [], ...more };
}

/** A board with «one» and «two» in «Hechas», and «busy», whose agent is still open, beside them when asked. */
function board(tasks: BoardTask[] = [finished('one'), finished('two')], { open = false } = {}): Fleet {
  const linux = machine('linux-box', 1111, [space('$1', 'shop', 1, [win('@1', 1, 'busy', { agent: 'claude', state: 'idle' })])]);
  const held: BoardTask = { ...card('busy', linux, '@1'), column: 'done', doneAt: Date.now() - 60_000 };
  return { hosts: [linux], order: [['linux-box', 'shop']], tasks: open ? [...tasks, held] : tasks };
}

/** Opens the board on «Hechas», which a phone shows as a tab. */
async function openDone(panel: Panel, page: Page, fleet: Fleet, size = COMPUTER): Promise<void> {
  await page.setViewportSize(size);
  await openBoard(panel, page, fleet);
  if (size === PHONE) await page.getByRole('tab', { name: /^Hechas/ }).click();
}

for (const [at, size] of [
  ['a computer', COMPUTER],
  ['a phone', PHONE],
] as const) {
  test.describe(`«Limpiar» of «Hechas» on ${at}`, () => {
    test('is only there, asks first and sends the tasks in view once confirmed', async ({ panel, page }) => {
      answers(panel, { removed: 2, open: 0, offline: 0 });
      await openDone(panel, page, board(), size);

      await expect(page.locator('.tb').getByRole('button', { name: /^Limpiar/, includeHidden: true })).toHaveCount(1);
      await expect(done(page).getByRole('button', { name: 'Limpiar «Hechas»' })).toHaveText('Limpiar');

      await button(page).click();
      await expect(dialog(page)).toContainText('2 tareas salen del tablero. No se puede deshacer.');
      await cancel(page).click();
      await expect(dialog(page)).toHaveCount(0);
      expect(requests(panel)).toEqual([]);

      await button(page).click();
      const answered = page.waitForResponse('**/api/tasks/clear-done');
      await confirm(page).click();
      await answered;
      expect(requests(panel)).toEqual([['one', 'two']]);

      panel.show(board([]));
      await expect(button(page)).toHaveCount(0);
      await expect(done(page).locator('.tb-empty')).toHaveText('Ninguna tarjeta. Lo que termina se queda aquí 7 días.');
      await expect(page.locator('.toast')).toHaveCount(0);
    });

    test('stays in view however far the cards are scrolled', async ({ panel, page }) => {
      await openDone(panel, page, board(Array.from({ length: 25 }, (_, i) => finished(`t${i}`))), size);

      const scroll = done(page).locator('.tb-column-scroll');
      expect(await scroll.evaluate((el) => (el.scrollTop = el.scrollHeight))).toBeGreaterThan(0);
      await expect(button(page)).toBeInViewport({ ratio: 1 });
    });

    test('is not there with nothing to remove', async ({ panel, page }) => {
      await openDone(panel, page, board(undefined, { open: true }), size);
      await expect(button(page)).toBeVisible();

      panel.show(board([], { open: true }));
      await expect(cardOf(page, 'one')).toHaveCount(0);
      await expect(cardOf(page, 'busy')).toBeVisible();
      await expect(button(page)).toHaveCount(0);

      panel.show(board());
      await expect(button(page)).toBeVisible();
      panel.show(board([]));
      await expect(button(page)).toHaveCount(0);
    });
  });
}

test.describe('what «Limpiar» takes', () => {
  /** What the dialog says goes, and the ids of the request once it is confirmed. */
  async function cleared(panel: Panel, page: Page, says: string, ids: string[]): Promise<void> {
    await button(page).click();
    await expect(dialog(page)).toContainText(says);
    await confirm(page).click();
    await expect.poll(() => requests(panel)).toEqual([ids]);
  }

  test('only what the chosen project shows, which the dialog says', async ({ panel, page }) => {
    const repo = (name: string) => ({ repo: `github.com/acme/${name}` });
    await openDone(panel, page, board([finished('cart', repo('shop')), finished('pay', repo('shop')), finished('rate', repo('api'))]));

    await page.getByRole('combobox', { name: 'Proyecto' }).click();
    await page.getByRole('option', { name: 'acme/shop' }).click();

    await cleared(panel, page, '2 tareas salen del tablero. Con el filtro «acme/shop» solo salen las tareas que muestra.', ['cart', 'pay']);
  });

  /** «plan» done with «docs» and «lint», done, in its team. */
  const doneTeam = () => teamBoard({ plan: 'done', docs: 'done', lint: 'done', tests: undefined, endpoints: undefined, review: undefined });

  for (const folded of [false, true]) {
    test(`a done team whole, ${folded ? 'folded' : 'unfolded'}`, async ({ panel, page }) => {
      await openDone(panel, page, doneTeam());
      if (folded) {
        await cardOf(page, 'plan').locator('.tb-team-fold').click();
        await expect(cardOf(page, 'plan').locator('.tb-team-row')).toHaveCount(0);
      } else await expect(cardOf(page, 'plan').locator('.tb-team-row')).toHaveCount(2);

      await cleared(panel, page, '3 tareas salen del tablero, 2 de ellas en equipos.', ['docs', 'lint', 'plan']);
    });
  }

  test('not a done agent in the team of a card at work', async ({ panel, page }) => {
    const fleet = teamBoard({ docs: 'done' });
    fleet.tasks.push(finished('other'));
    await openDone(panel, page, fleet);
    // Done, in the team of the card at work.
    await expect(cardOf(page, 'plan').getByRole('button', { name: 'Ver 1 hecho' })).toBeVisible();

    await cleared(panel, page, '1 tarea sale del tablero.', ['other']);
  });

  test('a done orchestrator without its agent at work', async ({ panel, page }) => {
    await openDone(panel, page, teamBoard({ plan: 'done', endpoints: undefined, review: undefined }));

    await cleared(panel, page, '1 tarea sale del tablero.', ['plan']);
  });

  test('not a task that finishes while the dialog is open', async ({ panel, page }) => {
    await openDone(panel, page, board());
    await button(page).click();
    await expect(dialog(page)).toContainText('2 tareas salen');

    panel.show(board([finished('one'), finished('two'), finished('late')]));
    await expect(cardOf(page, 'late')).toBeAttached();
    await confirm(page).click();

    await expect.poll(() => requests(panel)).toEqual([['one', 'two']]);
  });

  test('the task of a machine taken out of the panel', async ({ panel, page }) => {
    const gone = finished('old', { host: 'gone-box', window: { session: '$1', space: 'shop', window: '@7', windowName: 'old', pane: '%7', serverPid: 7 } });
    await openDone(panel, page, board([gone]));

    await cleared(panel, page, '1 tarea sale del tablero.', ['old']);
  });
});

test.describe('what «Limpiar» says', () => {
  test('before: how many stay and why', async ({ panel, page }) => {
    const fleet = board([finished('one'), finished('away', { host: 'mac', window: { session: '$3', space: 'api', window: '@1', windowName: 'away', pane: '%1', serverPid: 2222 } })], { open: true });
    fleet.hosts.push({ ...machine('mac', 2222, []), status: 'error' });
    await openDone(panel, page, fleet);
    await button(page).click();

    await expect(dialog(page)).toContainText('¿Limpiar «Hechas»?');
    await expect(dialog(page)).toContainText('1 tarea sale del tablero. No se puede deshacer. Las tarjetas de Trello, los issues, los correos, los agentes y los worktrees se quedan como están.');
    await expect(dialog(page).getByRole('listitem')).toHaveText(['1 tarea se queda: su agente sigue abierto.', '1 tarea se queda: su máquina no responde.']);
    await confirm(page).click();
    await expect.poll(() => requests(panel)).toEqual([['one']]);
  });

  test('after: what stayed of what it asked for', async ({ panel, page }) => {
    answers(panel, { removed: 0, open: 1, offline: 0 });
    await openDone(panel, page, board());
    await button(page).click();
    // Reopened from another device, and the other's agent open again: the hub decides.
    await confirm(page).click();

    await expect(page.locator('.toast')).toContainText('1 tarea se queda: su agente sigue abierto.');
    expect(requests(panel)).toEqual([['one', 'two']]);
  });

  test('when the hub cannot be asked: the error, with the cards left', async ({ panel, page }) => {
    panel.answers['/api/tasks/clear-done'] = null;
    await openDone(panel, page, board());
    await button(page).click();
    await confirm(page).click();

    await expect(page.locator('.toast-error')).toBeVisible();
    await expect(cardOf(page, 'one')).toBeVisible();
    await expect(cardOf(page, 'two')).toBeVisible();
    await expect(button(page)).toBeFocused();
  });
});

test.describe('the focus around «Limpiar»', () => {
  for (const [at, size] of [
    ['a computer', COMPUTER],
    ['a phone', PHONE],
  ] as const) {
    test(`goes back to the button however the dialog is closed without confirming, on ${at}`, async ({ panel, page }) => {
      await openDone(panel, page, board(), size);
      // A sheet hears Escape a moment after it shows: pressed again until it does.
      const escape = () =>
        expect(async () => {
          await page.keyboard.press('Escape');
          await expect(dialog(page)).toHaveCount(0, { timeout: 500 });
        }).toPass();
      const ways = [() => cancel(page).click(), escape, () => page.mouse.click(5, 5)];
      for (const close of ways) {
        await button(page).click();
        await expect(dialog(page)).toBeVisible();
        await close();
        await expect(dialog(page)).toHaveCount(0);
        await expect(button(page)).toBeFocused();
      }
      expect(requests(panel)).toEqual([]);
    });
  }

  test('goes to the column when the button goes with the tasks, all by keyboard', async ({ panel, page }) => {
    answers(panel, { removed: 2, open: 0, offline: 0 });
    await openDone(panel, page, board());
    await button(page).focus();
    await page.keyboard.press('Enter');
    // Opened by keyboard, the dialog takes the focus, on the way out.
    await expect(cancel(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(confirm(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => requests(panel)).toEqual([['one', 'two']]);
    await expect(button(page)).toBeFocused();

    panel.show(board([]));
    await expect(button(page)).toHaveCount(0);
    await expect(scroller(page)).toBeFocused();
  });

  test('goes to the column when there is no button left to go back to', async ({ panel, page }) => {
    await openDone(panel, page, board(), PHONE);
    await button(page).click();

    panel.show(board([], { open: true }));
    await expect(button(page)).toHaveCount(0);
    await cancel(page).click();

    await expect(scroller(page)).toBeFocused();
  });

  test('stays where it is when the button goes without having it', async ({ panel, page }) => {
    await openDone(panel, page, board(undefined, { open: true }));
    await expect(button(page)).toBeVisible();
    await cardOf(page, 'busy').locator('.tb-card-hit').focus();

    panel.show(board([], { open: true }));
    await expect(button(page)).toHaveCount(0);

    await expect(cardOf(page, 'busy').locator('.tb-card-hit')).toBeFocused();
  });
});

test.describe('Page Down in «Hechas»', () => {
  /** On the gap under the first card, where nothing takes the focus. */
  async function clickBetween(page: Page): Promise<void> {
    const cards = done(page).locator('.tb-card');
    const first = (await cards.nth(0).boundingBox())!;
    const second = (await cards.nth(1).boundingBox())!;
    await page.mouse.click(first.x + first.width / 2, (first.y + first.height + second.y) / 2);
  }

  const scrolled = (page: Page) => done(page).locator('.tb-column-scroll').evaluate((el) => el.scrollTop);

  async function pageDownScrolls(page: Page): Promise<void> {
    expect(await scrolled(page)).toBe(0);
    await page.keyboard.press('PageDown');
    await expect.poll(() => scrolled(page)).toBeGreaterThan(0);
  }

  test('scrolls the cards after a click between them', async ({ panel, page }) => {
    await openDone(panel, page, board(Array.from({ length: 25 }, (_, i) => finished(`t${i}`))));

    await clickBetween(page);

    await pageDownScrolls(page);
  });

  test('scrolls the cards that stay after clearing with the keyboard', async ({ panel, page }) => {
    answers(panel, { removed: 1, open: 0, offline: 0 });
    // Twenty agents still open, which stay, and one task that goes.
    const names = Array.from({ length: 20 }, (_, i) => `busy${i}`);
    const linux = machine('linux-box', 1111, [space('$1', 'shop', 1, names.map((name, i) => win(`@${i + 1}`, i + 1, name, { agent: 'claude', state: 'idle' })))]);
    const held = names.map((name, i): BoardTask => ({ ...card(name, linux, `@${i + 1}`), column: 'done', doneAt: Date.now() - 60_000 }));
    const fleet: Fleet = { hosts: [linux], order: [['linux-box', 'shop']], tasks: [...held, finished('one')] };
    await openDone(panel, page, fleet);

    await button(page).focus();
    await page.keyboard.press('Enter');
    await expect(cancel(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect.poll(() => requests(panel)).toEqual([['one']]);
    await expect(button(page)).toBeFocused();
    panel.show({ ...fleet, tasks: held });
    await expect(button(page)).toHaveCount(0);

    await pageDownScrolls(page);
  });
});

test.describe('the head of «Hechas»', () => {
  const heights = (page: Page) =>
    page.locator('.tb-column').evaluateAll((columns) =>
      columns.map((column) => {
        const list = column.querySelector('.tb-list')!.getBoundingClientRect();
        return { head: list.top - column.getBoundingClientRect().top, list: list.top };
      }),
    );

  test('keeps the lists of a computer starting at one line, with the button and without it', async ({ panel, page }) => {
    await openDone(panel, page, board());
    await expect(done(page).getByRole('heading', { level: 2 })).toHaveText('Hechas 2');
    const withIt = await heights(page);
    expect(new Set(withIt.map((h) => h.list)).size).toBe(1);

    panel.show(board([]));
    await expect(button(page)).toHaveCount(0);
    expect(await heights(page)).toEqual(withIt);
  });

  test('gives a finger a whole target', async ({ panel, page }) => {
    await openDone(panel, page, board(), PHONE);
    const box = (await button(page).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  });
});
