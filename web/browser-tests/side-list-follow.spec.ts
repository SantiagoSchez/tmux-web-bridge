// The list of spaces scrolls to the window that opens, only itself and only once per window, and a
// number shortcut unfolds what holds that window.

import type { Locator, Page } from '@playwright/test';
import { card, expect, machine, Panel, space, test, win, type Fleet } from './panel';
import { teamFleet } from './side-list-fleet';

/** Spaces of two windows, «s1» (windows «s1-a» and «s1-b») on, more of them than fit; their ids are @1, @2… */
function spaces(count: number) {
  return Array.from({ length: count }, (_, i) =>
    space(`$${i + 1}`, `s${i + 1}`, i + 1, [win(`@${2 * i + 1}`, 1, `s${i + 1}-a`), win(`@${2 * i + 2}`, 2, `s${i + 1}-b`)]),
  );
}

/**
 * Nine spaces on «linux-box», or `count`, and one on «mac» that asks, so «Pendientes» shows. With nine,
 * the last one's first window is @17.
 */
function tall(count = 9): Fleet {
  const linux = machine('linux-box', 100, spaces(count));
  const mac = machine('mac', 200, [space('$1', 'ios', 10, [win('@1', 1, 'ios', { agent: 'claude', state: 'question' })])]);
  return { hosts: [linux, mac], order: [linux, mac].flatMap((m) => m.sessions.map((s): [string, string] => [m.id, s.name])) };
}

/** The team of teamFleet() below more spaces than fit. */
function teamBelow(): Fleet {
  const fleet = teamFleet();
  const above = spaces(8).map((s, i) => ({ ...s, id: `$${i + 20}`, windows: s.windows.map((w, j) => win(`@${2 * i + j + 20}`, w.index, w.name)) }));
  fleet.hosts[0]!.sessions.push(...above);
  fleet.order.unshift(...above.map((s): [string, string] => ['linux-box', s.name]));
  return fleet;
}

/**
 * The team of teamFleet() above more spaces than fit: «review», a window of the space 3 «docs»,
 * hangs from «endpoints», on «mac», which hangs from «plan», of the space 1 «shop».
 */
function teamAbove(): Fleet {
  const fleet = teamFleet();
  const below = spaces(8).map((s, i) => ({ ...s, id: `$${i + 20}`, windows: s.windows.map((w, j) => win(`@${2 * i + j + 20}`, w.index, w.name)) }));
  fleet.hosts[0]!.sessions.push(...below);
  fleet.order.push(...below.map((s): [string, string] => ['linux-box', s.name]));
  return fleet;
}

/** The header of a space of the list, by its name, and the button that folds it. */
const head = (page: Page, name: string) => page.locator('.spaces .session-head').filter({ has: page.getByText(name, { exact: true }) });
const toggle = (page: Page, name: string) => head(page, name).locator('.session-toggle');

const lastRow = '#/h/linux-box/w/17';
const at = (window: number) => new RegExp(`#/h/linux-box/w/${window}(/|$)`);
const list = (page: Page) => page.locator('.tree-list');
const scrollTop = (page: Page) => list(page).evaluate((el) => el.scrollTop);

/** How far the element is from the top and the foot of the box the list scrolls: negative, it sticks out. */
const inList = (el: Locator) =>
  el.evaluate((node) => {
    const view = node.closest('.tree-list')!.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    return { above: box.top - view.top, below: view.bottom - box.bottom };
  });

async function showsWhole(el: Locator): Promise<void> {
  await expect.poll(async () => Math.min(...Object.values(await inList(el)))).toBeGreaterThanOrEqual(-1);
}

