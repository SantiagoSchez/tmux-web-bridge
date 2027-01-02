// What fails is said inside the dialog, and what the owner leaves before it is answered still reaches
// its client.

import type { Frame } from '@playwright/test';
import { blockedMicrophone, dictatingDialog, type PlayedDictation } from './dictation-hub';
import { expect, test } from './fixtures';
import { queued } from './samples';

/** A prompt and a folder: what it takes to add. */
async function fill(frame: Frame) {
  await frame.getByRole('textbox', { name: 'Prompt' }).fill('Haz esto');
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await frame.getByRole('option').filter({ hasText: 'shop' }).click();
}

const SETUP = { id: 'setup', label: 'Abrir opciones' };

/** A promise and what keeps it. */
function held() {
  let release!: () => void;
  const until = new Promise<void>((done) => (release = done));
  return { until, release };
}

test('keeps the form after a refusal, says why, and adds on the next try', async ({ client, page }) => {
  let refused = false;
  await client.load(undefined, {
    add: (body) => {
      if (refused) return { json: queued(body) };
      refused = true;
      return { status: 400, json: { error: 'Ya hay un worktree con ese nombre.' } };
    },
  });
  const frame = await client.openLoaded();
  await fill(frame);

  await frame.getByRole('button', { name: 'A la cola' }).click();

  await expect(frame.getByRole('alert')).toHaveText('Ya hay un worktree con ese nombre.');
  await expect(frame.getByRole('textbox', { name: 'Prompt' })).toHaveValue('Haz esto');
  await expect(frame.getByRole('combobox', { name: 'Carpeta' })).toContainText('shop');
  expect(await client.messages('done')).toEqual([]);

  await frame.getByRole('button', { name: 'A la cola' }).click();

  await expect(page.getByRole('status')).toHaveText('En la cola de linux-box: puesto 2');
});

test('shows the client\'s button with an error that comes with one, and tells the client when it is pressed', async ({ client, page }) => {
  await client.load(undefined, { context: () => ({ status: 409, json: { error: 'Falta la dirección de twb.', action: SETUP } }) });
  const frame = await client.open();

  await expect(frame.getByRole('alert')).toContainText('Falta la dirección de twb.');
  await expect(frame.getByRole('combobox', { name: 'Carpeta' })).toContainText('No se han podido leer las carpetas');
  await expect(frame.getByRole('button', { name: 'Ejecutar ya' })).toBeDisabled();
  await frame.getByRole('button', { name: 'Abrir opciones' }).click();

  await expect(page.getByRole('status')).toHaveText('Acción pedida: setup');
  expect(await client.messages('action')).toEqual([{ twb: 'launch-dialog', type: 'action', id: 'setup' }]);
});

test('the client says what it can be, with a link to the page, when the hub refuses the browser', async ({ client, page }) => {
  await page.clock.install();
  await page.route('**/launch-dialog.html', (route) => route.fulfill({ status: 401, body: 'No' }));
  await client.load();
  await page.getByRole('button', { name: 'Añadir tarea a twb' }).click();

  await page.clock.runFor(8000);

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('twb no contesta, no admite este navegador o es una versión sin este diálogo. Ver qué responde');
  await expect(page.getByRole('link', { name: 'Ver qué responde' })).toHaveAttribute('href', `${client.hub}/launch-dialog.html`);
});

test('shows the button of a refusal too', async ({ client }) => {
  await client.load(undefined, { add: () => ({ status: 401, json: { error: 'El token ya no vale.', action: SETUP } }) });
  const frame = await client.openLoaded();
  await fill(frame);

  await frame.getByRole('button', { name: 'Ejecutar ya' }).click();
  await frame.getByRole('button', { name: 'Abrir opciones' }).click();

  await expect.poll(async () => (await client.messages('action')).map((m) => m.id)).toEqual(['setup']);
});

for (const [button, busy] of [['A la cola', 'Añadiendo…'], ['Ejecutar ya', 'Lanzando…']]) {
  test(`while «${button}» is on its way says «${busy}» and adds only once`, async ({ client, page }) => {
    const answer = held();
    await client.load(undefined, {
      add: async (body) => {
        await answer.until;
        return { json: queued(body) };
      },
    });
    const frame = await client.openLoaded();
    await fill(frame);

    await frame.getByRole('button', { name: button }).click();

    await expect(frame.getByRole('button', { name: busy })).toBeDisabled();
    await expect(frame.locator('.sheet-actions button').filter({ hasNotText: 'Cancelar' })).toHaveCount(2);
    await frame.getByRole('textbox', { name: 'Prompt' }).press('Control+Enter');
    answer.release();
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(client.added()).toHaveLength(1);
  });
}

