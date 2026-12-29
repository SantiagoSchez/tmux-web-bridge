import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addedNotices, agentChoices, agentMemory, agentToShow, commentText, dialogStart, findDoingList, folderChoices, githubItem, hostLoad, hostLoadNote, hubFailure, issueFromHref, isIssueList, launchFolders, machineChoices, normalizeHubUrl, olderHub, pingReport, placeAgent, placeMemory, probesOlderHub, proposedAgent, rememberAgent, rememberPlace, rememberedKey, renderTemplate, spaceName, targetLoads, TEMP_KEY, taskRequest, trelloItem, unplacedAgent } from './logic';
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

test('the load of a machine of the targets, and none from a hub that gives no numbers', () => {
  assert.deepEqual(hostLoad({ ...host, running: 0, limit: 10 }), { running: 0, limit: 10 });
  assert.deepEqual(hostLoad({ ...host, running: 12, limit: 10 }), { running: 12, limit: 10 });
  assert.equal(hostLoad(host), undefined);
  assert.equal(hostLoad({ ...host, running: 3 }), undefined);
  assert.equal(hostLoad(undefined), undefined);
});

test('under the machine field, the chosen one says its count, and at its limit or over it that too', () => {
  assert.deepEqual(hostLoadNote({ ...host, running: 3, limit: 10 }), { text: '3/10 en curso', full: false });
  assert.deepEqual(hostLoadNote({ ...host, running: 4, limit: 4 }), { text: '4/4 en curso · al límite', full: true });
  assert.deepEqual(hostLoadNote({ ...host, running: 12, limit: 10 }), { text: '12/10 en curso · por encima de su límite', full: true });
  assert.deepEqual(hostLoadNote(host), { text: '', full: false });
  assert.deepEqual(hostLoadNote(undefined), { text: '', full: false });
});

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

test('the memory of a place keeps the machine, the folder, its name and the base, and no space', () => {
  const first = rememberPlace(undefined, { host: 'mac', folder: 'folder:~/dotfiles', name: 'dotfiles', worktree: true, base: 'develop' });
  assert.deepEqual(first, { host: 'mac', folder: 'folder:~/dotfiles', name: 'dotfiles', base: 'develop' });
  // A task without a worktree keeps the base for the next one.
  const next = rememberPlace(first, { host: 'linux-box', folder: 'sub:~/Proyectos\ntwb', name: 'twb', worktree: false, base: 'main' });
  assert.deepEqual(next, { host: 'linux-box', folder: 'sub:~/Proyectos\ntwb', name: 'twb', base: 'develop' });
});

test('a temporary folder is remembered beside an empty folder, and proposed again by its key', () => {
  const temp = rememberPlace(undefined, { host: 'linux-box', folder: '', name: 'Carpeta temporal', temp: true, worktree: false });
  assert.deepEqual(temp, { host: 'linux-box', folder: '', name: 'Carpeta temporal', temp: true });
  assert.equal(rememberedKey(temp), TEMP_KEY);
  assert.equal(rememberedKey({ host: 'mac', folder: 'folder:~/dotfiles' }), 'folder:~/dotfiles');
  assert.equal(rememberedKey({ host: 'mac', folder: '' }), '');
  // The base of an earlier worktree task survives a temporary one, and a folder after it drops the temporary mark.
  const withBase = rememberPlace({ host: 'mac', folder: 'folder:~/dotfiles', base: 'develop' }, { host: 'mac', folder: '', name: 'Carpeta temporal', temp: true, worktree: false });
  assert.deepEqual(withBase, { host: 'mac', folder: '', name: 'Carpeta temporal', temp: true, base: 'develop' });
  assert.deepEqual(rememberPlace(withBase, { host: 'mac', folder: 'folder:~/dotfiles', name: 'dotfiles', worktree: false }), { host: 'mac', folder: 'folder:~/dotfiles', name: 'dotfiles', base: 'develop' });
});

test('the folder\'s name saved reads back, and one that is not text is dropped', () => {
  assert.deepEqual(placeMemory({ host: 'mac', folder: 'folder:~/shop', name: 'shop' }), { host: 'mac', folder: 'folder:~/shop', name: 'shop' });
  for (const name of [7, '', null, {}]) assert.deepEqual(placeMemory({ host: 'mac', folder: 'folder:~/shop', name }), { host: 'mac', folder: 'folder:~/shop' }, JSON.stringify(name));
});

