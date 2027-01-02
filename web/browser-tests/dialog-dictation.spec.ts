// Dictating the prompt in the dialog other programs show, which has no session: with what its client
// says and hands over, by the dictation's own socket to the hub, which the tests play.

import type { Frame, Page } from '@playwright/test';
import { dictatingDialog, microphone, playDictation } from './dictation-hub';
import { expect, test, type Client } from './fixtures';
import { DICTATION, TARGETS } from './samples';

/** The dialog's 🎤, whatever its recording mode. */
const mics = (frame: Frame) => frame.locator('.prompt-mic');

/** Keeps the last Space pressed in every frame, heard before the page's own listeners. Called before the page loads. */
const keepSpaces = (page: Page) =>
  page.addInitScript(() => window.addEventListener('keydown', (ev) => ev.code === 'Space' && Object.assign(window, { space: ev }), true));

/** Whether the dialog's page takes the key of the dictation shortcut from the browser. */
const shortcutTaken = async (page: Page, frame: Frame) => {
  // Off any control: a drop-down takes Space for itself.
  await frame.getByRole('heading').click();
  await page.keyboard.press('Control+Shift+Space');
  return frame.evaluate(() => (window as Window & { space?: KeyboardEvent }).space?.defaultPrevented);
};

const dictation = { ...TARGETS, dictation: DICTATION };

const NONE: Record<string, { bench: Parameters<Client['load']>[1]; button?: string; noDevices?: boolean }> = {
  'its client does not say it has a microphone': { bench: { targets: dictation, options: { microphone: null } } },
  'the machines come with no dictation, as with it off or a read-only token': { bench: { targets: TARGETS } },
  'the browser gives the page no microphone': { bench: { targets: dictation }, noDevices: true },
  'it only chooses a destination': { bench: { targets: dictation, options: { mode: 'destination' } } },
  'the permit is none a socket takes': { bench: { targets: { ...TARGETS, dictation: { ...DICTATION, permit: 'not a permit' } } } },
};

for (const [why, { bench, noDevices }] of Object.entries(NONE)) {
  test(`has no 🎤 and takes no dictation shortcut when ${why}`, async ({ client, page }) => {
    const sockets = await playDictation(page);
    const microphones = await microphone(page);
    await keepSpaces(page);
    if (noDevices) await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined }));
    await client.load(undefined, bench);
    const frame = await client.openLoaded();

    expect(await shortcutTaken(page, frame)).toBe(false);

    await expect(mics(frame)).toHaveCount(0);
    expect(sockets).toHaveLength(0);
    expect(await microphones.opened(frame)).toBe(0);
    await expect(frame.getByRole('dialog')).toBeVisible();
  });
}

test('with the three of them, has the 🎤 beside the label of the prompt and takes the shortcut', async ({ client, page }) => {
  await keepSpaces(page);
  const { frame, sockets, prompt } = await dictatingDialog(client, { options: { promptHelp: 'El correo va adjunto a la tarea' } });
  const button = mics(frame);
  await expect(button).toHaveAccessibleName('Dictar');
  const [mic, field] = await Promise.all([button.boundingBox(), prompt.boundingBox()]);
  expect(mic!.y + mic!.height).toBeLessThanOrEqual(field!.y);
  // What the client says of the prompt still goes with the field.
  await expect(prompt).toHaveAccessibleDescription('El correo va adjunto a la tarea');

  expect(await shortcutTaken(page, frame)).toBe(true);

  await expect.poll(() => sockets.length).toBe(1);
});

test('takes a recording mode and a shortcut it does not know from another hub for the usual ones', async ({ client, page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await keepSpaces(page);
  const { frame, sockets } = await dictatingDialog(client, { button: 'auto', shortcut: 'hyper+Space' });

  // Held to talk, which is the hub's own default, with its default shortcut.
  await expect(mics(frame)).toHaveAccessibleName('Mantén pulsado para dictar');
  expect(await shortcutTaken(page, frame)).toBe(true);

  await expect.poll(() => sockets.length).toBe(1);
  expect(errors).toEqual([]);
});

test('puts each phrase after the text of the item, and the cleaned one in place of them alone', async ({ client }) => {
  const { sockets, prompt, mic, recording } = await dictatingDialog(client, { item: { prompt: 'Arregla el menú.' } });
  await expect(prompt).toHaveValue('Arregla el menú.');

  await mic.click();
  await expect(recording).toBeVisible();
  sockets[0]!.phrase('eh pues añade un test');
  sockets[0]!.phrase('no, dos');
  await expect(prompt).toHaveValue('Arregla el menú. eh pues añade un test no, dos');

  await recording.click();
  await expect.poll(() => sockets[0]!.messages).toEqual([{ t: 'stop', context: 'Arregla el menú. ' }]);
  sockets[0]!.done('Añade dos test.');

  await expect(prompt).toHaveValue('Arregla el menú. Añade dos test.');
});

test('puts the phrases at the cursor, and keeps what is written meanwhile', async ({ client, page }) => {
  const { sockets, prompt, mic, recording } = await dictatingDialog(client);
  await prompt.fill('Arregla el login. Haz un commit.');
  await prompt.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(18, 18));

  await mic.click();
  await expect(recording).toBeVisible();
  sockets[0]!.phrase('añade un test');
  await expect(prompt).toHaveValue('Arregla el login. añade un test Haz un commit.');
  await prompt.focus();
  await prompt.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 0));
  await page.keyboard.type('Ojo: ');
  sockets[0]!.phrase('y dos');

  await expect(prompt).toHaveValue('Ojo: Arregla el login. añade un test y dos Haz un commit.');
});

