import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { findDoneList } from '../../shared/trello.js';
import { TrelloNotFoundError, TrelloService, TrelloSetupError } from './trello.js';

const KEY = '0123456789abcdef0123456789abcdef';
const TOKEN = 'ATTA0123456789abcdef0123456789abcdef0123456789';
const CARD = '6af591872c4200f242148384';
const BOARD = '5f0c1a2b3c4d5e6f70819203';

/** A Trello API that knows one card (in `inList`, Backlog by default) on a board with Backlog, ⚙ Doing and ✅ Done; it notes every call. */
function fakeTrello(calls: string[], opts: { doing?: boolean; done?: boolean; inList?: string; failComment?: boolean; failMove?: boolean } = {}): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    calls.push(`${method} ${url.pathname}${method === 'GET' ? '' : url.search}`);
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
    const auth = String((init?.headers as Record<string, string>)?.Authorization ?? '');
    if (!auth.includes(`oauth_consumer_key="${KEY}"`)) return json('invalid key', 401);
    if (url.pathname === '/1/members/me') return json({ username: 'santi', fullName: 'Santi' });
    // A card whole, as Trello gives it with its comments (newest first), attachments and checklists.
    if (url.pathname === `/1/cards/${CARD}` && method === 'GET' && url.searchParams.get('actions') === 'commentCard') {
      calls.push(`DETAIL ${url.search}`);
      return json({
        id: CARD,
        desc: '# Pasos\n\nUna descripción **larga**.',
        actions: [
          { id: 'a2', date: '2026-12-05T10:00:00.000Z', data: { text: 'Ya está' }, memberCreator: { id: 'm2', fullName: '', username: 'luis' } },
          { id: 'a1', date: '2026-12-04T10:00:00.000Z', data: { text: 'Empiezo' }, memberCreator: { id: 'm1', fullName: 'Ana Pérez', username: 'ana' } },
        ],
        attachments: [{ id: 't1', name: 'captura.png', url: 'https://trello.com/1/cards/x/attachments/t1/download/captura.png', date: '2026-12-03T10:00:00.000Z' }],
        checklists: [
          { id: 'k2', name: 'Después', pos: 2, checkItems: [] },
          {
            id: 'k1',
            name: 'Pasos',
            pos: 1,
            checkItems: [
              { id: 'i3', name: 'Tercero', state: 'incomplete', pos: 3 },
              { id: 'i1', name: 'Primero', state: 'complete', pos: 1 },
              { id: 'i2', name: 'Segundo', state: 'incomplete', pos: 2 },
            ],
          },
        ],
      });
    }
    if (url.pathname === `/1/cards/${CARD}` && method === 'GET') {
      const fields = url.searchParams.get('fields')?.split(',') ?? [];
      const labels = [{ id: 'l1', name: 'Bug', color: 'red' }, { id: 'l2', name: '', color: null }];
      return json({ id: CARD, name: 'Login', shortUrl: 'https://trello.com/c/abc', shortLink: 'abc', idShort: 3, idList: opts.inList ?? 'backlog', board: { id: 'b1', name: 'Tablero' }, ...(fields.includes('labels') ? { labels } : {}) });
    }
    if (url.pathname === '/1/boards/b1/lists') {
      return json([
        { id: 'backlog', name: '🗄 Backlog', closed: false },
        ...(opts.doing === false ? [] : [{ id: 'doing', name: '⚙ Doing', closed: false }]),
        ...(opts.done === false ? [] : [{ id: 'done', name: '✅ Done', closed: false }]),
      ]);
    }
    if (url.pathname === '/1/members/me/boards') {
      return json([
        { id: 'old', name: 'Antiguo', dateLastActivity: '2026-10-01T10:00:00.000Z' },
        { id: BOARD, name: 'Producto', dateLastActivity: '2026-12-05T10:00:00.000Z' },
      ]);
    }
    if (url.pathname === `/1/boards/${BOARD}/lists` && url.searchParams.get('cards') === 'open') {
      const card = { id: CARD, name: 'Login', idShort: 3, shortUrl: 'https://trello.com/c/abc', labels: [{ id: 'l1', name: 'Bug', color: 'red' }], desc: 'Falla en el móvil', dateLastActivity: '2026-12-04T09:00:00.000Z', idMembers: ['m1', 'm9'] };
      return json([{ id: 'backlog', name: '🗄 Backlog', cards: [card] }]);
    }
    if (url.pathname === `/1/boards/${BOARD}/members`) return json([{ id: 'm1', fullName: 'Ana Pérez', username: 'ana' }]);
    // Card number 470 of board 0mGPkF10, looked up by its short number like the real API does.
    if (url.pathname === '/1/boards/0mGPkF10/cards/470' && method === 'GET') return json({ id: CARD, shortUrl: 'https://trello.com/c/K9xY2abc' });
    if (url.pathname === '/1/boards/0mGPkF10' && method === 'GET' && url.searchParams.get('fields') === 'name') return json({ id: BOARD, name: 'Web' });
    // Answers that are not a Trello page: the panel would put them in a tab of its own origin.
    if (url.pathname === '/1/boards/0mGPkF10/cards/471' && method === 'GET') return json({ id: CARD, shortUrl: 'javascript:alert(1)' });
    if (url.pathname === '/1/boards/0mGPkF10/cards/472' && method === 'GET') return json({ id: CARD, shortUrl: 'https://trello.com.example.org/c/x' });
    if (url.pathname === `/1/cards/${CARD}` && method === 'PUT') return opts.failMove ? json('nope', 500) : json({});
    if (url.pathname === `/1/cards/${CARD}/actions/comments`) return opts.failComment ? json('nope', 500) : json({});
    return json('not found', 404);
  }) as typeof fetch;
}

