// Folding «Espacios», and what arrives while «Pendientes» is folded.

import type { AgentLaunch } from '../../shared/types';
import { expect, machine, Panel, space, test, win, type Fleet } from './panel';

/** Twelve spaces: six of each of two machines. */
function twelve(): Fleet {
  const six = (prefix: string) => Array.from({ length: 6 }, (_, i) => space(`$${i + 1}`, `${prefix}-${i + 1}`, i + 1, [win(`@${i + 1}`, 1, `${prefix}-${i + 1}`)]));
  const linux = machine('linux-box', 100, six('shop'));
  const mac = machine('mac', 200, six('api'));
  return { hosts: [linux, mac], order: [linux, mac].flatMap((m) => m.sessions.map((s): [string, string] => [m.id, s.name])) };
}

/** «web», with two windows, and «docs» on «linux-box»; «api» on «mac». */
function three(): Fleet {
  const linux = machine('linux-box', 100, [space('$1', 'web', 1, [win('@1', 1, 'server'), win('@2', 2, 'logs')]), space('$2', 'docs', 2, [win('@3', 1, 'docs')])]);
  const mac = machine('mac', 200, [space('$1', 'api', 1, [win('@1', 1, 'api')])]);
  return {
    hosts: [linux, mac],
    order: [
      ['linux-box', 'web'],
      ['linux-box', 'docs'],
      ['mac', 'api'],
    ],
  };
}

const title = (panel: Panel) => panel.page.getByRole('button', { name: /^Espacios/ });

test('folds every space from «Espacios», which counts them, keeps its buttons and leaves «Máquinas» at the bottom', async ({ panel, page }) => {
  await panel.open(twelve());
  await expect(page.locator('.spaces > .session')).toHaveCount(12);

  await title(panel).click();

  await expect(page.locator('.spaces > .session')).toHaveCount(0);
  await expect(title(panel)).toHaveAttribute('aria-expanded', 'false');
  await expect(title(panel).locator('.section-aside')).toHaveText('12');
  const head = (await title(panel).boundingBox())!;
  for (const name of ['Nuevo espacio', 'Programar mensaje']) {
    const button = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
    expect(button.x, name).toBeGreaterThanOrEqual(head.x + head.width);
    expect(Math.abs(button.y + button.height / 2 - (head.y + head.height / 2)), name).toBeLessThan(8);
  }
  const [machines, tree] = await Promise.all([page.locator('.machines').boundingBox(), page.locator('.tree').boundingBox()]);
  expect(Math.abs(machines!.y + machines!.height - (tree!.y + tree!.height))).toBeLessThan(2);
});

test('says that a machine is out of reach while folded, and counts its spaces no more', async ({ panel, page }) => {
  const fleet = three();
  await panel.open(fleet, { prefs: { spacesFolded: true } });
  await expect(title(panel).locator('.section-aside')).toHaveText('3');

  const mac = fleet.hosts[1]!;
  panel.show({ ...fleet, hosts: [fleet.hosts[0]!, { ...mac, status: 'error', sessions: [] }] });

  await expect(page.locator('.offline-notice')).toBeVisible();
  await expect(page.locator('.offline-notice')).toContainText('mac');
  await expect(title(panel).locator('.section-aside')).toHaveText('2');
});

test('unfolds the spaces as they were, one folded on its own still folded', async ({ panel, page }) => {
  await panel.open(three());
  const web = page.locator('.spaces > .session').filter({ has: page.locator('.session-toggle') });
  await web.locator('.session-toggle').click();
  await title(panel).click();
  await expect(page.locator('.spaces > .session')).toHaveCount(0);

  await title(panel).click();

  await expect(page.locator('.spaces > .session')).toHaveCount(3);
  await expect(web.locator('.session-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(panel.row('server')).toHaveCount(0);
  await expect(panel.row('docs')).toBeVisible();
});

test.describe('on a phone', () => {
  const phone = { hasTouch: true, viewport: { width: 390, height: 844 } };
  test.use(phone);
  test.skip(({ browserName }) => browserName === 'firefox', 'Playwright emulates no touch screen in Firefox');

  test('keeps «Espacios» folded when loaded again, and unfolded on another device', async ({ panel, page, browser, hub }) => {
    await panel.open(three());
    await title(panel).tap();

    await page.reload();

    await expect(title(panel)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.spaces > .session')).toHaveCount(0);
    const computer = await browser.newContext({ serviceWorkers: 'block' });
    const other = new Panel(await computer.newPage(), hub.origin);
    await other.open(three());
    await expect(title(other)).toHaveAttribute('aria-expanded', 'true');
    await expect(other.page.locator('.spaces > .session')).toHaveCount(3);
    await computer.close();
  });

  test('folds from any height of the title of a single machine, and leaves its load line to the load', async ({ panel, page }) => {
    const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [win('@1', 1, 'shop')])]);
    await panel.open({ hosts: [linux], order: [['linux-box', 'shop']], stats: { 'linux-box': { at: Date.now(), cpu: 23, memTotal: 16e9, memAvailable: 6e9 } } });
    const load = page.locator('.machine-line.head');
    await expect(load).toBeVisible();
    const [button, letters, line] = await Promise.all([title(panel), title(panel).locator('.section-title'), load].map(async (el) => (await el.boundingBox())!));
    const x = letters!.x + 10;
    // Above the letters, at their top, at their middle and at their foot.
    const heights = [button!.y + 2, letters!.y + 1, letters!.y + letters!.height / 2, letters!.y + letters!.height - 1];

    let folded = false;
    for (const y of heights) {
      await page.touchscreen.tap(x, y);
      folded = !folded;
      await expect(title(panel), `at ${Math.round(y - button!.y)} px of the button`).toHaveAttribute('aria-expanded', String(!folded));
      await expect(page.locator('.hover-tip')).toHaveCount(0);
    }
    await page.touchscreen.tap(line!.x + 10, line!.y + line!.height / 2);

    await expect(page.locator('.hover-tip')).toBeVisible();
    await expect(title(panel)).toHaveAttribute('aria-expanded', String(!folded));
  });
});

test('stays folded when an agent asks to launch another, and counts it', async ({ panel, page }) => {
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [
      win('@1', 1, 'plan', { agent: 'claude', state: 'question' }),
      win('@2', 2, 'tests', { agent: 'claude', state: 'question' }),
      win('@3', 3, 'docs', { agent: 'claude', state: 'question' }),
    ]),
  ]);
  const fleet: Fleet = { hosts: [linux], order: [['linux-box', 'shop']] };
  await panel.open(fleet, { prefs: { pendingFolded: true } });
  const pending = page.getByRole('button', { name: /^Pendientes/ });
  await expect(pending.locator('.section-aside')).toHaveText('3');
  const launch: AgentLaunch = {
    id: 1,
    at: Date.now(),
    from: { host: 'linux-box', hostName: 'linux-box', space: 'shop', window: '@1', windowName: 'plan', pane: '%1', agent: 'claude', serverPid: 100 },
    host: 'linux-box',
    hostName: 'linux-box',
    folder: 'shop',
    target: { folder: '/srv/demo' },
    title: 'Payments',
    prompt: 'Add the payments',
    agent: 'claude',
    status: 'pending',
  };

  panel.show({ ...fleet, launches: [launch] });

  await expect(pending.locator('.section-aside')).toHaveText('4');
  await expect(pending).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.pending .cards')).toBeHidden();
});
