// The number shortcuts (window, space and machine N): their modifiers, changed in Ajustes › Atajos,
// what is refused them and the other shortcuts, AltGr, which types, and the dictation, which gives
// way to another shortcut with its combination.

import type { Page } from '@playwright/test';
import { expect, machine, Panel, space, terminals, test, win, type Fleet } from './panel';

/** On «linux-box», 1 «shop» and 2 «api», whose «shell» is followed by «plan», with an agent; on «mac», 3 «ios». */
function fleet(): Fleet {
  const linux = machine('linux-box', 100, [
    space('$1', 'shop', 1, [win('@1', 1, 'shop')]),
    space('$2', 'api', 2, [win('@2', 1, 'shell'), win('@3', 2, 'plan', { agent: 'claude', state: 'busy' })]),
  ]);
  const mac = machine('mac', 200, [space('$1', 'ios', 1, [win('@4', 1, 'ios')])]);
  return {
    hosts: [linux, mac],
    order: [
      ['linux-box', 'shop'],
      ['linux-box', 'api'],
      ['mac', 'ios'],
    ],
  };
}

const WINDOW = 'Ir a la ventana N del espacio';
const SPACE = 'Ir al espacio N';
const MACHINE = 'Ir a la máquina N';
const BOARD = 'Abrir el tablero «Agentes»';

const at = (window: number, host = 'linux-box') => new RegExp(`#/h/${host}/w/${window}(/|$)`);
const hash = (page: Page) => page.evaluate(() => location.hash);
const keyboard = (page: Page) => page.locator('.xterm-helper-textarea');

/** A panel that takes its device for a Mac or for a Windows computer. */
const asPlatform = (page: Page, platform: 'MacIntel' | 'Win32') =>
  page.addInitScript((name) => Object.defineProperty(navigator, 'platform', { get: () => name }), platform);

/** The row of a shortcut in Ajustes › Atajos. */
const shortcutRow = (page: Page, title: string) => page.locator('.shortcut-row').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
const combination = (page: Page, title: string) => shortcutRow(page, title).locator('kbd');
const problem = (page: Page, title: string) => shortcutRow(page, title).locator('.settings-state');

async function openShortcuts(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Más/ }).click();
  await page.locator('.menu .menu-item', { hasText: 'Ajustes' }).click();
  await page.getByRole('tab', { name: 'Atajos' }).click();
}

/** Loads the panel with the window 1 of «shop» open and «Atajos» on screen. */
async function atShortcuts(panel: Panel, prefs?: Record<string, unknown>): Promise<void> {
  await panel.open(fleet(), { path: '#/h/linux-box/w/1', prefs });
  await openShortcuts(panel.page);
}

/** Presses «Cambiar» on a row and then the keys. */
async function change(page: Page, title: string, keys: string): Promise<void> {
  await shortcutRow(page, title).getByRole('button', { name: 'Cambiar' }).click();
  await expect(shortcutRow(page, title).getByRole('button', { name: 'Cancelar' })).toBeVisible();
  await page.keyboard.press(keys);
}

test('lists the three families with their modifiers, each to be changed', async ({ panel, page }) => {
  await atShortcuts(panel);

  for (const [title, keys] of [
    [WINDOW, 'Ctrl+1…9'],
    [SPACE, 'Ctrl+Shift+1…9'],
    [MACHINE, 'Ctrl+Alt+Shift+1…9'],
  ]) {
    await expect(combination(page, title!)).toHaveText(keys!);
    await expect(shortcutRow(page, title!).getByRole('button', { name: 'Cambiar' })).toBeVisible();
    await expect(shortcutRow(page, title!).getByRole('button', { name: 'Restablecer' })).toHaveCount(0);
  }
});

