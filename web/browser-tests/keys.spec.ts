// The keys of the dialog, inside a client's modal `<dialog>`: none reaches the client's page, and
// Escape closes the open list first and the dialog then. And the list the client hears about, to
// close it with a phone's back button.

import type { Frame, Page } from '@playwright/test';
import { dictatingDialog } from './dictation-hub';
import { expect, test } from './fixtures';
import { queued } from './samples';

/** The keys the client's page hears from now on, and whether its modal dialog is asked to close. */
const listen = (page: Page) =>
  page.evaluateHandle(() => {
    const events: string[] = [];
    for (const type of ['keydown', 'keypress', 'keyup'] as const) window.addEventListener(type, (ev) => events.push(`${type} ${ev.key}`), true);
    document.querySelector('dialog')!.addEventListener('cancel', () => events.push('cancel'));
    return events;
  });

test('keeps one-letter keys and the arrows inside its frame, with a list open too', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const heard = await listen(page);
  const prompt = frame.getByRole('textbox', { name: 'Prompt' });

  // Just opened, before any press on the dialog.
  await page.keyboard.type('q');
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  const highlighted = () => frame.locator('.dropdown-option.active').textContent();
  const first = await highlighted();
  await page.keyboard.press('ArrowDown');

  await expect.poll(highlighted).not.toBe(first);
  await expect(prompt).toHaveValue('q');
  expect(await heard.jsonValue()).toEqual([]);
});

test('closes the open list with the first Escape and the dialog with the next', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const heard = await listen(page);
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await expect(frame.getByRole('listbox')).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(frame.getByRole('listbox')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Añadir tarea a twb' })).toBeVisible();
  expect(await client.messages('close')).toEqual([]);

  await page.keyboard.press('Escape');

  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await client.messages('close')).toEqual([{ twb: 'launch-dialog', type: 'close', pending: false }]);
  expect(await heard.jsonValue()).toEqual([]);
});

/** The keys the dialog's page hears from now on: whether each is a repeat and is taken from the browser. */
const taken = (frame: Frame) =>
  frame.evaluateHandle(() => {
    const keys: { repeat: boolean; taken: boolean }[] = [];
    // Heard after the page's own listener, which was added first.
    window.addEventListener('keydown', (ev) => keys.push({ repeat: ev.repeat, taken: ev.defaultPrevented }), true);
    return keys;
  });

// A key pressed again with no release in between is one held down until it repeats.
const holdEscape = async (page: Page) => {
  await page.keyboard.down('Escape');
  await page.keyboard.down('Escape');
};

const HELD = [
  { repeat: false, taken: true },
  { repeat: true, taken: true },
];

test('closes only the list when Escape is held down over it, and keeps the dialog with what was written', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const prompt = frame.getByRole('textbox', { name: 'Prompt' });
  await prompt.fill('A medio escribir');
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await expect(frame.getByRole('listbox')).toBeVisible();
  const heard = await listen(page);
  const keys = await taken(frame);

  await holdEscape(page);
  await page.keyboard.up('Escape');

  await expect(frame.getByRole('listbox')).toHaveCount(0);
  // Seen in the dialog, so a close posted on the release has reached the client before.
  await client.tell({ type: 'update', notice: { text: 'Sigue abierto' } });
  await expect(frame.getByText('Sigue abierto')).toBeVisible();
  await expect(prompt).toHaveValue('A medio escribir');
  expect(await client.messages('close')).toEqual([]);
  expect(await keys.jsonValue()).toEqual(HELD);
  expect(await heard.jsonValue()).toEqual([]);
});

test('closes the dialog once, on the release, when Escape is held down with no list open', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const heard = await listen(page);
  const keys = await taken(frame);

  await holdEscape(page);

  await client.tell({ type: 'update', notice: { text: 'Aún sin soltar' } });
  await expect(frame.getByText('Aún sin soltar')).toBeVisible();
  expect(await client.messages('close')).toEqual([]);
  expect(await keys.jsonValue()).toEqual(HELD);

  await page.keyboard.up('Escape');

  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await client.messages('close')).toHaveLength(1);
  expect(await heard.jsonValue()).toEqual([]);
});

test('closes only the list with the Escape after one whose release went to another window', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const prompt = frame.getByRole('textbox', { name: 'Prompt' });
  await prompt.fill('A medio escribir');
  const heard = await listen(page);
  // Pressed in the dialog and let go with the focus out of its frame: the release never reaches it.
  await page.keyboard.down('Escape');
  await page.evaluate(() => {
    const around = document.querySelector('dialog')!;
    around.tabIndex = -1;
    around.focus();
  });
  await page.keyboard.up('Escape');
  expect(await heard.jsonValue()).toEqual(['keyup Escape']);
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await expect(frame.getByRole('listbox')).toBeVisible();
  const keys = await taken(frame);

  await page.keyboard.press('Escape');

  await expect(frame.getByRole('listbox')).toHaveCount(0);
  // Seen in the dialog, so a close posted on the release has reached the client before.
  await client.tell({ type: 'update', notice: { text: 'Sigue abierto' } });
  await expect(frame.getByText('Sigue abierto')).toBeVisible();
  await expect(prompt).toHaveValue('A medio escribir');
  expect(await client.messages('close')).toEqual([]);
  expect(await keys.jsonValue()).toEqual([{ repeat: false, taken: true }]);
  expect(await heard.jsonValue()).toEqual(['keyup Escape']);
});