function withDir(fn: (dir: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-trello-'));
    try {
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

test(
  'the account is kept (0600) only once Trello takes it, and survives a restart',
  withDir(async (dir) => {
    const calls: string[] = [];
    const t = new TrelloService(dir, fakeTrello(calls));
    assert.deepEqual(await t.info(), { configured: false });
    await assert.rejects(t.set('corta', TOKEN), /32 caracteres/);
    await assert.rejects(t.set('f'.repeat(32), TOKEN), TrelloSetupError);
    assert.deepEqual(await t.set(KEY, TOKEN), { configured: true, member: 'Santi (@santi)' });
    assert.equal(statSync(join(dir, 'trello.json')).mode & 0o777, 0o600);
    const again = new TrelloService(dir, fakeTrello(calls));
    assert.equal(again.configured, true);
    assert.deepEqual(again.forget(), { configured: false });
    assert.equal(new TrelloService(dir, fakeTrello(calls)).configured, false);
  }),
);

test(
  'a card comes with its labels, to name its worktree',
  withDir(async (dir) => {
    const t = new TrelloService(dir, fakeTrello([]));
    await t.set(KEY, TOKEN);
    assert.deepEqual((await t.card(CARD)).labels, [{ name: 'Bug', color: 'red' }, { name: '', color: null }]);
  }),
);

test(
  'after a launch the card goes to the end of Doing, with a comment saying where it runs',
  withDir(async (dir) => {
    const calls: string[] = [];
    const t = new TrelloService(dir, fakeTrello(calls));
    await t.set(KEY, TOKEN);
    calls.length = 0;
    const out = await t.afterLaunch(await t.readCard(CARD), { hostName: 'Mac', space: 'twb', windowName: '3-login' });
    assert.deepEqual(out, { movedTo: '⚙ Doing', commented: true, warnings: [] });
    assert.ok(calls.includes(`PUT /1/cards/${CARD}?idList=doing&pos=bottom`));
    assert.ok(calls.some((c) => c.startsWith(`POST /1/cards/${CARD}/actions/comments?text=`) && decodeURIComponent(c.replace(/\+/g, ' ')).includes('Mac › twb · ventana «3-login»')));
  }),
);

test(
  'what fails after a launch is a warning: no Doing list, or a comment Trello refuses',
  withDir(async (dir) => {
    const t = new TrelloService(dir, fakeTrello([], { doing: false, failComment: true }));
    await t.set(KEY, TOKEN);
    const out = await t.afterLaunch(await t.readCard(CARD), { hostName: 'Mac', space: 'twb', windowName: 'x' });
    assert.equal(out.movedTo, undefined);
    assert.equal(out.commented, false);
    assert.equal(out.warnings.length, 2);
    const none = new TrelloService(join(dir, 'otro'), fakeTrello([]));
    await assert.rejects(none.boards(), TrelloSetupError);
  }),
);

test(
  'a card Trello cannot give is an error the launch carries on with, and after it nothing is moved or commented',
  withDir(async (dir) => {
    const calls: string[] = [];
    const t = new TrelloService(dir, fakeTrello(calls));
    await t.set(KEY, TOKEN);
    const read = await t.readCard('0123456789abcdef01234567');
    assert.equal(read.card, undefined);
    assert.ok(read.error);
    assert.equal((await t.readCard('no-es-un-id')).card, undefined);
    calls.length = 0;
    const out = await t.afterLaunch(read, { hostName: 'Mac', space: 'twb', windowName: 'x' });
    assert.equal(out.commented, false);
    assert.equal(out.movedTo, undefined);
    assert.equal(out.warnings.length, 1);
    assert.match(out.warnings[0], /^No se pudo leer la tarjeta: /);
    assert.deepEqual(calls, []);
  }),
);

test(
  'a card is found by its board and short number, for a Trello #N link',
  withDir(async (dir) => {
    const t = new TrelloService(dir, fakeTrello([]));
    await t.set(KEY, TOKEN);
    assert.equal(await t.cardUrl('0mGPkF10', '470'), 'https://trello.com/c/K9xY2abc');
    await assert.rejects(t.cardUrl('0mGPkF10', '9999'), (err: Error) => err instanceof TrelloNotFoundError && /No encuentro la tarjeta 9999/.test(err.message));
  }),
);

test(
  "a card found by its number comes with its board's name",
  withDir(async (dir) => {
    const t = new TrelloService(dir, fakeTrello([]));
    await t.set(KEY, TOKEN);
    assert.deepEqual(await t.cardByNumber('0mGPkF10', '470'), { url: 'https://trello.com/c/K9xY2abc', board: 'Web' });
    await assert.rejects(t.cardByNumber('0mGPkF10', '9999'), TrelloNotFoundError);
    await assert.rejects(t.cardByNumber('0mGPkF10', '471'), /no es de Trello/);
  }),
);

test(
  'a card address that is not a Trello page is refused',
  withDir(async (dir) => {
    const t = new TrelloService(dir, fakeTrello([]));
    await t.set(KEY, TOKEN);
    for (const n of ['471', '472']) await assert.rejects(t.cardUrl('0mGPkF10', n), /no es de Trello/, n);
  }),
);

test(
  'a board or a number that cannot be one is refused before asking Trello',
  withDir(async (dir) => {
    const calls: string[] = [];
    const t = new TrelloService(dir, fakeTrello(calls));
    await t.set(KEY, TOKEN);
    calls.length = 0;
    for (const [board, n] of [['../members/me', '1'], ['0mGPkF10', '1/../../x'], ['0mGPkF10', ''], ['0mGPkF10', '12345678'], ['', '1']])
      await assert.rejects(t.cardUrl(board, n), /No se reconoce/, `${board} ${n}`);
    assert.deepEqual(calls, []);
  }),
);

test(
  'without an account the lookup says to fix it in Ajustes › Trello',
  withDir(async (dir) => {
    await assert.rejects(new TrelloService(dir, fakeTrello([])).cardUrl('0mGPkF10', '470'), TrelloSetupError);
  }),
);

test(
  'the boards come most recently active first, with when',
  withDir(async (dir) => {
    const t = new TrelloService(dir, fakeTrello([]));
    await t.set(KEY, TOKEN);
    assert.deepEqual(await t.boards(), [
      { id: BOARD, name: 'Producto', updatedAt: '2026-12-05T10:00:00.000Z' },
      { id: 'old', name: 'Antiguo', updatedAt: '2026-10-01T10:00:00.000Z' },
    ]);
  }),
);

test(
  "a board's cards come with their description, last update and members' names",
  withDir(async (dir) => {
    const t = new TrelloService(dir, fakeTrello([]));
    await t.set(KEY, TOKEN);
    const [list] = await t.lists(BOARD);
    assert.deepEqual(list.cards[0], {
      id: CARD,
      name: 'Login',
      idShort: 3,
      url: 'https://trello.com/c/abc',
      labels: [{ name: 'Bug', color: 'red' }],
      desc: 'Falla en el móvil',
      updatedAt: '2026-12-04T09:00:00.000Z',
      members: ['Ana Pérez'],
    });
  }),
);

test('the Done list is one called just that, emoji aside, or else the first with "done" in its name', () => {
  const l = (name: string, closed = false) => ({ name, closed });
  assert.equal(findDoneList([l('⚙ Doing'), l('✅ Done')])?.name, '✅ Done');
  assert.equal(findDoneList([l('Done this sprint'), l('Done')])?.name, 'Done');
  assert.equal(findDoneList([l('Done this sprint')])?.name, 'Done this sprint');
  assert.equal(findDoneList([l('Done', true), l('Backlog')]), undefined);
  assert.equal(findDoneList([l('Undone ideas')]), undefined);
});

test(
  "a done task's card goes to the end of the board's Done list",
  withDir(async (dir) => {
    const calls: string[] = [];
    const t = new TrelloService(dir, fakeTrello(calls, { inList: 'doing' }));
    await t.set(KEY, TOKEN);
    calls.length = 0;
    assert.deepEqual(await t.afterDone(CARD), []);
    assert.ok(calls.includes(`PUT /1/cards/${CARD}?idList=done&pos=bottom`), calls.join('\n'));
  }),
);

test(
  'a card the work already moved to Done stays where it is, with no warning',
  withDir(async (dir) => {
    const calls: string[] = [];
    const t = new TrelloService(dir, fakeTrello(calls, { inList: 'done' }));
    await t.set(KEY, TOKEN);
    calls.length = 0;
    assert.deepEqual(await t.afterDone(CARD), []);
    assert.ok(!calls.some((c) => c.startsWith('PUT')), calls.join('\n'));
  }),
);

test(
  'a board without a Done list, a move Trello refuses or a card it cannot give is a warning',
  withDir(async (dir) => {
    const t = new TrelloService(dir, fakeTrello([], { done: false }));
    await t.set(KEY, TOKEN);
    assert.deepEqual(await t.afterDone(CARD), ['No hay una lista «Done» en este tablero: la tarjeta se queda donde estaba.']);
    const refusing = new TrelloService(dir, fakeTrello([], { failMove: true }));
    assert.match((await refusing.afterDone(CARD))[0], /^No se pudo mover la tarjeta a Done/);
    assert.match((await refusing.afterDone('0'.repeat(23) + 'f'))[0], /^No se pudo mover la tarjeta a Done/);
  }),
);

test(
  'a card whole comes with its description, comments oldest first, attachments and checklists in order (pins the request)',
  withDir(async (dir) => {
    const calls: string[] = [];
    const t = new TrelloService(dir, fakeTrello(calls));
    await t.set(KEY, TOKEN);
    assert.deepEqual(await t.detail(CARD), {
      body: '# Pasos\n\nUna descripción **larga**.',
      comments: [
        { author: 'Ana Pérez', at: '2026-12-04T10:00:00.000Z', body: 'Empiezo' },
        { author: 'luis', at: '2026-12-05T10:00:00.000Z', body: 'Ya está' },
      ],
      attachments: [{ name: 'captura.png', url: 'https://trello.com/1/cards/x/attachments/t1/download/captura.png', at: '2026-12-03T10:00:00.000Z' }],
      checklists: [
        {
          name: 'Pasos',
          items: [
            { name: 'Primero', done: true },
            { name: 'Segundo', done: false },
            { name: 'Tercero', done: false },
          ],
        },
        { name: 'Después', items: [] },
      ],
    });
    const q = new URLSearchParams(calls.find((c) => c.startsWith('DETAIL '))?.slice(7));
    assert.equal(q.get('actions'), 'commentCard');
    assert.equal(q.get('actions_limit'), '100');
    assert.equal(q.get('attachments'), 'true');
    assert.equal(q.get('checklists'), 'all');
  }),
);

test(
  'a card id that is not one is refused without asking Trello, and a card Trello lacks says so',
  withDir(async (dir) => {
    const calls: string[] = [];
    const t = new TrelloService(dir, fakeTrello(calls));
    await t.set(KEY, TOKEN);
    calls.length = 0;
    await assert.rejects(t.detail('../members/me'), /No se reconoce la tarjeta/);
    assert.deepEqual(calls, []);
    await assert.rejects(t.detail('0'.repeat(24)), (err: Error) => err instanceof TrelloNotFoundError && /Trello no encuentra la tarjeta/.test(err.message));
  }),
);
