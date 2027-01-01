// The badge that names the machine of each space, against long names, a touch screen and a narrow list.

import type { Locator } from '@playwright/test';
import type { SessionInfo } from '../../shared/types';
import { card, expect, machine, space, test, win, type Fleet, type Panel } from './panel';
import { teamFleet } from './side-list-fleet';

const LONG = 'the-payments-service-of-the-online-shop-and-its-tests';
const change = { name: 'take-payments', path: '/srv/demo/openspec/changes/take-payments', tasks: { done: 3, total: 12 }, proposal: true };

async function boxes<T extends Locator[]>(...all: T) {
  return Promise.all(all.map(async (el) => (await el.boundingBox())!)) as Promise<{ [K in keyof T]: { x: number; y: number; width: number; height: number } }>;
}
const right = (box: { x: number; width: number }) => box.x + box.width;
/** Whether the element shows all of its text. */
const whole = (el: Locator) => el.evaluate((e) => e.scrollWidth <= e.clientWidth);
/** Whether the element's text is cut with «…». */
const cut = (el: Locator) => el.evaluate((e) => e.scrollWidth > e.clientWidth && getComputedStyle(e).textOverflow === 'ellipsis');

test('cuts a long space name beside its badge, which stays whole at the corner', async ({ panel, page }) => {
  const linux = machine('linux-box', 100, [
    space('$1', LONG, 1, [win('@1', 1, LONG)]),
    space('$2', `${LONG}-too`, 2, [win('@2', 1, 'server'), win('@3', 2, 'logs')]),
  ]);
  const mac = machine('mac', 200, [space('$1', 'api', 1, [win('@1', 1, 'api')])]);
  await panel.open({ hosts: [linux, mac], order: [['linux-box', LONG], ['linux-box', `${LONG}-too`], ['mac', 'api']] });

  for (const row of [page.locator('.spaces > .session.solo').first(), page.locator('.spaces .session-head')]) {
    const name = row.locator('.session-name');
    const badge = row.locator('.machine-badge');
    await expect(badge).toHaveText('linux-box');
    expect(await cut(name)).toBe(true);
    expect(await whole(badge)).toBe(true);
    const [outer, n, b] = await boxes(row, name, badge);
    expect(right(n)).toBeLessThanOrEqual(b.x);
    expect(right(outer) - right(b)).toBeLessThan(90);
    expect(b.y + b.height).toBeLessThan(outer.y + outer.height / 2 + b.height);
  }
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test.skip(({ browserName }) => browserName === 'firefox', 'Playwright emulates no touch screen in Firefox');

  /** «shop» on «linux-box», with a long folder and a change; with `mac`, the panel has two machines and badges. */
  function shop(mac: boolean): Fleet {
    const linux = machine('linux-box', 100, [
      space('$1', 'shop', 1, [win('@1', 1, LONG, { agent: 'claude', state: 'busy', path: `/srv/demo/${LONG}/${LONG}`, changes: [change] })]),
    ]);
    const other = machine('mac', 200, [space('$1', 'api', 1, [win('@1', 1, 'api')])]);
    return { hosts: mac ? [linux, other] : [linux], order: [['linux-box', 'shop'], ['mac', 'api']] };
  }

  /** Where each line of the text of a one-window space ends: its name, its folder and its changes. */
  async function lineEnds(panel: Panel): Promise<number[]> {
    const row = panel.page.locator('.spaces .win-row').first();
    return (await boxes(row.locator('.win-line'), row.locator('.win-where'), row.locator('.change-lines'))).map(right);
  }

  test('puts the badge above the buttons of a one-window space, whose lines take all the width up to them', async ({ panel, page }) => {
    await panel.open(shop(false));
    const without = await lineEnds(panel);
    await panel.open(shop(true));
    const row = page.locator('.spaces .win-row').first();
    const badge = row.locator('.machine-badge');
    await expect(badge).toHaveText('linux-box');

    expect(await lineEnds(panel)).toEqual(without);
    const [b, outer] = await boxes(badge, row);
    expect(right(b)).toBeLessThanOrEqual(right(outer));
    for (const icon of await row.locator('.win-act svg').all()) {
      const [drawn] = await boxes(icon);
      expect(drawn.y).toBeGreaterThanOrEqual(b.y + b.height);
    }
  });

  test('does with each button what it does, also tapped where the badge lies over it', async ({ panel, page }) => {
    const opens = [
      ['Nuevo terminal en shop', 'En shop'],
      ['Acciones de shop', 'Cerrar espacio'],
      ['Cerrar el espacio shop', '¿Cerrar el espacio «shop»?'],
    ];
    for (const [label, says] of opens) {
      await panel.open(shop(true));
      const [button, badge] = await boxes(page.getByRole('button', { name: label }), page.locator('.spaces .win-row .machine-badge').first());
      // A point of the button the badge covers, or right under it when the badge lies over another one.
      const x = button.x + button.width / 2;
      await page.touchscreen.tap(x, badge.y + badge.height / 2);

      await expect(page.getByRole('dialog'), label).toContainText(says!);
      await page.reload();
    }
  });

  test('takes no width from the lines under the name of a row that hangs from one of another machine, in a space with several windows', async ({ panel }) => {
    const fleet = teamFleet();
    // «review», on «linux-box», hangs under «endpoints», on «mac».
    const hanging = fleet.hosts[0]!.sessions[1]!.windows[1];
    const first = fleet.hosts[0]!.sessions[0]!.windows[0];
    first!.panes[0]!.path = `/srv/demo/${LONG}`;
    hanging!.panes[0]!.path = `/srv/demo/${LONG}`;
    hanging!.panes[0]!.changes = [change];
    hanging!.name = LONG;
    // As wide as a badge gets.
    fleet.hosts[0]!.name = 'linux-build-box';
    await panel.open(fleet);
    const row = panel.row(LONG);
    const badge = row.locator('.machine-badge');
    await expect(badge).toHaveText('linux-build-box');

    // «plan», in the same card, has two buttons too and no badge.
    const [plain] = await boxes(panel.row('plan').locator('.win-where'));
    for (const line of ['.win-where', '.change-lines']) {
      const [box] = await boxes(row.locator(line));
      expect(Math.abs(right(box) - right(plain)), line).toBeLessThan(1);
    }
    const [name, b] = await boxes(row.locator('.win-name'), badge);
    expect(await cut(row.locator('.win-name'))).toBe(true);
    expect(right(name)).toBeLessThanOrEqual(b.x);
  });

  for (const [where, space, window] of [
    ['in the space of the one above', 0, 1],
    ['in another space of the machine of the one above', 1, 0],
  ] as const)
    test(`gives its name the width up to the buttons on a row that hangs ${where}`, async ({ panel }) => {
      const fleet = teamFleet();
      const linux = fleet.hosts[0]!;
      const first = linux.sessions[0]!.windows[0]!;
      const hanging = linux.sessions[space]!.windows[window]!;
      // «plan» opened «tests», of its space, already, and «guide», of «docs», here.
      if (space === 1) fleet.tasks!.push(card(hanging.name, linux, hanging.id, 'plan'));
      first.panes[0]!.path = `/srv/demo/${LONG}`;
      hanging.name = LONG;
      await panel.open(fleet);
      const row = panel.row(LONG);

      // «plan», in the same card, has two buttons too and nothing above them.
      const [plain] = await boxes(panel.row('plan').locator('.win-where'));
      const [name] = await boxes(row.locator('.win-name'));
      expect(await cut(row.locator('.win-name'))).toBe(true);
      expect(Math.abs(right(name) - right(plain))).toBeLessThan(1);
      await expect(row.locator('.machine-badge')).toHaveCount(0);
    });
});

