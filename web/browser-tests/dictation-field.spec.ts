// Dictating into the prompt field of a form (dictationField.ts): the phrases go in where the cursor
// was, whatever is written meanwhile stays, and the cleaned text replaces only what was dictated.
// The page is field.tsx, built here, with the hub and the microphone of the dictation's tests.

import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import type { Page } from '@playwright/test';
import { build } from 'vite';
import { microphone, playDictation, type PlayedDictation } from './dictation-hub';
import type { Write } from './field';
import { expect, test } from './panel';

let built: string;

test.beforeAll(async ({}, info) => {
  built = join(info.project.outputDir, `field-${info.project.name}-${info.workerIndex}`);
  const root = fileURLToPath(new URL('.', import.meta.url));
  await build({ root, configFile: false, publicDir: false, base: '/field/', logLevel: 'silent', plugins: [preact()], build: { outDir: built, rollupOptions: { input: join(root, 'field.html') } } });
});

interface Given {
  prompt?: string;
  button?: 'hold' | 'toggle';
  permit?: string;
  /** The microphone does not open until the test says. */
  held?: boolean;
}

async function open(page: Page, hub: string, { prompt = '', button = 'toggle', permit, held }: Given = {}) {
  const dictations = await playDictation(page);
  const mic = await microphone(page, { held });
  await page.route(`${hub}/field/**`, async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/field/', '');
    const contentType = extname(path) === '.html' ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8';
    await route.fulfill({ contentType, body: await readFile(join(built, path)) });
  });
  await page.goto(`${hub}/field/field.html?${new URLSearchParams({ prompt, button, ...(permit ? { permit } : {}) })}`);
  const field = page.getByRole('textbox', { name: 'prompt' });
  await expect(field).toHaveValue(prompt);
  return {
    field,
    mic,
    dictations,
    notice: page.getByRole('status'),
    /** The 🎤 of the prompt, whatever it says. */
    button: page.locator('p', { has: field }).locator('button.mic'),
    /** The cursor of the field, set as a click would. */
    cursor: (at: number) => field.evaluate((el: HTMLTextAreaElement, at) => (el.focus(), el.setSelectionRange(at, at)), at),
    at: () => field.evaluate((el: HTMLTextAreaElement) => el.selectionStart),
    formWrites: (text: string) => page.evaluate((text) => (window as unknown as { write: Write }).write.prompt(text), text),
    /** Presses the 🎤 and gives the dictation it starts, once it records. */
    async start(): Promise<PlayedDictation> {
      const before = dictations.length;
      await this.button.click();
      await expect(this.button).toHaveAccessibleName('Parar el dictado');
      expect(dictations.length).toBe(before + 1);
      return dictations[before];
    },
    /** Presses it again, and waits for the hub to have the stop. */
    async stop(dictation: PlayedDictation) {
      await this.button.click();
      await expect.poll(() => dictation.messages.map((m) => m.t)).toEqual(['stop']);
    },
  };
}

test('puts the phrases at the cursor, and lets the clean text replace them and nothing else', async ({ page, hub }) => {
  const form = await open(page, hub.origin, { prompt: 'Arregla el login. Haz un commit.' });
  await form.cursor('Arregla el login.'.length);

  const said = await form.start();
  said.phrase('eh añade un test');

  await expect(form.field).toHaveValue('Arregla el login. eh añade un test Haz un commit.');
  expect(await form.at()).toBe('Arregla el login. eh añade un test'.length);
  await expect(form.field).toBeFocused();
  expect(said.url.searchParams.get('to')).toBe('text');
  await form.stop(said);
  expect(said.messages).toEqual([{ t: 'stop', context: 'Arregla el login.  Haz un commit.' }]);
  said.done('Añade un test.');
  await expect(form.field).toHaveValue('Arregla el login. Añade un test. Haz un commit.');
  expect(await form.at()).toBe('Arregla el login. Añade un test.'.length);
  await expect(form.button).toHaveAccessibleName('Dictar');
  await expect(form.notice).toHaveText('');
});

