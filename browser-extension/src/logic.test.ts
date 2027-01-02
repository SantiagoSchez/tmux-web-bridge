import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addedNotices, commentText, dialogAnswer, dialogCard, dialogContext, findDoingList, githubItem, hubFailure, issueFromHref, isIssueList, mayAddButton, normalizeHubUrl, pingReport, rememberedFor, renderTemplate, siteTheme, spaceName, storedAfter, trelloItem, updateNotice } from './logic';
import { launchMemory } from '../../shared/launch-dialog';
import type { BoardTask, CardInfo, ExtHostTargets, ExtTargets, GitHubIssue, TaskAddResult } from './types';

const card: CardInfo = {
  id: '6abb70733ab5a46e5b4f1f65',
  name: 'Arreglar el login',
  url: 'https://trello.com/c/aB3xYz9q',
  shortLink: 'aB3xYz9q',
  idShort: 142,
  idList: 'l1',
  board: { id: 'b1', name: 'Producto' },
  labels: [],
};

test('the template gets the card variables and keeps anything else', () => {
  assert.equal(renderTemplate('Haz la tarjeta {url}', card), 'Haz la tarjeta https://trello.com/c/aB3xYz9q');
  assert.equal(renderTemplate('{name} ({shortLink}) en {board}: {otra}', card), 'Arreglar el login (aB3xYz9q) en Producto: {otra}');
});

test('the template does not expand $-patterns of the card name', () => {
  assert.equal(renderTemplate('{name}', { ...card, name: "precio $& y $'" }), "precio $& y $'");
});

test('the Doing list is found despite the emoji', () => {
  const lists = [
    { id: '1', name: '🗄 Backlog' },
    { id: '2', name: '📋 Queued' },
    { id: '3', name: '🛠 ToDo' },
    { id: '4', name: '⚙ Doing' },
    { id: '5', name: 'Done 🎉' },
  ];
  assert.equal(findDoingList(lists)?.id, '4');
});

test('the list called just Doing wins, archived ones are skipped, others with the word count', () => {
  assert.equal(findDoingList([{ id: 'a', name: 'Doing (QA)' }, { id: 'b', name: 'DOING' }])?.id, 'b');
  assert.equal(findDoingList([{ id: 'a', name: 'Doing', closed: true }, { id: 'b', name: 'Doing - sprint 3' }])?.id, 'b');
  assert.equal(findDoingList([{ id: 'a', name: 'Undoing' }, { id: 'b', name: 'Done' }]), undefined);
});

const host: ExtHostTargets = {
  id: 'mac',
  name: 'Mac',
  status: 'ok',
  spaces: [
    { id: '$2', name: 'twb', windows: 3 },
    { id: '$1', name: 'blog', windows: 1 },
  ],
  folders: [
    { name: 'Proyectos', path: '~/Proyectos', subfolders: true, missing: false, children: ['api.v2', 'twb'] },
    { name: 'dotfiles', path: '~/dotfiles', missing: false, children: [] },
    { name: 'externo', path: '/Volumes/x', missing: true, children: [] },
    { name: 'Vacía', path: '~/vacia', subfolders: true, missing: false, children: [] },
  ],
};

test('a space takes the folder\'s name without the characters tmux refuses', () => {
  assert.equal(spaceName('a.b:c'), 'a-b-c');
});

test('the comment on the card', () => {
  assert.equal(
    commentText({ hostName: 'Mac', space: 'twb', windowName: 'Arreglar el login' }),
    '🤖 Lanzada en Mac › twb · agente «Arreglar el login»',
  );
});

test('the panel address is kept without a trailing slash', () => {
  assert.equal(normalizeHubUrl(' https://twb.example.com/ '), 'https://twb.example.com');
  assert.equal(normalizeHubUrl('https://example.com/twb/'), 'https://example.com/twb');
  assert.throws(() => normalizeHubUrl('ftp://x'));
  assert.throws(() => normalizeHubUrl('twb.example.com'));
});

const issue: GitHubIssue = {
  repo: 'acme/shop',
  number: 42,
  title: 'Arreglar el login en móvil',
  url: 'https://github.com/acme/shop/issues/42',
  labels: [{ name: 'bug' }],
  state: 'open',
};

test('a card is a task of its board, with its prompt and worktree', () => {
  assert.deepEqual(trelloItem(card, 'Haz la tarjeta {url}'), {
    origin: { kind: 'trello', card: '6abb70733ab5a46e5b4f1f65', shortLink: 'aB3xYz9q', idShort: 142, board: { id: 'b1', name: 'Producto' }, title: 'Arreglar el login', url: 'https://trello.com/c/aB3xYz9q' },
    place: 'trello:b1',
    title: 'Arreglar el login',
    prompt: 'Haz la tarjeta https://trello.com/c/aB3xYz9q',
    worktree: 'feature/142-arreglar-el-login',
  });
});

