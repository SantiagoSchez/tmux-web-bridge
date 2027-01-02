import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import { boardOrder, paneKey, type QueueMachine, type TaskStatus } from '../../shared/board.js';
import type { AgentMessage, AgentRef, BoardTask, ExtLaunchRequest, ExtLaunchResult, HostInfo, PaneInfo, PaneState, TaskLink, TaskOrigin, TaskSettings, WindowInfo } from '../../shared/types.js';
import { BoardError, parseTaskEdit, parseTaskRequest, TaskBoard, type AgentTask, type BoardDeps } from './board.js';
import { GitHubPullRequestError } from './github.js';
import type { TaskItem } from './tasks.js';

const CARD_ID = '6af591872c4200f242148384';
/** An origin with something outside twb behind it, and its address. */
type Linked = Exclude<TaskOrigin, { kind: 'own' | 'agent' | 'session' }>;
const CARD: Linked = {
  kind: 'trello',
  card: CARD_ID,
  shortLink: 'aB3dE6fG',
  idShort: 481,
  board: { id: '5f0c1a2b3c4d5e6f70819203', name: 'Producto' },
  title: 'Permitir reintentar las subidas',
  url: 'https://trello.com/c/aB3dE6fG',
};
const ISSUE: Linked = { kind: 'github', repo: 'acme/shop', number: 42, title: 'Arreglar el login en móvil', url: 'https://github.com/acme/shop/issues/42' };
const issue = (n: number): Linked => ({ ...ISSUE, number: n, url: `https://github.com/acme/shop/issues/${n}` });
const MAIL: Linked = { kind: 'mail', account: 'yo@example.com', messageId: 'abc@mail.example.com', title: 'Factura de diciembre', url: 'https://mail.example.com/m/abc' };
const mail = (id: string, account = 'yo@example.com'): Linked => ({ kind: 'mail', account, messageId: id, title: 'Factura de diciembre', url: `https://mail.example.com/m/${id}` });

const request = (origin: Linked, run: 'queue' | 'now' = 'queue', host = 'linux-box') => ({
  origin,
  host,
  target: { folder: '~/shop' },
  prompt: `Haz ${origin.url}`,
  run,
});

interface Rig {
  board: TaskBoard;
  dir: string;
  launched: { host: string; req: Omit<ExtLaunchRequest, 'host'>; item: TaskItem | null }[];
  calls: string[];
  settings: TaskSettings;
  machines: QueueMachine[];
  clock: { now: number };
  /** Makes the next launches fail with this message. */
  fail: { message: string | null };
  /** Each machine's current snapshot, as the board reads it: the server of pid 100, no windows. */
  snapshots: Record<string, HostInfo | undefined>;
  /** The pane id the next launch gets, as a new tmux server reuses them; else %<n>. */
  pane: { next: string | null };
  /** What happens while a launch is under way: its window is open and the hub does not know its id yet. */
  during: { run: (() => Promise<void>) | null };
  /** What the next read of an issue waits for. */
  reads: { hold: Promise<void> | null };
  /** What a launch on each machine waits for once its line is typed, as its agent starts; rejected, it did not. */
  starting: Record<string, Promise<void> | undefined>;
  /** The repository each machine's folders are clones of, «machine:folder», as its scan of one finds it. */
  repos: Record<string, string | Promise<string>>;
}

/**
 * A board over `dir` with a fake launcher (a window per launch, on the tmux server of pid 100)
 * and fake Trello and GitHub services, the third-party boundaries: each notes its calls.
 */
function rig(dir: string, over: { trelloReady?: boolean; githubReady?: boolean; pullRequest?: number; assigned?: boolean; agentPrompt?: BoardDeps['agentPrompt']; pendingMessages?: BoardDeps['pendingMessages'] } = {}): Rig {
  const launched: Rig['launched'] = [];
  const calls: string[] = [];
  const settings: TaskSettings = { limits: { 'linux-box': 2, mac: 2 }, paused: false };
  const machines: QueueMachine[] = [
    { id: 'linux-box', name: 'linux-box', connected: true, folders: ['~/shop'] },
    { id: 'mac', name: 'mac', connected: true, folders: ['~/shop'] },
  ];
  const clock = { now: Date.parse('2026-12-06T10:00:00Z') };
  const fail = { message: null as string | null };
  const snapshots: Rig['snapshots'] = { 'linux-box': host([]), mac: { ...host([]), id: 'mac', name: 'mac' } };
  const pane: Rig['pane'] = { next: null };
  const during: Rig['during'] = { run: null };
  const repos: Rig['repos'] = {};
  const starting: Rig['starting'] = {};
  const reads: Rig['reads'] = { hold: null };
  let n = 0;
  const deps: BoardDeps = {
    now: () => clock.now,
    settings: () => settings,
    machines: () => machines,
    snapshot: (id) => snapshots[id],
    repoOf: async (host, target) => ('folder' in target ? repos[`${host}:${target.folder}`] : undefined),
    agentPrompt: over.agentPrompt,
    pendingMessages: over.pendingMessages,
    launch: async (host, req, item, onTyped) => {
      const it = await item;
      launched.push({ host, req, item: it });
      await during.run?.();
      if (fail.message) throw new Error(fail.message);
      n++;
      const opened = { window: `@${n}`, pane: pane.next ?? `%${n}` };
      onTyped?.({ session: '$1', window: opened.window, pane: opened.pane, serverPid: 100 });
      await starting[host];
      return { host, hostName: host, session: '$1', space: 'shop', windowName: req.name ?? '', ...opened, createdSpace: false } satisfies ExtLaunchResult;
    },
    // As the hub's own rule: only a Trello card and a GitHub issue need the panel's account.
    ready: (kind) => {
      if (kind === 'trello' && over.trelloReady === false) throw new BoardError('El panel no tiene cuenta de Trello', 409);
      if (kind === 'github' && over.githubReady === false) throw new BoardError('El panel no tiene cuenta de GitHub', 409);
    },
    trello: {
      readCard: async (id) => {
        calls.push(`trello read ${id}`);
        return { card: { id, name: 'Permitir reintentar las subidas', url: CARD.url, shortLink: 'aB3dE6fG', idShort: 481, idList: 'todo', board: { id: 'b', name: 'Producto' }, labels: [] } };
      },
      afterLaunch: async (read, r) => {
        calls.push(`trello doing ${read.card?.id} ${r.windowName}`);
        return { commented: true, movedTo: 'Doing', warnings: [] };
      },
      afterDone: async (id) => {
        calls.push(`trello done ${id}`);
        return ['No hay una lista «Done» en este tablero: la tarjeta se queda donde estaba.'];
      },
    },
    github: {
      readForLaunch: async (repo, number) => {
        calls.push(`github read ${repo}#${number}`);
        const held = reads.hold;
        reads.hold = null;
        await held;
        if (number === over.pullRequest) throw new GitHubPullRequestError(`El ${number} de ${repo} es una pull request, no un issue`);
        return { issue: { repo: String(repo), number: Number(number), title: ISSUE.title, url: ISSUE.url, labels: [], state: 'open' } };
      },
      afterLaunch: async (read) => {
        calls.push(`github doing ${read.issue?.number}`);
        if (over.assigned) return { assigned: true, commented: true, warnings: [] };
        return { assigned: false, commented: true, warnings: ['GitHub no ha asignado el issue a octocat'] };
      },
      afterDone: async (repo, number) => {
        calls.push(`github done ${repo}#${number}`);
        return [];
      },
    },
  };
  const board = new TaskBoard(dir, deps);
  rigged.push(board);
  return { board, dir, launched, calls, settings, machines, clock, fail, snapshots, pane, during, repos, starting, reads };
}

/** The boards of the test under way, stopped with it: one that waits for a change would look again once its folder is gone. */
const rigged: TaskBoard[] = [];

function withDir(fn: (dir: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-board-'));
    try {
      await fn(dir);
    } finally {
      for (const board of rigged.splice(0)) board.stop();
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

const find = (r: Rig, id: string) => r.board.list.find((t) => t.id === id)!;
const host = (windows: string[], serverPid = 100, status: HostInfo['status'] = 'ok'): HostInfo => ({
  id: 'linux-box',
  name: 'linux-box',
  status,
  serverPid,
  sessions: [{ id: '$1', name: 'shop', num: 1, icon: '', attached: 0, created: 0, windows: windows.map((id, index) => ({ id, index, name: 'w', active: false, icon: '', state: null, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes: [] })) }],
});

// ---------------------------------------------------------------- requests

test('a task request takes a card or an issue of its own site, a machine, a folder and a prompt or a worktree', () => {
  assert.deepEqual(parseTaskRequest(request(CARD)), { ...request(CARD), skipPermissions: false });
  const bad: [unknown, RegExp][] = [
    [{ ...request(CARD), origin: { ...CARD, url: 'https://evil.example/c/aB3dE6fG' } }, /No se reconoce la tarjeta/],
    [{ ...request(CARD), origin: { ...CARD, card: '../x' } }, /No se reconoce la tarjeta/],
    [{ ...request(ISSUE), origin: { ...ISSUE, url: 'https://github.com/acme/shop/pull/42' } }, /No se reconoce el issue/],
    [{ ...request(ISSUE), origin: { ...ISSUE, repo: 'acme/../admin' } }, /No se reconoce el issue/],
    [{ ...request(ISSUE), origin: { ...ISSUE, title: '  ' } }, /Falta el título/],
    [{ ...request(ISSUE), host: '' }, /Falta la máquina/],
    [{ ...request(ISSUE), target: { session: '$1' } }, /Falta la carpeta/],
    [{ ...request(ISSUE), prompt: '' }, /Falta el prompt/],
    [{ ...request(ISSUE), worktree: '-x' }, /worktree/],
    [{ ...request(ISSUE), worktree: 'feature/42-login', base: 'a..b' }, /rama/],
    [{ ...request(ISSUE), run: 'later' }, /A la cola o Ejecutar ya/],
    ['nada', /No se reconoce la tarea/],
  ];
  for (const [raw, error] of bad) assert.match(String(parseTaskRequest(raw)), error, JSON.stringify(raw));
  const worktreeOnly = parseTaskRequest({ ...request(ISSUE), prompt: '', worktree: 'bugfix/42-login', base: 'develop', skipPermissions: true });
  assert.deepEqual(worktreeOnly, { ...request(ISSUE), prompt: '', worktree: 'bugfix/42-login', base: 'develop', skipPermissions: true });
});

test('an email origin is kept with its account in lower case and its Message-ID without the angle brackets', () => {
  const sent = { ...MAIL, account: ' Yo@Example.COM ', messageId: ' <abc@mail.example.com> ', title: '  Factura de diciembre ' };
  assert.deepEqual(parseTaskRequest({ ...request(MAIL), origin: sent }), { ...request(MAIL), skipPermissions: false });
  assert.deepEqual(parseTaskRequest({ ...request(MAIL), origin: { ...MAIL, messageId: 'sin@corchetes' } }), { ...request(MAIL), origin: { ...MAIL, messageId: 'sin@corchetes' }, skipPermissions: false });
});

test('an email the hub cannot recognise is refused: its account, its Message-ID or its address', () => {
  const long = (n: number, tail = '') => `${'a'.repeat(n - tail.length)}${tail}`;
  const bad: Record<string, unknown>[] = [
    { account: 'yo' },
    { account: 'yo@' },
    { account: '@example.com' },
    { account: 'yo @example.com' },
    { account: long(254, '@example.com') + 'x' },
    { account: 7 },
    { messageId: '' },
    { messageId: '<>' },
    { messageId: 'a\u0000b@x' },
    { messageId: 'a\nb@x' },
    { messageId: long(999) },
    { messageId: 7 },
    { url: 'javascript:alert(1)' },
    { url: 'data:text/html,<script>1</script>' },
    { url: 'mail.example.com/m/abc' },
    { url: 'ftp://mail.example.com/m/abc' },
    { url: 'https://mail.example.com/m/a\tbc' },
    { url: `https://mail.example.com/${long(2048)}` },
    { url: '' },
  ];
  for (const patch of bad) assert.equal(parseTaskRequest({ ...request(MAIL), origin: { ...MAIL, ...patch } }), 'No se reconoce el correo', JSON.stringify(patch).slice(0, 80));
});

test('an email with the longest account, Message-ID and address the hub takes is accepted', () => {
  const account = `${'a'.repeat(254 - '@example.com'.length)}@example.com`;
  const messageId = 'm'.repeat(998);
  const url = `http://mail.example.com/${'u'.repeat(2048 - 'http://mail.example.com/'.length)}`;
  const origin = { ...MAIL, account, messageId, url };
  assert.deepEqual(parseTaskRequest({ ...request(MAIL), origin }), { ...request(MAIL), origin, skipPermissions: false });
});

test('an email without a subject is refused', () => {
  for (const title of ['', '   ', undefined]) assert.equal(parseTaskRequest({ ...request(MAIL), origin: { ...MAIL, title } }), 'Falta el asunto del correo');
});

test('an edit takes the same fields but no origin and no action', () => {
  assert.deepEqual(parseTaskEdit({ host: 'mac', target: { folder: '~/web', sub: 'api' }, prompt: 'Otra cosa', origin: CARD, run: 'now' }), {
    host: 'mac',
    target: { folder: '~/web', sub: 'api' },
    prompt: 'Otra cosa',
    skipPermissions: false,
  });
});

// ---------------------------------------------------------------- a task in a temporary folder

test('a task request takes the temporary folder as its target, in place of a folder, and no worktree', () => {
  const temp = { ...request(MAIL), target: { temp: true } };
  assert.deepEqual(parseTaskRequest(temp), { ...temp, skipPermissions: false });
  assert.deepEqual(parseTaskEdit({ host: 'mac', target: { temp: true }, prompt: 'x' }), { host: 'mac', target: { temp: true }, prompt: 'x', skipPermissions: false });
  const bad: [unknown, RegExp][] = [
    [{ ...temp, worktree: 'feature/12-informe' }, /^Una tarea en una carpeta temporal no va en un worktree$/],
    [{ ...temp, prompt: '', worktree: 'feature/12-informe' }, /^Una tarea en una carpeta temporal no va en un worktree$/],
    [{ ...temp, base: 'develop' }, /^Una tarea en una carpeta temporal no va en un worktree$/],
    [{ ...temp, target: { temp: 'true' } }, /carpeta temporal/],
    [{ ...temp, target: { temp: 1 } }, /carpeta temporal/],
    [{ ...temp, target: { temp: false } }, /carpeta temporal/],
    [{ ...temp, target: { temp: null } }, /carpeta temporal/],
    [{ ...temp, target: { temp: true, folder: '~/shop' } }, /o en la carpeta temporal/],
    [{ ...temp, target: { temp: true, folder: '' } }, /o en la carpeta temporal/],
    [{ ...temp, target: { temp: true, sub: 'api' } }, /o en la carpeta temporal/],
  ];
  for (const [raw, error] of bad) assert.match(String(parseTaskRequest(raw)), error, JSON.stringify(raw));
  assert.match(String(parseTaskEdit({ host: 'mac', target: { temp: true }, prompt: 'x', worktree: 'feature/12-informe' })), /no va en un worktree/);
  // The panel's folder form is as it was.
  assert.match(String(parseTaskRequest({ ...request(MAIL), target: { sub: 'api' } })), /Falta la carpeta/);
});

test(
  'a task in the temporary folder is kept as such and launches with it as its target; one with a worktree adds nothing',
  withDir(async (dir) => {
    const r = rig(dir);
    r.machines.push({ id: 'bare', name: 'bare', connected: true, folders: [] });
    r.snapshots.bare = { ...host([]), id: 'bare', name: 'bare' };
    const temp = { ...request(MAIL), target: { temp: true } };
    await assert.rejects(r.board.add({ ...temp, worktree: 'feature/12-informe' }), (e: BoardError) => e.status === 400 && e.message === 'Una tarea en una carpeta temporal no va en un worktree');
    await assert.rejects(r.board.add({ ...temp, base: 'develop' }), (e: BoardError) => e.status === 400);
    assert.equal(r.board.list.length, 0);
    assert.equal(existsSync(join(dir, 'tasks.json')), false);
    const { task, place } = await r.board.add({ ...temp, host: 'bare' });
    assert.equal(place, 1);
    assert.deepEqual(task.target, { temp: true });
    assert.deepEqual(rig(dir).board.list[0].target, { temp: true });
    await r.board.check();
    assert.deepEqual(r.launched.map((l) => [l.host, l.req.target, l.req.worktree]), [['bare', { temp: true }, undefined]]);
    assert.equal(find(r, task.id).column, 'doing');
  }),
);

test(
  'editing an Inbox task moves it from a folder to the temporary folder and back, and into it drops its worktree',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.paused = true;
    const { task } = await r.board.add({ ...request(ISSUE), worktree: 'bugfix/42-login', base: 'develop' });
    const edit = { host: 'linux-box', prompt: 'Otra vez' };
    const toTemp = r.board.edit(task.id, { ...edit, target: { temp: true } });
    assert.deepEqual(toTemp.target, { temp: true });
    assert.equal(toTemp.worktree, undefined);
    assert.equal(toTemp.base, undefined);
    assert.deepEqual(find(r, task.id).target, { temp: true });
    assert.throws(() => r.board.edit(task.id, { ...edit, target: { temp: true }, worktree: 'x/1-y' }), (e: BoardError) => e.status === 400 && e.message === 'Una tarea en una carpeta temporal no va en un worktree');
    assert.deepEqual(find(r, task.id).target, { temp: true });
    const back = r.board.edit(task.id, { ...edit, target: { folder: '~/shop', sub: 'api' } });
    assert.deepEqual(back.target, { folder: '~/shop', sub: 'api' });
    assert.deepEqual(rig(dir).board.list[0].target, { folder: '~/shop', sub: 'api' });
  }),
);

// ---------------------------------------------------------------- the agent of a task

test('a task request keeps a known agent and refuses an unknown one; an edit does the same', () => {
  assert.deepEqual(parseTaskRequest({ ...request(CARD), agent: 'agy' }), { ...request(CARD), skipPermissions: false, agent: 'agy' });
  assert.deepEqual(parseTaskRequest({ ...request(CARD), agent: 'claude' }), { ...request(CARD), skipPermissions: false, agent: 'claude' });
  assert.equal(parseTaskRequest({ ...request(CARD), agent: 'gemini' }), 'Agente desconocido: gemini');
  assert.equal(parseTaskRequest({ ...request(CARD), agent: 7 }), 'Agente desconocido: 7');
  const edit = { host: 'mac', target: { folder: '~/web' }, prompt: 'x' };
  assert.deepEqual(parseTaskEdit({ ...edit, agent: 'agy' }), { ...edit, skipPermissions: false, agent: 'agy' });
  assert.equal(parseTaskEdit({ ...edit, agent: 'gemini' }), 'Agente desconocido: gemini');
});

test(
  'a task keeps the agent it was added with and launches it, run now or from the queue; one added without goes to Claude Code',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.limits['linux-box'] = 5;
    const now = await r.board.add({ ...request(issue(1), 'now'), agent: 'agy' });
    assert.equal(now.task.agent, 'agy');
    assert.equal(r.launched[0].req.agent, 'agy');
    const queued = await r.board.add({ ...request(issue(2)), agent: 'agy' });
    assert.equal(queued.task.agent, 'agy');
    const bare = await r.board.add(request(issue(3)));
    assert.equal(bare.task.agent, 'claude');
    await r.board.check();
    assert.deepEqual(r.launched.map((l) => l.req.agent), ['agy', 'agy', 'claude']);
    // Read back by a new board.
    assert.deepEqual(rig(dir).board.list.map((t) => t.agent), ['agy', 'agy', 'claude']);
  }),
);