test('the saved memory of a temporary folder reads back, and one of before (no temp) reads as now', () => {
  assert.deepEqual(placeMemory({ host: 'mac', folder: '', temp: true, base: 'main' }), { host: 'mac', folder: '', temp: true, base: 'main' });
  assert.deepEqual(placeMemory({ host: 'mac', folder: 'folder:~/dotfiles' }), { host: 'mac', folder: 'folder:~/dotfiles' });
  assert.deepEqual(placeMemory({ host: 'mac', folder: 'folder:~/dotfiles', temp: 'yes' }), { host: 'mac', folder: 'folder:~/dotfiles' });
});

test('the request of a temporary choice has no worktree and no base, even with both filled in', () => {
  const choice = { host: 'mac', prompt: 'Haz esto', skipPermissions: false, agent: 'claude' as const, run: 'queue' as const, worktree: 'feat-x', base: 'main' };
  assert.deepEqual(taskRequest({ ...choice, target: { temp: true } }), { host: 'mac', target: { temp: true }, prompt: 'Haz esto', skipPermissions: false, agent: 'claude', run: 'queue' });
  assert.deepEqual(taskRequest({ ...choice, target: { folder: '~/dotfiles' } }), { host: 'mac', target: { folder: '~/dotfiles' }, prompt: 'Haz esto', skipPermissions: false, agent: 'claude', run: 'queue', worktree: 'feat-x', base: 'main' });
  assert.equal('worktree' in taskRequest({ ...choice, target: { temp: true } }), false);
});

test('a memory of before, with an open space, still reads: its folder, or none when it was a space alone', () => {
  assert.deepEqual(placeMemory({ host: 'mac', destination: 'folder:~/dotfiles', space: 'space:twb', base: 'develop' }), { host: 'mac', folder: 'folder:~/dotfiles', base: 'develop' });
  assert.deepEqual(placeMemory({ host: 'mac', destination: 'space:twb' }), { host: 'mac', folder: '' });
  assert.deepEqual(placeMemory({ host: 'mac', folder: 'sub:~/Proyectos\ntwb' }), { host: 'mac', folder: 'sub:~/Proyectos\ntwb' });
  assert.equal(placeMemory({ folder: 'folder:~/x' }), undefined);
  assert.equal(placeMemory('mac'), undefined);
});

// ---------------------------------------------------------------- the dialog's folder, then its machine

type Folder = NonNullable<ExtHostTargets['folders']>[number];
const folder = (name: string, path: string): Folder => ({ name, path, missing: false, children: [] });
const box = (id: string, over: Partial<ExtHostTargets> = {}): ExtHostTargets => ({ id, name: id, status: 'ok', spaces: [], folders: [], running: 0, limit: 10, ...over });
/** «shop» on both, the busier one first in the panel's order; «api» on «linux-box» alone. */
const linux = box('linux-box', { folders: [folder('api', '/home/dev/api'), folder('shop', '/home/dev/shop')], running: 3 });
const mac = box('mac', { folders: [folder('shop', '/Users/dev/code/shop')], running: 1 });
/** What the dialog shows when it opens: the folder's name, the machine and whether chosen by hand. */
const opened = (hosts: ExtHostTargets[], remembered?: Parameters<typeof dialogStart>[1], temp = false) => {
  const rows = launchFolders(hosts, temp);
  const choice = dialogStart(rows, remembered, targetLoads(hosts));
  return [rows.find((r) => r.key === choice.row)?.name ?? choice.row, choice.host, choice.byHand];
};

test('the folder a repository remembers opens on the least loaded machine that has it, not on the one it was used on', () => {
  assert.deepEqual(opened([linux, mac], { host: 'linux-box', folder: 'folder:/home/dev/shop', name: 'shop', base: 'develop' }), ['shop', 'mac', false]);
});

test('a memory saved by the released version, with no name, finds its folder on another machine', () => {
  const remembered = placeMemory({ host: 'linux-box', folder: 'folder:/home/dev/shop' });
  assert.deepEqual(opened([box('linux-box', { status: 'error' }), mac], remembered), ['shop', 'mac', false]);
});