for (const [name, reply, notices] of [
  ['the task', undefined, [{ text: 'En la cola de linux-box: puesto 2', kind: 'ok' }]],
  ['the refusal', { status: 400, json: { error: 'La máquina no responde.' } }, [{ text: 'La máquina no responde.', kind: 'error' }]],
] as const) {
  test(`closed before the answer, goes away at once and gives its client ${name} when it arrives`, async ({ client, page }) => {
    const answer = held();
    await client.load(undefined, {
      add: async (body) => {
        await answer.until;
        return reply ?? { json: queued(body) };
      },
    });
    const frame = await client.openLoaded();
    await fill(frame);
    await frame.getByRole('button', { name: 'A la cola' }).click();

    await frame.getByRole('button', { name: 'Cancelar' }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await client.messages('close')).toEqual([{ twb: 'launch-dialog', type: 'close', pending: true }]);
    answer.release();
    await expect(page.getByRole('status')).toHaveText(notices[0].text);
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(await client.messages('done')).toEqual([{ twb: 'launch-dialog', type: 'done', notices }]);
  });
}

test('asks its client to close it with «Cancelar» and with a press on the veil, not on the card', async ({ client, page }) => {
  await client.load();
  let frame = await client.openLoaded();
  await frame.locator('.ld-head').click();
  expect(await client.messages('close')).toEqual([]);

  await page.mouse.click(8, 8);
  await expect(page.locator('iframe')).toHaveCount(0);

  frame = await client.openLoaded();
  await frame.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(await client.messages('close')).toEqual([
    { twb: 'launch-dialog', type: 'close', pending: false },
    { twb: 'launch-dialog', type: 'close', pending: false },
  ]);
  expect(client.added()).toEqual([]);
});

/** The hub's words for a permit whose access token was revoked. */
const REVOKED = 'El token de acceso de este programa ya no vale: revísalo en twb, en Ajustes › Tokens de acceso';

/** What cuts a dictation with one phrase in, and what the dialog says of it. */
const CUT: Record<string, { cut: (socket: PlayedDictation) => void; said: string }> = {
  'the access token is revoked': { cut: (socket) => socket.refuse(REVOKED), said: `Dictado: ${REVOKED}` },
  'the connection is lost': { cut: (socket) => socket.drop(), said: 'Se ha cortado el dictado' },
  'the voice model is not ready': { cut: (socket) => socket.refuse('Descargando el modelo de voz: 40 %'), said: 'Dictado: Descargando el modelo de voz: 40 %' },
};

for (const [what, { cut, said: text }] of Object.entries(CUT)) {
  test(`says under the prompt that ${what}, keeps its text and dictates again`, async ({ client }) => {
    const { sockets, mics, frame, prompt, mic, recording, said } = await dictatingDialog(client);
    await prompt.fill('Repasa.');
    await mic.click();
    await expect(recording).toBeVisible();
    sockets[0]!.phrase('y los tests');
    await expect(prompt).toHaveValue('Repasa. y los tests');

    cut(sockets[0]!);

    await expect(said).toHaveText(text);
    const [line, field] = await Promise.all([said.boundingBox(), prompt.boundingBox()]);
    expect(line!.y).toBeGreaterThanOrEqual(field!.y + field!.height);
    await expect(mic).toBeVisible();
    await expect(prompt).toHaveValue('Repasa. y los tests');
    expect(await mics.live(frame)).toBe(0);

    // The next dictation clears it.
    await mic.click();
    await expect(recording).toBeVisible();
    await expect(said).toHaveText('');
  });
}

test('says under the prompt where to allow a microphone blocked for the site', async ({ client, page }) => {
  await blockedMicrophone(page);
  const { prompt, mic, said, frame } = await dictatingDialog(client);
  await prompt.fill('Repasa.');

  await mic.click();

  await expect(said).toHaveText('El micrófono está bloqueado para este sitio. Actívalo en los ajustes del navegador para la página en la que estás.');
  await expect(mic).toBeVisible();
  await expect(prompt).toHaveValue('Repasa.');
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await frame.getByRole('option', { name: /^shop/ }).click();
  await expect(frame.getByRole('button', { name: 'A la cola' })).toBeEnabled();
});

for (const [what, { fallback, changed, said: text }] of Object.entries({
  'the cleanup fails': { fallback: 'error' as const, changed: false, said: 'No se pudo limpiar: va tal y como se oyó' },
  'the dictated text was changed': { fallback: undefined, changed: true, said: 'Has cambiado lo dictado: va tal y como se oyó' },
})) {
  test(`keeps the phrases when ${what}, and says so under the prompt`, async ({ client }) => {
    const { sockets, prompt, mic, recording, said } = await dictatingDialog(client);
    await mic.click();
    await expect(recording).toBeVisible();
    sockets[0]!.phrase('eh pues quita el test');
    await expect(prompt).toHaveValue('eh pues quita el test');
    if (changed) await prompt.fill('eh pues quita los dos test');
    await recording.click();

    sockets[0]!.done(fallback ? 'eh pues quita el test' : 'Quita el test.', fallback);

    await expect(said).toHaveText(text);
    await expect(prompt).toHaveValue(changed ? 'eh pues quita los dos test' : 'eh pues quita el test');
  });
}
