import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { QueueMachine } from '../../shared/board.js';
import type { BoardTask, ExtLaunchRequest, ExtLaunchResult, HostInfo, TaskOrigin, TaskSettings } from '../../shared/types.js';
import { BoardError, parseTaskEdit, parseTaskRequest, TaskBoard, type BoardDeps } from './board.js';
import { GitHubPullRequestError } from './github.js';
import type { TaskItem } from './tasks.js';

const CARD_ID = '6af591872c4200f242148384';
const CARD: TaskOrigin = {
  kind: 'trello',
  card: CARD_ID,
  shortLink: 'aB3dE6fG',
  idShort: 481,
  board: { id: '5f0c1a2b3c4d5e6f70819203', name: 'Producto' },
  title: 'Permitir reintentar las subidas',
  url: 'https://trello.com/c/aB3dE6fG',
};
const ISSUE: TaskOrigin = { kind: 'github', repo: 'acme/shop', number: 42, title: 'Arreglar el login en móvil', url: 'https://github.com/acme/shop/issues/42' };
const issue = (n: number): TaskOrigin => ({ ...ISSUE, number: n, url: `https://github.com/acme/shop/issues/${n}` });

const request = (origin: TaskOrigin, run: 'queue' | 'now' = 'queue', host = 'linux-box') => ({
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
}

/**
 * A board over `dir` with a fake launcher (a window per launch, on the tmux server of pid 100)
 * and fake Trello and GitHub services, the third-party boundaries: each notes its calls.
 */
function rig(dir: string, over: { trelloReady?: boolean; pullRequest?: number; assigned?: boolean } = {}): Rig {
  const launched: Rig['launched'] = [];
  const calls: string[] = [];
  const settings: TaskSettings = { maxRunning: 3, maxPerMachine: 2, paused: false };
  const machines: QueueMachine[] = [
    { id: 'linux-box', name: 'linux-box', connected: true, folders: ['~/shop'] },
    { id: 'mac', name: 'mac', connected: true, folders: ['~/shop'] },
  ];
  const clock = { now: Date.parse('2026-12-06T10:00:00Z') };
  const fail = { message: null as string | null };
  const snapshots: Rig['snapshots'] = { 'linux-box': host([]), mac: { ...host([]), id: 'mac', name: 'mac' } };
  const pane: Rig['pane'] = { next: null };
  let n = 0;
  const deps: BoardDeps = {
    now: () => clock.now,
    settings: () => settings,
    machines: () => machines,
    snapshot: (id) => snapshots[id],
    launch: async (host, req, item) => {
      const it = await item;
      launched.push({ host, req, item: it });
      if (fail.message) throw new Error(fail.message);
      n++;
      return { host, hostName: host, session: '$1', space: 'shop', window: `@${n}`, windowName: req.name ?? '', pane: pane.next ?? `%${n}`, createdSpace: false } satisfies ExtLaunchResult;
    },
    ready: (kind) => {
      if (kind === 'trello' && over.trelloReady === false) throw new BoardError('El panel no tiene cuenta de Trello', 409);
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
  return { board: new TaskBoard(dir, deps), dir, launched, calls, settings, machines, clock, fail, snapshots, pane };
}

function withDir(fn: (dir: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-board-'));
    try {
      await fn(dir);
    } finally {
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

test('an edit takes the same fields but no origin and no action', () => {
  assert.deepEqual(parseTaskEdit({ host: 'mac', target: { folder: '~/web', sub: 'api' }, prompt: 'Otra cosa', origin: CARD, run: 'now' }), {
    host: 'mac',
    target: { folder: '~/web', sub: 'api' },
    prompt: 'Otra cosa',
    skipPermissions: false,
  });
});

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
    r.settings.maxPerMachine = 5;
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
    r.settings.maxPerMachine = 5;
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
  '«Ejecutar ya» launches at once whatever the limits, and the task shows in Doing with its window',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.maxRunning = 1;
    r.settings.paused = true;
    await r.board.add(request(issue(1), 'now'));
    const { task } = await r.board.add(request(CARD, 'now'));
    assert.equal(task.column, 'doing');
    assert.equal(task.window?.window, '@2');
    assert.equal(task.window?.serverPid, 100);
    assert.equal(r.board.list.filter((t) => t.column === 'doing').length, 2);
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
  'a card or an issue that already has a task in Inbox or Doing is refused with its column',
  withDir(async (dir) => {
    const r = rig(dir);
    await r.board.add(request(CARD));
    await r.board.add(request(ISSUE, 'now'));
    await assert.rejects(r.board.add(request(CARD)), (e: BoardError) => e.status === 409 && e.message === 'La tarjeta ya tiene una tarea en Inbox');
    await assert.rejects(r.board.add(request(ISSUE, 'now')), (e: BoardError) => e.status === 409 && e.message === 'El issue ya tiene una tarea en Doing');
    assert.equal(r.board.list.length, 2);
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
    assert.throws(() => r.board.edit(running.id, { host: 'mac', target: { folder: '~/shop' }, prompt: 'x' }), (e: BoardError) => e.status === 409);
    assert.throws(() => r.board.remove(running.id), (e: BoardError) => e.status === 409);
    assert.throws(() => r.board.remove('nada'), (e: BoardError) => e.status === 404);
    const before = r.calls.length;
    r.board.remove(queued.id);
    assert.deepEqual(r.board.list.map((t) => t.id), [running.id]);
    assert.equal(r.calls.length, before);
  }),
);

// ---------------------------------------------------------------- the queue

test(
  'the queue keeps the limits, and a machine at its limit lets a task of another one through',
  withDir(async (dir) => {
    const r = rig(dir);
    r.settings.maxPerMachine = 1;
    const a = (await r.board.add(request(issue(1)))).task;
    const b = (await r.board.add(request(issue(2)))).task;
    const c = (await r.board.add(request(issue(3), 'queue', 'mac'))).task;
    await r.board.check();
    assert.equal(find(r, a.id).column, 'doing');
    assert.equal(find(r, b.id).column, 'inbox');
    assert.match(find(r, b.id).waiting ?? '', /linux-box ya tiene 1 tareas en curso/);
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
  "the kit's notice after a restart of tmux moves the new task with that pane id, never the lost one",
  withDir(async (dir) => {
    const r = rig(dir);
    const lost = (await r.board.add(request(issue(1), 'now'))).task;
    await r.board.machineChanged('linux-box', host(['@1']));
    r.snapshots['linux-box'] = host([], 200);
    await r.board.machineChanged('linux-box', host([], 200));
    assert.equal(find(r, lost.id).windowLost, true);
    r.pane.next = lost.window!.pane;
    const fresh = (await r.board.add(request(issue(2), 'now'))).task;
    assert.equal(fresh.window!.pane, lost.window!.pane);
    assert.equal(await r.board.doneByPane('linux-box', lost.window!.pane), true);
    assert.equal(find(r, fresh.id).column, 'done');
    assert.equal(find(r, lost.id).column, 'doing');
  }),
);

test(
  "the kit's notice moves to Done only the Doing task of that machine and pane, and its window stays",
  withDir(async (dir) => {
    const r = rig(dir);
    const one = (await r.board.add(request(issue(1), 'now'))).task;
    const two = (await r.board.add(request(issue(2), 'now'))).task;
    assert.equal(await r.board.doneByPane('mac', one.window!.pane), false);
    assert.equal(await r.board.doneByPane('linux-box', '%99'), false);
    assert.equal(await r.board.doneByPane('linux-box', two.window!.pane), true);
    assert.equal(find(r, two.id).column, 'done');
    assert.equal(find(r, one.id).column, 'doing');
    assert.equal(await r.board.doneByPane('linux-box', two.window!.pane), false);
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
    assert.equal(find(r, r.board.list[0].id).waiting, 'La cola está en pausa');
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
