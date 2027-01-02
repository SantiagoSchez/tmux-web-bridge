// Dictating into a pane: the 🎤 over its terminal, the shortcut, and how a dictation ends. The hub
// is the test's, and the microphone the browser's fake one.

import type { Page } from '@playwright/test';
import type { HubSettings } from '../../shared/types';
import { blockedMicrophone, hearsSound, microphone, playDictation, type PlayedDictation } from './dictation-hub';
import { expect, machine, space, test, terminals, win, type Fleet, type Panel } from './panel';

/** On «linux-box», the space «shop» with Claude Code waiting. */
function fleet(): Fleet {
  const linux = machine('linux-box', 100, [space('$1', 'shop', 1, [win('@1', 1, 'shop', { agent: 'claude', state: 'done' })])]);
  return { hosts: [linux], order: [['linux-box', 'shop']] };
}

const mic = (page: Page) => page.locator('.term-mic .mic');

/** The panel on that window, dictation on and ready. */
async function openPane(panel: Panel, settings: Partial<HubSettings> = {}) {
  const sockets = await playDictation(panel.page);
  const term = await terminals(panel.page);
  await panel.open(fleet(), { path: '#/h/linux-box/w/1' });
  panel.showDictation({ state: 'ready', llm: 'unset' });
  panel.showSettings({ dictation: true, ...settings });
  await expect(mic(panel.page)).toBeVisible();
  // The shortcut's listener is attached once the 🎤 has been drawn: by then these frames are over.
  await panel.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 50)))));
  return { sockets, term };
}

/** The dictation socket the page opens, once it is there. */
async function opened(sockets: PlayedDictation[], n = 1): Promise<PlayedDictation> {
  await expect.poll(() => sockets.length).toBe(n);
  return sockets[n - 1]!;
}

const types = (socket: PlayedDictation) => socket.messages.map((m) => m.t);

async function holdButton(page: Page): Promise<void> {
  await mic(page).hover();
  await page.mouse.down();
  await expect(mic(page)).toHaveText(/● 0:0\d/);
}

const ring = (page: Page) => page.getByRole('button', { name: 'Terminando el dictado' });

test('records while the 🎤 is held and ends on its release, with the ring until the hub is done', async ({ panel, page }) => {
  const mics = await microphone(page);
  const { sockets } = await openPane(panel);

  await holdButton(page);
  const socket = await opened(sockets);
  expect(socket.url.pathname).toBe('/ws/dictate');
  expect(Object.fromEntries(socket.url.searchParams)).toEqual({ host: 'linux-box', pane: '%1' });
  await expect(page.getByRole('button', { name: 'Suelta para enviar el dictado' })).toBeVisible();
  await expect(mic(page)).toHaveText('● 0:01');
  expect(await mics.live()).toBe(1);
  await page.mouse.up();

  await expect(ring(page)).toBeDisabled();
  await expect.poll(() => types(socket)).toEqual(['stop']);
  expect(await mics.live()).toBe(0);

  socket.phrase('revisa los tests');
  await expect(ring(page)).toBeVisible();
  socket.done('revisa los tests ');

  await expect(page.getByRole('button', { name: 'Mantén pulsado para dictar' })).toHaveText('🎤');
  await expect.poll(() => socket.closed).toBe(true);
});

test('sends the sound to the hub as frames of a tenth of a second', async ({ panel, page, browserName }) => {
  await microphone(page);
  const { sockets } = await openPane(panel);
  const hears = await hearsSound(page);
  if (!hears) console.log(`${browserName}: sin dispositivo de sonido, no se comprueba que el audio llegue al hub`);
  test.skip(!hears);

  await holdButton(page);
  const socket = await opened(sockets);

  await expect.poll(() => socket.frames).toBeGreaterThan(2);
  // 1600 samples of 16 bits.
  expect(socket.bytes / socket.frames).toBe(3200);
  await page.mouse.up();
});

test('drops the dictation when the finger slides off the 🎤', async ({ panel, page }) => {
  const mics = await microphone(page);
  const { sockets } = await openPane(panel);

  await holdButton(page);
  // Held long enough that letting go would send it, were the finger still on the button.
  await expect(mic(page)).toHaveText('● 0:01');
  const box = (await mic(page).boundingBox())!;
  await page.mouse.move(box.x - 100, box.y - 100);
  await expect(mic(page)).toHaveText('✕ suelta');
  await expect(page.getByRole('button', { name: 'Suelta para descartar el dictado' })).toBeVisible();
  await page.mouse.up();

  const socket = await opened(sockets);
  await expect.poll(() => types(socket)).toEqual(['cancel']);
  await expect(mic(page)).toHaveText('🎤');
  await expect(ring(page)).toHaveCount(0);
  expect(await mics.live()).toBe(0);
});