test(
  'a refused agent adds no task',
  withDir(async (dir) => {
    const r = rig(dir);
    await assert.rejects(r.board.add({ ...request(CARD), agent: 'gemini' }), (e: BoardError) => e.status === 400 && e.message === 'Agente desconocido: gemini');
    assert.equal(r.board.list.length, 0);
  }),
);

test(
  'tasks saved before agents were chosen, or with an agent the hub does not know, launch Claude Code',
  withDir(async (dir) => {
    const first = rig(dir);
    await first.board.add(request(issue(1)));
    await first.board.add({ ...request(issue(2)), agent: 'agy' });
    await first.board.add(request(issue(3)));
    const saved = JSON.parse(readFileSync(join(dir, 'tasks.json'), 'utf8')) as { tasks: Record<string, unknown>[] };
    delete saved.tasks[0].agent;
    saved.tasks[2].agent = 'gemini';
    writeFileSync(join(dir, 'tasks.json'), JSON.stringify(saved));
    const r = rig(dir);
    r.settings.limits['linux-box'] = 5;
    assert.deepEqual(r.board.list.map((t) => t.agent), ['claude', 'agy', 'claude']);
    await r.board.check();
    assert.deepEqual(r.launched.map((l) => l.req.agent), ['claude', 'agy', 'claude']);
  }),
);

test(
  'editing an Inbox task keeps the agent sent, or the one it had when none is sent; an unknown one changes nothing',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.paused = true;
    const { task } = await r.board.add({ ...request(ISSUE), agent: 'agy' });
    const edit = { host: 'mac', target: { folder: '~/shop' }, prompt: 'Otra vez' };
    assert.equal(r.board.edit(task.id, edit).agent, 'agy');
    assert.equal(r.board.edit(task.id, { ...edit, agent: 'claude' }).agent, 'claude');
    assert.equal(r.board.edit(task.id, { ...edit, agent: 'agy' }).agent, 'agy');
    assert.throws(() => r.board.edit(task.id, { ...edit, agent: 'gemini' }), (e: BoardError) => e.status === 400 && e.message === 'Agente desconocido: gemini');
    assert.equal(find(r, task.id).agent, 'agy');
    r.settings.paused = false;
    await r.board.check();
    assert.equal(r.launched[0].req.agent, 'agy');
  }),
);

// ---------------------------------------------------------------- the store

test(
  'tasks are kept atomically (0600) and read back by a new board',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(CARD));
    assert.equal(statSync(join(dir, 'tasks.json')).mode & 0o777, 0o600);
    assert.deepEqual(rig(dir).board.list, [task]);
    assert.ok(!existsSync(join(dir, 'tasks.json.tmp')));
  }),
);

test(
  'a tasks file that cannot be read is moved aside and the board starts empty',
  withDir(async (dir) => {
    writeFileSync(join(dir, 'tasks.json'), '{ esto no es json');
    const r = rig(dir);
    assert.deepEqual(r.board.list, []);
    assert.ok(readdirSync(dir).some((f) => f.startsWith('tasks.json.corrupt')));
  }),
);

test(
  'a task the hub was launching when it stopped gets an error and is never launched again on its own',
  withDir(async (dir) => {
    const first = rig(dir);
    const { task } = await first.board.add(request(CARD));
    const saved = JSON.parse(readFileSync(join(dir, 'tasks.json'), 'utf8')) as { tasks: BoardTask[] };
    saved.tasks[0].launching = true;
    writeFileSync(join(dir, 'tasks.json'), JSON.stringify(saved));
    const r = rig(dir);
    assert.equal(find(r, task.id).launching, undefined);
    assert.match(find(r, task.id).error ?? '', /El hub se reinició mientras la lanzaba/);
    await r.board.check();
    assert.equal(r.launched.length, 0);
  }),
);

// ---------------------------------------------------------------- adding

test(
  'a queued task goes last in the Inbox, and the queue launches it on its next check',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.paused = true;
    await r.board.add(request(issue(1)));
    const added = await r.board.add(request(issue(2)));
    assert.equal(added.place, 2);
    assert.equal(added.task.column, 'inbox');
    r.settings.paused = false;
    await r.board.check();
    assert.deepEqual(r.launched.map((l) => l.item?.title), [ISSUE.title, ISSUE.title]);
    assert.deepEqual(r.board.list.map((t) => t.column), ['doing', 'doing']);
  }),
);

test(
  '«Ejecutar ya» launches at once on a machine at its limit and over it, and the task shows in Doing with its window',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.limits['linux-box'] = 1;
    r.settings.paused = true;
    await r.board.add(request(issue(1), 'now'));
    const atLimit = (await r.board.add(request(CARD, 'now'))).task;
    const over = (await r.board.add(request(issue(2), 'now'))).task;
    assert.equal(atLimit.column, 'doing');
    assert.equal(atLimit.window?.window, '@2');
    assert.equal(atLimit.window?.serverPid, 100);
    assert.equal(over.column, 'doing');
    assert.equal(r.board.list.filter((t) => t.column === 'doing').length, 3);
  }),
);

test(
  'the place answered to a queued task counts only the tasks of its machine that the queue can launch',
  withDir(async (dir) => {
    const r = rig(dir);
    r.fail.message = 'linux-box no está conectada';
    const failed = (await r.board.add(request(issue(1), 'now'))).task;
    assert.equal(failed.column, 'inbox');
    r.fail.message = null;
    assert.equal((await r.board.add(request(issue(2)))).place, 1);
    assert.equal((await r.board.add(request(issue(3), 'queue', 'mac'))).place, 1);
    assert.equal((await r.board.add(request(issue(4)))).place, 2);
  }),
);

test(
  "a launch reads the card for its title, names the window after the worktree, and moves the card to Doing with a comment",
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add({ ...request(CARD, 'now'), worktree: 'feature/481-reintentar', base: 'develop', skipPermissions: true });
    assert.deepEqual(r.launched[0], {
      host: 'linux-box',
      req: { target: { folder: '~/shop' }, prompt: `Haz ${CARD.url}`, name: 'feat/481-reintentar', worktree: 'feature/481-reintentar', base: 'develop', skipPermissions: true, agent: 'claude' },
      item: { kind: 'trello', title: 'Permitir reintentar las subidas' },
    });
    assert.ok(r.calls.includes('trello doing 6af591872c4200f242148384 feat/481-reintentar'));
    assert.deepEqual(task.warnings, []);
  }),
);

test(
  "a GitHub issue's task in a worktree still names its window after the worktree",
  withDir(async (dir) => {
    const r = rig(dir);
    await r.board.add({ ...request(ISSUE, 'now'), worktree: 'feature/42-payments-page' });
    assert.equal(r.launched[0].req.name, 'feat/42-payments-page');
  }),
);

test(
  "an issue's launch keeps GitHub's warnings on the task",
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(ISSUE, 'now'));
    assert.deepEqual(task.warnings, ['GitHub no ha asignado el issue a octocat']);
  }),
);

test(
  '«Ejecutar ya» answers what happened to its card or issue: moved to Doing, or assigned; nothing when it was not',
  withDir(async (dir) => {
    const r = rig(dir, { assigned: true });
    assert.equal((await r.board.add(request(CARD, 'now'))).followed, 'tarjeta movida a Doing');
    assert.equal((await r.board.add(request(ISSUE, 'now'))).followed, 'issue asignado');
    const other = rig(mkdtempSync(join(dir, 'b-')));
    assert.equal((await other.board.add(request(ISSUE, 'now'))).followed, undefined);
    assert.equal((await other.board.add(request(issue(7)))).followed, undefined);
  }),
);

test(
  'a card or an issue that already has a task queued or under way is refused, saying which',
  withDir(async (dir) => {
    const r = rig(dir);
    await r.board.add(request(CARD));
    await r.board.add(request(ISSUE, 'now'));
    await assert.rejects(r.board.add(request(CARD)), (e: BoardError) => e.status === 409 && e.message === 'La tarjeta ya tiene una tarea en cola');
    await assert.rejects(r.board.add(request(ISSUE, 'now')), (e: BoardError) => e.status === 409 && e.message === 'El issue ya tiene una tarea en marcha');
    assert.equal(r.board.list.length, 2);
  }),
);

test(
  'an email already queued or under way is refused, saying which; the same Message-ID of another account, or an email in Done, is accepted',
  withDir(async (dir) => {
    const r = rig(dir);
    await r.board.add(request(mail('abc@x')));
    await r.board.add(request(mail('def@x'), 'now'));
    await assert.rejects(r.board.add(request(mail('abc@x'))), (e: BoardError) => e.status === 409 && e.message === 'El correo ya tiene una tarea en cola');
    await assert.rejects(r.board.add(request(mail('def@x'), 'now')), (e: BoardError) => e.status === 409 && e.message === 'El correo ya tiene una tarea en marcha');
    // Written as the client sends it, the same email is the same email.
    await assert.rejects(r.board.add(request(mail('<abc@x>', 'YO@example.com'))), (e: BoardError) => e.status === 409);
    assert.equal(r.board.list.length, 2);
    await r.board.add(request(mail('abc@x', 'otra@example.com')));
    const doing = r.board.list.find((t) => t.origin.kind === 'mail' && t.origin.messageId === 'def@x')!;
    await r.board.move(doing.id, 'done');
    await r.board.add(request(mail('def@x')));
    assert.equal(r.board.list.length, 4);
  }),
);

test(
  'an email is queued, and launched later, on a hub with no Trello and no GitHub account, reading nothing',
  withDir(async (dir) => {
    const r = rig(dir, { trelloReady: false, githubReady: false });
    const queued = await r.board.add(request(MAIL));
    assert.equal(queued.place, 1);
    assert.equal(queued.task.origin.kind === 'mail' && queued.task.origin.account, 'yo@example.com');
    await r.board.check();
    assert.equal(find(r, queued.task.id).column, 'doing');
    const now = await r.board.add(request(mail('def@x'), 'now'));
    assert.equal(now.task.column, 'doing');
    assert.deepEqual(r.calls, []);
    // The same hub still refuses a card and an issue it has no account for.
    await assert.rejects(r.board.add(request(CARD)), (e: BoardError) => e.status === 409);
    await assert.rejects(r.board.add(request(ISSUE)), (e: BoardError) => e.status === 409);
  }),
);