test('records while the shortcut of the hub is held, in hold mode', async ({ client, page }) => {
  await keepSpaces(page);
  const { sockets, mics: microphones, frame, prompt, said } = await dictatingDialog(client, { button: 'hold', shortcut: 'ctrl+alt+KeyD' });

  // The usual one is not this hub's.
  expect(await shortcutTaken(page, frame)).toBe(false);
  expect(sockets).toHaveLength(0);

  await page.keyboard.down('Control');
  await page.keyboard.down('Alt');
  await page.keyboard.down('d');
  await expect.poll(() => microphones.live(frame)).toBe(1);
  await expect(mics(frame)).toContainText('●');
  sockets[0]!.phrase('añade el modo oscuro');
  await expect(prompt).toHaveValue('añade el modo oscuro');
  // Longer than a tap, which would be discarded.
  await page.waitForTimeout(400);
  await page.keyboard.up('d');
  await page.keyboard.up('Alt');
  await page.keyboard.up('Control');

  await expect.poll(() => sockets[0]!.messages.map((m) => m.t)).toEqual(['stop']);
  sockets[0]!.done('Añade el modo oscuro.');
  await expect(prompt).toHaveValue('Añade el modo oscuro.');
  await expect(said).toHaveText('');
});

test('adds the task with what was dictated through its client, and shows the permit to nothing but the socket', async ({ client, page }) => {
  const logged: string[] = [];
  page.on('console', (message) => logged.push(message.text()));
  const { sockets, frame, prompt, mic, recording, chooseShop } = await dictatingDialog(client);
  await chooseShop();

  await mic.click();
  await expect(recording).toBeVisible();
  sockets[0]!.phrase('arregla el menú');
  await recording.click();
  sockets[0]!.done('Arregla el menú.');
  await expect(prompt).toHaveValue('Arregla el menú.');

  expect(sockets[0]!.url.pathname + sockets[0]!.url.search).toBe('/ws/ext/dictate');
  expect(sockets[0]!.url.host).toBe(new URL(client.hub).host);
  expect(sockets[0]!.protocols).toEqual(['twb-dictate', DICTATION.permit]);
  const page_ = await frame.evaluate(() => [document.documentElement.outerHTML, JSON.stringify(localStorage), JSON.stringify(sessionStorage), document.cookie, location.href]);
  expect(page_.join('\n')).not.toContain(DICTATION.permit);

  await frame.getByRole('button', { name: 'A la cola' }).click();

  await expect(page.getByRole('status')).toContainText('En la cola');
  expect(client.added()[0]!.prompt).toBe('Arregla el menú.');
  expect(JSON.stringify([await client.received(), client.added(), logged])).not.toContain(DICTATION.permit);
});

test('tells its client once that something is open from the press of the 🎤 to the end of the dictation, a list included', async ({ client, page }) => {
  const { sockets, mics: microphones, frame, mic, recording, finishing } = await dictatingDialog(client, { held: true });
  const said = async () => (await client.messages('list')).map((m) => m.open);

  await mic.click();
  // From the press: the microphone is not open yet.
  await expect.poll(said).toEqual([true]);
  await frame.evaluate(() => window.openMicrophone!());
  await expect(recording).toBeVisible();
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await expect(frame.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(frame.getByRole('listbox')).toHaveCount(0);
  await recording.click();
  await expect(finishing).toBeVisible();
  expect(await said()).toEqual([true]);

  sockets[0]!.done('Arregla el menú.');

  await expect.poll(said).toEqual([true, false]);
  await expect.poll(() => microphones.live(frame)).toBe(0);
});

test('discards the recording, and nothing else, when its client closes the list', async ({ client }) => {
  const { sockets, mics: microphones, frame, prompt, mic, recording } = await dictatingDialog(client);
  await mic.click();
  await expect(recording).toBeVisible();
  sockets[0]!.phrase('y los tests');
  await expect(prompt).toHaveValue('y los tests');

  await client.tell({ type: 'closeList' });

  await expect(mic).toBeVisible();
  await expect.poll(() => sockets[0]!.messages.map((m) => m.t)).toEqual(['cancel']);
  expect(await microphones.live(frame)).toBe(0);
  await expect(prompt).toHaveValue('y los tests');
  await expect.poll(async () => (await client.messages('list')).map((m) => m.open)).toEqual([true, false]);
  expect(await client.messages('close')).toEqual([]);
});

test('finishes all the same when its client closes the list while the hub cleans, and says it is still open', async ({ client }) => {
  const { sockets, prompt, mic, recording, finishing } = await dictatingDialog(client);
  const said = async () => (await client.messages('list')).map((m) => m.open);
  await mic.click();
  await expect(recording).toBeVisible();
  sockets[0]!.phrase('eh pues quita el test');
  await recording.click();
  await expect(finishing).toBeVisible();

  await client.tell({ type: 'closeList' });

  // The client gave its back button up to close it: told again, it keeps it for the next press.
  await expect.poll(said).toEqual([true, true]);
  sockets[0]!.done('Quita el test.');
  await expect(prompt).toHaveValue('Quita el test.');
  await expect.poll(said).toEqual([true, true, false]);
  expect(sockets[0]!.messages.map((m) => m.t)).toEqual(['stop']);
});
