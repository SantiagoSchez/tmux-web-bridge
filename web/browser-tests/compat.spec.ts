// The page and its clients update apart. What the clients of each version say and expect, recorded
// (conversations/), is played against the page of today: it sends what such a client reads and
// nothing of what it gets may be required of one. A new version adds its own recording and keeps the older.

import { readFileSync } from 'node:fs';
import type { Frame, Page } from '@playwright/test';
import { microphone, playDictation, type PlayedDictation } from './dictation-hub';
import { expect, test } from './fixtures';

/** A message of the client or of the page, what the owner does between them, or what the hub says to the nth dictation. */
type Step =
  | { client: Record<string, unknown> }
  | { page: Record<string, unknown> }
  | { owner: { press?: string; check?: string; open?: string; fill?: string; choose?: string; text?: string; option?: string } }
  | { hub: { dictation: number; phrase?: string; done?: string } };

const RECORDINGS = ['first', 'second'].map((version, i) => ({
  version,
  conversations: JSON.parse(readFileSync(new URL(`./conversations/v${i + 1}.json`, import.meta.url), 'utf8')) as Record<string, Step[]>,
}));

/**
 * A client's page with the dialog in a frame and nothing else: the recording speaks for it. It is the
 * test client's site with the client's own page taken out, so none of today's code answers. A
 * client that says it has a microphone lets its frame use it.
 */
async function player(page: Page, hub: string, origin: string, speaks: boolean): Promise<Frame> {
  await page.goto(origin);
  await page.evaluate(({ hub, speaks }) => {
    window.received = [];
    addEventListener('message', (ev) => window.received.push(ev.data));
    const frame = document.createElement('iframe');
    if (speaks) frame.allow = 'microphone';
    frame.src = `${hub}/launch-dialog.html`;
    frame.style.cssText = 'width: 100%; height: 700px; border: 0';
    document.body.replaceChildren(frame);
  }, { hub, speaks });
  return (await (await page.waitForSelector('iframe')).contentFrame())!;
}

async function act(frame: Frame, owner: Extract<Step, { owner: unknown }>['owner']) {
  if (owner.press) await frame.getByRole('button', { name: owner.press }).click();
  else if (owner.check) await frame.getByRole('checkbox', { name: owner.check }).check();
  else if (owner.open) await frame.getByRole('combobox', { name: owner.open }).click();
  else if (owner.fill) await frame.getByRole('textbox', { name: owner.fill }).fill(owner.text!);
  else {
    await frame.getByRole('combobox', { name: owner.choose }).click();
    await frame.getByRole('option').filter({ hasText: owner.option }).click();
  }
}

/**
 * Plays a recording: what the client says is sent, what the owner does is done, and each message of
 * the page is waited for, past any a client of then would not know. A request's `id` is the page's.
 */
async function play(page: Page, hub: string, frame: Frame, steps: Step[], said: (message: Record<string, unknown>) => unknown[], sockets: PlayedDictation[]) {
  let read = 0;
  const ids = new Map<unknown, unknown>();
  for (const [at, step] of steps.entries()) {
    if ('owner' in step) await act(frame, step.owner);
    else if ('hub' in step) {
      const { dictation, phrase, done } = step.hub;
      await expect.poll(() => sockets.length, { message: `step ${at}: the dictation's socket` }).toBeGreaterThan(dictation);
      if (phrase === undefined) sockets[dictation]!.done(done!);
      else {
        // Heard once it records.
        await expect(frame.getByRole('button', { name: 'Parar el dictado' })).toBeVisible();
        sockets[dictation]!.phrase(phrase);
      }
    } else if ('client' in step) {
      const message = step.client.type === 'answer' ? { ...step.client, id: ids.get(step.client.id) } : step.client;
      for (const sent of said(message)) {
        await page.evaluate(({ hub, sent }) => document.querySelector('iframe')!.contentWindow!.postMessage(sent, hub), { hub, sent });
      }
    } else {
      const { id, version, type, what } = step.page;
      let got: Record<string, unknown> | undefined;
      await expect
        .poll(
          async () => {
            const received: Record<string, unknown>[] = await page.evaluate(() => window.received as Record<string, unknown>[]);
            const i = received.findIndex((m, i) => i >= read && m.type === type && m.what === what);
            if (i < 0) return false;
            got = received[i];
            read = i + 1;
            return true;
          },
          { message: `step ${at}: the page's ${type} ${what ?? ''}` },
        )
        .toBe(true);
      if (id !== undefined) ids.set(id, got!.id);
      // The id is the page's own, the version the hub's and a notice's words the page's, which a client only shows:
      // what a client reads is the rest, with what a later page adds.
      const { id: _, version: __, ...fields } = step.page;
      if (Array.isArray(fields.notices)) fields.notices = fields.notices.map((notice) => ({ ...notice, text: expect.any(String) }));
      expect(got, `step ${at}`).toMatchObject(fields);
      if (version !== undefined) expect(typeof got!.version).toBe('string');
    }
  }
}

/** The same message with a field nobody knows in each of its objects. */
function later(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(later);
  if (!value || typeof value !== 'object') return value;
  return { ...Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, later(inner)])), 'x-later': { added: true } };
}

/** Messages of a later client, which the page of today does not know. */
const UNKNOWN = [
  { twb: 'launch-dialog', type: 'highlight', field: 'prompt' },
  { twb: 'launch-dialog', type: 'answer', id: 999, ok: true, data: {} },
  { twb: 'another-program', type: 'init', title: 'Otro' },
  'not a message',
  null,
];

for (const { version, conversations } of RECORDINGS) {
  for (const [name, steps] of Object.entries(conversations)) {
    for (const [client, said] of [
      [`a client of the ${version} version`, (m: Record<string, unknown>) => [m]],
      [`a client of the ${version} version with fields and messages the page does not know`, (m: Record<string, unknown>) => [...UNKNOWN, later(m), ...UNKNOWN]],
    ] as const) {
      test(`talks with ${client}: ${name}`, async ({ client: bench, page, servers }) => {
        const errors: string[] = [];
        page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
        page.on('pageerror', (error) => errors.push(error.message));
        const speaks = steps.some((step) => 'client' in step && step.client.microphone === true);
        const sockets = speaks ? await playDictation(page) : [];
        if (speaks) await microphone(page);

        await play(page, bench.hub, await player(page, bench.hub, servers.client.origin, speaks), steps, said, sockets);

        expect(errors).toEqual([]);
      });
    }
  }
}