test('the name saved finds on another machine a folder that is called otherwise than its path', () => {
  const tienda = box('mac', { folders: [folder('Tienda', '/Users/dev/t')] });
  assert.deepEqual(opened([box('linux-box', { status: 'error' }), tienda], { host: 'linux-box', folder: 'folder:/home/dev/shop', name: 'Tienda' }), ['Tienda', 'mac', false]);
});

test('a remembered temporary folder opens on the connected machine with the least load', () => {
  assert.deepEqual(opened([linux, mac], { host: 'linux-box', folder: '', temp: true }, true), ['Carpeta temporal', 'mac', false]);
});

test('with nothing remembered, or a folder no connected machine has, neither folder nor machine is chosen', () => {
  assert.deepEqual(opened([linux, mac]), ['', '', false]);
  assert.deepEqual(opened([linux, mac], { host: 'linux-box', folder: 'folder:/home/dev/gone', name: 'gone' }), ['', '', false]);
  // A memory of before with an open space alone has no folder.
  assert.deepEqual(opened([linux, mac], placeMemory({ host: 'mac', destination: 'space:twb' })), ['', '', false]);
});

test('the machine field offers only the machines that have the folder, each with its tasks in course', () => {
  const hosts = [linux, mac, box('dev-box', { folders: [folder('blog', '/srv/blog')] })];
  const shop = launchFolders(hosts, false).find((r) => r.name === 'shop');
  assert.deepEqual(machineChoices(shop, targetLoads(hosts)), [
    { value: 'linux-box', label: 'linux-box · 3/10 en curso' },
    { value: 'mac', label: 'mac · 1/10 en curso' },
  ]);
});

test('the folder field says in one text each folder with the machine that has it or how many do, under its heading', () => {
  const rows = launchFolders([linux, mac], true);
  const choices = folderChoices(rows);
  assert.deepEqual(
    choices.map((c) => [c.group, c.label]),
    [
      [undefined, 'Carpeta temporal'],
      ['Sueltas', 'api · linux-box'],
      ['Sueltas', 'shop · 2 máquinas'],
    ],
  );
  assert.deepEqual(choices.map((c) => c.value), rows.map((r) => r.key));
});

test('with no folder chosen the machine field offers none and asks for the folder', () => {
  assert.deepEqual(machineChoices(undefined, targetLoads([linux, mac])), [{ value: '', label: 'Elige primero la carpeta', disabled: true }]);
});

test('with an older hub, that gives no loads, the first machine in order is proposed and only the names show', () => {
  const hosts = [linux, mac].map((h) => ({ ...h, running: undefined, limit: undefined }));
  const remembered = { host: 'mac', folder: 'folder:/Users/dev/code/shop', name: 'shop' };
  assert.deepEqual(opened(hosts, remembered), ['shop', 'linux-box', false]);
  const shop = launchFolders(hosts, false).find((r) => r.name === 'shop');
  assert.deepEqual(machineChoices(shop, targetLoads(hosts)).map((c) => c.label), ['linux-box', 'mac']);
});

test('the agent proposed follows the folder and the machine shown', () => {
  const hosts: ExtHostTargets[] = [{ ...linux, agent: 'claude' }, { ...mac, agent: 'agy' }];
  const targets: ExtTargets = { hosts, agents: ['claude', 'agy'], tempTasks: true };
  const rows = launchFolders(hosts, true);
  const placeOf = (name: string, host: string) => rows.find((r) => r.name === name)!.places.find((p) => p.host === host)!;
  const agents = rememberAgent(rememberAgent({}, 'linux-box', 'folder:/home/dev/shop', 'agy'), 'mac', TEMP_KEY, 'claude');
  assert.equal(placeAgent(targets, placeOf('shop', 'linux-box'), agents), 'agy');
  assert.equal(placeAgent(targets, placeOf('api', 'linux-box'), agents), 'claude');
  assert.equal(placeAgent(targets, placeOf('shop', 'mac'), agents), 'agy');
  assert.equal(placeAgent(targets, placeOf('Carpeta temporal', 'mac'), agents), 'claude');
});