test('changes the modifiers of the shortcut of a space for its nine numbers, kept on this device', async ({ panel, page }) => {
  await atShortcuts(panel);

  await change(page, SPACE, 'Control+Alt+Digit4');

  await expect(combination(page, SPACE)).toHaveText('Ctrl+Alt+1…9');
  await page.keyboard.press('Control+Shift+Digit2');
  expect(await hash(page)).toBe('#/h/linux-box/w/1');
  await page.keyboard.press('Control+Alt+Digit2');
  await expect(page).toHaveURL(at(3));
  await page.keyboard.press('Control+Alt+Digit3');
  await expect(page).toHaveURL(at(4, 'mac'));
  expect(panel.messages('settings')).toEqual([]);
  await page.reload();
  await page.locator('.spaces').waitFor();
  await openShortcuts(page);
  await expect(combination(page, SPACE)).toHaveText('Ctrl+Alt+1…9');
});

test('changes the modifiers of the shortcuts of a window and of a machine', async ({ panel, page }) => {
  await atShortcuts(panel);
  await change(page, WINDOW, 'Alt+Digit9');
  await expect(combination(page, WINDOW)).toHaveText('Alt+1…9');
  await change(page, MACHINE, 'Control+Alt+Digit1');
  await expect(combination(page, MACHINE)).toHaveText('Ctrl+Alt+1…9');

  await page.keyboard.press('Control+Alt+Digit2');
  await expect(page).toHaveURL(at(4, 'mac'));
  await page.keyboard.press('Control+Alt+Digit1');
  await expect(page).toHaveURL(at(1));
  await page.keyboard.press('Control+Shift+Digit2');
  await expect(page).toHaveURL(at(3));
  await page.keyboard.press('Alt+Digit1');
  await expect(page).toHaveURL(at(2));
});

test('asks for a number when another key is pressed with the modifiers, and keeps waiting', async ({ panel, page }) => {
  await atShortcuts(panel);

  await change(page, WINDOW, 'Control+Alt+KeyJ');

  await expect(problem(page, WINDOW)).toHaveText('Ctrl+Alt+J: falta un número del 1 al 9.');
  await page.keyboard.press('Control+Alt+Digit0');
  await expect(problem(page, WINDOW)).toHaveText('Ctrl+Alt+0: falta un número del 1 al 9.');
  await shortcutRow(page, WINDOW).getByRole('button', { name: 'Cancelar' }).click();
  await expect(combination(page, WINDOW)).toHaveText('Ctrl+1…9');
});

test('refuses the modifiers of another family, naming it', async ({ panel, page }) => {
  await atShortcuts(panel);

  await change(page, WINDOW, 'Control+Shift+Digit2');

  await expect(problem(page, WINDOW)).toHaveText('Ctrl+Shift+1…9: ya es «Ir al espacio N».');
  await expect(shortcutRow(page, WINDOW).getByRole('button', { name: 'Cancelar' })).toBeVisible();
  // No shortcut acts while the settings wait.
  expect(await hash(page)).toBe('#/h/linux-box/w/1');
});

test('refuses the modifiers a shortcut of the panel uses with a number', async ({ panel, page }) => {
  await atShortcuts(panel);
  await change(page, 'Buscar', 'Alt+Shift+Digit7');
  await expect(combination(page, 'Buscar')).toHaveText('Alt+Shift+7');

  await change(page, SPACE, 'Alt+Shift+Digit2');

  await expect(problem(page, SPACE)).toHaveText('Alt+Shift+1…9: «Buscar» ya usa Alt+Shift+7.');
});

test('refuses a shortcut of the panel the combinations of the number shortcuts', async ({ panel, page }) => {
  await atShortcuts(panel, { numberShortcuts: { window: 'alt+shift' } });

  await change(page, 'Buscar', 'Alt+Shift+Digit3');

  await expect(problem(page, 'Buscar')).toHaveText('Alt+Shift+3: ya es «Ir a la ventana N del espacio».');
});