test('drops a press of the 🎤 too short to say anything, and says to hold it', async ({ panel, page }) => {
  await microphone(page);
  const { sockets } = await openPane(panel);

  await mic(page).click();

  await expect(page.getByText('Mantén pulsado 🎤 mientras hablas')).toBeVisible();
  const socket = await opened(sockets);
  await expect.poll(() => types(socket)).toEqual(['cancel']);
  await expect(mic(page)).toHaveText('🎤');
});

test('in tap mode starts on a tap, ends on the next one and gives the keyboard back to the terminal', async ({ panel, page }) => {
  const mics = await microphone(page);
  const { sockets, term } = await openPane(panel, { dictationButton: 'toggle' });

  // The keyboard is somewhere else when the dictation starts.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.getByRole('button', { name: 'Dictar', exact: true }).click();
  const stop = page.getByRole('button', { name: 'Parar y enviar el dictado' });
  await expect(stop).toHaveText('● 0:01');
  await expect(stop).toHaveAttribute('title', 'Parar y enviar (Ctrl+Shift+Espacio)');
  await expect(page.getByRole('button', { name: 'Descartar el dictado' })).toBeVisible();
  await stop.click();

  await expect(ring(page)).toBeDisabled();
  const socket = await opened(sockets);
  await expect.poll(() => types(socket)).toEqual(['stop']);
  expect(await mics.live()).toBe(0);
  socket.done('revisa los tests ');
  await expect(page.getByRole('button', { name: 'Dictar', exact: true })).toHaveText('🎤');

  await expect(page.getByRole('textbox', { name: 'Terminal input' })).toBeFocused();
  await page.keyboard.press('x');
  await expect.poll(() => term.typed()).toBe('x');
});

test('in tap mode «✕» drops the dictation', async ({ panel, page }) => {
  const mics = await microphone(page);
  const { sockets } = await openPane(panel, { dictationButton: 'toggle' });

  await page.getByRole('button', { name: 'Dictar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Parar y enviar el dictado' })).toBeVisible();
  await page.getByRole('button', { name: 'Descartar el dictado' }).click();

  const socket = await opened(sockets);
  await expect.poll(() => types(socket)).toEqual(['cancel']);
  await expect(page.getByRole('button', { name: 'Dictar', exact: true })).toBeVisible();
  await expect(ring(page)).toHaveCount(0);
  expect(await mics.live()).toBe(0);
});

test('dictates while the shortcut is held, and none of its keys reaches the terminal', async ({ panel, page }) => {
  await microphone(page);
  const { sockets, term } = await openPane(panel);

  await page.keyboard.down('Control');
  await page.keyboard.down('Shift');
  await page.keyboard.down('Space');
  await expect(mic(page)).toHaveText('● 0:01');
  // The key repeats, and goes on repeating with a modifier already let go.
  await page.keyboard.down('Space');
  await page.keyboard.up('Shift');
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await page.keyboard.up('Control');

  const socket = await opened(sockets);
  await expect.poll(() => types(socket)).toEqual(['stop']);
  await expect(ring(page)).toBeVisible();
  socket.done('revisa los tests ');
  await page.keyboard.press('x');
  await expect.poll(() => term.typed()).toBe('x');
});

test('drops a press of the shortcut too short to say anything, and says to hold it', async ({ panel, page }) => {
  await microphone(page);
  const { sockets } = await openPane(panel);

  await page.keyboard.press('Control+Shift+Space');

  await expect(page.getByText('Mantén pulsado el atajo mientras hablas')).toBeVisible();
  const socket = await opened(sockets);
  await expect.poll(() => types(socket)).toEqual(['cancel']);
});

test('in tap mode starts on a press of the shortcut and ends on the next one', async ({ panel, page }) => {
  await microphone(page);
  const { sockets } = await openPane(panel, { dictationButton: 'toggle' });

  await page.keyboard.press('Control+Shift+Space');
  await expect(page.getByRole('button', { name: 'Parar y enviar el dictado' })).toHaveText('● 0:01');
  const socket = await opened(sockets);
  expect(types(socket)).toEqual([]);
  await page.keyboard.press('Control+Shift+Space');

  await expect(ring(page)).toBeVisible();
  await expect.poll(() => types(socket)).toEqual(['stop']);
});

test('ends the dictation of a held shortcut when the window loses the keyboard', async ({ panel, page }) => {
  await microphone(page);
  const { sockets } = await openPane(panel);

  await page.keyboard.down('Control');
  await page.keyboard.down('Shift');
  await page.keyboard.down('Space');
  await expect(mic(page)).toHaveText('● 0:01');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));

  await expect(ring(page)).toBeVisible();
  await expect.poll(() => types(sockets[0]!)).toEqual(['stop']);
});