test(
  "an email's launch builds its item from the subject, honours «Saltarse los permisos», and nothing follows in a card or an issue",
  withDir(async (dir) => {
    const r = rig(dir);
    const { task, followed } = await r.board.add({ ...request(MAIL, 'now'), skipPermissions: true });
    assert.deepEqual(r.launched[0], {
      host: 'linux-box',
      req: { target: { folder: '~/shop' }, prompt: `Haz ${MAIL.url}`, name: 'Factura de diciembre', skipPermissions: true, agent: 'claude' },
      item: { kind: 'mail', title: 'Factura de diciembre' },
    });
    assert.equal(task.column, 'doing');
    assert.equal(followed, undefined);
    assert.deepEqual(task.warnings, []);
    assert.deepEqual(r.calls, []);
  }),
);

test(
  "an email task's worktree names its window, and a failed launch goes back to the Inbox with its error",
  withDir(async (dir) => {
    const r = rig(dir);
    await r.board.add({ ...request(MAIL, 'now'), worktree: 'feature/factura-de-diciembre' });
    assert.equal(r.launched[0].req.name, 'feat/factura-de-diciembre');
    r.fail.message = 'linux-box no está conectada';
    const failed = await r.board.add(request(mail('def@x'), 'now'));
    assert.equal(failed.task.column, 'inbox');
    assert.equal(failed.task.error, 'linux-box no está conectada');
  }),
);

test(
  'an email task is read back by a new board, and editing it keeps the prompt',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.paused = true;
    const { task } = await r.board.add({ ...request(MAIL), prompt: 'Revisa el correo https://mail.example.com/m/abc' });
    assert.deepEqual(rig(dir).board.list, [task]);
    assert.equal(JSON.parse(readFileSync(join(dir, 'tasks.json'), 'utf8')).tasks[0].origin.messageId, 'abc@mail.example.com');
    const edited = r.board.edit(task.id, { host: 'mac', target: { folder: '~/shop' }, prompt: 'Revisa el correo https://mail.example.com/m/abc' });
    assert.equal(edited.prompt, 'Revisa el correo https://mail.example.com/m/abc');
    assert.deepEqual(edited.origin, task.origin);
    assert.equal(edited.host, 'mac');
  }),
);

test(
  'a task on a machine or a folder the panel no longer has is refused, and one without the account its origin needs too',
  withDir(async (dir) => {
    const r = rig(dir, { trelloReady: false });
    await assert.rejects(r.board.add(request(ISSUE, 'queue', 'old-box')), (e: BoardError) => e.status === 400 && /old-box/.test(e.message));
    await assert.rejects(r.board.add({ ...request(ISSUE), target: { folder: '~/otra' } }), (e: BoardError) => e.status === 400 && /~\/otra/.test(e.message));
    await assert.rejects(r.board.add(request(CARD)), (e: BoardError) => e.status === 409);
    assert.equal(r.board.list.length, 0);
  }),
);

test(
  'a task on a number that is a pull request is refused with 400, queued or run now: no task, no window',
  withDir(async (dir) => {
    const r = rig(dir, { pullRequest: 43 });
    for (const run of ['queue', 'now'] as const) {
      await assert.rejects(r.board.add(request(issue(43), run)), (e: unknown) => e instanceof BoardError && e.status === 400 && /pull request/.test(e.message));
    }
    assert.equal(r.board.list.length, 0);
    assert.equal(r.launched.length, 0);
  }),
);

// ---------------------------------------------------------------- a failed launch, retrying, editing, removing

test(
  'a failed launch goes back to the Inbox with its error, the queue does not retry it, and «Reintentar» does',
  withDir(async (dir) => {
    const r = rig(dir);
    r.fail.message = 'linux-box no está conectada';
    const { task } = await r.board.add(request(ISSUE));
    await r.board.check();
    assert.equal(find(r, task.id).column, 'inbox');
    assert.equal(find(r, task.id).error, 'linux-box no está conectada');
    r.fail.message = null;
    await r.board.check();
    assert.equal(r.launched.length, 1);
    const retried = await r.board.run(task.id);
    assert.equal(retried.column, 'doing');
    assert.equal(retried.error, undefined);
  }),
);

test(
  'editing an Inbox task changes it, clears its error and puts it back in the queue at its place',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.paused = true;
    const first = (await r.board.add(request(issue(1)))).task;
    await r.board.add(request(issue(2)));
    r.fail.message = 'falló';
    await r.board.run(first.id);
    r.fail.message = null;
    const edited = r.board.edit(first.id, { host: 'mac', target: { folder: '~/shop' }, prompt: 'Otra vez' });
    assert.equal(edited.error, undefined);
    assert.equal(edited.host, 'mac');
    assert.equal(edited.prompt, 'Otra vez');
    assert.equal(r.board.list[0].id, first.id);
  }),
);

test(
  'only an Inbox task can be edited, and only an Inbox or Done task removed, which leaves its card or issue alone',
  withDir(async (dir) => {
    const r = rig(dir);
    const queued = (await r.board.add(request(issue(1)))).task;
    const running = (await r.board.add(request(issue(2), 'now'))).task;
    assert.throws(() => r.board.edit(running.id, { host: 'mac', target: { folder: '~/shop' }, prompt: 'x' }), (e: BoardError) => e.status === 409 && e.message === 'Solo se edita una tarea en cola');
    assert.throws(() => r.board.remove(running.id), (e: BoardError) => e.status === 409 && e.message === 'Una tarea en marcha no se quita: márcala como hecha');
    assert.throws(() => r.board.remove('nada'), (e: BoardError) => e.status === 404);
    const before = r.calls.length;
    r.board.remove(queued.id);
    assert.deepEqual(r.board.list.map((t) => t.id), [running.id]);
    assert.equal(r.calls.length, before);
  }),
);

// ---------------------------------------------------------------- «Limpiar»

/** A task launched into a window of its own and marked as done. */
async function finished(r: Rig, origin: Linked, host = 'linux-box'): Promise<string> {
  const { task } = await r.board.add(request(origin, 'now', host));
  await r.board.move(task.id, 'done');
  return task.id;
}

const idsOf = (tasks: BoardTask[]) => tasks.map((t) => t.id).sort();

test(
  'clearing Done removes the named done tasks in one change, from the files too, and tells nothing outside',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, agentIn('@9'));
    const session = only(r).id;
    await r.board.move(session, 'done');
    const onIssue = await finished(r, ISSUE);
    const onCard = await finished(r, CARD);
    const unnamed = await finished(r, MAIL);
    const reopened = await finished(r, issue(2));
    await r.board.move(reopened, 'doing');
    r.snapshots['linux-box'] = host([]);
    const calls = [...r.calls];
    let changes = 0;
    r.board.on('change', () => changes++);

    assert.deepEqual(r.board.clearDone([session, onIssue, onCard, onIssue, reopened, 'nada']), { removed: 3, open: 0, offline: 0 });

    assert.equal(changes, 1);
    assert.deepEqual(idsOf(r.board.list), [unnamed, reopened].sort());
    assert.deepEqual(idsOf(saved(join(dir, 'tasks.json'))), [unnamed, reopened].sort());
    assert.deepEqual(saved(sessionsFile(dir)), []);
    assert.deepEqual(r.calls, calls);
  }),
);

test(
  'clearing Done leaves the task whose agent is open or whose machine does not answer, and counts each',
  withDir(async (dir) => {
    const r = rig(dir);
    const open = await finished(r, issue(1));
    const closed = await finished(r, issue(2));
    const away = await finished(r, issue(3), 'mac');
    r.snapshots['linux-box'] = agentIn('@1');
    r.snapshots.mac = { ...r.snapshots.mac!, status: 'error' };

    assert.deepEqual(r.board.clearDone([open, closed, away]), { removed: 1, open: 1, offline: 1 });
    assert.deepEqual(idsOf(r.board.list), [open, away].sort());

    // Taken out of the panel, the machine has no window left to hold its task.
    delete r.snapshots.mac;
    assert.deepEqual(r.board.clearDone([away]), { removed: 1, open: 0, offline: 0 });
    assert.deepEqual(idsOf(r.board.list), [open]);
  }),
);

test(
  'clearing Done with nothing to remove tells nobody',
  withDir(async (dir) => {
    const r = rig(dir);
    const open = await finished(r, ISSUE);
    r.snapshots['linux-box'] = agentIn('@1');
    let changes = 0;
    r.board.on('change', () => changes++);
    assert.deepEqual(r.board.clearDone([open]), { removed: 0, open: 1, offline: 0 });
    assert.deepEqual(r.board.clearDone(['nada']), { removed: 0, open: 0, offline: 0 });
    assert.deepEqual(r.board.clearDone([]), { removed: 0, open: 0, offline: 0 });
    assert.equal(changes, 0);
  }),
);

test(
  'clearing Done leaves the agent of a removed orchestrator its name',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'tests:@2']));
    r.board.tie(at('@2'), at('@1'));
    const parent = childOf(r, '@1');
    await poll(r, running(['tests:@2']));
    assert.equal(find(r, parent.task).column, 'done');
    assert.deepEqual(r.board.clearDone([parent.task]), { removed: 1, open: 0, offline: 0 });
    assert.deepEqual(carded(r, '@2').parent, parent);
  }),
);

test(
  'clearing Done refuses a request that does not say which tasks, and removes none',
  withDir(async (dir) => {
    const r = rig(dir);
    const id = await finished(r, ISSUE);
    for (const ids of [undefined, null, id, {}, [1], [id, null]])
      assert.throws(() => r.board.clearDone(ids), (e: BoardError) => e.status === 400 && e.message === 'Falta la lista de las tareas que quitar', JSON.stringify(ids));
    assert.deepEqual(idsOf(r.board.list), [id]);
  }),
);

// ---------------------------------------------------------------- the queue

test(
  'the queue keeps the limits, and a machine at its limit lets a task of another one through',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.limits['linux-box'] = 1;
    const a = (await r.board.add(request(issue(1)))).task;
    const b = (await r.board.add(request(issue(2)))).task;
    const c = (await r.board.add(request(issue(3), 'queue', 'mac'))).task;
    await r.board.check();
    assert.equal(find(r, a.id).column, 'doing');
    assert.equal(find(r, b.id).column, 'inbox');
    assert.equal(find(r, b.id).waiting, 'linux-box está al límite (1/1 en curso)');
    assert.equal(find(r, c.id).column, 'doing');
  }),
);

test(
  'a queue paused launches nothing on its own',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.paused = true;
    await r.board.add(request(ISSUE));
    await r.board.check();
    assert.equal(r.launched.length, 0);
  }),
);

test(
  'a task whose folder left the panel gets an error on the next check and the next task launches',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.paused = true;
    const gone = (await r.board.add(request(issue(1)))).task;
    const next = (await r.board.add(request(issue(2)))).task;
    r.machines[0].folders = [];
    r.machines[0].folders.push('~/otra');
    r.board.edit(next.id, { host: 'linux-box', target: { folder: '~/otra' }, prompt: 'x' });
    r.settings.paused = false;
    await r.board.check();
    assert.match(find(r, gone.id).error ?? '', /La carpeta ~\/shop ya no está entre las de linux-box/);
    assert.equal(find(r, next.id).column, 'doing');
  }),
);

// ---------------------------------------------------------------- Done

test(
  'a Doing task moved to Done updates its origin once and keeps its warnings; back to Doing changes nothing in it',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(CARD, 'now'));
    const done = await r.board.move(task.id, 'done');
    assert.equal(done.column, 'done');
    assert.equal(done.doneAt, r.clock.now);
    assert.deepEqual(done.warnings, ['No hay una lista «Done» en este tablero: la tarjeta se queda donde estaba.']);
    assert.equal(r.calls.filter((c) => c.startsWith('trello done')).length, 1);
    const back = await r.board.move(task.id, 'doing');
    assert.equal(back.column, 'doing');
    assert.equal(back.doneAt, undefined);
    assert.equal(r.calls.filter((c) => c.startsWith('trello done')).length, 1);
    await assert.rejects(r.board.move(task.id, 'doing'), (e: BoardError) => e.status === 400);
    await assert.rejects(r.board.move(task.id, 'inbox'), (e: BoardError) => e.status === 400 && e.message === 'Una tarea solo se puede marcar como hecha o reabrir');
  }),
);

test(
  'an email task reaching Done, by hand or by its window closing, tells no service and keeps no warning',
  withDir(async (dir) => {
    const r = rig(dir);
    const byHand = (await r.board.add(request(MAIL, 'now'))).task;
    const done = await r.board.move(byHand.id, 'done');
    assert.equal(done.column, 'done');
    assert.deepEqual(done.warnings, []);
    const byWindow = (await r.board.add(request(mail('def@x'), 'now'))).task;
    await r.board.machineChanged('linux-box', host(['@2']));
    await r.board.machineChanged('linux-box', host([]));
    assert.equal(find(r, byWindow.id).column, 'done');
    assert.deepEqual(find(r, byWindow.id).warnings, []);
    assert.deepEqual(r.calls, []);
  }),
);

test(
  "a task's window closing on the same tmux server moves it to Done and closes its issue",
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(ISSUE, 'now'));
    await r.board.machineChanged('linux-box', host(['@1']));
    assert.equal(find(r, task.id).column, 'doing');
    await r.board.machineChanged('linux-box', host([]));
    assert.equal(find(r, task.id).column, 'done');
    assert.ok(r.calls.includes('github done acme/shop#42'));
  }),
);

test(
  "a restarted tmux server leaves the task in Doing as lost, until its window is seen again",
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(ISSUE, 'now'));
    await r.board.machineChanged('linux-box', host(['@1']));
    await r.board.machineChanged('linux-box', host([], 200));
    assert.equal(find(r, task.id).column, 'doing');
    assert.equal(find(r, task.id).windowLost, true);
    await r.board.machineChanged('linux-box', host([], 100, 'error'));
    assert.equal(find(r, task.id).column, 'doing');
    await r.board.machineChanged('linux-box', host(['@1']));
    assert.equal(find(r, task.id).windowLost, undefined);
  }),
);

test(
  'a task moved back to Doing with its window closed stays in Doing as lost and its issue is closed once; one with its window open closes by it again',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(ISSUE, 'now'));
    await r.board.machineChanged('linux-box', host(['@1']));
    await r.board.machineChanged('linux-box', host([]));
    assert.equal(find(r, task.id).column, 'done');
    const back = await r.board.move(task.id, 'doing');
    assert.equal(back.windowLost, true);
    await r.board.machineChanged('linux-box', host(['@9']));
    assert.equal(find(r, task.id).column, 'doing');
    assert.equal(r.calls.filter((c) => c === 'github done acme/shop#42').length, 1);

    const other = (await r.board.add(request(issue(7), 'now'))).task;
    await r.board.machineChanged('linux-box', host(['@2']));
    await r.board.move(other.id, 'done');
    r.snapshots['linux-box'] = host(['@2']);
    assert.equal((await r.board.move(other.id, 'doing')).windowLost, undefined);
    await r.board.machineChanged('linux-box', host([]));
    assert.equal(find(r, other.id).column, 'done');
  }),
);