test('keeps the dictation and the number shortcuts off each other', async ({ panel, page }) => {
  await atShortcuts(panel, { numberShortcuts: { window: 'alt+shift' } });
  panel.showSettings({ dictation: false, dictationShortcut: 'ctrl+shift+Space' });

  await change(page, 'Dictado', 'Alt+Shift+Digit3');

  await expect(problem(page, 'Dictado')).toHaveText('Alt+Shift+3: ya es «Ir a la ventana N del espacio».');
  await shortcutRow(page, 'Dictado').getByRole('button', { name: 'Cancelar' }).click();
  // Set on another device, which keeps other modifiers.
  panel.showSettings({ dictation: false, dictationShortcut: 'meta+shift+Digit3' });
  panel.showSettings({ dictation: false, dictationShortcut: 'alt+shift+Digit3' });
  await expect(problem(page, 'Dictado')).toHaveText('En este dispositivo coincide con «Ir a la ventana N del espacio», que es el que actúa.');
  await change(page, SPACE, 'Alt+Digit1');
  await expect(combination(page, SPACE)).toHaveText('Alt+1…9');
  await shortcutRow(page, WINDOW).getByRole('button', { name: 'Restablecer' }).click();
  await change(page, SPACE, 'Alt+Shift+Digit1');
  await expect(problem(page, SPACE)).toHaveText('Alt+Shift+1…9: «Dictado» ya usa Alt+Shift+3.');
});

test('restores the default modifiers', async ({ panel, page }) => {
  await atShortcuts(panel, { numberShortcuts: { space: 'ctrl+alt' } });
  await expect(combination(page, SPACE)).toHaveText('Ctrl+Alt+1…9');

  await shortcutRow(page, SPACE).getByRole('button', { name: 'Restablecer' }).click();

  await expect(combination(page, SPACE)).toHaveText('Ctrl+Shift+1…9');
  await expect(shortcutRow(page, SPACE).getByRole('button', { name: 'Restablecer' })).toHaveCount(0);
  await page.keyboard.press('Control+Shift+Digit2');
  await expect(page).toHaveURL(at(3));
});

test('refuses to restore modifiers another family took', async ({ panel, page }) => {
  await atShortcuts(panel, { numberShortcuts: { window: 'alt', space: 'ctrl' } });

  await shortcutRow(page, WINDOW).getByRole('button', { name: 'Restablecer' }).click();

  await expect(problem(page, WINDOW)).toHaveText('«Restablecer» no se puede: Ctrl+1…9 ya es «Ir al espacio N».');
  await expect(combination(page, WINDOW)).toHaveText('Alt+1…9');
});

test('refuses Option alone on a Mac', async ({ panel, page }) => {
  await asPlatform(page, 'MacIntel');
  await atShortcuts(panel);
  await expect(combination(page, WINDOW)).toHaveText('⌃1…9');

  await change(page, WINDOW, 'Alt+Digit2');

  await expect(problem(page, WINDOW)).toHaveText('⌥1…9: En un Mac, Option con un número escribe un carácter (como «@»): añade Ctrl o Cmd.');
  await shortcutRow(page, WINDOW).getByRole('button', { name: 'Cancelar' }).click();
  await expect(combination(page, WINDOW)).toHaveText('⌃1…9');
});

test('leaves Alt with 1 to 5 to the colours inside the quick note', async ({ panel, page }) => {
  await panel.open(fleet(), { path: '#/h/linux-box/w/2', prefs: { numberShortcuts: { window: 'alt' } } });
  await expect(panel.row('plan')).toBeVisible();
  await page.keyboard.press('Control+Alt+KeyN');
  const green = page.getByRole('radio', { name: 'Verde (Alt+2)' });
  await expect(page.getByRole('textbox', { name: 'Texto de la nota' })).toBeFocused();
  await expect(green).not.toBeChecked();

  await page.keyboard.press('Alt+Digit2');

  await expect(green).toBeChecked();
  expect(await hash(page)).toBe('#/h/linux-box/w/2');
  await page.keyboard.press('Escape');
  await expect(green).toHaveCount(0);
  await page.keyboard.press('Alt+Digit2');
  await expect(page).toHaveURL(at(3));
});