test('an issue is a task of its repository, so two issues of one repository share the remembered choice', () => {
  assert.deepEqual(githubItem(issue, 'Haz el issue {url} ({repo}#{number})'), {
    origin: { kind: 'github', repo: 'acme/shop', number: 42, title: 'Arreglar el login en móvil', url: 'https://github.com/acme/shop/issues/42' },
    place: 'github:acme/shop',
    title: 'Arreglar el login en móvil',
    prompt: 'Haz el issue https://github.com/acme/shop/issues/42 (acme/shop#42)',
    worktree: 'bugfix/42-arreglar-el-login-en-movil',
  });
  assert.equal(githubItem({ ...issue, number: 7, labels: [] }, '{url}').place, 'github:acme/shop');
  assert.notEqual(githubItem({ ...issue, repo: 'acme/web' }, '{url}').place, 'github:acme/shop');
});

test("a link of github.com to an issue is that issue; one to a pull request, another site or an issue's sub-page is not", () => {
  assert.deepEqual(issueFromHref('/acme/shop/issues/7'), { repo: 'acme/shop', number: 7 });
  assert.deepEqual(issueFromHref('https://github.com/acme/shop/issues/7#issuecomment-1?x'), { repo: 'acme/shop', number: 7 });
  assert.equal(issueFromHref('/acme/shop/pull/7'), null);
  assert.equal(issueFromHref('https://example.com/acme/shop/issues/7'), null);
  assert.equal(issueFromHref('/acme/shop/issues/7/linked_closing_reference'), null);
  assert.equal(issueFromHref('javascript:alert(1)'), null);
});

test("only a repository's issue list gets a button on each row", () => {
  assert.equal(isIssueList('/acme/shop/issues'), true);
  assert.equal(isIssueList('/acme/shop/issues/'), true);
  assert.equal(isIssueList('/acme/shop/issues/42'), false);
  assert.equal(isIssueList('/acme/shop/pulls'), false);
  assert.equal(isIssueList('/acme/shop'), false);
});

const task: BoardTask = {
  id: 't1',
  origin: { kind: 'github', repo: 'acme/shop', number: 42, title: 'Arreglar el login en móvil', url: 'https://github.com/acme/shop/issues/42' },
  host: 'linux-box',
  target: { folder: '~/shop' },
  prompt: 'Haz el issue',
  skipPermissions: false,
  agent: 'claude',
  column: 'inbox',
  addedAt: 0,
  warnings: [],
};

test('a button waits to go into an app of GitHub until the app says it is loaded', () => {
  assert.equal(mayAddButton(false, 0), false);
  assert.equal(mayAddButton(false, 4999), false);
  assert.equal(mayAddButton(true, 0), true);
});

test('an app that never says it is loaded gets the button after five seconds', () => {
  assert.equal(mayAddButton(false, 5000), true);
});

test('a queued task says its place in the queue of its machine', () => {
  assert.deepEqual(addedNotices({ task, place: 3 }, 'linux-box'), [{ text: 'En la cola de linux-box: puesto 3', kind: 'ok' }]);
});

test('a task launched at once says its machine, space and agent, what its issue went through, and its warnings', () => {
  const launched: TaskAddResult = {
    task: { ...task, column: 'doing', window: { session: '$1', space: 'shop', window: '@4', windowName: 'Arreglar el login en móvil', pane: '%9', serverPid: 100 }, warnings: ['GitHub no ha dejado el comentario'] },
    followed: 'issue asignado',
  };
  assert.deepEqual(addedNotices(launched, 'linux-box'), [
    { text: 'Lanzada en linux-box › shop · agente «Arreglar el login en móvil» · issue asignado', kind: 'ok' },
    { text: 'GitHub no ha dejado el comentario', kind: 'warn' },
  ]);
});

test('a task that could not launch says why, and that it waits for the owner on the board', () => {
  assert.deepEqual(addedNotices({ task: { ...task, error: 'linux-box no está conectada' } }, 'linux-box'), [{ text: 'No se ha podido lanzar: linux-box no está conectada. Te espera en el tablero.', kind: 'error' }]);
});


test("the hub's refusal of a second task on the same issue is shown with its own words", () => {
  assert.deepEqual(hubFailure(409, JSON.stringify({ error: 'El issue ya tiene una tarea en cola' })), { message: 'El issue ya tiene una tarea en cola', setup: false });
});

test("a 404 says the hub's own words: a card Trello no longer finds is no older hub", () => {
  assert.deepEqual(hubFailure(404, JSON.stringify({ error: 'Trello no lo encuentra' })), { message: 'Trello no lo encuentra', setup: false });
});

const READ_ONLY_BODY = JSON.stringify({ error: 'Este token es de solo lectura', code: 'read-only' });