test('takes an Escape with nothing focused from the browser and posts one close', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const heard = await listen(page);
  await frame.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const keys = await taken(frame);

  // Read with the key still down: the release closes the dialog and takes its frame away.
  await page.keyboard.down('Escape');
  // With nothing focused, a browser may close the client's modal dialog itself unless the page takes the key.
  expect(await keys.jsonValue()).toEqual([{ repeat: false, taken: true }]);
  await page.keyboard.up('Escape');

  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await client.messages('close')).toHaveLength(1);
  expect(await heard.jsonValue()).toEqual([]);
});

test('says when a list opens and closes, and closes it when its client asks', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  const lists = async () => (await client.messages('list')).map((m) => m.open);
  expect(await lists()).toEqual([]);

  await frame.getByRole('combobox', { name: 'Agente' }).click();
  await expect.poll(lists).toEqual([true]);
  // The back button of a phone: the client's page hears it and tells the dialog.
  await page.goBack();

  await expect(frame.getByRole('listbox')).toHaveCount(0);
  await expect.poll(lists).toEqual([true, false]);
  await expect(page.getByRole('dialog', { name: 'Añadir tarea a twb' })).toBeVisible();
  await expect(frame.getByRole('dialog')).toBeVisible();
});

test('on a touch screen, says when a sheet opens and closes it when its client asks', async ({ client, browser, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright emulates no touch screen in Firefox');
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const phone = client.on(page);
  await phone.load();
  const frame = await phone.openLoaded();

  await frame.getByRole('combobox', { name: 'Carpeta' }).tap();
  const sheet = frame.getByRole('dialog', { name: 'Carpeta' });
  await expect(sheet).toBeVisible();
  await expect.poll(async () => (await phone.messages('list')).map((m) => m.open)).toEqual([true]);
  await page.goBack();

  await expect(sheet).toHaveCount(0);
  await expect.poll(async () => (await phone.messages('list')).map((m) => m.open)).toEqual([true, false]);
  await expect(frame.getByRole('dialog', { name: 'Añadir tarea a twb' })).toBeVisible();
  await context.close();
});

test('discards the recording with the first Escape, held down too, and closes the dialog with the next', async ({ client, page }) => {
  const { sockets, mics, frame, prompt, mic, recording } = await dictatingDialog(client);
  const heard = await listen(page);
  await mic.click();
  await expect(recording).toBeVisible();
  sockets[0]!.phrase('y los tests');
  await expect(prompt).toHaveValue('y los tests');
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await expect(frame.getByRole('listbox')).toBeVisible();

  await holdEscape(page);
  await page.keyboard.up('Escape');

  await expect(mic).toBeVisible();
  await expect.poll(() => mics.live(frame)).toBe(0);
  await expect.poll(() => sockets[0]!.messages.map((m) => m.t)).toEqual(['cancel']);
  await expect(prompt).toHaveValue('y los tests');
  // The dictation had it before the open list.
  await expect(frame.getByRole('listbox')).toBeVisible();
  expect(await client.messages('close')).toEqual([]);
  expect(await heard.jsonValue()).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(frame.getByRole('listbox')).toHaveCount(0);
  await page.keyboard.press('Escape');

  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await client.messages('close')).toEqual([{ twb: 'launch-dialog', type: 'close', pending: false }]);
});

test('does nothing with Escape while the hub finishes, and closes with the next one', async ({ client, page }) => {
  const { sockets, prompt, mic, recording, finishing } = await dictatingDialog(client);
  await mic.click();
  await expect(recording).toBeVisible();
  sockets[0]!.phrase('eh pues quita el test');
  await recording.click();
  await expect(finishing).toBeVisible();

  await page.keyboard.press('Escape');
  sockets[0]!.done('Quita el test.');

  await expect(prompt).toHaveValue('Quita el test.');
  expect(await client.messages('close')).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(page.locator('iframe')).toHaveCount(0);
});