test(
  'Done is emptied of the tasks that reached it more than 7 days ago, without touching their origin',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(ISSUE, 'now'));
    await r.board.move(task.id, 'done');
    const before = r.calls.length;
    r.clock.now += 7 * 86_400_000 + 60_000;
    await r.board.check();
    assert.deepEqual(r.board.list, []);
    assert.equal(r.calls.length, before);
  }),
);

test(
  'a check woken by every change of the board, as the hub wires it, launches each queued task once',
  withDir(async (dir) => {
    const r = rig(dir);
    const settled: Promise<void>[] = [];
    r.board.on('change', () => settled.push(r.board.check()));
    r.settings.paused = true;
    await r.board.add(request(issue(1)));
    await r.board.add(request(issue(2), 'queue', 'mac'));
    await Promise.all(settled);
    assert.equal(find(r, r.board.list[0].id).waiting, 'la cola está en pausa');
    // Resuming clears the waiting reasons, a change saved before the launch.
    r.settings.paused = false;
    await r.board.check();
    await Promise.all(settled);
    assert.deepEqual(
      r.launched.map((l) => `${l.host} ${l.req.prompt}`),
      [`linux-box Haz ${issue(1).url}`, `mac Haz ${issue(2).url}`],
    );
    assert.deepEqual(
      r.board.list.map((t) => t.column),
      ['doing', 'doing'],
    );
  }),
);

// ---------------------------------------------------------------- tasks written by hand

/** A task written by hand, as the panel sends it: nothing but its kind. */
const written = (prompt: string, over: { run?: 'queue' | 'now'; worktree?: string } = {}) => ({
  origin: { kind: 'own' as const },
  host: 'linux-box',
  target: { folder: '~/shop' },
  prompt,
  run: 'queue' as const,
  ...over,
});

test(
  'a task written by hand is kept under the first line of its prompt, whatever title is sent with it, and two equal ones are two tasks',
  withDir(async (dir) => {
    const r = rig(dir);
    const prompt = '\n  Quita los avisos del build  \n\nUno\nDos\nTres';
    const { task, place } = await r.board.add({ ...written(prompt), origin: { kind: 'own', title: 'Otro nombre' } });
    assert.deepEqual(task.origin, { kind: 'own', title: 'Quita los avisos del build' });
    assert.equal(task.prompt, prompt.trim());
    assert.equal(place, 1);
    assert.equal((await r.board.add(written(prompt))).place, 2);
    assert.deepEqual(new TaskBoard(dir, {} as BoardDeps).list.map((t) => t.origin), r.board.list.map((t) => t.origin));
  }),
);

test(
  'a task written by hand with no text is refused, with a new worktree too, and nothing is kept',
  withDir(async (dir) => {
    const r = rig(dir);
    for (const raw of [written(''), written('  \n '), written('', { worktree: 'feature/quita-los-avisos' }), written('\u0001\u0002')]) {
      await assert.rejects(r.board.add(raw), (err: unknown) => err instanceof BoardError && err.status === 400 && err.message === 'Falta el prompt', JSON.stringify(raw.prompt));
    }
    assert.deepEqual(r.board.list, []);
  }),
);

test(
  'a task written by hand is named after its new text on edit, and an edit that leaves it without text changes nothing',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(written('Quita los avisos del build'));
    const edit = { host: 'linux-box', target: { folder: '~/shop' } };
    assert.deepEqual(r.board.edit(task.id, { ...edit, prompt: 'Quita los avisos de los tests\ny nada más' }).origin, { kind: 'own', title: 'Quita los avisos de los tests' });
    const before = r.board.list;
    assert.throws(
      () => r.board.edit(task.id, { ...edit, prompt: '', worktree: 'feature/quita-los-avisos' }),
      (err: unknown) => err instanceof BoardError && err.status === 400 && err.message === 'Falta el prompt',
    );
    assert.deepEqual(r.board.list, before);
  }),
);

test(
  'an edit of a task on a card keeps the title of its card',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(CARD));
    assert.deepEqual(r.board.edit(task.id, { host: 'linux-box', target: { folder: '~/shop' }, prompt: 'Otra cosa' }).origin, CARD);
  }),
);

test(
  'with neither a Trello nor a GitHub account a task written by hand is taken and the queue launches it, reading and telling nothing outside',
  withDir(async (dir) => {
    const r = rig(dir, { trelloReady: false, githubReady: false });
    const { task } = await r.board.add(written('Quita los avisos del build\nen los tres paquetes'));
    await r.board.check();
    assert.equal(find(r, task.id).column, 'doing');
    assert.deepEqual(find(r, task.id).warnings, []);
    assert.deepEqual(r.launched, [
      {
        host: 'linux-box',
        req: { target: { folder: '~/shop' }, prompt: 'Quita los avisos del build\nen los tres paquetes', name: 'Quita los avisos del build', skipPermissions: false, agent: 'claude' },
        item: { kind: 'own', title: 'Quita los avisos del build' },
      },
    ]);
    assert.deepEqual(r.calls, []);
  }),
);

test(
  'a task written by hand in Doing stays there after its turn, and reaches Done when its window closes, touching no card or issue',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(written('Quita los avisos del build', { run: 'now' }));
    await poll(r, showing('busy'));
    await poll(r, showing('done'));
    await wait(r, 600_000);
    assert.equal(find(r, task.id).column, 'doing');
    await poll(r, machine([]));
    const done = find(r, task.id);
    assert.deepEqual([done.column, done.warnings, r.calls], ['done', [], []]);
  }),
);

test(
  'only a caller allowed to write tasks by hand can add one: the others are refused with 400 and the board is unchanged',
  withDir(async (dir) => {
    const r = rig(dir);
    await assert.rejects(r.board.add(written('Pasa los tests'), ['trello', 'github', 'mail']), (err: unknown) => err instanceof BoardError && err.status === 400 && /a mano/.test(err.message));
    assert.deepEqual(r.board.list, []);
    assert.equal((await r.board.add(request(MAIL), ['trello', 'github', 'mail'])).place, 1);
  }),
);

test(
  'the board has no maximum: it takes a task with 200 already between Inbox and Doing',
  withDir(async (dir) => {
    const r = rig(dir);
    await r.board.add(written('Tarea en Doing', { run: 'now' }));
    for (let i = 1; i < 200; i++) await r.board.add(written(`Tarea ${i}`));
    assert.equal((await r.board.add(written('Una más'))).place, 200);
    assert.equal(r.board.list.length, 201);
  }),
);

// The sessions: the cards the hub writes for the windows with an agent that no task launched.

const agentPane = (id: string, over: Partial<PaneInfo> = {}) => ({ id, agent: 'claude', state: 'busy', path: '/home/dev/shop', ...over }) as PaneInfo;
const shellPane = (id: string) => ({ id, agent: null, state: null, path: '/home/dev' }) as PaneInfo;
const win = (id: string, panes: PaneInfo[], name = 'claude'): WindowInfo => ({ id, index: 0, name, active: false, icon: '', state: null, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes });
/** `linux-box` as a poll sees it, with these windows in its space `shop`. */
const machine = (windows: WindowInfo[], over: Partial<HostInfo> = {}): HostInfo => ({ ...host([]), sessions: [{ id: '$1', name: 'shop', num: 1, icon: '', attached: 0, created: 0, windows }], ...over });
/** A poll of a machine: its snapshot becomes `info` and the board hears of it. */
async function poll(r: Rig, info: HostInfo, id = 'linux-box'): Promise<void> {
  r.snapshots[id] = info;
  await r.board.machineChanged(id, info);
}
const sessionsFile = (dir: string) => join(dir, 'task-sessions.json');
const saved = (path: string) => (JSON.parse(readFileSync(path, 'utf8')) as { tasks: BoardTask[] }).tasks;
/** The one card of the board. */
function only(r: Rig): BoardTask {
  assert.equal(r.board.list.length, 1, r.board.list.map((t) => t.origin.title).join());
  return r.board.list[0];
}

test(
  'a window with an agent gets one card in Doing, kept apart from the tasks and written only when it changes',
  withDir(async (dir) => {
    const r = rig(dir);
    let changes = 0;
    r.board.on('change', () => changes++);
    await poll(r, machine([win('@1', [agentPane('%1')]), win('@2', [shellPane('%2')], 'zsh')]));
    const card = only(r);
    assert.deepEqual(card, {
      id: card.id,
      origin: { kind: 'session', title: 'claude' },
      host: 'linux-box',
      target: { folder: '/home/dev/shop' },
      prompt: '',
      skipPermissions: false,
      agent: 'claude',
      column: 'doing',
      addedAt: r.clock.now,
      doingAt: r.clock.now,
      window: { session: '$1', space: 'shop', window: '@1', windowName: 'claude', pane: '%1', serverPid: 100 },
      windowSeen: true,
      warnings: [],
      moved: { column: 'working', at: r.clock.now },
    });
    assert.deepEqual(saved(sessionsFile(dir)), [card]);
    assert.ok(!existsSync(join(dir, 'tasks.json')), 'the sessions never reach tasks.json');
    assert.equal(statSync(sessionsFile(dir)).mode & 0o777, 0o600);

    // The same again, with other states, is no change: nothing is written or told.
    const ino = statSync(sessionsFile(dir)).ino;
    await poll(r, machine([win('@1', [agentPane('%1', { state: 'idle' })])]));
    assert.equal(changes, 1);
    await r.board.add(written('Pasa los tests'));
    assert.equal(statSync(sessionsFile(dir)).ino, ino);
    assert.deepEqual(saved(join(dir, 'tasks.json')).map((t) => t.origin.kind), ['own']);
  }),
);

test(
  "a session's card follows its window's name, space, folder, branch and agent",
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, machine([win('@1', [agentPane('%1')])]));
    const id = only(r).id;
    const renamed = machine([win('@1', [agentPane('%1', { agent: 'copilot', path: '/home/dev/web', git: { branch: 'feat/login' } })], 'Arreglar el login')]);
    renamed.sessions[0].name = 'web';
    await poll(r, renamed);
    const card = only(r);
    assert.equal(card.id, id);
    assert.deepEqual(card.origin, { kind: 'session', title: 'Arreglar el login' });
    assert.deepEqual([card.target, card.agent, card.git, card.window?.space, card.window?.windowName], [{ folder: '/home/dev/web' }, 'copilot', { branch: 'feat/login' }, 'web', 'Arreglar el login']);
    assert.deepEqual(saved(sessionsFile(dir)), [card]);
    // The branch is read apart from the panes: a snapshot without it, as after a restart, forgets nothing.
    renamed.sessions[0].windows[0].panes[0].git = undefined;
    await poll(r, renamed);
    assert.deepEqual(only(r).git, { branch: 'feat/login' });
    // In another folder, the branch is that folder's.
    renamed.sessions[0].windows[0].panes[0].path = '/home/dev';
    await poll(r, renamed);
    assert.equal(only(r).git, undefined);
  }),
);

test(
  'the cards of the sessions are there again after a restart of the hub, with their times and no second one',
  withDir(async (dir) => {
    const first = rig(dir);
    const two = machine([win('@1', [agentPane('%1')]), win('@2', [agentPane('%2')])]);
    await poll(first, two);
    const before = first.board.list;
    assert.equal(before.length, 2);
    const r = rig(dir);
    r.clock.now += 3_600_000;
    assert.deepEqual(r.board.list, before);
    await poll(r, two);
    assert.deepEqual(r.board.list, before);
  }),
);

test(
  'a poll in the middle of a launch leaves one card, and the other machines keep getting theirs',
  withDir(async (dir) => {
    const r = rig(dir);
    const launched = machine([win('@1', [agentPane('%1')])]);
    r.during.run = async () => {
      await poll(r, launched);
      await poll(r, { ...machine([win('@7', [agentPane('%7')])]), id: 'mac', name: 'mac' }, 'mac');
    };
    const { task } = await r.board.add(request(MAIL, 'now'));
    assert.deepEqual(r.board.list.map((t) => [t.host, t.origin.kind]), [['linux-box', 'mail'], ['mac', 'session']]);
    await poll(r, launched);
    assert.equal(r.board.list.length, 2);
    assert.equal(find(r, task.id).window?.window, '@1');
  }),
);

test(
  'the end of a launch drops the session that was on its window',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, machine([win('@1', [agentPane('%1')])]));
    const { task } = await r.board.add(request(MAIL, 'now'));
    assert.equal(only(r).id, task.id);
    assert.deepEqual(saved(sessionsFile(dir)), []);
  }),
);

test(
  'a launch that fails once its window is open leaves that window a card, with no other poll',
  withDir(async (dir) => {
    const r = rig(dir);
    r.during.run = () => poll(r, machine([win('@1', [agentPane('%1')])]));
    r.fail.message = 'No se pudo escribir el prompt';
    await r.board.add(request(MAIL, 'now'));
    assert.deepEqual(r.board.list.map((t) => [t.column, t.origin.kind]), [['inbox', 'mail'], ['doing', 'session']]);
  }),
);

test(
  'a damaged task-sessions.json is put aside, the tasks stay and the cards come back',
  withDir(async (dir) => {
    await rig(dir).board.add(written('Pasa los tests'));
    writeFileSync(sessionsFile(dir), '{"tasks": [');
    const r = rig(dir);
    assert.deepEqual(r.board.list.map((t) => t.origin.kind), ['own']);
    assert.ok(existsSync(`${sessionsFile(dir)}.corrupt-${r.clock.now}`));
    await poll(r, machine([win('@1', [agentPane('%1')])]));
    assert.deepEqual(saved(sessionsFile(dir)).map((t) => t.origin.kind), ['session']);
  }),
);

/** Time passes and the hub looks at its machines again, with no new poll. */
async function wait(r: Rig, ms: number): Promise<void> {
  r.clock.now += ms;
  await r.board.look();
}
const agentIn = (...ids: string[]) => machine(ids.map((id) => win(id, [agentPane(id.replace('@', '%'))])));
const shellIn = (...ids: string[]) => machine(ids.map((id) => win(id, [shellPane(id.replace('@', '%'))])));
const columns = (r: Rig) => r.board.list.map((t) => t.column);

test(
  'a session whose window closes reaches Done with what it last showed, telling nothing outside',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, machine([win('@1', [agentPane('%1', { git: { branch: 'main' } })], 'Arreglar el login')]));
    r.clock.now += 60_000;
    await poll(r, machine([]));
    const card = only(r);
    assert.deepEqual(
      [card.column, card.doneAt, card.origin.title, card.target, card.agent, card.git, card.window?.space],
      ['done', r.clock.now, 'Arreglar el login', { folder: '/home/dev/shop' }, 'claude', { branch: 'main' }, 'shop'],
    );
    assert.deepEqual(card.warnings, []);
    assert.deepEqual(r.calls, []);
    assert.deepEqual(saved(sessionsFile(dir)), [card]);
  }),
);