test('a 401 sends the owner to make another token in «Ajustes › Tokens de acceso»', () => {
  assert.deepEqual(hubFailure(401, ''), {
    message: 'twb no acepta el token: genera otro en Ajustes › Tokens de acceso y pégalo en las opciones.',
    setup: true,
  });
});

test('a 403 read-only is a read-only token that is fixed in the options, not the hub own words and not an older hub', () => {
  const failure = hubFailure(403, READ_ONLY_BODY);
  assert.equal(failure.setup, true);
  assert.match(failure.message, /solo lectura/);
  assert.match(failure.message, /Ajustes › Tokens de acceso/);
});

test('a 403 without the read-only code is not taken for a read-only token', () => {
  assert.deepEqual(hubFailure(403, JSON.stringify({ error: 'Origen no permitido' })), { message: 'Origen no permitido', setup: false });
  assert.deepEqual(hubFailure(403, 'Forbidden'), { message: 'twb: Forbidden', setup: false });
});

test('the options page says a read-only token is connected but cannot add tasks', () => {
  const [ok, text] = pingReport({ ok: true, access: 'read' });
  assert.equal(ok, false);
  assert.match(text, /conectado/);
  assert.match(text, /solo lectura/);
  assert.match(text, /no puede añadir tareas/);
  assert.match(text, /Ajustes › Tokens de acceso/);
});

test('the options page says connected, with no warning, for a read-write token or a hub that does not say', () => {
  assert.deepEqual(pingReport({ ok: true, access: 'write' }), [true, 'twb: conectado.']);
  assert.deepEqual(pingReport({ ok: true }), [true, 'twb: conectado.']);
  assert.deepEqual(pingReport(null), [true, 'twb: conectado.']);
  assert.deepEqual(pingReport({ ok: true, access: 'otra' }), [true, 'twb: conectado.']);
});

test("a hub's answer that is not JSON still says something", () => {
  assert.deepEqual(hubFailure(502, 'Bad Gateway'), { message: 'twb: Bad Gateway', setup: false });
  assert.deepEqual(hubFailure(500, ''), { message: 'twb: HTTP 500', setup: false });
});

// ---------------------------------------------------------------- the client of the hub's dialog

test('the dialog is dark when the site shows itself dark, and light otherwise, whatever the system says', () => {
  assert.equal(siteTheme('dark', false), 'dark');
  assert.equal(siteTheme('light', true), 'light');
  assert.equal(siteTheme(null, true), 'light', 'a site that says nothing shows itself light');
});

test("a site that follows the system's theme gives the dialog the system's", () => {
  assert.equal(siteTheme('auto', true), 'dark');
  assert.equal(siteTheme('auto', false), 'light');
});

/** What the current release stores, with a board of an older one beside it. */
const STORED = {
  places: {
    'trello:b1': { host: 'linux-box', folder: 'folder:/home/dev/shop', name: 'shop', base: 'develop' },
    'trello:old': { host: 'mac', destination: 'folder:/Users/dev/blog', space: 'blog' },
  },
  agents: { 'linux-box\tfolder:/home/dev/shop': 'agy' },
  skipPermissions: true,
  worktree: false,
};

test("the dialog is handed what the extension had stored for the card's board, and reads it", () => {
  assert.deepEqual(launchMemory(rememberedFor(STORED, 'trello:b1')), {
    place: { host: 'linux-box', folder: 'folder:/home/dev/shop', name: 'shop', base: 'develop' },
    agents: { 'linux-box\tfolder:/home/dev/shop': 'agy' },
    worktree: false,
    skipPermissions: true,
  });
  assert.deepEqual(launchMemory(rememberedFor(STORED, 'trello:old')).place, { host: 'mac', folder: 'folder:/Users/dev/blog' });
  assert.equal(launchMemory(rememberedFor(STORED, 'github:acme/shop')).place, undefined);
});

test('a memory from before the agents, or none at all, is handed as nothing remembered', () => {
  const before = { places: { 'trello:b1': { host: 'mac', folder: 'folder:/srv/shop' } }, skipPermissions: false };
  assert.deepEqual(rememberedFor(before, 'trello:b1'), { place: { host: 'mac', folder: 'folder:/srv/shop' }, agents: {}, worktree: false, skipPermissions: false });
  assert.deepEqual(rememberedFor({}, 'trello:b1'), { agents: {}, worktree: false, skipPermissions: false });
  assert.deepEqual(rememberedFor({ places: null, agents: 'x', worktree: 'yes' } as never, 'trello:b1'), { agents: {}, worktree: false, skipPermissions: false });
});