test('discards with Escape, which does not reach the terminal', async ({ panel, page }) => {
  const mics = await microphone(page);
  const { sockets, term } = await openPane(panel);

  await page.keyboard.down('Control');
  await page.keyboard.down('Shift');
  await page.keyboard.down('Space');
  await expect(mic(page)).toHaveText(/● 0:0\d/);
  await page.keyboard.press('Escape');

  await expect(mic(page)).toHaveText('🎤');
  await page.keyboard.up('Space');
  await page.keyboard.up('Shift');
  await page.keyboard.up('Control');
  const socket = await opened(sockets);
  await expect.poll(() => types(socket)).toEqual(['cancel']);
  expect(await mics.live()).toBe(0);
  expect(term.typed()).toBe('');
});

test('says why a dictation went as heard, naming the agent of the pane', async ({ panel, page }) => {
  await microphone(page);
  const { sockets } = await openPane(panel, { dictationButton: 'toggle' });
  const dictate = async (n: number) => {
    await page.getByRole('button', { name: 'Dictar', exact: true }).click();
    await page.getByRole('button', { name: 'Parar y enviar el dictado' }).click();
    return opened(sockets, n);
  };

  (await dictate(1)).done('uno ', 'timeout');
  await expect(page.getByText('La limpieza tardaba demasiado: va tal y como se oyó')).toBeVisible();
  (await dictate(2)).done('dos ', 'attachment');
  await expect(page.getByText('La caja de Claude Code tiene un adjunto: va tal y como se oyó')).toBeVisible();
  (await dictate(3)).done('');
  await expect(page.getByText('No se ha entendido nada')).toBeVisible();
});

test('says what the hub refuses, and releases the microphone', async ({ panel, page }) => {
  const mics = await microphone(page);
  const { sockets } = await openPane(panel, { dictationButton: 'toggle' });
  await page.getByRole('button', { name: 'Dictar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Parar y enviar el dictado' })).toBeVisible();

  (await opened(sockets)).refuse('El dictado no está listo');

  await expect(page.getByText('Dictado: El dictado no está listo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dictar', exact: true })).toHaveText('🎤');
  expect(await mics.live()).toBe(0);
});

test('says that the dictation was cut when the connection is lost', async ({ panel, page }) => {
  const mics = await microphone(page);
  const { sockets } = await openPane(panel, { dictationButton: 'toggle' });
  await page.getByRole('button', { name: 'Dictar', exact: true }).click();
  await page.getByRole('button', { name: 'Parar y enviar el dictado' }).click();
  await expect(ring(page)).toBeVisible();

  (await opened(sockets)).drop();

  await expect(page.getByText('Se ha cortado el dictado')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dictar', exact: true })).toHaveText('🎤');
  expect(await mics.live()).toBe(0);
});

test('closes a microphone that opens after the hub has refused the dictation', async ({ panel, page }) => {
  const mics = await microphone(page, { held: true });
  const { sockets } = await openPane(panel, { dictationButton: 'toggle' });
  await page.getByRole('button', { name: 'Dictar', exact: true }).click();

  (await opened(sockets)).refuse('El dictado no está listo');
  await expect(page.getByText('Dictado: El dictado no está listo')).toBeVisible();
  await mics.open();

  await expect.poll(() => mics.opened()).toBe(1);
  await expect.poll(() => mics.live()).toBe(0);
  await expect(page.getByRole('button', { name: 'Dictar', exact: true })).toHaveText('🎤');
});

test('says that the microphone is blocked', async ({ panel, page }) => {
  await blockedMicrophone(page);
  const { sockets } = await openPane(panel, { dictationButton: 'toggle' });

  await page.getByRole('button', { name: 'Dictar', exact: true }).click();

  await expect(page.getByText('Has bloqueado el micrófono para este sitio. Actívalo en los ajustes del navegador.')).toBeVisible();
  await expect.poll(() => sockets[0]?.closed).toBe(true);
  await expect(page.getByRole('button', { name: 'Dictar', exact: true })).toBeVisible();
});

test('opens nothing while the voice model is downloading, and says how far it is', async ({ panel, page }) => {
  await microphone(page);
  const { sockets } = await openPane(panel, { dictationButton: 'toggle' });
  panel.showDictation({ state: 'downloading', progress: 0.4, llm: 'unset' });

  await expect(async () => {
    await page.getByRole('button', { name: 'Dictar', exact: true }).click();
    await expect(page.getByText('Descargando el modelo de voz: 40 %').first()).toBeVisible({ timeout: 500 });
  }).toPass();

  expect(sockets).toHaveLength(0);
});
