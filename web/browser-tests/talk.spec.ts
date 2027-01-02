// Who the page talks to: the window that holds it and nobody else (design D5), with no request of its own.

import { microphone } from './dictation-hub';
import { expect, test } from './fixtures';
import { DICTATION, TARGETS } from './samples';

// What the page takes from its client once open, so that only the origin refuses it.
const UPDATE = { twb: 'launch-dialog', type: 'update', theme: 'dark', notice: { text: 'Desde otro origen' } };

test('takes no message from another origin once a client has opened it, also from the window that holds it', async ({ client }) => {
  await client.load();
  const frame = await client.open();

  // A browser gives a window one origin at a time; the event is made by hand to say another. Its
  // source is set on it: Firefox takes no window of another origin in the constructor.
  await frame.evaluate((message) => {
    const event = new MessageEvent('message', { data: message, origin: 'https://elsewhere.example' });
    Object.defineProperty(event, 'source', { value: window.parent });
    window.dispatchEvent(event);
  }, UPDATE);
  await expect(frame.getByText(UPDATE.notice.text)).toHaveCount(0);
  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('posts to the origin of its client alone once it has its init', async ({ client, page }) => {
  await client.load();
  const frame = await client.open();
  // `window.parent` can be replaced: what the page posts, and to whom, is read in its stead.
  const posted = await frame.evaluateHandle(() => {
    const out: { type: string; to: string }[] = [];
    Object.assign(window, { parent: { postMessage: (m: { type: string }, to: string) => out.push({ type: m.type, to }) } });
    return out;
  });

  await page.keyboard.press('Escape');

  await expect.poll(() => posted.jsonValue()).toEqual([{ type: 'close', to: new URL(page.url()).origin }]);
});

test('sends nothing to a window that is not the one that holds it', async ({ client, page }) => {
  await client.load();
  const frame = await client.open();
  await expect(frame.getByRole('combobox', { name: 'Carpeta' })).toBeVisible();
  const mascot = frame.getByRole('combobox', { name: 'Agente' }).locator('svg.mascot');
  await expect(mascot).toHaveCount(1);
  // Another frame of the client's window asks for the dialog's data as a client would.
  await page.evaluate(async (hub) => {
    const other = document.createElement('iframe');
    other.srcdoc = `<script>
      addEventListener('message', (ev) => parent.postMessage({ heardByOther: ev.data }, '*'));
      for (const type of ['init', 'update']) parent.frames[0].postMessage({ twb: 'launch-dialog', type, title: 'x', theme: 'dark', notice: { text: 'De otra ventana' } }, '${hub}');
    </scr` + 'ipt>';
    // Its script has run, and posted, once it has loaded.
    const loaded = new Promise((done) => (other.onload = done));
    document.querySelector('dialog')!.append(other);
    await loaded;
  }, client.hub);

  // A later message of the client, seen in the dialog, so what the other window sent has been taken.
  // It changes the mascots alone, which leaves what that window tried to change as it would be.
  await client.tell({ type: 'update', mascots: false });
  await expect(mascot).toHaveCount(0);
  expect((await client.received()).filter((m) => (m as { heardByOther?: unknown }).heardByOther)).toEqual([]);
  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(frame.getByRole('dialog', { name: 'Añadir tarea a twb' })).toBeVisible();
  // Its frame is of the client's own origin: only being another window refuses what it sends.
  await expect(frame.getByText('De otra ventana')).toHaveCount(0);
});

test('opened on its own, says what it is and shows no form and no data', async ({ client, page }) => {
  await page.goto(`${client.hub}/launch-dialog.html`);

  await expect(page.getByText('Este es el diálogo de twb para añadir tareas')).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('combobox')).toHaveCount(0);
});

test('gives a script of its client\'s page neither what it holds nor its buttons', async ({ client, page }) => {
  await client.load();
  const frame = await client.openLoaded();
  await frame.getByRole('textbox', { name: 'Prompt' }).fill('Algo reservado');
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await frame.getByRole('option').filter({ hasText: 'shop' }).click();
  await expect(frame.getByRole('button', { name: 'Ejecutar ya' })).toBeEnabled();

  const found = await page.evaluate(() => {
    const element = document.querySelector('iframe')!;
    const key = () => new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true });
    for (const target of [window, document, element]) target.dispatchEvent(key());
    const refused: string[] = [];
    for (const [name, reach] of Object.entries({
      document: () => element.contentWindow!.document.body,
      dispatchEvent: () => element.contentWindow!.dispatchEvent(key()),
    })) {
      try {
        reach();
      } catch {
        refused.push(name);
      }
    }
    return { contentDocument: element.contentDocument, refused, text: document.documentElement.textContent! };
  });

  expect(found.contentDocument).toBeNull();
  expect(found.refused).toEqual(['document', 'dispatchEvent']);
  for (const held of ['Algo reservado', 'linux-box']) expect(found.text).not.toContain(held);
  // Nothing was added by the keys it made up: the task is still there to add.
  await expect(frame.getByRole('button', { name: 'Ejecutar ya' })).toBeEnabled();
  expect(client.added()).toEqual([]);
});