test('goes on after the first phrase while the owner writes before it, and leaves their cursor there', async ({ page, hub }) => {
  const form = await open(page, hub.origin, { prompt: 'Hola.' });
  await form.cursor('Hola.'.length);
  const said = await form.start();
  said.phrase('uno');
  await expect(form.field).toHaveValue('Hola. uno');

  // Before and after what was dictated: looked at together, the two would pass for one change across it.
  await form.cursor('Hola. uno'.length);
  await page.keyboard.type(' Fin.');
  await form.cursor(0);
  await page.keyboard.type('Ojo: ');
  said.phrase('dos');

  await expect(form.field).toHaveValue('Ojo: Hola. uno dos Fin.');
  expect(await form.at()).toBe('Ojo: '.length);
  await form.stop(said);
  said.done('Uno y dos.');

  await expect(form.field).toHaveValue('Ojo: Hola. Uno y dos. Fin.');
  await expect(form.notice).toHaveText('');
});

test('goes after the text of a field never focused', async ({ page, hub }) => {
  const form = await open(page, hub.origin, { prompt: 'El texto de la tarjeta.' });

  const said = await form.start();
  said.phrase('empieza por el servidor');

  await expect(form.field).toHaveValue('El texto de la tarjeta. empieza por el servidor');
});

test('goes after a text that the form writes while it records', async ({ page, hub }) => {
  const form = await open(page, hub.origin);
  const said = await form.start();

  await form.formWrites('El texto de la tarea.');
  await expect(form.field).toHaveValue('El texto de la tarea.');
  said.phrase('sigue');

  await expect(form.field).toHaveValue('El texto de la tarea. sigue');
});

test('leaves the phrases as heard and says why, when they were changed or the cleanup failed', async ({ page, hub }) => {
  const form = await open(page, hub.origin);
  let said = await form.start();
  said.phrase('una dos tres cuatro');
  await expect(form.field).toHaveValue('una dos tres cuatro');
  await form.cursor('una'.length);
  await page.keyboard.type('s');
  await form.stop(said);
  said.done('Una, dos, tres y cuatro.');
  await expect(form.notice).toHaveText('Has cambiado lo dictado: va tal y como se oyó');
  await expect(form.field).toHaveValue('unas dos tres cuatro');

  await form.formWrites('');
  said = await form.start();
  said.phrase('cinco');
  await form.stop(said);
  said.done('cinco', 'timeout');
  await expect(form.notice).toHaveText('La limpieza tardaba demasiado: va tal y como se oyó');
  await expect(form.field).toHaveValue('cinco');

  said = await form.start();
  await form.stop(said);
  said.done('');
  await expect(form.notice).toHaveText('No se ha entendido nada');
  await expect(form.field).toHaveValue('cinco');
});

test('says nothing of a changed text when there was no cleanup to apply', async ({ page, hub }) => {
  const form = await open(page, hub.origin);
  const said = await form.start();
  said.phrase('una dos');
  await expect(form.field).toHaveValue('una dos');
  await form.cursor('una'.length);
  await page.keyboard.type('s');

  await form.stop(said);
  said.done('una dos');

  await expect(form.button).toHaveAccessibleName('Dictar');
  await expect(form.field).toHaveValue('unas dos');
  await expect(form.notice).toHaveText('');

  // The next dictation counts its own phrases.
  await form.cursor('unas dos'.length);
  const next = await form.start();
  next.phrase('tres');
  await expect(form.field).toHaveValue('unas dos tres');
  await form.cursor('unas dos t'.length);
  await page.keyboard.type('x');
  await form.stop(next);
  next.done('tres');

  await expect(form.button).toHaveAccessibleName('Dictar');
  await expect(form.field).toHaveValue('unas dos txres');
  await expect(form.notice).toHaveText('');
});

test('keeps what is in when the hub refuses or the dictation is discarded', async ({ page, hub }) => {
  const form = await open(page, hub.origin);
  let said = await form.start();
  said.phrase('uno');
  await expect(form.field).toHaveValue('uno');

  await page.getByRole('button', { name: 'Descartar el dictado' }).click();
  await expect.poll(() => said.messages).toEqual([{ t: 'cancel' }]);
  said = await form.start();
  said.refuse('no queda sitio');

  await expect(form.notice).toHaveText('Dictado: no queda sitio');
  await expect(form.field).toHaveValue('uno');
});

