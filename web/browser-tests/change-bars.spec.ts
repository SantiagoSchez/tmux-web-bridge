// The progress of an OpenSpec change as a bar: in the list, in «Pendientes», on a task's card and in its detail.

import type { Locator, Page } from '@playwright/test';
import type { ChangeProgress } from '../../shared/types';
import { card, expect, machine, space, test, win, type Fleet } from './panel';

/** A change at `done` of `total` tasks, or with none when they are left out. */
function change(name: string, tasks?: [done: number, total: number], review?: ChangeProgress['review']): ChangeProgress {
  return { name, path: `/srv/demo/openspec/changes/${name}`, tasks: tasks && { done: tasks[0], total: tasks[1] }, proposal: true, review };
}

/** «shop» on «linux-box», a window for each case; the first has finished, so «Pendientes» shows it too. */
function shop(): Fleet {
  const review = { pr: 74, round: { n: 2, of: 3 }, blockers: 1 };
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [
      win('@1', 1, 'reviewed', { agent: 'claude', state: 'done', changes: [change('show-progress', [7, 23], review)] }),
      win('@2', 2, 'starting', { changes: [change('add-search', [0, 5])] }),
      win('@3', 3, 'almost', { changes: [change('take-payments', [119, 120])] }),
      win('@4', 4, 'complete', { changes: [change('send-invoices', [23, 23])] }),
      win('@5', 5, 'two-changes', { changes: [change('add-export'), change('fix-login', [3, 10])] }),
    ]),
  ]);
  return { hosts: [linux], order: [['linux-box', 'shop']] };
}

/** The bar a screen reader hears as `heard`. */
const bar = (within: Locator, heard: string) => within.getByRole('img', { name: heard, exact: true });

/** How much of the bar is filled, from 0 to 1. */
const filled = (of: Locator) => of.evaluate((el) => el.firstElementChild!.getBoundingClientRect().width / el.clientWidth);

const box = async (of: Locator) => (await of.boundingBox())!;