test('the comment on the card', () => {
  assert.equal(
    commentText({ hostName: 'Mac', space: 'twb', windowName: 'Arreglar el login' }),
    '🤖 Lanzada en Mac › twb · ventana «Arreglar el login»',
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

test('a queued task says its place in the queue of its machine', () => {
  assert.deepEqual(addedNotices({ task, place: 3 }, 'linux-box'), [{ text: 'En la cola de linux-box: puesto 3', kind: 'ok' }]);
});

test('a task launched at once says its machine, space and window, what its issue went through, and its warnings', () => {
  const launched: TaskAddResult = {
    task: { ...task, column: 'doing', window: { session: '$1', space: 'shop', window: '@4', windowName: 'Arreglar el login en móvil', pane: '%9', serverPid: 100 }, warnings: ['GitHub no ha dejado el comentario'] },
    followed: 'issue asignado',
  };
  assert.deepEqual(addedNotices(launched, 'linux-box'), [
    { text: 'Lanzada en linux-box › shop · ventana «Arreglar el login en móvil» · issue asignado', kind: 'ok' },
    { text: 'GitHub no ha dejado el comentario', kind: 'warn' },
  ]);
});

test('a task that could not launch says why, and that it waits for the owner on the board', () => {
  assert.deepEqual(addedNotices({ task: { ...task, error: 'linux-box no está conectada' } }, 'linux-box'), [{ text: 'No se ha podido lanzar: linux-box no está conectada. Te espera en el tablero.', kind: 'error' }]);
});

const OLD = 'El panel de twb es anterior al tablero de tareas: actualízalo.';

test("the hub's refusal of a second task on the same issue is shown with its own words", () => {
  assert.deepEqual(hubFailure(409, JSON.stringify({ error: 'El issue ya tiene una tarea en cola' }), OLD), { message: 'El issue ya tiene una tarea en cola', setup: false });
});

test('a 404 is a hub older than the board; a 401 is fixed in the options', () => {
  assert.deepEqual(hubFailure(404, 'Not Found', OLD), { message: OLD, setup: false });
  assert.equal(hubFailure(401, '', OLD).setup, true);
});

test('a hub older than the board answers its tasks with 404, or with 401 or 403 while the token still reads the machines', () => {
  assert.equal(olderHub(404, false), true);
  assert.equal(olderHub(401, true), true);
  assert.equal(olderHub(403, true), true);
  assert.equal(olderHub(401, false), false, 'a token the hub refuses everywhere');
  assert.equal(olderHub(403, false), false);
  assert.equal(olderHub(409, true), false);
  assert.equal(olderHub(400, true), false);
});

const READ_ONLY_BODY = JSON.stringify({ error: 'Este token es de solo lectura', code: 'read-only' });

test('a 401 sends the owner to make another token in «Ajustes › Tokens de acceso»', () => {
  assert.deepEqual(hubFailure(401, '', OLD), {
    message: 'twb no acepta el token: genera otro en Ajustes › Tokens de acceso y pégalo en las opciones.',
    setup: true,
  });
});

test('a 403 read-only is a read-only token that is fixed in the options, not the hub own words and not an older hub', () => {
  const failure = hubFailure(403, READ_ONLY_BODY, OLD);
  assert.equal(failure.setup, true);
  assert.match(failure.message, /solo lectura/);
  assert.match(failure.message, /Ajustes › Tokens de acceso/);
  assert.doesNotMatch(failure.message, /anterior|actualízalo/);
});

test('a 403 without the read-only code is not taken for a read-only token', () => {
  assert.deepEqual(hubFailure(403, JSON.stringify({ error: 'Origen no permitido' }), OLD), { message: 'Origen no permitido', setup: false });
  assert.deepEqual(hubFailure(403, 'Forbidden', OLD), { message: 'twb: Forbidden', setup: false });
});

test('the older-hub probe is skipped for a read-only token, and runs for any other 401 or 403 of an addition', () => {
  assert.equal(probesOlderHub(403, READ_ONLY_BODY), false);
  assert.equal(probesOlderHub(403, JSON.stringify({ error: 'Origen no permitido' })), true);
  assert.equal(probesOlderHub(403, ''), true);
  assert.equal(probesOlderHub(401, JSON.stringify({ error: 'Token inválido o revocado' })), true);
  assert.equal(probesOlderHub(409, ''), false);
  assert.equal(probesOlderHub(404, ''), false);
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
  assert.deepEqual(hubFailure(502, 'Bad Gateway', OLD), { message: 'twb: Bad Gateway', setup: false });
  assert.deepEqual(hubFailure(500, '', OLD), { message: 'twb: HTTP 500', setup: false });
});

const agyHost: ExtHostTargets = { ...host, id: 'linux-box', name: 'Linux', agent: 'agy' };
const claudeHost: ExtHostTargets = { ...host, agent: 'claude' };

/** The targets of a hub that says each machine's agent but not which agents it launches. */
const twoAgentHub = (...hosts: ExtHostTargets[]): ExtTargets => ({ hosts });
/** The targets of an up-to-date hub. */
const fullHub = (...hosts: ExtHostTargets[]): ExtTargets => ({ hosts, agents: ['claude', 'agy', 'copilot'] });

const CLAUDE = { id: 'claude', name: 'Claude Code' };
const AGY = { id: 'agy', name: 'Antigravity' };
const COPILOT = { id: 'copilot', name: 'GitHub Copilot CLI' };

test('with no folder chosen the agent shown is that of the first connected machine', () => {
  const off: ExtHostTargets = { ...claudeHost, id: 'dev-box', status: 'error' };
  assert.equal(unplacedAgent(fullHub(off, agyHost, claudeHost)), 'agy');
  assert.equal(unplacedAgent(twoAgentHub(claudeHost, agyHost)), 'claude');
});

test('with no folder chosen Claude Code is shown when no machine is connected, the hub says no agent or does not launch it', () => {
  assert.equal(unplacedAgent(fullHub({ ...agyHost, status: 'error' })), 'claude');
  assert.equal(unplacedAgent(twoAgentHub(host)), 'claude');
  assert.equal(unplacedAgent({ hosts: [agyHost], agents: ['claude'] }), 'claude');
});

test('an up-to-date hub offers the three agents, by name, with no note', () => {
  assert.deepEqual(agentChoices(fullHub(claudeHost, agyHost)), { options: [CLAUDE, AGY, COPILOT] });
});

test('a hub that says each machine\'s agent but not which it launches offers Claude Code and Antigravity, and the note to update it', () => {
  assert.deepEqual(agentChoices(twoAgentHub(claudeHost, agyHost)), { options: [CLAUDE, AGY], note: 'Actualiza el hub para lanzar GitHub Copilot CLI' });
});

test('a hub that says no machine\'s agent is older: only Claude Code, and the note to update it', () => {
  const older = { options: [CLAUDE], note: 'Actualiza el hub para lanzar Antigravity y GitHub Copilot CLI' };
  assert.deepEqual(agentChoices(twoAgentHub(host)), older);
  assert.deepEqual(agentChoices(twoAgentHub()), older);
});

test('an agent the hub launches and the extension does not know is not offered, with no note', () => {
  // Read from JSON, as the service worker gets it: an id outside AgentId.
  const newer: ExtTargets = JSON.parse(JSON.stringify({ hosts: [claudeHost], agents: ['claude', 'agy', 'copilot', 'another'] }));
  assert.deepEqual(agentChoices(newer), { options: [CLAUDE, AGY, COPILOT] });
});

test('an agent the hub does not list is left out and named in the note, whatever the machines say', () => {
  assert.deepEqual(agentChoices({ hosts: [host], agents: ['claude', 'copilot'] }), { options: [CLAUDE, COPILOT], note: 'Actualiza el hub para lanzar Antigravity' });
});

test('the agent proposed for a folder is the one remembered for it, else the machine\'s', () => {
  const hub = twoAgentHub(claudeHost, agyHost);
  const agents = { 'linux-box\tfolder:~/shop': 'agy' as const, 'mac\tfolder:~/dotfiles': 'claude' as const };
  assert.equal(proposedAgent(hub, agyHost, agents, 'folder:~/shop'), 'agy');
  assert.equal(proposedAgent(hub, claudeHost, { 'mac\tfolder:~/dotfiles': 'agy' }, 'folder:~/dotfiles'), 'agy');
  // No task added for this folder: the machine's command decides.
  assert.equal(proposedAgent(hub, agyHost, agents, 'folder:~/api'), 'agy');
  assert.equal(proposedAgent(hub, claudeHost, agents, 'folder:~/api'), 'claude');
  // The same folder on another machine is another memory.
  assert.equal(proposedAgent(hub, { ...agyHost, id: 'other' }, { 'linux-box\tfolder:~/shop': 'claude' }, 'folder:~/shop'), 'agy');
});

test('an older hub proposes Claude Code even for a folder remembered with Antigravity', () => {
  assert.equal(proposedAgent(twoAgentHub(host), host, { 'mac\tfolder:~/dotfiles': 'agy' }, 'folder:~/dotfiles'), 'claude');
});

test('a remembered agent the hub does not launch falls back to Claude Code', () => {
  const agents = { 'linux-box\tfolder:~/shop': 'copilot' as const };
  assert.equal(proposedAgent(fullHub(claudeHost, agyHost), agyHost, agents, 'folder:~/shop'), 'copilot');
  assert.equal(proposedAgent(twoAgentHub(claudeHost, agyHost), agyHost, agents, 'folder:~/shop'), 'claude');
  assert.equal(proposedAgent({ hosts: [agyHost], agents: ['claude', 'agy'] }, agyHost, agents, 'folder:~/shop'), 'claude');
});

test('an agent picked by hand stays while the machine or the folder changes; the proposal applies only until one is picked', () => {
  const hub = twoAgentHub(claudeHost, agyHost);
  const agents = { 'linux-box\tfolder:~/shop': 'agy' as const };
  // Nothing picked: the dialog follows the proposal of each machine and folder.
  assert.equal(agentToShow(null, proposedAgent(hub, agyHost, agents, 'folder:~/shop')), 'agy');
  assert.equal(agentToShow(null, proposedAgent(hub, claudeHost, agents, 'folder:~/api')), 'claude');
  // Antigravity picked by hand on a folder proposing Claude Code: another folder or machine keeps it.
  assert.equal(agentToShow('agy', proposedAgent(hub, claudeHost, agents, 'folder:~/api')), 'agy');
  assert.equal(agentToShow('agy', proposedAgent(hub, claudeHost, agents, 'folder:~/other')), 'agy');
  // Claude Code picked by hand stays even where the proposal is Antigravity.
  assert.equal(agentToShow('claude', proposedAgent(hub, agyHost, agents, 'folder:~/shop')), 'claude');
});

test('a task added remembers its agent for its machine and folder, and keeps the others', () => {
  const first = rememberAgent({}, 'linux-box', 'folder:~/shop', 'agy');
  assert.deepEqual(first, { 'linux-box\tfolder:~/shop': 'agy' });
  assert.deepEqual(rememberAgent(first, 'mac', 'sub:~/Proyectos\ntwb', 'claude'), { 'linux-box\tfolder:~/shop': 'agy', 'mac\tsub:~/Proyectos\ntwb': 'claude' });
  assert.deepEqual(rememberAgent(first, 'linux-box', 'folder:~/shop', 'claude'), { 'linux-box\tfolder:~/shop': 'claude' });
  // The saved memory is not edited in place.
  assert.deepEqual(first, { 'linux-box\tfolder:~/shop': 'agy' });
});

test('the agents memory as saved: a memory of before has none, an agent the extension does not know is dropped', () => {
  assert.deepEqual(agentMemory(undefined), {});
  assert.deepEqual(agentMemory('agy'), {});
  assert.deepEqual(agentMemory({ 'a\tb': 'agy', 'c\td': 'gemini', 'e\tf': 3, 'g\th': 'claude' }), { 'a\tb': 'agy', 'g\th': 'claude' });
});

test('the agent of a temporary task is remembered per machine, under the temporary key, apart from its folders', () => {
  const agents = rememberAgent({}, 'linux-box', TEMP_KEY, 'agy');
  const hosts = [claudeHost, { ...agyHost, agent: 'claude' as const }];
  const hub = twoAgentHub(...hosts);
  assert.equal(proposedAgent(hub, hosts[1], agents, TEMP_KEY), 'agy');
  assert.equal(proposedAgent(hub, hosts[1], agents, 'folder:~/shop'), 'claude');
  assert.equal(proposedAgent(hub, claudeHost, agents, TEMP_KEY), 'claude');
});