test('an agent this extension does not know yet is kept and handed back to the dialog', () => {
  const stored = storedAfter({}, 'trello:b1', JSON.parse(JSON.stringify({ agents: { 'mac\tfolder:/srv/shop': 'another' }, worktree: true, skipPermissions: false })));
  assert.deepEqual(rememberedFor(stored, 'trello:b1'), { agents: { 'mac\tfolder:/srv/shop': 'another' }, worktree: true, skipPermissions: false });
});

test("after a task, the board's place is the new one, the other boards and agents stay as they were, and the boxes are the last", () => {
  const remember = {
    place: { host: 'mac', folder: 'folder:/Users/dev/shop', name: 'shop' },
    agents: { 'mac\tfolder:/Users/dev/shop': 'claude' as const },
    worktree: true,
    skipPermissions: false,
  };
  const stored = storedAfter(STORED, 'trello:b1', remember);
  assert.deepEqual(stored, {
    places: { 'trello:b1': remember.place, 'trello:old': STORED.places['trello:old'] },
    agents: { 'linux-box\tfolder:/home/dev/shop': 'agy', 'mac\tfolder:/Users/dev/shop': 'claude' },
    worktree: true,
    skipPermissions: false,
  });
  assert.equal(STORED.places['trello:b1'].host, 'linux-box', 'what was stored is not written over in place');
});

test('a task handed back with no place leaves the stored places as they were', () => {
  const stored = storedAfter(STORED, 'trello:b1', { agents: {}, worktree: false, skipPermissions: true });
  assert.deepEqual(stored.places, STORED.places);
});

test("the dialog's context carries the targets as answered, their dictation included, the card's title, prompt and worktree, and what was remembered", () => {
  const targets: ExtTargets = { hosts: [host], agents: ['claude'], dictation: { permit: 'a-permit', button: 'toggle', shortcut: 'ctrl+alt+KeyD' } };
  const item = trelloItem(card, 'Haz la tarjeta {url}');
  assert.deepEqual(dialogContext(item, targets, STORED), {
    targets,
    item: { subtitle: 'Arreglar el login', prompt: 'Haz la tarjeta https://trello.com/c/aB3xYz9q', worktree: 'feature/142-arreglar-el-login' },
    remembered: rememberedFor(STORED, 'trello:b1'),
  });
});

test('with no address or no permission, the card says it and offers the options', () => {
  assert.deepEqual(dialogCard({ kind: 'setup', message: 'Falta la dirección o el token de twb en las opciones.' }), {
    text: 'Falta la dirección o el token de twb en las opciones.',
    options: true,
  });
});

test('a hub that does not answer, or whose dialog never says it is ready, is said to be out of reach', () => {
  const unreachable = { text: 'No se ha podido conectar con twb' };
  assert.deepEqual(dialogCard({ kind: 'page', status: null }), unreachable);
  assert.deepEqual(dialogCard({ kind: 'silent' }), unreachable);
  assert.deepEqual(dialogCard({ kind: 'page', status: 502 }), unreachable, 'a proxy in front of a hub that is down');
});

test('a hub with no dialog page is an older one, to be updated; a hub with it opens the dialog', () => {
  assert.deepEqual(dialogCard({ kind: 'page', status: 404 }), { text: 'Actualiza twb para usar esta versión de la extensión' });
  assert.equal(dialogCard({ kind: 'page', status: 200 }), null);
});

test('a hub that does not admit the browser says to check the address, and offers the options', () => {
  const refused = { text: 'twb no ha admitido este navegador. Comprueba en las opciones que la dirección es la misma con la que abres el panel.', options: true };
  assert.deepEqual(dialogCard({ kind: 'page', status: 401 }), refused);
  assert.deepEqual(dialogCard({ kind: 'page', status: 403 }), refused);
});

test('what the hub refuses is answered to the dialog, with «Abrir opciones» when the options fix it', () => {
  assert.deepEqual(dialogAnswer(3, { ok: false, error: 'El issue ya tiene una tarea en cola' }), {
    twb: 'launch-dialog', type: 'answer', id: 3, ok: false, error: 'El issue ya tiene una tarea en cola',
  });
  assert.deepEqual(dialogAnswer(4, { ok: false, error: 'twb no acepta el token', setup: true }), {
    twb: 'launch-dialog', type: 'answer', id: 4, ok: false, error: 'twb no acepta el token', action: { id: 'openOptions', label: 'Abrir opciones' },
  });
  assert.deepEqual(dialogAnswer(5, { ok: true, data: { place: 1 } }), { twb: 'launch-dialog', type: 'answer', id: 5, ok: true, data: { place: 1 } });
});

test('a newer version of the extension is named in the dialog, with «Recargar»', () => {
  assert.deepEqual(updateNotice('1.60.0'), {
    text: 'Versión 1.60.0 de la extensión lista: recárgala en chrome://extensions.',
    action: { id: 'reload', label: 'Recargar' },
  });
  assert.equal(updateNotice(null), undefined);
});