test('forgets what it said of a dictation when the next one starts', async ({ page, hub }) => {
  const form = await open(page, hub.origin);
  const said = await form.start();
  await form.stop(said);
  said.done('');
  await expect(form.notice).toHaveText('No se ha entendido nada');

  await form.start();

  await expect(form.notice).toHaveText('');
});

test('opens the socket its field says, with its subprotocols', async ({ page, hub }) => {
  const form = await open(page, hub.origin, { permit: 'made-up-permit' });

  const said = await form.start();

  expect(said.url.pathname).toBe('/ws/ext/dictate');
  expect(said.url.search).toBe('');
  expect(said.protocols).toEqual(['twb-dictate', 'made-up-permit']);
});

test('closes a microphone that opens after its field has gone', async ({ page, hub }) => {
  const form = await open(page, hub.origin, { held: true });
  await form.button.click();
  await expect.poll(() => form.dictations.length).toBe(1);
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await expect.poll(() => form.dictations[0].closed).toBe(true);

  await form.mic.open();

  await expect.poll(() => form.mic.opened()).toBe(1);
  await expect.poll(() => form.mic.live()).toBe(0);
});

test('shows a dictation on the button of its own field only', async ({ page, hub }) => {
  const form = await open(page, hub.origin);
  const other = page.locator('p', { has: page.getByRole('textbox', { name: 'notas' }) }).locator('button.mic');
  const said = await form.start();

  await expect(other).toHaveAccessibleName('Dictar');
  await other.click();
  said.phrase('para el prompt');

  await expect(form.field).toHaveValue('para el prompt');
  await expect(page.getByRole('textbox', { name: 'notas' })).toHaveValue('');
  expect(form.dictations).toHaveLength(1);
});

test('says on the held button that letting go ends the dictation, not that it sends it', async ({ page, hub }) => {
  const form = await open(page, hub.origin, { button: 'hold' });
  await expect(form.button).toHaveAttribute('title', /^Mantén pulsado para dictar, suelta para terminar \(o .+\)$/);

  await form.button.hover();
  await page.mouse.down();

  await expect(form.button).toHaveAccessibleName('Suelta para terminar el dictado');
  await expect(form.button).toHaveText('● 0:00');
  await page.mouse.up();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test('leaves the keyboard as it was: neither the press of the 🎤 nor a phrase moves the focus', async ({ page, hub }) => {
    const form = await open(page, hub.origin, { prompt: 'Hola.' });
    await form.cursor(0);
    await form.button.tap();
    await expect(form.button).toHaveAccessibleName('Parar el dictado');
    await expect(form.field).toBeFocused();
    await form.button.tap();
    await expect.poll(() => form.dictations[0].messages.length).toBe(1);
    form.dictations[0].done('');
    await expect(form.button).toHaveAccessibleName('Dictar');

    await form.field.blur();
    await form.button.tap();
    await expect(form.button).toHaveAccessibleName('Parar el dictado');
    form.dictations[1].phrase('uno');

    await expect(form.field).toHaveValue('uno Hola.');
    await expect(form.field).not.toBeFocused();
    expect(await form.at()).toBe('uno'.length);
  });
});

test('discards the dictation and releases the microphone when its field goes away', async ({ page, hub }) => {
  const form = await open(page, hub.origin);
  const recording = await form.start();
  await expect.poll(() => form.mic.live()).toBe(1);

  await page.getByRole('button', { name: 'Cerrar' }).click();

  await expect.poll(() => recording.closed).toBe(true);
  expect(recording.messages).toEqual([{ t: 'cancel' }]);
  await expect.poll(() => form.mic.live()).toBe(0);
});

test('drops the dictation the hub is finishing when its field goes away', async ({ page, hub }) => {
  const form = await open(page, hub.origin);
  const said = await form.start();
  await form.stop(said);

  await page.getByRole('button', { name: 'Cerrar' }).click();

  await expect.poll(() => said.closed).toBe(true);
  // The page records again: the field left behind does not hold the dictation.
  const other = page.locator('p', { has: page.getByRole('textbox', { name: 'notas' }) }).locator('button.mic');
  await other.click();
  await expect(other).toHaveAccessibleName('Parar el dictado');
});