test(
  'a session ends when its tmux server is another one, and the windows restored with an agent get new ones; with no server, it ends too',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, agentIn('@1', '@2'));
    await poll(r, { ...agentIn('@1', '@2'), serverPid: 200 });
    assert.deepEqual(columns(r), ['done', 'done', 'doing', 'doing']);
    await poll(r, { ...machine([]), serverPid: undefined, sessions: [] });
    assert.deepEqual(columns(r), ['done', 'done', 'done', 'done']);
  }),
);

test(
  'a session whose agent has been gone for 30 s reaches Done, and one whose agent comes back sooner never leaves Doing',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, agentIn('@1'));
    await poll(r, shellIn('@1'));
    await wait(r, 29_000);
    assert.deepEqual(columns(r), ['doing']);
    await poll(r, agentIn('@1'));
    await poll(r, shellIn('@1'));
    // The half minute starts again.
    await wait(r, 29_000);
    assert.deepEqual(columns(r), ['doing']);
    await wait(r, 1000);
    assert.deepEqual(columns(r), ['done']);
  }),
);

test(
  'a session in Done follows its window too while its agent is there',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, machine([win('@1', [agentPane('%1', { state: 'idle' })])]));
    await r.board.move(only(r).id, 'done');
    await poll(r, machine([win('@1', [agentPane('%1', { state: 'idle' })], 'Arreglar el login')]));
    assert.deepEqual([only(r).column, only(r).origin.title], ['done', 'Arreglar el login']);
  }),
);

test(
  'the card of a new session is no launch, so it makes no notice and leaves nothing in «Actividad»',
  withDir(async (dir) => {
    const r = rig(dir);
    let launches = 0;
    r.board.on('launch', () => launches++);
    await r.board.add(request(ISSUE, 'now'));
    assert.equal(launches, 1);
    await poll(r, machine([win('@1', [agentPane('%1')]), win('@7', [agentPane('%7')])]));
    assert.equal(r.board.list.length, 2);
    assert.equal(launches, 1);
  }),
);

test(
  "a session whose agent quit keeps the name its window had with it, not that of the shell left there",
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, machine([win('@1', [agentPane('%1')], 'Arreglar el login')]));
    await poll(r, machine([win('@1', [shellPane('%1')], 'bash')]));
    assert.equal(only(r).origin.title, 'Arreglar el login');
    await wait(r, 30_000);
    assert.deepEqual([only(r).column, only(r).origin.title], ['done', 'Arreglar el login']);
  }),
);

test(
  'a machine that does not answer leaves its sessions in Doing, and the time it is away does not count',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, agentIn('@1'));
    await poll(r, shellIn('@1'));
    await poll(r, { ...shellIn('@1'), status: 'error' });
    await wait(r, 600_000);
    assert.deepEqual(columns(r), ['doing']);
    await poll(r, shellIn('@1'));
    await wait(r, 29_000);
    assert.deepEqual(columns(r), ['doing']);
    await poll(r, { ...machine([]), status: 'error' });
    assert.deepEqual(columns(r), ['doing']);
  }),
);

test(
  'the sessions of a machine taken out of the panel reach Done, and the others stay',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, agentIn('@1'));
    await poll(r, { ...agentIn('@7'), id: 'mac', name: 'mac' }, 'mac');
    delete r.snapshots['linux-box'];
    r.machines.splice(0, 1);
    await r.board.look();
    assert.deepEqual(r.board.list.map((t) => [t.host, t.column]), [['linux-box', 'done'], ['mac', 'doing']]);
  }),
);

test(
  '«Marcar como hecha» ends a session, and only one whose window is still open goes back to Doing',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, agentIn('@1'));
    const { id } = only(r);
    await r.board.move(id, 'done');
    // Its window goes on as it was: no second card.
    await poll(r, agentIn('@1'));
    assert.deepEqual(columns(r), ['done']);
    assert.equal((await r.board.move(id, 'doing')).column, 'doing');
    await poll(r, machine([]));
    await assert.rejects(r.board.move(id, 'doing'), (e: BoardError) => e.status === 409 && e.message === 'Su agente ya no está abierto');
    assert.deepEqual(columns(r), ['done']);
    assert.deepEqual(r.calls, []);
  }),
);

test(
  'a launched task keeps its own rules: an agent gone does not end it, and another tmux server leaves it in Doing',
  withDir(async (dir) => {
    const r = rig(dir);
    await r.board.add(request(MAIL, 'now'));
    await poll(r, shellIn('@1'));
    await wait(r, 600_000);
    assert.deepEqual(columns(r), ['doing']);
    await poll(r, { ...machine([]), serverPid: 200 });
    assert.deepEqual([only(r).column, only(r).windowLost], ['doing', true]);
  }),
);

test(
  'the queue counts the sessions of a machine as tasks in course',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.limits['linux-box'] = 1;
    await poll(r, agentIn('@1'));
    const { task } = await r.board.add(request(MAIL));
    await r.board.check();
    assert.equal(r.launched.length, 0);
    assert.match(find(r, task.id).waiting ?? '', /linux-box/);
  }),
);

test(
  'a task in Done whose window is open with an agent is neither removed nor expired, nor expired while its machine does not answer',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, agentIn('@1'));
    const { id } = only(r);
    await r.board.move(id, 'done');
    assert.throws(() => r.board.remove(id), (e: BoardError) => e.status === 409 && e.message === 'Su agente sigue abierto: ciérralo antes de quitarla');
    r.clock.now += 8 * 86_400_000;
    await r.board.check();
    r.snapshots['linux-box'] = { ...shellIn('@1'), status: 'error' };
    await r.board.check();
    assert.deepEqual(columns(r), ['done']);
    r.snapshots['linux-box'] = shellIn('@1');
    await r.board.check();
    assert.deepEqual(columns(r), []);
    assert.deepEqual(saved(sessionsFile(dir)), []);
  }),
);

test(
  'a launched task in Done whose window is open with an agent is not removed either, and one with a shell is',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(MAIL, 'now'));
    await poll(r, agentIn('@1'));
    await r.board.move(task.id, 'done');
    assert.throws(() => r.board.remove(task.id), (e: BoardError) => e.status === 409);
    await poll(r, shellIn('@1'));
    r.board.remove(task.id);
    assert.deepEqual(columns(r), []);
  }),
);

/** A poll of a window `@1` whose agent is in that state. */
const showing = (state: PaneState) => machine([win('@1', [agentPane('%1', { state })])]);
const outside = (r: Rig) => r.calls.filter((c) => / done /.test(c));

test(
  'a session in Done goes back to Doing when its agent, after stopping, works or asks again',
  withDir(async (dir) => {
    for (const again of ['busy', 'question', 'attention'] as const) {
      const r = rig(dir);
      await poll(r, showing('busy'));
      const { id } = only(r);
      await r.board.move(id, 'done');
      // What was under way when it got there brings nothing back.
      await poll(r, showing('busy'));
      await poll(r, showing('attention'));
      assert.equal(find(r, id).column, 'done');
      await poll(r, showing('done'));
      assert.equal(find(r, id).column, 'done');
      await poll(r, showing(again));
      const back = find(r, id);
      assert.deepEqual([back.column, back.doneAt, back.underway, back.emptied], ['doing', undefined, undefined, undefined], again);
      await r.board.move(id, 'done');
      await poll(r, machine([]));
      r.board.remove(id);
    }
  }),
);

test(
  'the turn under way when the owner marks a task done does not bring it back, nor a permission within it',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(request(ISSUE, 'now'));
    await poll(r, showing('busy'));
    await r.board.move(task.id, 'done');
    for (const state of ['attention', 'busy', 'done'] as const) await poll(r, showing(state));
    await wait(r, 600_000);
    assert.equal(find(r, task.id).column, 'done');
  }),
);

test(
  'an agent that starts in a window after having none brings its task back, even while it waits',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, showing('busy'));
    const { id } = only(r);
    await poll(r, shellIn('@1'));
    await wait(r, 30_000);
    assert.equal(only(r).column, 'done');
    await poll(r, showing('idle'));
    assert.deepEqual([only(r).id, only(r).column], [id, 'doing']);
    // Done by hand: an agent that restarts is the same one, one that starts after half a minute is not.
    await r.board.move(id, 'done');
    await poll(r, showing('idle'));
    await poll(r, shellIn('@1'));
    await wait(r, 29_000);
    await poll(r, showing('idle'));
    assert.equal(only(r).column, 'done');
    await poll(r, shellIn('@1'));
    await wait(r, 30_000);
    assert.equal(only(r).column, 'done');
    await poll(r, showing('idle'));
    assert.equal(only(r).column, 'doing');
  }),
);

test(
  'neither a restart of the hub nor a machine that comes back after not answering brings a task back',
  withDir(async (dir) => {
    const first = rig(dir);
    await poll(first, showing('busy'));
    await first.board.move(only(first).id, 'done');
    const r = rig(dir);
    await poll(r, showing('busy'));
    await poll(r, { ...showing('busy'), status: 'error' });
    await poll(r, showing('busy'));
    assert.equal(only(r).column, 'done');
    await poll(r, showing('idle'));
    const again = rig(dir);
    await poll(again, showing('idle'));
    assert.equal(only(again).column, 'done');
    // The time it is away is not time with no agent.
    await poll(again, shellIn('@1'));
    await poll(again, { ...shellIn('@1'), status: 'error' });
    await wait(again, 600_000);
    await poll(again, shellIn('@1'));
    await poll(again, showing('idle'));
    assert.equal(only(again).column, 'done');
  }),
);

test(
  'the tasks in Done of a data folder of an earlier version come back on no first poll',
  withDir(async (dir) => {
    const done = (id: string, window: string, pane: string): BoardTask => ({
      id,
      origin: ISSUE,
      host: 'linux-box',
      target: { folder: '~/shop' },
      prompt: 'Arregla el login',
      skipPermissions: false,
      agent: 'claude',
      column: 'done',
      addedAt: 1,
      doneAt: Date.parse('2026-12-05T10:00:00Z'),
      window: { session: '$1', space: 'shop', window, windowName: 'Login', pane, serverPid: 100 },
      windowSeen: true,
      warnings: [],
    });
    writeFileSync(join(dir, 'tasks.json'), JSON.stringify({ tasks: [done('working', '@1', '%1'), done('waiting', '@2', '%2'), done('empty', '@3', '%3')] }));
    const r = rig(dir);
    await poll(r, machine([win('@1', [agentPane('%1')]), win('@2', [agentPane('%2', { state: 'idle' })]), win('@3', [shellPane('%3')])]));
    await wait(r, 600_000);
    assert.deepEqual(r.board.list.map((t) => [t.id, t.column, t.underway, t.emptied]), [['working', 'done', ['%1'], undefined], ['waiting', 'done', [], undefined], ['empty', 'done', undefined, true]]);
  }),
);

test(
  'a task that came back by itself tells its card or issue nothing when it reaches Done again, unless the owner moved it back',
  withDir(async (dir) => {
    for (const origin of [CARD, ISSUE]) {
      const r = rig(dir);
      r.settings.paused = true;
      const { task } = await r.board.add(request(origin, 'now'));
      await poll(r, machine([win('@1', [agentPane('%1')])]));
      await r.board.move(task.id, 'done');
      assert.equal(outside(r).length, 1);
      await poll(r, showing('idle'));
      await poll(r, showing('busy'));
      assert.equal(find(r, task.id).column, 'doing');
      await poll(r, machine([]));
      assert.equal(find(r, task.id).column, 'done');
      assert.equal(outside(r).length, 1, origin.kind);
      // Moved back by the owner, it is as before: its next Done tells.
      await poll(r, showing('idle'));
      await r.board.move(task.id, 'doing');
      await r.board.move(task.id, 'done');
      assert.equal(outside(r).length, 2, origin.kind);
      await poll(r, machine([]));
      r.board.remove(task.id);
    }
  }),
);

test(
  "a window with two agents keeps its card's folder and agent while the pane they come from has one, whichever is the more urgent",
  withDir(async (dir) => {
    const r = rig(dir);
    const two = (first: PaneState, second: PaneState) => machine([win('@1', [agentPane('%1', { state: first }), agentPane('%2', { state: second, agent: 'copilot', path: '/home/dev/blog' })])]);
    await poll(r, two('busy', 'idle'));
    let changes = 0;
    r.board.on('change', () => changes++);
    for (const [first, second] of [['idle', 'question'], ['busy', 'idle'], ['done', 'busy']] as const) await poll(r, two(first, second));
    assert.equal(changes, 0);
    assert.deepEqual([only(r).target, only(r).agent, only(r).window?.pane], [{ folder: '/home/dev/shop' }, 'claude', '%1']);
    // Its pane gone, the card takes the other agent's.
    await poll(r, machine([win('@1', [shellPane('%1'), agentPane('%2', { agent: 'copilot', path: '/home/dev/blog' })])]));
    assert.deepEqual([only(r).target, only(r).agent, only(r).window?.pane], [{ folder: '/home/dev/blog' }, 'copilot', '%2']);
  }),
);

// A window with several agents, on the way back to Doing.

/** A poll of window `@1` with these panes: the state of each one's agent, or a shell. */
const panes = (states: Record<string, PaneState | 'shell'>) => machine([win('@1', Object.entries(states).map(([id, s]) => (s === 'shell' ? shellPane(id) : agentPane(id, { state: s }))))]);

/** The hub of `r` started again: the same data folder, clock and machines. */
function restarted(r: Rig): Rig {
  const next = rig(r.dir);
  next.clock.now = r.clock.now;
  Object.assign(next.snapshots, r.snapshots);
  return next;
}

/** A board whose every poll of window `@1` comes, with `restarts`, after a restart of the hub. */
function watched(dir: string, restarts: boolean) {
  let r = rig(dir);
  return {
    get r() {
      return r;
    },
    async see(states: Record<string, PaneState | 'shell'>): Promise<void> {
      if (restarts) r = restarted(r);
      await poll(r, panes(states));
    },
    column: () => only(r).column,
  };
}

/** The scenario with one hub, and with one that restarts before every poll: what it learns of a task in Done is saved. */
const restartsOrNot = (fn: (w: ReturnType<typeof watched>, restarts: string) => Promise<void>) => async () => {
  for (const restarts of [false, true]) await withDir((dir) => fn(watched(dir, restarts), restarts ? 'with restarts' : 'one hub'))();
};

test(
  'a session in Done comes back when one of its agents asks or works again, though another never stops',
  restartsOrNot(async (w, how) => {
    for (const again of ['busy', 'question', 'attention'] as const) {
      await w.see({ '%1': 'busy', '%2': 'busy' });
      const { id } = only(w.r);
      await w.r.board.move(id, 'done');
      // The first look reads what the owner saw, and what was under way then brings nothing back.
      await w.r.board.look();
      await w.see({ '%1': 'busy', '%2': 'busy' });
      await w.see({ '%1': 'busy', '%2': 'done' });
      assert.equal(w.column(), 'done', how);
      await w.see({ '%1': 'busy', '%2': again });
      assert.equal(w.column(), 'doing', `${how}, ${again}`);
      await w.r.board.move(id, 'done');
      await w.see({});
      w.r.board.remove(id);
    }
  }),
);