for (const combo of ['Control+Enter', 'Meta+Enter']) {
  test(`adds nothing with ${combo} or its buttons until the dictation is over`, async ({ client, page }) => {
    const { sockets, frame, prompt, mic, recording, finishing, chooseShop } = await dictatingDialog(client, { held: true });
    await chooseShop();
    await prompt.fill('Arregla el menú.');
    const launches = ['A la cola', 'Ejecutar ya'].map((name) => frame.getByRole('button', { name }));
    const waits = async () => {
      for (const button of launches) await expect(button).toBeDisabled();
      await prompt.press(combo);
    };

    // Before the microphone opens, what is said next would be lost with the task.
    await mic.click();
    await waits();
    await frame.evaluate(() => window.openMicrophone!());
    await expect(recording).toBeVisible();
    await waits();
    await recording.click();
    await expect(finishing).toBeVisible();
    await waits();
    // Seen by the client after anything the keys above had sent.
    await client.tell({ type: 'update', notice: { text: 'Nada se ha añadido' } });
    await expect(frame.getByText('Nada se ha añadido')).toBeVisible();
    expect(client.added()).toEqual([]);

    sockets[0]!.done('Y los tests.');
    await expect(prompt).toHaveValue('Arregla el menú. Y los tests.');
    await prompt.press(combo);

    await expect(page.getByRole('status')).toContainText('En la cola');
    expect(client.added().map((a) => a.prompt)).toEqual(['Arregla el menú. Y los tests.']);
  });
}

for (const [how, leave] of Object.entries({
  '«Cancelar»': (frame: Frame) => frame.getByRole('button', { name: 'Cancelar' }).click(),
  'a press outside the card': (frame: Frame) => frame.locator('.ld-veil').click({ position: { x: 5, y: 5 } }),
})) {
  test(`discards the dictation and releases the microphone on ${how}`, async ({ client, page }) => {
    const { sockets, mic, recording, frame } = await dictatingDialog(client);
    await mic.click();
    await expect(recording).toBeVisible();

    await leave(frame);

    await expect(page.locator('iframe')).toHaveCount(0);
    await expect.poll(() => sockets[0]!.closed).toBe(true);
    expect(sockets[0]!.messages.map((m) => m.t)).toEqual(['cancel']);
  });
}

test('discards the dictation as it asks to close with a task on its way, which keeps its frame', async ({ client, page }) => {
  let add!: () => void;
  const added = new Promise<void>((done) => (add = done));
  const { sockets, mics, frame, prompt, mic, recording, chooseShop } = await dictatingDialog(client, {
    add: async (body) => {
      await added;
      return { json: queued(body) };
    },
  });
  await chooseShop();
  await prompt.fill('Haz esto');
  await frame.getByRole('button', { name: 'A la cola' }).click();
  await expect(frame.getByRole('button', { name: 'Añadiendo…' })).toBeVisible();
  await mic.click();
  await expect(recording).toBeVisible();

  await frame.getByRole('button', { name: 'Cancelar' }).click();

  await expect.poll(async () => (await client.messages('close')).map((m) => m.pending)).toEqual([true]);
  await expect.poll(() => sockets[0]!.messages.map((m) => m.t)).toEqual(['cancel']);
  expect(await mics.live(frame)).toBe(0);
  await expect(page.locator('iframe')).toHaveCount(1);
  add();
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('discards a dictation started while its task was on its way once it is added, if the client keeps the frame', async ({ client, page }) => {
  let add!: () => void;
  const added = new Promise<void>((done) => (add = done));
  const { sockets, mics, frame, prompt, mic, recording, chooseShop } = await dictatingDialog(client, {
    add: async (body) => {
      await added;
      return { json: queued(body) };
    },
  });
  // The client only hides the dialog at its end.
  await page.evaluate(() => (document.querySelector('iframe')!.remove = () => {}));
  await chooseShop();
  await prompt.fill('Haz esto');
  await frame.getByRole('button', { name: 'A la cola' }).click();
  await mic.click();
  await expect(recording).toBeVisible();

  add();

  await expect(page.getByRole('status')).toContainText('En la cola');
  await expect.poll(() => sockets[0]!.messages.map((m) => m.t)).toEqual(['cancel']);
  expect(await mics.live(frame)).toBe(0);
});

test('discards the dictation when its page is left with no word from it, as by a client that removes the frame', async ({ client }) => {
  const { sockets, mics, frame, mic, recording } = await dictatingDialog(client);
  await mic.click();
  await expect(recording).toBeVisible();

  // What the browser gives the page as its frame goes; made by hand, so the page is still there to be looked at.
  await frame.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')));

  await expect.poll(() => sockets[0]!.messages.map((m) => m.t)).toEqual(['cancel']);
  expect(await mics.live(frame)).toBe(0);
});

test('leaves no dictation behind when its client removes the frame while it records', async ({ client, page }) => {
  const { sockets, mic, recording } = await dictatingDialog(client);
  await mic.click();
  await expect(recording).toBeVisible();

  await page.evaluate(() => document.querySelector('iframe')!.remove());

  await expect.poll(() => sockets[0]!.closed).toBe(true);
});