test.describe('on a touch screen with the list at its narrowest', () => {
  test.use({ hasTouch: true, viewport: { width: 1000, height: 800 } });
  test.skip(({ browserName }) => browserName === 'firefox', 'Playwright emulates no touch screen in Firefox');

  /** Twelve windows of the space, in every state, with a tmux client connected, on a machine of a long name. */
  function crowded(): Fleet {
    const agents = ['claude', 'agy', 'copilot'] as const;
    const states = ['question', 'done', 'busy'] as const;
    const windows = states.flatMap((state, s) => agents.map((agent, a) => win(`@${s * 3 + a + 1}`, s * 3 + a + 1, `${agent}-${state}`, { agent, state })));
    // Three shells more, for a count of two digits.
    windows.push(...[10, 11, 12].map((i) => win(`@${i}`, i, `shell-${i}`)));
    const busy: SessionInfo = { ...space('$1', LONG, 1, windows), attached: 1 };
    const linux = machine('linux-build-box', 100, [busy]);
    const mac = machine('mac', 200, [space('$1', 'api', 1, [win('@1', 1, 'api')])]);
    return { hosts: [linux, mac], order: [['linux-build-box', LONG], ['mac', 'api']] };
  }

  test('shows the number of windows and the connected client of a folded space, and cuts its state icons', async ({ panel, page }) => {
    await panel.open(crowded(), { prefs: { listWidth: 240, collapsedSessions: [`linux-build-box:${LONG}`] } });
    const head = page.locator('.spaces .session-head');
    const summary = head.locator('.session-summary');
    await expect(summary).toContainText('12');

    // The number is the summary's own text, after its icons.
    const count = await summary.evaluate((el) => {
      const text = [...el.childNodes].reverse().find((n) => n.textContent!.trim() === '12')!;
      const range = document.createRange();
      range.selectNodeContents(text);
      const { x, y, width, height } = range.getBoundingClientRect();
      return { x, y, width, height };
    });
    const [outer, attached, badge, acts, states] = await boxes(head, head.locator('.attached'), head.locator('.machine-badge'), head.locator('.win-acts'), head.locator('.session-states'));
    const clear = (box: typeof count, of: typeof count) => right(box) <= of.x || box.x >= right(of) || box.y + box.height <= of.y || box.y >= of.y + of.height;
    for (const [what, box] of [['count', count], ['attached', attached]] as const) {
      expect(box.width, what).toBeGreaterThan(0);
      expect(clear(box, badge), `${what} and the badge`).toBe(true);
      expect(right(box), `${what} and the buttons`).toBeLessThanOrEqual(acts.x);
      expect(box.x, what).toBeGreaterThanOrEqual(outer.x);
    }
    expect(await whole(summary)).toBe(true);
    expect(states.width).toBeLessThan(await head.locator('.session-states').evaluate((el) => el.scrollWidth));
  });
});