test.describe('in the detailed list', () => {
  test('draws the progress as a bar filled up to it, its number over it and the review beside it', async ({ panel }) => {
    await panel.open(shop());
    const row = panel.row('reviewed');
    const progress = bar(row, '7/23 (30 %)');

    await expect(progress).toHaveText('7/23');
    expect(await filled(progress)).toBeCloseTo(0.3, 1);
    await expect(row.locator('.change-line')).toHaveText('7/23PR #74 · ronda 2/3 · 1 bloqueante');
    await expect(row.locator('.win')).toHaveAccessibleName(/7\/23 \(30 %\)/);
    const [b, text] = [await box(progress), await box(row.locator('.change-text'))];
    expect(b.x + b.width).toBeLessThanOrEqual(text.x);
    expect(Math.abs(b.y + b.height / 2 - (text.y + text.height / 2))).toBeLessThan(3);
  });

  test('leaves the bar empty with nothing done, and fills it whole only with every task ticked', async ({ panel }) => {
    await panel.open(shop());
    const empty = bar(panel.row('starting'), '0/5 (0 %)');
    await expect(empty).toHaveText('0/5');
    expect(await filled(empty)).toBe(0);
    await expect(panel.row('starting').locator('.change-line')).toHaveText('0/5');

    expect(await filled(bar(panel.row('almost'), '119/120 (99 %)'))).toBeLessThan(1);
    expect(await filled(bar(panel.row('complete'), '23/23 (100 %)'))).toBe(1);
  });

  test('gives every bar the same width, and reads a change with no progress as text', async ({ panel }) => {
    await panel.open(shop());
    const lines = panel.row('two-changes').locator('.change-line');
    await expect(lines).toHaveText(['☑ add-export', '3/10']);
    await expect(lines.first().getByRole('img')).toHaveCount(0);

    // Beside a long text, beside none, and in two rows one above the other.
    const bars = [bar(panel.row('reviewed'), '7/23 (30 %)'), bar(panel.row('starting'), '0/5 (0 %)'), bar(panel.row('two-changes'), '3/10 (30 %)')];
    const widths = await Promise.all(bars.map(async (b) => (await box(b)).width));
    expect(new Set(widths).size).toBe(1);
  });

  test('keeps the bar whole on its row in a list of the least width', async ({ panel, page }) => {
    await panel.open(shop());
    const wide = await box(bar(panel.row('reviewed'), '7/23 (30 %)'));
    await page.evaluate(() => localStorage.clear());
    await panel.open(shop(), { prefs: { listWidth: 240 } });
    const row = panel.row('reviewed');
    const narrow = bar(row, '7/23 (30 %)');

    const [b, line, outer] = [await box(narrow), await box(row.locator('.change-line')), await box(row.locator('.win'))];
    expect(b.width).toBe(wide.width);
    expect(line.height).toBeLessThan(b.height + 6);
    expect(b.x + b.width).toBeLessThanOrEqual(outer.x + outer.width);
    expect(await row.locator('.change-text').evaluate((el) => getComputedStyle(el).textOverflow)).toBe('ellipsis');
  });

  test('shows none in the compact list', async ({ panel, page }) => {
    await panel.open(shop(), { prefs: { listView: 'compact' } });
    await expect(panel.row('reviewed')).toBeVisible();
    await expect(page.locator('.spaces').getByRole('img', { name: /^\d+\/\d+ / })).toHaveCount(0);
    await expect(page.locator('.spaces .change-line')).toHaveCount(0);
  });

  /** The contrast of the number against the empty part of its bar and against the filled one. */
  const contrasts = (of: Locator) =>
    of.evaluate((el) => {
      const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
      // The colour as painted over the ones under it, whatever form the computed style gives it.
      const luminance = (...layers: string[]) => {
        for (const colour of layers) {
          ctx.fillStyle = colour;
          ctx.fillRect(0, 0, 1, 1);
        }
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const track = getComputedStyle(el).backgroundColor;
      const text = luminance(getComputedStyle(el.lastElementChild!).color);
      return { empty: ratio(text, luminance(track)), filled: ratio(text, luminance(track, getComputedStyle(el.firstElementChild!).backgroundColor)) };
    });

  for (const theme of ['light', 'dark']) {
    test(`writes the number at 4.5:1 or more over both parts in the ${theme} theme`, async ({ panel, page }) => {
      await panel.open(shop(), { prefs: { theme } });
      await expect(page.locator(':root')).toHaveAttribute('data-theme', theme);
      const ratios = await contrasts(bar(panel.row('reviewed'), '7/23 (30 %)'));
      test.info().annotations.push({ type: 'contrast', description: JSON.stringify(ratios) });
      expect(ratios.empty).toBeGreaterThanOrEqual(4.5);
      expect(ratios.filled).toBeGreaterThanOrEqual(4.5);
    });
  }
});

/** The board with one task at work on a change whose pull request the card links. */
async function board(panel: { open(fleet: Fleet): Promise<void> }, page: Page): Promise<void> {
  const review = { pr: 380, round: { n: 2, of: 3 }, blockers: 0 };
  const changes = [change('checkout', [75, 78], review), change('add-export', undefined, { pr: 380, blockers: 0 })];
  const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [win('@1', 1, 'checkout', { agent: 'claude', state: 'busy', changes })])]);
  const task = { ...card('checkout', linux, '@1'), links: [{ kind: 'pr' as const, number: 380, place: 'acme/shop', url: 'https://github.com/acme/shop/pull/380' }] };
  await panel.open({ hosts: [linux], order: [['linux-box', 'shop']], tasks: [task] });
  await page.evaluate(() => (location.hash = '#/tasks'));
}

test('draws the bar in a card of «Pendientes»', async ({ panel, page }) => {
  await panel.open(shop());
  const pending = page.locator('.pending .card').filter({ hasText: 'reviewed' });

  await expect(bar(pending, '7/23 (30 %)')).toHaveText('7/23');
  expect(await filled(bar(pending, '7/23 (30 %)'))).toBeCloseTo(0.3, 1);
  await expect(pending.locator('.change-text')).toHaveText('PR #74 · ronda 2/3 · 1 bloqueante');
});

test('draws it on the card of a task, without the pull request it links, and with it in the detail', async ({ panel, page }) => {
  await board(panel, page);
  const task = page.locator('.tb-card[data-task="checkout"]');
  await expect(bar(task, '75/78 (96 %)')).toHaveText('75/78');
  await expect(task.locator('.change-line')).toHaveText(['75/78ronda 2/3', '☑ add-export']);
  const onCard = await box(bar(task, '75/78 (96 %)'));

  await task.locator('.tb-card-hit').click();
  const detail = page.locator('.tb-detail');
  await expect(detail.locator('.change-line')).toHaveText(['75/78PR #380 · ronda 2/3', '☑ PR #380']);
  expect((await box(bar(detail, '75/78 (96 %)'))).width).toBe(onCard.width);
});