/** Where the list is once it has stayed there for twenty frames: by then whatever was to move it has. */
const settled = (page: Page) =>
  list(page).evaluate(
    (el) =>
      new Promise<number>((done) => {
        let last = el.scrollTop;
        let same = 0;
        const frame = () => {
          same = el.scrollTop === last ? same + 1 : 0;
          last = el.scrollTop;
          if (same >= 20) done(last);
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
  );

/** Scrolls the list by hand to its top. */
async function scrollAway(page: Page): Promise<void> {
  await list(page).hover();
  await page.mouse.wheel(0, -10_000);
  await expect.poll(() => scrollTop(page)).toBe(0);
}

/**
 * Opens the window at `hash` and, once the list has glided `far` px to it, another whose row then
 * shows whole, with the list still moving: the lowest of the first 300 px, which the rest of the
 * glide leaves above. All in the page, in one go: the glide can end between two calls of Playwright,
 * whose click would also wait for the row to stand still. Returns that row's name and what the list
 * still had to glide to its last row.
 */
const openMidGlide = (page: Page, hash: string, far: number) =>
  list(page).evaluate(
    (el, { hash, far }) =>
      new Promise<{ name: string; left: number }>((done) => {
        const frame = () => {
          if (el.scrollTop < far) return requestAnimationFrame(frame);
          const view = el.getBoundingClientRect();
          const rows = [...el.querySelectorAll('.win-row')];
          const row = rows.filter((r) => r.getBoundingClientRect().bottom <= view.bottom && r.getBoundingClientRect().top - view.top <= 300).at(-1)!;
          const left = rows.at(-1)!.getBoundingClientRect().bottom - view.bottom;
          row.querySelector<HTMLElement>('.win')!.click();
          done({ name: row.querySelector('.win-name, .session-name')!.textContent!.trim(), left });
        };
        location.hash = hash;
        requestAnimationFrame(frame);
      }),
    { hash, far },
  );

/** Opens a window from the search. */
async function search(page: Page, name: string): Promise<void> {
  await page.keyboard.press('Control+Shift+KeyK');
  await page.getByPlaceholder('Espacio, ventana, comando o carpeta').fill(name);
  await page.locator('.project-list .menu-item', { hasText: name }).first().click();
}

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('scrolls just enough to show a window out of sight, and moves neither «Pendientes» nor «Máquinas»', async ({ panel, page }) => {
    await panel.open(tall());
    const row = panel.row('s9-a');
    await expect(row).not.toBeInViewport();
    const around = () => Promise.all(['.pending', '.machines'].map((box) => page.locator(box).boundingBox()));
    const before = await around();

    await page.keyboard.press('Control+Shift+Digit9');

    await expect(page).toHaveURL(at(17));
    await showsWhole(row);
    await settled(page);
    expect((await inList(row)).below).toBeLessThan(2);
    expect(await around()).toEqual(before);
    expect(await page.locator('.tree').evaluate((el) => el.scrollTop)).toBe(0);
  });

  test('scrolls up just as much for the next window opened above', async ({ panel, page }) => {
    await panel.open(tall(), { path: lastRow });
    await showsWhole(panel.row('s9-a'));
    await settled(page);

    await page.keyboard.press('Control+Shift+Digit1');

    const row = panel.row('s1-a');
    await showsWhole(row);
    await settled(page);
    expect((await inList(row)).above).toBeLessThan(2);
  });

  test('does not move for a row that already shows whole', async ({ panel, page }) => {
    await panel.open(tall());
    const row = panel.row('s5-a');
    // Near the foot of the list, whole.
    await row.evaluate((el) => {
      const box = el.closest('.tree-list')!;
      box.scrollTop += el.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + 40;
    });
    const before = await scrollTop(page);
    expect(before).toBeGreaterThan(0);

    await row.locator('.win').click();

    await expect(row).toHaveClass(/current/);
    expect(await settled(page)).toBe(before);
  });

  test('shows the window the panel is loaded at', async ({ panel }) => {
    await panel.open(tall(), { path: lastRow });

    await showsWhole(panel.row('s9-a'));
  });

  test('waits for the tasks of the hub, which come after the list and move its rows', async ({ panel, page }) => {
    const fleet = tall();
    const linux = fleet.hosts[0]!;
    await panel.open({ ...fleet, tasks: null }, { path: '#/h/linux-box/w/11' });
    const row = panel.row('s6-a');
    await expect(row).toHaveClass(/current/);
    expect(await settled(page)).toBe(0);

    // The row right above opened the six agents of the spaces below, which then hang from it. Close to
    // the open row, so that the browser's scroll anchoring does not make up for them.
    const agents = [13, 14, 15, 16, 17, 18].map((id) => card(`agent-${id}`, linux, `@${id}`, 'boss'));
    panel.show({ ...fleet, tasks: [card('boss', linux, '@10'), ...agents] });

    await expect(panel.teamLine()).toBeVisible();
    await showsWhole(row);
  });

  test('waits for the row of a window whose machine is still connecting', async ({ panel }) => {
    const fleet = tall();
    const [linux, mac] = fleet.hosts;
    await panel.open({ ...fleet, hosts: [{ ...linux!, status: 'connecting', sessions: [] }, mac!] }, { path: lastRow });
    await expect(panel.row('s9-a')).toHaveCount(0);

    panel.show(fleet);

    await showsWhole(panel.row('s9-a'));
  });

  test('shows the open window when the side column is unfolded', async ({ panel, page }) => {
    await panel.open(tall(), { path: lastRow });
    await page.keyboard.press('Control+Shift+KeyB');
    await expect(page.locator('.spaces')).toHaveCount(0);

    await page.getByRole('button', { name: 'Mostrar la lista' }).click();

    await showsWhole(panel.row('s9-a'));
  });

  test('stays where the owner scrolls it while the machines change', async ({ panel, page }) => {
    const fleet = tall();
    const other = fleet.hosts[0]!.sessions[1]!.windows;
    other[0] = win('@3', 1, 's2-a', { agent: 'claude', state: 'busy' });
    await panel.open(fleet, { path: lastRow });
    await showsWhole(panel.row('s9-a'));
    await settled(page);
    await scrollAway(page);

    other[0] = win('@3', 1, 's2-a', { agent: 'claude', state: 'question' });
    panel.show(fleet);

    await expect(page.locator('.pending .section-aside')).toHaveText('2');
    expect(await settled(page)).toBe(0);
  });

  test('stays where the owner scrolls it when another pane of the open window is shown', async ({ panel, page }) => {
    const fleet = tall();
    const last = fleet.hosts[0]!.sessions[8]!.windows[0]!;
    last.panes.push({ ...last.panes[0]!, id: '%117', index: 1, active: false, left: 101 });
    await panel.open(fleet, { path: lastRow });
    await showsWhole(panel.row('s9-a'));
    await settled(page);
    await scrollAway(page);

    await page.evaluate((hash) => (location.hash = hash), `${lastRow}/p/117`);

    await expect(page).toHaveURL(/\/p\/117$/);
    expect(await settled(page)).toBe(0);
  });

  test('shows the window again when the same one is opened from the view of every window', async ({ panel, page }) => {
    await panel.open(tall(), { path: lastRow });
    const row = panel.row('s9-a');
    await showsWhole(row);
    await settled(page);
    await scrollAway(page);
    await page.getByRole('button', { name: /^Más/ }).click();
    await page.locator('.menu .menu-item', { hasText: 'Vista de ventanas' }).click();
    await expect(page).toHaveURL(/#\/grid$/);
    await expect(row).not.toBeInViewport();

    await page.locator('.gv .tile', { hasText: 's9-a' }).click();

    await expect(page).toHaveURL(at(17));
    await showsWhole(row);
  });

  test('ends at the window opened while the list still moves to another', async ({ panel, page, browserName }) => {
    test.skip(browserName === 'webkit', 'Its glide can be over by the first frame that sees it, with nothing left to stop.');
    await panel.open(tall(20));
    // Several moments of the glide to the last of twenty spaces, some twice: whether the panel
    // measures the list before or after its next frame is a matter of timing.
    for (const far of [1, 100, 300, 1, 100]) {
      await page.evaluate(() => (location.hash = '#/'));
      await expect(page.locator('.spaces .win-row.current')).toHaveCount(0);
      await list(page).evaluate((el) => (el.scrollTop = 0));

      const { name, left } = await openMidGlide(page, '#/h/linux-box/w/39', far);

      // Or the glide was all but over, and there was nothing to stop.
      expect(left).toBeGreaterThan((await list(page).boundingBox())!.height);
      const row = panel.row(name);
      await expect(row).toHaveClass(/current/);
      await settled(page);
      await showsWhole(row);
    }
  });

  test('shows the window again when it is opened back from one that is gone', async ({ panel, page }) => {
    await panel.open(tall(), { path: lastRow });
    const row = panel.row('s9-a');
    await showsWhole(row);
    await settled(page);
    await page.evaluate(() => (location.hash = '#/h/linux-box/w/99'));
    await expect(row).not.toHaveClass(/current/);
    await scrollAway(page);

    await page.keyboard.press('Control+Shift+Digit9');

    await expect(page).toHaveURL(at(17));
    await showsWhole(row);
  });

  test('shows the window opened back with «Espacios» folded, once unfolded', async ({ panel, page }) => {
    await panel.open(tall(), { path: lastRow });
    await showsWhole(panel.row('s9-a'));
    await settled(page);
    const title = page.getByRole('button', { name: /^Espacios/ });
    await title.click();
    await expect(page.locator('.spaces > .session')).toHaveCount(0);
    await page.keyboard.press('Control+Shift+Digit1');
    await expect(page).toHaveURL(at(1));
    await page.keyboard.press('Control+Shift+Digit9');
    await expect(page).toHaveURL(at(17));

    await title.click();

    await showsWhole(panel.row('s9-a'));
  });

  test('jumps there, with no animation, when the system asks for less motion', async ({ panel, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await panel.open(tall());
    await list(page).evaluate((el) => {
      const seen: number[] = [];
      el.addEventListener('scroll', () => seen.push(el.scrollTop));
      Object.assign(window, { seen });
    });

    await page.keyboard.press('Control+Shift+Digit9');

    await showsWhole(panel.row('s9-a'));
    const end = await settled(page);
    expect(await page.evaluate(() => (window as unknown as { seen: number[] }).seen)).toEqual([end]);
  });

  test('scrolls to the header of a folded space, which stays folded', async ({ panel, page }) => {
    await panel.open(tall(), { prefs: { collapsedSessions: ['linux-box:s9'] } });
    const folded = page.locator('.spaces .session-toggle').filter({ hasText: 's9' });
    await expect(folded).not.toBeInViewport();

    await search(page, 's9-b');

    await expect(page).toHaveURL(at(18));
    await showsWhole(page.locator('.spaces .session-head').filter({ hasText: 's9' }));
    await settled(page);
    await expect(folded).toHaveAttribute('aria-expanded', 'false');
  });

  for (const [name, window, who] of [
    ['tests', 2, 'an agent of a folded team'],
    ['review', 4, 'an agent that one of its agents opened'],
  ] as const) {
    test(`scrolls to the line of a folded team, which stays folded, for ${who}`, async ({ panel, page }) => {
      await panel.open(teamBelow(), { prefs: { foldedTeams: ['plan'] } });
      await expect(panel.teamLine()).not.toBeInViewport();

      await search(page, name);

      await expect(page).toHaveURL(at(window));
      await showsWhole(panel.teamLine());
      await settled(page);
      await expect(panel.teamLine()).toHaveAttribute('aria-expanded', 'false');
    });
  }

  test('does not move nor unfold «Espacios»', async ({ panel, page }) => {
    await panel.open(tall(), { prefs: { spacesFolded: true } });
    const title = page.getByRole('button', { name: /^Espacios/ });
    await expect(title).toHaveAttribute('aria-expanded', 'false');

    await page.keyboard.press('Control+Shift+Digit9');

    await expect(page).toHaveURL(at(17));
    expect(await settled(page)).toBe(0);
    await expect(title).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.spaces > .session')).toHaveCount(0);
  });
});

test.describe('a number shortcut, on a computer', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('unfolds the space it goes to, which stays unfolded, and no other', async ({ panel, page }) => {
    await panel.open(tall(), { prefs: { collapsedSessions: ['linux-box:s8', 'linux-box:s9'] } });
    await expect(toggle(page, 's9')).not.toBeInViewport();

    await page.keyboard.press('Control+Shift+Digit9');

    await expect(page).toHaveURL(at(17));
    await expect(toggle(page, 's9')).toHaveAttribute('aria-expanded', 'true');
    await showsWhole(panel.row('s9-a'));
    await settled(page);
    await expect(toggle(page, 's8')).toHaveAttribute('aria-expanded', 'false');

    await page.keyboard.press('Control+Shift+Digit1');

    await expect(page).toHaveURL(at(1));
    await expect(toggle(page, 's9')).toHaveAttribute('aria-expanded', 'true');
  });

  test('unfolds the spaces and the teams that hold the row, which can be of another space', async ({ panel, page }) => {
    await panel.open(teamAbove(), { prefs: { collapsedSessions: ['linux-box:shop', 'linux-box:docs'], foldedTeams: ['plan', 'endpoints'] } });
    await expect(toggle(page, 'docs')).toHaveAttribute('aria-expanded', 'false');
    await expect(panel.row('review')).toHaveCount(0);
    await list(page).evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect(toggle(page, 'docs')).not.toBeInViewport();

    await page.keyboard.press('Control+Shift+Digit3');

    await expect(page).toHaveURL(at(4));
    await expect(toggle(page, 'shop')).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle(page, 'docs')).toHaveAttribute('aria-expanded', 'true');
    await expect(panel.teamLine()).toHaveAttribute('aria-expanded', 'true');
    await showsWhole(panel.row('review'));
  });

  // By the number of the window and by that of its machine, both of which stay on the open one.
  for (const [family, keys] of [
    ['window', 'Control+Digit1'],
    ['machine', 'Control+Alt+Shift+Digit1'],
  ] as const) {
    test(`of a ${family} unfolds the space of the open window, folded by hand`, async ({ panel, page }) => {
      await panel.open(tall(), { path: lastRow });
      await showsWhole(panel.row('s9-a'));
      await settled(page);
      await toggle(page, 's9').click();
      await expect(panel.row('s9-a')).toHaveCount(0);

      await page.keyboard.press(keys);

      await expect(page).toHaveURL(at(17));
      await expect(toggle(page, 's9')).toHaveAttribute('aria-expanded', 'true');
      await showsWhole(panel.row('s9-a'));
    });
  }

  test('shows the row of the open window again when the list is elsewhere', async ({ panel, page }) => {
    await panel.open(tall(), { path: lastRow });
    await showsWhole(panel.row('s9-a'));
    await settled(page);
    await scrollAway(page);

    await page.keyboard.press('Control+Digit1');

    await showsWhole(panel.row('s9-a'));
  });
});

/** Opens the drawer of the list: a swipe in from the left edge of the screen. */
async function swipeInDrawer(page: Page): Promise<void> {
  // Events of our own: Playwright's touch screen only taps.
  await page.evaluate(() => {
    for (const [type, x] of [['touchstart', 5], ['touchmove', 100], ['touchmove', 300], ['touchend', 300]] as const) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : [{ clientX: x, clientY: 200 }] });
      document.body.dispatchEvent(event);
    }
  });
}