test(
  'a launched task in Done stays there while another agent of its window works, and comes back when its own works again',
  restartsOrNot(async (w, how) => {
    await w.r.board.add(request(MAIL, 'now'));
    await w.see({ '%1': 'idle' });
    await w.r.board.move(only(w.r).id, 'done');
    await w.r.board.look();
    // The owner opens another agent beside it.
    for (const beside of ['busy', 'question', 'done', 'busy'] as const) {
      await w.see({ '%1': 'idle', '%2': beside });
      assert.equal(w.column(), 'done', `${how}, ${beside}`);
    }
    await w.see({ '%1': 'busy', '%2': 'busy' });
    assert.equal(w.column(), 'doing', how);
  }),
);

test(
  'a launched task whose pane has no agent any more comes back by the new work of another one, not by the work under way',
  async () => {
    for (const own of ['shell', 'closed'] as const) {
      // The other one has been at work since before Done, or started a turn after it.
      for (const since of ['before', 'after'] as const) {
        await restartsOrNot(async (w, how) => {
          const about = `${how}, ${own}, ${since}`;
          const without = (two: PaneState): Record<string, PaneState | 'shell'> => (own === 'shell' ? { '%1': 'shell', '%2': two } : { '%2': two });
          await w.r.board.add(request(MAIL, 'now'));
          await w.see({ '%1': 'idle', '%2': since === 'before' ? 'busy' : 'idle' });
          await w.r.board.move(only(w.r).id, 'done');
          await w.r.board.look();
          await w.see({ '%1': 'idle', '%2': 'busy' });
          await w.see(without('busy'));
          assert.equal(w.column(), 'done', about);
          await w.see(without('done'));
          assert.equal(w.column(), 'done', about);
          await w.see(without('busy'));
          assert.equal(w.column(), 'doing', about);
        })();
      }
    }
  },
);

test(
  "a task marked done with another agent at work comes back at its agent's next request, and not in the turn under way",
  restartsOrNot(async (w, how) => {
    await w.r.board.add(request(ISSUE, 'now'));
    await w.see({ '%1': 'busy', '%2': 'busy' });
    await w.r.board.move(only(w.r).id, 'done');
    await w.r.board.look();
    for (const [own, other] of [['attention', 'busy'], ['busy', 'done'], ['done', 'busy']] as const) {
      await w.see({ '%1': own, '%2': other });
      assert.equal(w.column(), 'done', `${how}, ${own} ${other}`);
    }
    // The other one never stops again: its own next request is enough.
    await w.see({ '%1': 'busy', '%2': 'busy' });
    assert.equal(w.column(), 'doing', how);
  }),
);

test(
  'an agent in a new pane that is already at work brings a session back, also in the place of one that was at work',
  restartsOrNot(async (w, how) => {
    const others: Record<string, PaneState>[] = [{ '%1': 'idle' }, {}];
    for (const rest of others) {
      await w.see({ '%1': 'busy' });
      const { id } = only(w.r);
      await w.r.board.move(id, 'done');
      await w.r.board.look();
      await w.see({ ...rest, '%3': 'busy' });
      assert.equal(w.column(), 'doing', how);
      await w.r.board.move(id, 'done');
      await w.see({});
      w.r.board.remove(id);
    }
  }),
);

test(
  'an agent that restarts in a window with no other one is the same one: its work does not bring the task back',
  withDir(async (dir) => {
    const w = watched(dir, false);
    await w.see({ '%1': 'busy' });
    await w.r.board.move(only(w.r).id, 'done');
    await w.r.board.look();
    await w.see({ '%1': 'shell' });
    await w.see({ '%1': 'busy' });
    assert.equal(w.column(), 'done');
  }),
);

// ---------------------------------------------------------------- the links the hub finds

const LINKS: TaskLink[] = [{ kind: 'pr', number: 231, place: 'acme/shop', url: 'https://github.com/acme/shop/pull/231', state: 'open' }];

test(
  'the links the hub finds are saved, stay in Done once the window is closed and survive a restart of the hub',
  withDir(async (dir) => {
    const r = rig(dir);
    // A window opened by hand, and another the board launches.
    await poll(r, machine([win('@9', [agentPane('%9')])]));
    const { task } = await r.board.add(request(ISSUE, 'now'));
    const session = r.board.list.find((t) => t.origin.kind === 'session')!;
    const told: BoardTask[][] = [];
    r.board.on('change', (tasks: BoardTask[]) => told.push(tasks));
    r.board.setLinks(task.id, LINKS);
    r.board.setLinks(session.id, LINKS);
    // The same again tells nobody, nor does a task that is gone.
    r.board.setLinks(session.id, LINKS);
    r.board.setLinks('000000000000', LINKS);
    assert.equal(told.length, 2);
    await poll(r, machine([]));
    await r.board.move(task.id, 'done');
    for (const board of [r.board, rig(dir).board]) {
      assert.deepEqual([find(r, task.id).column, board.list.map((t) => t.links)], ['done', [LINKS, LINKS]]);
    }
    r.board.setLinks(task.id, []);
    assert.equal('links' in find(r, task.id), false);
  }),
);

test(
  'no request writes links: what one says of them is not kept',
  withDir(async (dir) => {
    const sent = { ...request(ISSUE), links: LINKS, origin: { ...ISSUE, links: LINKS } };
    const added = parseTaskRequest(sent);
    assert.equal(JSON.stringify(added).includes('links'), false);
    assert.equal(JSON.stringify(parseTaskEdit(sent)).includes('links'), false);
    const r = rig(dir);
    const { task } = await r.board.add(added);
    r.board.setLinks(task.id, LINKS);
    await r.board.edit(task.id, parseTaskEdit({ ...sent, links: [] }));
    assert.deepEqual(find(r, task.id).links, LINKS);
  }),
);

// ---------------------------------------------------------------- since when each card is in its column (design D18)

/** `linux-box` with one agent in each of two windows of `shop`. */
const twoAgents = (first: PaneState, second: PaneState) => machine([win('@1', [agentPane('%1', { state: first })]), win('@2', [agentPane('%2', { state: second })])]);

test(
  'a card whose mark outlived its question is recorded at work when the read says so, and keeps that time when the mark goes',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, twoAgents('attention', 'idle'));
    const [first, second] = r.board.list.map((t) => t.id) as [string, string];
    await wait(r, 60_000);
    const read = r.clock.now;
    r.board.heardQuestions([paneKey(first, '%1')], []);
    await wait(r, 5_000);
    const atWork = { column: 'working', at: read };
    assert.deepEqual(movedOf(r, first), atWork);
    await wait(r, 1_800_000);
    await poll(r, twoAgents('attention', 'busy'));
    await wait(r, 600_000);
    await poll(r, twoAgents('busy', 'busy'));
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r, first), atWork);
    // As a device that opens the board then orders them.
    const working: TaskStatus = { state: 'working' };
    const order = boardOrder(r.board.list, new Map([[first, working], [second, working]]));
    assert.deepEqual(order.working.map((t) => t.id), [second, first]);
  }),
);

test(
  'a new question under the same mark, once read, takes the card back to «Te esperan», and a read that says nothing new changes nothing',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, showing('attention'));
    const key = paneKey(only(r).id, '%1');
    r.board.heardQuestions([key], []);
    await wait(r, 5_000);
    let changes = 0;
    r.board.on('change', () => changes++);
    // The same again, and a read that could not tell.
    r.board.heardQuestions([key], []);
    r.board.heardQuestions([], []);
    await wait(r, 5_000);
    assert.equal(changes, 0);
    assert.equal(movedOf(r)!.column, 'working');
    const asked = r.clock.now;
    r.board.heardQuestions([], [key]);
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), { column: 'needsOwner', at: asked });
  }),
);

test(
  'a mark that goes and comes back is another question',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, showing('attention'));
    r.board.heardQuestions([paneKey(only(r).id, '%1')], []);
    await wait(r, 5_000);
    await poll(r, showing('busy'));
    await wait(r, 5_000);
    await poll(r, showing('attention'));
    const asked = r.clock.now;
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), { column: 'needsOwner', at: asked });
  }),
);

test(
  'a machine that does not answer and a hub that starts again keep what is known of a mark that outlived its question',
  withDir(async (dir) => {
    let r = rig(dir);
    await poll(r, showing('attention'));
    r.board.heardQuestions([paneKey(only(r).id, '%1')], []);
    await wait(r, 5_000);
    const atWork = movedOf(r);
    assert.equal(atWork!.column, 'working');
    await poll(r, { ...showing('attention'), status: 'error', sessions: [] });
    await wait(r, 600_000);
    await poll(r, showing('attention'));
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), atWork);
    r = restarted(r);
    r.clock.now += 60_000;
    await poll(r, { ...showing('attention'), status: 'connecting', sessions: [] });
    await wait(r, 5_000);
    await poll(r, showing('attention'));
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), atWork);
  }),
);

test(
  'what a read of the questions found is saved and told at once, also when no card changes column',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, machine([win('@1', [agentPane('%1', { state: 'question' }), agentPane('%2', { state: 'attention' })])]));
    await wait(r, 5_000);
    const key = paneKey(only(r).id, '%2');
    let told: (string[] | undefined)[] = [];
    r.board.on('change', (tasks: BoardTask[]) => told.push(tasks[0]!.unasked));
    r.board.heardQuestions([key], []);
    r.board.heardQuestions([key], []);
    assert.deepEqual(told, [['%2']]);
    assert.deepEqual(saved(sessionsFile(dir))[0]!.unasked, ['%2']);
    r.board.heardQuestions([], [key]);
    assert.deepEqual(told, [['%2'], undefined]);
    assert.equal(saved(sessionsFile(dir))[0]!.unasked, undefined);
  }),
);

test(
  'the hub looks again when the start of a launched task is over, and records then that its card rests',
  withDir(async (dir) => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const r = rig(dir);
      const later = (ms: number) => {
        r.clock.now += ms;
        mock.timers.tick(ms);
      };
      await r.board.add(request(MAIL));
      await r.board.check();
      const launched = r.clock.now;
      await poll(r, showing('idle'));
      later(1_000);
      assert.deepEqual(movedOf(r), { column: 'working', at: launched });
      later(18_999);
      later(1);
      assert.equal(movedOf(r)!.column, 'working');
      later(1_000);
      assert.deepEqual(movedOf(r), { column: 'resting', at: launched + 20_000 });
    } finally {
      mock.timers.reset();
    }
  }),
);

const movedOf = (r: Rig, id?: string) => (id ? find(r, id) : only(r)).moved;

test(
  'the hub records when a card changes column, from when it first saw it, and tells it',
  withDir(async (dir) => {
    const r = rig(dir);
    let changes = 0;
    r.board.on('change', () => changes++);
    await poll(r, showing('busy'));
    const started = r.clock.now;
    assert.deepEqual(movedOf(r), { column: 'working', at: started });
    r.clock.now += 60_000;
    await poll(r, showing('done'));
    const finished = r.clock.now;
    // A state has to last a second to move a card.
    assert.deepEqual(movedOf(r), { column: 'working', at: started });
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), { column: 'needsOwner', at: finished });
    assert.equal(changes, 2);
    assert.deepEqual(saved(sessionsFile(dir)), r.board.list);
    // Its turn seen, it goes to rest; marked as done, to Done, with no wait.
    await poll(r, showing('idle'));
    const seen = r.clock.now;
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), { column: 'resting', at: seen });
    await r.board.move(only(r).id, 'done');
    assert.deepEqual(movedOf(r), { column: 'done', at: r.clock.now });
  }),
);

test(
  'the hub records a change as soon as it has lasted its second, with no new poll, and nothing once stopped',
  withDir(async (dir) => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const r = rig(dir);
      const later = (ms: number) => {
        r.clock.now += ms;
        mock.timers.tick(ms);
      };
      let changes = 0;
      await poll(r, showing('busy'));
      const started = r.clock.now;
      later(60_000);
      await poll(r, showing('question'));
      const asked = r.clock.now;
      r.board.on('change', () => changes++);
      later(999);
      assert.deepEqual([movedOf(r), changes], [{ column: 'working', at: started }, 0]);
      later(1);
      assert.deepEqual([movedOf(r), changes], [{ column: 'needsOwner', at: asked }, 1]);
      assert.deepEqual(saved(sessionsFile(dir)), r.board.list);
      // Answered three seconds after it was asked: both changes are recorded.
      later(2_000);
      await poll(r, showing('busy'));
      const answered = r.clock.now;
      later(1_000);
      assert.deepEqual(movedOf(r), { column: 'working', at: answered });
      later(60_000);
      await poll(r, showing('question'));
      r.board.stop();
      const told = changes;
      later(5_000);
      assert.deepEqual([movedOf(r), changes], [{ column: 'working', at: answered }, told]);
    } finally {
      mock.timers.reset();
    }
  }),
);

test(
  'a message that waits puts its sender in «Te esperan» a second later, deciding it takes it back, and a hub that starts again finds it there',
  withDir(async (dir) => {
    let pending: AgentMessage[] = [];
    const r = rig(dir, { pendingMessages: () => pending });
    await poll(r, showing('busy'));
    const started = r.clock.now;
    const from: AgentRef = { host: 'linux-box', hostName: 'linux-box', space: 'shop', window: '@1', windowName: 'claude', pane: '%1', serverPid: 100 };
    const to: AgentRef = { ...from, window: '@2', windowName: 'tests', pane: '%2' };
    const write = () => {
      pending = [{ id: 1, at: r.clock.now, from, to, text: '¿Los pasas?', status: 'pending' }];
      r.board.messagesChanged();
    };
    r.clock.now += 60_000;
    write();
    const sent = r.clock.now;
    assert.deepEqual(movedOf(r), { column: 'working', at: started });
    await wait(r, 1_000);
    assert.deepEqual(movedOf(r), { column: 'needsOwner', at: sent });
    r.clock.now += 5_000;
    pending = [];
    r.board.messagesChanged();
    const decided = r.clock.now;
    assert.deepEqual(movedOf(r), { column: 'needsOwner', at: sent });
    await wait(r, 1_000);
    assert.deepEqual(movedOf(r), { column: 'working', at: decided });

    write();
    const again = r.clock.now;
    await wait(r, 1_000);
    r.board.stop();
    const started2 = rig(dir, { pendingMessages: () => pending });
    started2.clock.now = r.clock.now + 60_000;
    await poll(started2, showing('busy'));
    await wait(started2, 1_000);
    assert.deepEqual(movedOf(started2), { column: 'needsOwner', at: again });
  }),
);