/**
 * Presses a number with the modifiers a browser reports for AltGr, on `target`. Events of our own:
 * Playwright's keyboard has no AltGr. A press the page did not take goes on to type its character.
 */
const altGr = (page: Page, target: string, { code, key, shift = false }: { code: string; key: string; shift?: boolean }) =>
  page.locator(target).evaluate(
    (el, { code, key, shift }) => {
      const event = { ctrlKey: true, altKey: true, shiftKey: shift, modifierAltGraph: true, code, key, bubbles: true, cancelable: true };
      if (el.dispatchEvent(new KeyboardEvent('keydown', { ...event, keyCode: 48 + Number(code.slice(-1)) })))
        el.dispatchEvent(new KeyboardEvent('keypress', { ...event, charCode: key.charCodeAt(0), keyCode: key.charCodeAt(0) }));
    },
    { code, key, shift },
  );

test('lets AltGr with a number type its character, whatever the modifiers of the shortcuts', async ({ panel, page }) => {
  // A browser that reports AltGr as Ctrl+Alt: the terminal knows it types there.
  await asPlatform(page, 'Win32');
  const terminal = await terminals(page);
  await panel.open(fleet(), { path: '#/h/linux-box/w/1', prefs: { numberShortcuts: { space: 'ctrl+alt' } } });
  await expect(keyboard(page)).toBeFocused();
  await expect.poll(terminal.opened).toBe(1);

  await altGr(page, '.xterm-helper-textarea', { code: 'Digit2', key: '@' });

  await expect.poll(terminal.typed).toBe('@');
  expect(await hash(page)).toBe('#/h/linux-box/w/1');
});

test('takes no modifiers from AltGr, which types', async ({ panel, page }) => {
  await asPlatform(page, 'Win32');
  await atShortcuts(panel);
  await shortcutRow(page, SPACE).getByRole('button', { name: 'Cambiar' }).click();
  await expect(shortcutRow(page, SPACE).getByRole('button', { name: 'Cancelar' })).toBeVisible();

  await altGr(page, 'body', { code: 'Digit2', key: '@' });

  await expect(problem(page, SPACE)).toHaveText('AltGr escribe caracteres: usa otros modificadores.');
  await shortcutRow(page, SPACE).getByRole('button', { name: 'Cancelar' }).click();
  await expect(combination(page, SPACE)).toHaveText('Ctrl+Shift+1…9');
});

test('takes Option as no AltGr on a Mac, where a browser may report it as one', async ({ panel, page }) => {
  await asPlatform(page, 'MacIntel');
  await panel.open(fleet(), { path: '#/h/linux-box/w/1' });
  await expect(panel.row('ios')).toBeVisible();

  await altGr(page, 'body', { code: 'Digit2', key: '2', shift: true });

  await expect(page).toHaveURL(at(4, 'mac'));
});

/**
 * Counts the times the panel asks for the microphone, the first thing a dictation does, at once on
 * the key that starts it. The microphone is refused, so that dictation ends there. Call before the
 * panel loads.
 */
async function microphone(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const counted = window as unknown as { microphoneAsked: number };
    counted.microphoneAsked = 0;
    const getUserMedia = () => {
      counted.microphoneAsked++;
      return Promise.reject(new DOMException('refused', 'NotAllowedError'));
    };
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
    if (typeof AudioWorkletNode === 'undefined') Object.assign(window, { AudioWorkletNode: class {} });
  });
  await page.routeWebSocket(/\/ws\/dictate/, () => {});
  return () => page.evaluate(() => (window as unknown as { microphoneAsked: number }).microphoneAsked);
}

/** The hub's dictation on and ready, with `shortcut`: resolves once the 🎤 names it, as `shown`. */
async function dictationOn(panel: Panel, shortcut: string, shown: string): Promise<void> {
  panel.showDictation({ state: 'ready', llm: 'unset' });
  panel.showSettings({ dictation: true, dictationShortcut: shortcut });
  await expect(panel.page.getByRole('button', { name: 'Mantén pulsado para dictar' })).toHaveAttribute('title', `Mantén pulsado para dictar, suelta para enviar (o ${shown})`);
}