test('asks for nothing but itself and its fonts: what it shows and adds goes through its client', async ({ client, page }) => {
  const requests: { url: string; type: string; dialog: boolean }[] = [];
  page.on('request', (r) => requests.push({ url: r.url(), type: r.resourceType(), dialog: r.frame() !== page.mainFrame() }));
  await client.load();
  const frame = await client.openLoaded();
  await frame.getByRole('textbox', { name: 'Prompt' }).fill('Arregla el menú');
  await frame.getByRole('combobox', { name: 'Carpeta' }).click();
  await frame.getByRole('option', { name: /^shop/ }).click();
  await frame.getByRole('checkbox', { name: 'En un worktree nuevo' }).check();
  await frame.getByRole('textbox', { name: 'Worktree (y rama)' }).fill('feature/menu');
  await frame.getByRole('button', { name: 'A la cola' }).click();
  await expect(page.getByRole('status')).toContainText('En la cola');

  // A `data:` URL is in the page itself. No script or stylesheet of its own: a site's
  // `upgrade-insecure-requests` would ask for them over https from a hub that has none.
  const own = requests.filter((r) => r.dialog && !r.url.startsWith('data:'));
  expect(own.filter((r) => r.type !== 'font').map((r) => r.url)).toEqual([`${client.hub}/launch-dialog.html`]);
  for (const r of own.filter((r) => r.type === 'font')) expect(r.url.startsWith(`${client.hub}/fonts/`), r.url).toBe(true);
  // Its machines, branches and task are asked for by the client's page.
  expect(client.asked.map((a) => a.path)).toEqual(['/twb/context', '/twb/branches', '/twb/add']);
});

test('with a dictation, asks its hub for nothing more until the owner dictates, and then for its worklet and its socket alone', async ({ client, page, servers }) => {
  // The dictation's socket is a real one here, so the page's own policy is what lets it through.
  await microphone(page);
  await client.load(undefined, { targets: { ...TARGETS, dictation: DICTATION } });
  const frame = await client.openLoaded();
  await expect(frame.getByRole('button', { name: 'Dictar' })).toBeVisible();
  const files = () => servers.hub.asked.filter((path) => !path.startsWith('/fonts/'));
  expect(files()).toEqual(['/launch-dialog.html']);
  expect(servers.hub.upgrades).toEqual([]);

  await frame.getByRole('button', { name: 'Dictar' }).click();

  await expect(frame.getByRole('button', { name: 'Parar el dictado' })).toBeVisible();
  expect(servers.hub.upgrades.map(({ path, protocols, origin }) => ({ path, protocols, origin }))).toEqual([{ path: '/ws/ext/dictate', protocols: ['twb-dictate', DICTATION.permit], origin: servers.hub.origin }]);
  servers.hub.upgrades[0]!.say({ t: 'phrase', text: 'desde el hub' });
  await expect(frame.getByRole('textbox', { name: 'Prompt' })).toHaveValue('desde el hub');
  expect(files()).toEqual(['/launch-dialog.html', '/dictation-worklet.js']);
});