test(
  'a state that held a second counts, though it is gone by the time the hub looks again',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, showing('busy'));
    r.clock.now += 60_000;
    await poll(r, showing('done'));
    const finished = r.clock.now;
    r.clock.now += 3_000;
    await poll(r, showing('busy'));
    const again = r.clock.now;
    assert.deepEqual(movedOf(r), { column: 'needsOwner', at: finished });
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), { column: 'working', at: again });
  }),
);

test(
  'a state that passes, another state in the same column and a machine that does not answer record nothing',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, showing('question'));
    const asked = { column: 'needsOwner', at: r.clock.now };
    r.clock.now += 60_000;
    await poll(r, showing('attention'));
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), asked);
    await poll(r, showing('busy'));
    r.clock.now += 500;
    await poll(r, showing('question'));
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), asked);
    await poll(r, { ...showing('question'), status: 'error' });
    await wait(r, 600_000);
    assert.deepEqual(movedOf(r), asked);
    await poll(r, showing('question'));
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), asked);
  }),
);

test(
  'the hub starting again records nothing: each card keeps its column and its time',
  withDir(async (dir) => {
    let r = rig(dir);
    await poll(r, showing('busy'));
    r.clock.now += 60_000;
    await poll(r, showing('done'));
    const finished = { column: 'needsOwner', at: r.clock.now };
    await wait(r, 5_000);
    r = restarted(r);
    r.clock.now += 3_600_000;
    // Its machine has not answered yet, and then it has.
    await poll(r, { ...showing('done'), status: 'connecting', sessions: [] });
    await wait(r, 5_000);
    await poll(r, showing('done'));
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r), finished);
  }),
);

test(
  'a launch, one that fails and a task taken up again are recorded, and the queue still takes the first added first',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.paused = true;
    const first = (await r.board.add(request(ISSUE))).task.id;
    const added = r.clock.now;
    assert.deepEqual(movedOf(r, first), { column: 'queued', at: added });
    r.fail.message = 'No se pudo abrir la ventana';
    await r.board.run(first);
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r, first), { column: 'needsOwner', at: added });
    r.clock.now += 1_000;
    const second = (await r.board.add(request(MAIL))).task.id;
    r.clock.now += 1_000;
    r.board.edit(first, { host: 'linux-box', target: { folder: '~/shop' }, prompt: 'Otra vez' });
    const edited = r.clock.now;
    await wait(r, 5_000);
    assert.deepEqual(movedOf(r, first), { column: 'queued', at: edited });
    assert.ok(movedOf(r, first)!.at > movedOf(r, second)!.at);
    // One at a time: the first added goes first, though its card is the last one that got to «En cola».
    r.fail.message = null;
    r.settings.paused = false;
    r.settings.limits['linux-box'] = 1;
    r.during.run = async () => {
      r.clock.now += 3_000;
      await poll(r, showing('busy'));
    };
    await r.board.check();
    const launched = r.clock.now;
    await wait(r, 5_000);
    assert.deepEqual(r.launched.map((l) => l.req.prompt), ['Haz ' + ISSUE.url, 'Otra vez']);
    assert.deepEqual(movedOf(r, first), { column: 'working', at: launched });
    assert.deepEqual(movedOf(r, second), { column: 'queued', at: edited - 1_000 });
    await r.board.move(first, 'done');
    r.clock.now += 60_000;
    await r.board.move(first, 'doing');
    assert.deepEqual(movedOf(r, first), { column: 'working', at: r.clock.now });
  }),
);

test(
  'a task saved with no time takes that of its stage, once its machine answers for one in Doing',
  withDir(async (dir) => {
    const task = (id: string, column: BoardTask['column'], over: Partial<BoardTask> = {}) => ({ id, origin: { kind: 'own', title: id }, host: 'linux-box', target: { folder: '~/shop' }, prompt: id, skipPermissions: false, agent: 'claude', column, addedAt: 1_000, warnings: [], ...over });
    const window = { session: '$1', space: 'shop', window: '@1', windowName: 'claude', pane: '%1', serverPid: 100 };
    writeFileSync(join(dir, 'tasks.json'), JSON.stringify({ tasks: [task('inbox', 'inbox'), task('doing', 'doing', { doingAt: 2_000, window }), task('done', 'done', { doneAt: 3_000 })] }));
    const r = rig(dir);
    r.settings.paused = true;
    const all = () => r.board.list.map((t) => t.moved);
    await poll(r, { ...machine([]), status: 'connecting' });
    assert.deepEqual(all(), [{ column: 'queued', at: 1_000 }, undefined, { column: 'done', at: 3_000 }]);
    await poll(r, showing('busy'));
    assert.deepEqual(all(), [{ column: 'queued', at: 1_000 }, { column: 'working', at: 2_000 }, { column: 'done', at: 3_000 }]);
    assert.deepEqual(saved(join(dir, 'tasks.json')), r.board.list);
  }),
);

// The families: which agent opened the window of a card (design D1 to D3).

/** A window of linux-box, on the tmux server of pid 100 unless another. */
const at = (window: string, serverPid = 100) => ({ host: 'linux-box', serverPid, window });
/** linux-box with a window per name, «name:@n», each with one agent in a pane of its own. */
const running = (windows: string[], over: Partial<HostInfo> = {}): HostInfo =>
  machine(windows.map((w) => w.split(':')).map(([name, id]) => win(id, [agentPane(`%${id.slice(1)}`)], name)), over);
const carded = (r: Rig, window: string) => r.board.list.find((t) => t.window?.window === window && t.column !== 'done')!;
/** The parent the card of `window` should have when the card of `of` opened it. */
const childOf = (r: Rig, of: string) => {
  const p = carded(r, of);
  return { task: p.id, host: p.host, space: p.window!.space, windowName: p.window!.windowName };
};

test(
  'a tie between two windows with their cards is made at once, saved and told',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'tests:@2']));
    let told: BoardTask[] = [];
    r.board.on('change', (list) => (told = list));
    r.board.tie(at('@2'), at('@1'));
    assert.deepEqual(carded(r, '@2').parent, childOf(r, '@1'));
    assert.equal(carded(r, '@1').parent, undefined);
    assert.deepEqual(told, r.board.list);
    assert.deepEqual(saved(sessionsFile(dir)), r.board.list);
  }),
);

test(
  'a tie made before the cards are there waits for both, also across a restart of the hub',
  withDir(async (dir) => {
    const first = rig(dir);
    first.board.tie(at('@2'), at('@1'));
    await poll(first, running(['tests:@2']));
    assert.equal(carded(first, '@2').parent, undefined);
    const r = restarted(first);
    r.clock.now += 9 * 60_000;
    await poll(r, running(['tests:@2', 'plan:@1']));
    assert.deepEqual(carded(r, '@2').parent, childOf(r, '@1'));
    assert.deepEqual(carded(restarted(r), '@2').parent, childOf(r, '@1'));
  }),
);

test(
  'a tie whose cards do not appear is dropped after 10 minutes',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1']));
    r.board.tie(at('@2'), at('@1'));
    r.clock.now += 10 * 60_000 + 1;
    await poll(r, running(['plan:@1', 'tests:@2']));
    assert.equal(carded(r, '@2').parent, undefined);
  }),
);

test(
  'a tie never takes the place of a parent already set, nor of one the owner removed',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'tests:@2', 'other:@3']));
    r.board.tie(at('@2'), at('@1'));
    r.board.tie(at('@2'), at('@3'));
    assert.deepEqual(carded(r, '@2').parent, childOf(r, '@1'));
    r.board.separate(carded(r, '@2').id);
    r.board.tie(at('@2'), at('@3'));
    assert.equal(carded(r, '@2').parent, undefined);
    assert.equal(carded(r, '@2').separated, true);
  }),
);

test(
  'no card is its own orchestrator, nor one of an agent below it',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'api:@2', 'api-tests:@3']));
    r.board.tie(at('@1'), at('@1'));
    r.board.tie(at('@2'), at('@1'));
    r.board.tie(at('@3'), at('@2'));
    r.board.tie(at('@1'), at('@3'));
    assert.equal(carded(r, '@1').parent, undefined);
  }),
);

test(
  'the window of an orchestrator, opened again for a report of its agent, is not tied under it',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'api:@2', 'api-tests:@3']));
    r.board.tie(at('@2'), at('@1'));
    r.board.tie(at('@3'), at('@2'));
    await poll(r, running(['api:@2', 'api-tests:@3']));
    // «plan» closed, and a message of its grandchild opens it: that message's sender is no orchestrator of it.
    await poll(r, running(['api:@2', 'api-tests:@3', 'plan:@9']));
    r.board.tie(at('@9'), at('@3'));
    assert.equal(carded(r, '@9').parent, undefined);
  }),
);

test(
  "a card's parent takes the names its orchestrator's card shows now",
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'tests:@2']));
    r.board.tie(at('@2'), at('@1'));
    await poll(r, running(['Plan del pago:@1', 'tests:@2']));
    assert.equal(carded(r, '@2').parent!.windowName, 'Plan del pago');
  }),
);

test(
  'a card keeps its orchestrator when its agent exits and starts again in the same window',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'tests:@2']));
    r.board.tie(at('@2'), at('@1'));
    const { id } = carded(r, '@2');
    const exited = machine([win('@1', [agentPane('%1')], 'plan'), win('@2', [shellPane('%2')], 'zsh')]);
    await poll(r, exited);
    r.clock.now += 60_000;
    await poll(r, exited);
    assert.equal(find(r, id).column, 'done');
    await poll(r, running(['plan:@1', 'tests:@2']));
    assert.equal(find(r, id).column, 'doing');
    assert.deepEqual(find(r, id).parent, childOf(r, '@1'));
  }),
);

test(
  "an agent keeps its orchestrator's name once that card is removed from the board",
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'tests:@2']));
    r.board.tie(at('@2'), at('@1'));
    const parent = childOf(r, '@1');
    await poll(r, running(['tests:@2']));
    r.board.remove(parent.task);
    await poll(r, running(['tests:@2']));
    assert.equal(r.board.list.some((t) => t.id === parent.task), false);
    assert.deepEqual(carded(r, '@2').parent, parent);
  }),
);

const onMac = (windows: string[], serverPid = 200) => running(windows, { id: 'mac', name: 'mac', serverPid });
const childrenOf = (r: Rig, id: string) => r.board.list.filter((t) => t.parent?.task === id).map((t) => t.id);

test(
  'after a restart of tmux the new card of a window takes the family ties of the one it had',
  withDir(async (dir) => {
    const first = rig(dir);
    await poll(first, running(['plan:@1']));
    await poll(first, onMac(['tests:@4']), 'mac');
    first.board.tie({ host: 'mac', serverPid: 200, window: '@4' }, at('@1'));
    const oldTests = carded(first, '@4').id;
    // The server of linux-box starts again, and its window is restored a poll later, after the hub restarts too.
    await poll(first, running([], { serverPid: 300 }));
    const r = restarted(first);
    await poll(r, running(['plan:@7'], { serverPid: 300 }));
    const plan = carded(r, '@7').id;
    assert.deepEqual(carded(r, '@4').parent, childOf(r, '@7'));
    assert.deepEqual(childrenOf(r, plan), [oldTests]);
    // Then that of mac: the new card takes its orchestrator, and the one it had no longer counts.
    await poll(r, onMac(['tests:@9'], 400), 'mac');
    assert.deepEqual(childrenOf(r, plan), [carded(r, '@9').id]);
    assert.deepEqual(carded(r, '@9').parent, childOf(r, '@7'));
  }),
);

test(
  'two windows of the same name take no ties after the restart, whenever each comes back',
  withDir(async (dir) => {
    for (const restored of [[['tests:@8', 'tests:@9']], [['tests:@8'], ['tests:@8', 'tests:@9']]]) {
      const r = rig(mkdtempSync(join(dir, 'hub-')));
      await poll(r, running(['plan:@1', 'tests:@2', 'tests:@3']));
      r.board.tie(at('@2'), at('@1'));
      for (const windows of restored) await poll(r, running(['plan:@7', ...windows], { serverPid: 300 }));
      for (const w of ['@8', '@9']) assert.equal(carded(r, w).parent, undefined);
    }
  }),
);

test(
  'a window closed before the restart is no match for the one restored',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'tests:@2']));
    await poll(r, running(['plan:@1']));
    await poll(r, running(['plan:@1', 'tests:@3']));
    r.board.tie(at('@3'), at('@1'));
    await poll(r, running(['plan:@7', 'tests:@8'], { serverPid: 300 }));
    // The one there was when the server ended is the second `tests`, though both cards are on the board.
    assert.deepEqual(carded(r, '@8').parent, childOf(r, '@7'));
  }),
);

test(
  'a card the owner separated is still separated once its window is restored',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@1', 'tests:@2']));
    r.board.tie(at('@2'), at('@1'));
    r.board.separate(carded(r, '@2').id);
    await poll(r, running(['plan:@7', 'tests:@8'], { serverPid: 300 }));
    r.board.tie(at('@8', 300), at('@7', 300));
    assert.equal(carded(r, '@8').separated, true);
    assert.equal(carded(r, '@8').parent, undefined);
  }),
);

test(
  'a launched task whose server ends passes its ties to the card of its window restored',
  withDir(async (dir) => {
    const r = rig(dir);
    const { task } = await r.board.add(written('plan', { run: 'now' }));
    await poll(r, running(['plan:@1', 'tests:@2']));
    r.board.tie(at('@2'), at('@1'));
    await poll(r, running(['plan:@7', 'tests:@8'], { serverPid: 300 }));
    assert.equal(find(r, task.id).windowLost, true);
    assert.deepEqual(childrenOf(r, task.id), []);
    assert.deepEqual(carded(r, '@8').parent, childOf(r, '@7'));
    // And only once: a window of that name opened later is another one.
    await poll(r, running(['plan:@7', 'tests:@8', 'tests:@9'], { serverPid: 300 }));
    assert.equal(carded(r, '@9').parent, undefined);
  }),
);

test(
  'a launch that takes the window of a session takes the ties of its card',
  withDir(async (dir) => {
    const r = rig(dir);
    await poll(r, running(['plan:@5', 'tests:@1', 'api:@3']));
    r.board.tie(at('@1'), at('@5'));
    r.board.tie(at('@3'), at('@1'));
    // The launcher of the rig opens window @1, which has its session card already.
    const { task } = await r.board.add(written('tests', { run: 'now' }));
    assert.deepEqual(find(r, task.id).parent, childOf(r, '@5'));
    assert.equal(carded(r, '@3').parent!.task, task.id);
  }),
);

// The repository of a card (design D14).

const scanned = () => new Promise((resolve) => setImmediate(resolve));

