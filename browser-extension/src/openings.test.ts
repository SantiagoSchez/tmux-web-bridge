import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOpenings } from './openings';

const ID = 'abcdefghijklmnopabcdefghijklmnop';
/** chrome.storage.session, kept in memory: what is stored comes back as JSON, as from Chrome. */
function area() {
  const data = new Map<string, string>();
  return {
    get: async (key: string): Promise<Record<string, unknown>> => (data.has(key) ? { [key]: JSON.parse(data.get(key)!) } : {}),
    set: async (items: Record<string, unknown>): Promise<void> => {
      for (const [key, value] of Object.entries(items)) data.set(key, JSON.stringify(value));
    },
    remove: async (key: string): Promise<void> => void data.delete(key),
  };
}
const shell = (key: string) => ({ id: ID, url: `chrome-extension://${ID}/shell.html?key=${key}` });
const card = { kind: 'trello' as const, cardId: '6abb70733ab5a46e5b4f1f65' };
const issue = { kind: 'github' as const, repo: 'acme/shop', number: 42 };
const REFUSED = /ya no es válido/;

test("each opening has a random key of its own, and the extension's page gets back its card or issue by it", async () => {
  const openings = createOpenings(area(), ID);
  const first = await openings.open(card);
  const second = await openings.open(issue);
  assert.notEqual(first, second);
  assert.match(first, /^[0-9a-f-]{36}$/);
  assert.deepEqual(await openings.admit(first, shell(first)), { source: card });
  assert.deepEqual(await openings.admit(second, shell(second)), { source: issue });
});

test('the item read for an opening stays with it, also for a worker that started again', async () => {
  const storage = area();
  const key = await createOpenings(storage, ID).open(card);
  const item = { origin: { kind: 'trello' }, place: 'trello:b1', title: 'Arreglar el login', prompt: 'Haz la tarjeta', worktree: 'feature/142' } as never;
  await createOpenings(storage, ID).keep(key, { source: card, item });
  assert.deepEqual(await createOpenings(storage, ID).admit(key, shell(key)), { source: card, item });
});

test('a key the worker does not know is refused: invented, missing or already closed', async () => {
  const openings = createOpenings(area(), ID);
  const key = await openings.open(card);
  await assert.rejects(openings.admit('11111111-2222-3333-4444-555555555555', shell(key)), REFUSED);
  await assert.rejects(openings.admit(undefined, shell('')), REFUSED);
  await assert.rejects(openings.admit('__proto__', shell(key)), REFUSED);
  await openings.drop(key);
  await assert.rejects(openings.admit(key, shell(key)), REFUSED);
});

test("only the extension's dialog page is answered: not the site's content script, another page of the extension or another extension", async () => {
  const openings = createOpenings(area(), ID);
  const key = await openings.open(card);
  for (const sender of [
    { id: ID, url: 'https://trello.com/b/nC8QJJoZ/board' },
    { id: ID, url: `chrome-extension://${ID}/options.html` },
    { id: ID, url: `chrome-extension://${ID}/shell.html.evil` },
    { id: 'ponmlkjihgfedcbaponmlkjihgfedcba', url: `chrome-extension://ponmlkjihgfedcbaponmlkjihgfedcba/shell.html?key=${key}` },
    { id: ID },
    {},
  ]) {
    await assert.rejects(openings.admit(key, sender), REFUSED, JSON.stringify(sender));
  }
});