test.describe('on a touch screen', () => {
  // So short that the drawer's whole list scrolls (`.tree`), which following must not do.
  test.use({ hasTouch: true, viewport: { width: 844, height: 260 } });

  // In Firefox too, though Playwright emulates no touch there: it scrolls nothing with a glide while hidden.
  test('scrolls only the list of spaces with the drawer closed, and the drawer then shows the row', async ({ panel, page }) => {
    // One line a row, which fits in what is left of the list.
    await panel.open(tall(), { prefs: { listView: 'compact' } });
    await page.evaluate((hash) => (location.hash = hash), lastRow);
    const drawer = page.locator('.drawer-list');
    await expect(drawer).not.toHaveClass(/open/);
    const spaces = drawer.locator('.tree-list');
    await expect.poll(() => spaces.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await settled(page);
    // Everything around the list, the page included, by what it is scrolled.
    const moved = await spaces.evaluate((el) => {
      const around: Element[] = [];
      for (let up = el.parentElement; up; up = up.parentElement) around.push(up);
      return around.filter((up) => up.scrollTop || up.scrollLeft).map((up) => `${up.tagName}.${up.className}: ${up.scrollLeft}, ${up.scrollTop}`);
    });
    expect(moved).toEqual([]);
    // Or there would be nothing to scroll by mistake.
    expect(await drawer.locator('.tree').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);

    await swipeInDrawer(page);

    await expect(drawer).toHaveClass(/open/);
    await showsWhole(panel.row('s9-a'));
    await expect(panel.row('s9-a')).toBeInViewport({ ratio: 0.98 });
  });
});

test.describe('in a window so short that a row does not fit in the list', () => {
  test.use({ viewport: { width: 844, height: 260 } });

  test('shows the row from its start', async ({ panel, page }) => {
    await panel.open(tall());
    await page.evaluate((hash) => (location.hash = hash), lastRow);
    // On a phone's width the list is then in the drawer, closed.
    const row = page.locator('.drawer-list .win-row.current');
    await expect(row).toHaveCount(1);
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(0);
    await settled(page);

    const { above, below } = await inList(row);

    expect(below).toBeLessThan(0);
    expect(Math.abs(above)).toBeLessThan(2);
  });
});