test(
  'a queued task takes the repository of its folder, and that of the new one once edited',
  withDir(async (dir) => {
    const r = rig(dir);
    for (const m of r.machines) m.folders.push('~/api');
    r.repos['linux-box:~/shop'] = 'github.com/acme/shop';
    r.repos['mac:~/api'] = 'github.com/acme/api';
    let told: BoardTask[] = [];
    r.board.on('change', (list) => (told = list));
    const { task } = await r.board.add(request(CARD));
    await scanned();
    assert.equal(r.board.list[0].repo, 'github.com/acme/shop');
    assert.equal(told[0].repo, 'github.com/acme/shop');
    assert.equal(restarted(r).board.list[0].repo, 'github.com/acme/shop');

    r.board.edit(task.id, { host: 'mac', target: { folder: '~/api' }, prompt: 'x' });
    await scanned();
    assert.equal(r.board.list[0].repo, 'github.com/acme/api');
    r.board.edit(task.id, { host: 'mac', target: { folder: '~/shop' }, prompt: 'x' });
    assert.equal(r.board.list[0].repo, undefined, 'the old folder’s goes at once');
    await scanned();
    assert.equal(r.board.list[0].repo, undefined, 'a folder with no remote has none');
  }),
);

test(
  'a scan that ends after the task has changed folder does not give it the old repository',
  withDir(async (dir) => {
    const r = rig(dir);
    r.machines[0].folders.push('~/api');
    let read = (_repo: string) => {};
    r.repos['linux-box:~/shop'] = new Promise<string>((resolve) => (read = resolve));
    const { task } = await r.board.add(request(CARD));
    r.board.edit(task.id, { host: 'linux-box', target: { folder: '~/api' }, prompt: 'x' });
    read('github.com/acme/shop');
    await scanned();
    assert.equal(r.board.list[0].repo, undefined);
  }),
);

test(
  'a session’s card takes the repository of its pane, and follows it to another folder',
  withDir(async (dir) => {
    const r = rig(dir);
    const at = (over: Partial<PaneInfo>) => machine([win('@1', [agentPane('%1', over)])]);
    await poll(r, at({ repo: 'github.com/acme/shop' }));
    assert.equal(only(r).repo, 'github.com/acme/shop');
    // A look before the folder was read says nothing of its repository.
    await poll(r, at({}));
    assert.equal(only(r).repo, 'github.com/acme/shop');
    await poll(r, at({ path: '/home/dev/notes' }));
    assert.equal(only(r).repo, undefined);
    await poll(r, at({ path: '/home/dev/api', repo: 'github.com/acme/api' }));
    assert.equal(only(r).repo, 'github.com/acme/api');
  }),
);

test(
  'a launched task whose folder was not read takes the repository of its window’s pane, one in a temporary folder none',
  withDir(async (dir) => {
    const r = rig(dir);
    await r.board.add(request(CARD, 'now'));
    await r.board.add({ ...request(ISSUE, 'now', 'mac'), target: { temp: true } });
    const open = (id: string) => machine([win(id, [agentPane('%1', { repo: 'github.com/acme/shop' })])]);
    await poll(r, open('@1'));
    await poll(r, { ...open('@2'), id: 'mac', name: 'mac' }, 'mac');
    assert.deepEqual(r.board.list.map((t) => t.repo), ['github.com/acme/shop', undefined]);
  }),
);

// ---------------------------------------------------------------- an agent's launch

const PAGOS: AgentTask = { host: 'mac', target: { folder: '~/shop' }, title: 'Pagos', prompt: 'Haz los pagos', agent: 'claude' };
const idsIn = (dir: string, name: string) => (JSON.parse(readFileSync(join(dir, name), 'utf8')) as { tasks: BoardTask[] }).tasks.map((t) => t.id);

test(
  "an agent's launch is a task of the Inbox with its orchestrator, in a file no older hub reads",
  withDir(async (dir) => {
    const r = rig(dir);
    const orchestrator = (await r.board.add(request(ISSUE, 'now'))).task;
    const { window, serverPid } = { window: orchestrator.window!.window, serverPid: 100 };

    const task = r.board.addFromAgent(PAGOS, { host: 'linux-box', serverPid, window });

    assert.deepEqual(
      { origin: task.origin, column: task.column, skipPermissions: task.skipPermissions, parent: task.parent },
      { origin: { kind: 'agent', title: 'Pagos' }, column: 'inbox', skipPermissions: false, parent: { task: orchestrator.id, host: 'linux-box', space: 'shop', windowName: orchestrator.window!.windowName } },
    );
    assert.deepEqual(idsIn(dir, 'agent-tasks.json'), [task.id]);
    assert.deepEqual(idsIn(dir, 'tasks.json'), [orchestrator.id]);
    assert.deepEqual(rig(dir).board.list.map((t) => t.id).sort(), [orchestrator.id, task.id].sort());
    // Only the hub adds one: no request can name that origin.
    assert.match(String(parseTaskRequest({ ...request(ISSUE), origin: { kind: 'agent', title: 'Pagos' } })), /No se reconoce la tarea/);
    assert.throws(() => r.board.addFromAgent({ ...PAGOS, target: { folder: '~/other' } }, null), (e: BoardError) => e.status === 400);
  }),
);

test(
  "the queue launches an agent's task by the rules of any other, with the prompt the hub composes, in a window named after its title with a worktree or without",
  withDir(async (dir) => {
    const r = rig(dir, { agentPrompt: async (t) => `[twb] Launch 7.\n\n${t.prompt}` });
    r.settings.limits.mac = 1;

    const first = r.board.addFromAgent(PAGOS, null);
    const second = r.board.addFromAgent({ ...PAGOS, title: 'Login', worktree: 'feature/login', base: 'develop', agent: 'copilot' }, null);
    await r.board.check();

    assert.deepEqual(r.launched, [{ host: 'mac', req: { target: { folder: '~/shop' }, prompt: '[twb] Launch 7.\n\nHaz los pagos', name: 'Pagos', skipPermissions: false, agent: 'claude' }, item: null }]);
    assert.equal(find(r, first.id).column, 'doing');
    assert.equal(find(r, second.id).column, 'inbox');
    assert.match(find(r, second.id).waiting!, /al límite/);
    r.settings.limits.mac = 2;
    await r.board.check();
    assert.deepEqual(r.launched[1].req, { target: { folder: '~/shop' }, prompt: '[twb] Launch 7.\n\nHaz los pagos', name: 'Login', worktree: 'feature/login', base: 'develop', skipPermissions: false, agent: 'copilot' });
  }),
);

test(
  "a task with a space opens its window in that session while it is open, and in its folder's own once it is closed",
  withDir(async (dir) => {
    const r = rig(dir);
    const shop = host([]).sessions[0]!;
    r.snapshots.mac = { ...host([]), id: 'mac', name: 'mac', sessions: [shop, { ...shop, id: '$4', name: 'pagos' }] };

    const open = r.board.addFromAgent({ ...PAGOS, space: 'pagos' }, null);
    r.board.addFromAgent({ ...PAGOS, title: 'Login', space: 'cerrado' }, null);
    await r.board.check();

    assert.deepEqual(r.launched.map((l) => l.req.target), [{ session: '$4', folder: '~/shop' }, { folder: '~/shop' }]);
    // What the card holds is the name, which a hub that restarts reads back.
    assert.deepEqual(find(r, open.id).target, { folder: '~/shop' });
    assert.equal(find(rig(dir), open.id).space, 'pagos');
  }),
);

test(
  'a queued task keeps its space while it is edited on its machine and folder, and drops it when it moves',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.paused = true;
    r.machines[1]!.folders.push('~/api');
    const add = () => r.board.addFromAgent({ ...PAGOS, space: 'pagos' }, null).id;
    const edit = { host: 'mac', target: { folder: '~/shop' }, prompt: 'Otra vez' };

    assert.equal(r.board.edit(add(), edit).space, 'pagos');
    assert.equal(r.board.edit(add(), { ...edit, target: { folder: '~/api' } }).space, undefined);
    assert.equal(r.board.edit(add(), { ...edit, host: 'linux-box' }).space, undefined);
    assert.equal(r.board.edit(add(), { ...edit, target: { temp: true } }).space, undefined);
  }),
);

// ---------------------------------------------------------------- agents that take long to start

/** A wait the test ends: opened, or broken with a reason. */
function gate(): { wait: Promise<void>; open(): void; fail(reason: string): void } {
  let open!: () => void;
  let fail!: (reason: string) => void;
  const wait = new Promise<void>((resolve, reject) => {
    open = resolve;
    fail = (reason) => reject(new Error(reason));
  });
  return { wait, open, fail };
}
/** Lets what a launch goes on with by itself happen. */
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
const NOT_STARTED = 'El agente no ha arrancado en 60 s: su ventana sigue abierta, mira allí qué ha pasado';
/** Two tasks in the Inbox, for these machines, that no check has seen yet. */
async function twoQueued(r: Rig, first = 'linux-box', second = 'linux-box'): Promise<[BoardTask, BoardTask]> {
  r.settings.paused = true;
  const a = await r.board.add(request(issue(1), 'queue', first));
  const b = await r.board.add(request(issue(2), 'queue', second));
  r.settings.paused = false;
  return [a.task, b.task];
}

test(
  'the queue opens one window at a time, and goes on once a launch has typed its line, while that agent starts',
  withDir(async (dir) => {
    const r = rig(dir);
    await twoQueued(r, 'linux-box', 'mac');
    const opening = gate();
    const starting = gate();
    r.during.run = () => opening.wait;
    r.starting['linux-box'] = starting.wait;

    let checked = false;
    void r.board.check().then(() => (checked = true));
    void r.board.check();
    await flush();
    assert.deepEqual(r.launched.map((l) => l.host), ['linux-box']);

    r.during.run = null;
    opening.open();
    await flush();
    assert.deepEqual(r.launched.map((l) => l.host), ['linux-box', 'mac']);
    assert.deepEqual(r.board.list.map((t) => [t.column, t.launching === true]), [['inbox', true], ['doing', false]]);
    assert.equal(checked, true);

    starting.open();
    await flush();
    assert.deepEqual(r.board.list.map((t) => [t.column, t.launching === true]), [['doing', false], ['doing', false]]);
  }),
);

test(
  'a task counts against its limit while its agent starts, and one whose agent did not start keeps its error and lets the next one launch',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.limits['linux-box'] = 1;
    const [first, second] = await twoQueued(r);
    const starting = gate();
    r.starting['linux-box'] = starting.wait;
    void r.board.check();
    await flush();
    assert.equal(find(r, first.id).launching, true);
    assert.match(find(r, second.id).waiting ?? '', /límite/);

    delete r.starting['linux-box'];
    starting.fail(NOT_STARTED);
    await flush();

    assert.deepEqual([find(r, first.id).column, find(r, first.id).launching, find(r, first.id).error], ['inbox', undefined, NOT_STARTED]);
    assert.equal(find(r, second.id).column, 'doing');
    assert.equal(r.launched.length, 2);
  }),
);

test(
  'a board stopped while an agent starts launches nothing more when that launch ends',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.limits['linux-box'] = 1;
    const [first, second] = await twoQueued(r);
    const starting = gate();
    r.starting['linux-box'] = starting.wait;
    void r.board.check();
    await flush();
    r.board.stop();

    delete r.starting['linux-box'];
    starting.fail(NOT_STARTED);
    await flush();

    assert.equal(find(r, first.id).error, NOT_STARTED);
    assert.equal(find(r, second.id).column, 'inbox');
    assert.equal(r.launched.length, 1);
  }),
);

test(
  'while a launched agent starts, one opened by hand on its machine gets its card, and the launched window gets none of its own',
  withDir(async (dir) => {
    const r = rig(dir);
    const starting = gate();
    r.starting['linux-box'] = starting.wait;
    await r.board.add(request(CARD));
    void r.board.check();
    await flush();

    await poll(r, machine([win('@1', [agentPane('%1')]), win('@7', [agentPane('%7')], 'a mano')]));
    assert.deepEqual(r.board.list.map((t) => [t.origin.kind, t.window?.window]), [['trello', undefined], ['session', '@7']]);

    starting.open();
    await flush();
    assert.deepEqual(r.board.list.map((t) => [t.origin.kind, t.window?.window]), [['trello', '@1'], ['session', '@7']]);
  }),
);

/** Runs `fn` with the board's timers in the test's hands. */
const withTimers = (fn: (dir: string) => Promise<void>) =>
  withDir(async (dir) => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      await fn(dir);
    } finally {
      mock.timers.reset();
    }
  });
/** The answer of a call, undefined until it comes. */
function answering<T>(call: Promise<T>): () => T | undefined {
  let got: T | undefined;
  void call.then((answer) => (got = answer));
  return () => got;
}
/** Lets `ms` pass and what waits for them happen. */
async function pass(ms: number): Promise<void> {
  mock.timers.tick(ms);
  await flush();
}

test(
  'a task added with «Ejecutar ya» whose agent takes long is answered 25 seconds after the call, the read of its issue included, still launching',
  withTimers(async (dir) => {
    const r = rig(dir);
    const reading = gate();
    const starting = gate();
    r.reads.hold = reading.wait;
    r.starting['linux-box'] = starting.wait;
    const answer = answering(r.board.add(request(ISSUE, 'now')));
    await pass(20_000);
    reading.open();
    await flush();
    await pass(4_999);
    assert.equal(answer(), undefined);

    await pass(1);

    assert.deepEqual([answer()?.task.column, answer()?.task.launching, answer()?.place], ['inbox', true, undefined]);
    starting.open();
    await flush();
    assert.deepEqual([only(r).column, only(r).launching], ['doing', undefined]);
  }),
);

test(
  '«Reintentar» is answered 25 seconds later with the task still launching, which keeps the error of an agent that did not start',
  withTimers(async (dir) => {
    const r = rig(dir);
    r.fail.message = 'Sin sitio';
    const { task } = await r.board.add(request(CARD, 'now'));
    r.fail.message = null;
    const starting = gate();
    r.starting['linux-box'] = starting.wait;
    const answer = answering(r.board.run(task.id));
    await flush();
    await pass(24_999);
    assert.equal(answer(), undefined);

    await pass(1);

    assert.deepEqual([answer()?.column, answer()?.launching, answer()?.error], ['inbox', true, undefined]);
    starting.fail(NOT_STARTED);
    await flush();
    assert.deepEqual([only(r).column, only(r).launching, only(r).error], ['inbox', undefined, NOT_STARTED]);
  }),
);

test(
  'a task that is being launched is neither edited, removed, moved nor launched again, and no second one of its card is added',
  withDir(async (dir) => {
    const r = rig(dir);
    const starting = gate();
    r.starting['linux-box'] = starting.wait;
    const { task } = await r.board.add(request(CARD));
    await r.board.check();
    const launching = (err: unknown) => err instanceof BoardError && err.status === 409;
    assert.throws(() => r.board.edit(task.id, { host: 'mac', target: { folder: '~/shop' }, prompt: 'x' }), launching);
    assert.throws(() => r.board.remove(task.id), launching);
    await assert.rejects(r.board.move(task.id, 'done'), /solo se pone en marcha al lanzarse/);
    await assert.rejects(r.board.run(task.id), launching);
    await assert.rejects(r.board.add(request(CARD, 'now')), launching);
    assert.equal(r.launched.length, 1);
    starting.open();
    await flush();
    assert.equal(only(r).column, 'doing');
  }),
);