/**
 * The dictation on with a combination no other shortcut has, pressed until it asks for the
 * microphone: from then on the window's terminal listens for it. Resolves how many times it asked.
 */
async function dictationListening(panel: Panel, asked: () => Promise<number>): Promise<number> {
  await dictationOn(panel, 'ctrl+alt+KeyJ', 'Ctrl+Alt+J');
  await expect(async () => {
    await panel.page.keyboard.press('Control+Alt+KeyJ');
    expect(await asked()).toBeGreaterThan(0);
  }).toPass();
  return asked();
}

/** On «linux-box», the space «shop» with three windows. */
function threeWindows(): Fleet {
  const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [win('@1', 1, 'shop'), win('@2', 2, 'logs'), win('@3', 3, 'tests')])]);
  return { hosts: [linux], order: [['linux-box', 'shop']] };
}

test('opens the window, and dictates nothing, when a number shortcut has the combination of the dictation', async ({ panel, page }) => {
  const asked = await microphone(page);
  await panel.open(threeWindows(), { path: '#/h/linux-box/w/1', prefs: { numberShortcuts: { window: 'alt+shift' } } });
  const before = await dictationListening(panel, asked);
  await dictationOn(panel, 'alt+shift+Digit3', 'Alt+Shift+3');

  // Held down, so its repeats come too.
  await page.keyboard.down('Alt');
  await page.keyboard.down('Shift');
  await page.keyboard.down('Digit3');
  await expect(page).toHaveURL(at(3));
  await page.keyboard.down('Digit3');
  await page.keyboard.up('Digit3');
  await page.keyboard.up('Shift');
  await page.keyboard.up('Alt');

  expect(await asked()).toBe(before);
});

test('opens the search, and dictates nothing, when it has the combination of the dictation', async ({ panel, page }) => {
  const asked = await microphone(page);
  await panel.open(threeWindows(), { path: '#/h/linux-box/w/1', prefs: { shortcuts: { search: 'ctrl+alt+KeyY' } } });
  const before = await dictationListening(panel, asked);
  await dictationOn(panel, 'ctrl+alt+KeyY', 'Ctrl+Alt+Y');

  await page.keyboard.press('Control+Alt+KeyY');

  await expect(page.locator('.palette')).toBeVisible();
  expect(await asked()).toBe(before);
});

test('dictates with the combination of folding the list in a window too narrow to fold it', async ({ panel, page }) => {
  const asked = await microphone(page);
  await panel.open(threeWindows(), { path: '#/h/linux-box/w/1', prefs: { shortcuts: { foldList: 'ctrl+alt+KeyY' } } });
  await page.setViewportSize({ width: 700, height: 720 });
  const before = await dictationListening(panel, asked);
  await dictationOn(panel, 'ctrl+alt+KeyY', 'Ctrl+Alt+Y');

  await page.keyboard.press('Control+Alt+KeyY');

  await expect.poll(asked).toBe(before + 1);
});

test('says that folding the list acts in place of the dictation and the board only where it folds', async ({ panel, page }) => {
  await atShortcuts(panel, { shortcuts: { foldList: 'ctrl+alt+KeyY', tasks: 'ctrl+alt+KeyY' } });
  panel.showSettings({ dictation: true, dictationShortcut: 'ctrl+alt+KeyY' });
  const folds = 'En este dispositivo coincide con «Plegar la lista», que es el que actúa.';
  await expect(problem(page, 'Dictado')).toHaveText(folds);
  await expect(problem(page, BOARD)).toHaveText(folds);

  await page.setViewportSize({ width: 700, height: 720 });

  // The board, which does act there, takes the dictation's.
  await expect(problem(page, 'Dictado')).toHaveText(`En este dispositivo coincide con «${BOARD}», que es el que actúa.`);
  await expect(problem(page, BOARD)).toHaveCount(0);
});
