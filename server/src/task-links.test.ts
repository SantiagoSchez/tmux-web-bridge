import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import { branchNumber, countedPulls, keptLinks, linkRow, type PullRef } from '../../shared/task-links.js';
import type { HostInfo, PaneInfo, PaneState, RefContext, TaskLink, TaskOrigin } from '../../shared/types.js';
import { TaskBoard, type BoardDeps } from './board.js';
import { GitHubService } from './github.js';
import { TaskLinks } from './task-links.js';
import { TrelloService } from './trello.js';

// ---------------------------------------------------------------- shared/task-links.ts

const DAY = 86_400_000;
const ADDED = Date.parse('2026-12-01T12:00:00Z');

test('open pull requests always count; merged and closed ones only when they ended after the task was added', () => {
  const pulls: PullRef[] = [
    { number: 1, state: 'open' },
    { number: 2, state: 'merged', endedAt: ADDED - DAY },
    { number: 3, state: 'merged', endedAt: ADDED + DAY },
    { number: 4, state: 'closed', endedAt: ADDED - 1 },
    { number: 5, state: 'closed', endedAt: ADDED + 1 },
  ];
  assert.deepEqual(countedPulls(pulls, ADDED).map((p) => p.number), [1, 3, 5]);
});

test('at most five are kept: the open ones before those that ended, the latest to end first', () => {
  const merged = (number: number, days: number): PullRef => ({ number, state: 'merged', endedAt: ADDED + days * DAY });
  const pulls: PullRef[] = [merged(1, 1), merged(2, 6), merged(3, 3), { number: 4, state: 'open' }, merged(5, 5), merged(6, 4), { number: 7, state: 'open' }];
  assert.deepEqual(countedPulls(pulls, ADDED).map((p) => p.number), [4, 7, 2, 5, 6]);
});

test('the number of a branch is the one its name starts with after its prefix', () => {
  for (const [branch, n] of [['feature/214-avisos', 214], ['bugfix/31_buscador', 31], ['feature/214', 214], ['214-avisos', 214], ['users/ana/feature/7-x', 7], ['chore/2026-limpieza', 2026]] as const)
    assert.equal(branchNumber(branch), n, branch);
  for (const branch of ['master', 'feature/avisos-214', 'release/1.57.0', 'feature/214avisos', 'feature/0-x', 'feature/12345678-x', '214-x/avisos', ''])
    assert.equal(branchNumber(branch), null, branch);
});

const issue = (number: number, repo = 'acme/shop'): TaskLink => ({ kind: 'issue', number, place: repo, url: `https://github.com/${repo}/issues/${number}` });
const pr = (number: number, state?: TaskLink['state']): TaskLink => ({ kind: 'pr', number, place: 'acme/shop', url: `https://github.com/acme/shop/pull/${number}`, ...(state && { state }) });
const none = new Set<TaskLink['kind']>();

test("a branch with links of its own takes the place of the earlier ones; one with none leaves them", () => {
  const old = [issue(214), pr(231, 'open')];
  assert.deepEqual(keptLinks(old, [], none), old);
  assert.deepEqual(keptLinks(old, [issue(300)], none), [issue(300)]);
});

test('what could not be looked for is not taken away, and what was found again is not repeated', () => {
  const old = [issue(214), pr(231, 'open')];
  assert.deepEqual(keptLinks(old, [issue(214)], new Set(['pr'])), [issue(214), pr(231, 'open')]);
  assert.deepEqual(keptLinks(old, [pr(231, 'merged')], new Set(['issue', 'pr'])), [pr(231, 'merged'), issue(214)]);
});

const GITHUB: TaskOrigin = { kind: 'github', repo: 'acme/shop', number: 214, title: 'Avisos', url: 'https://github.com/acme/shop/issues/214' };
const row = (origin: TaskOrigin, links?: TaskLink[]) => linkRow({ origin, ...(links && { links }) });

test("the row joins the origin's link with the found ones, in order, each with its words, its address and a pull request's state", () => {
  assert.deepEqual(row(GITHUB, [pr(232), pr(231, 'merged')]), [
    { kind: 'issue', text: 'Issue #214', label: 'Issue #214 de acme/shop', url: 'https://github.com/acme/shop/issues/214' },
    { kind: 'pr', text: 'PR #231', label: 'PR #231 de acme/shop, fusionada', url: 'https://github.com/acme/shop/pull/231', state: 'merged' },
    { kind: 'pr', text: 'PR #232', label: 'PR #232 de acme/shop', url: 'https://github.com/acme/shop/pull/232' },
  ]);
  assert.deepEqual(row(GITHUB, [pr(1, 'open'), pr(2, 'closed')]).slice(1).map((l) => l.label), ['PR #1 de acme/shop, abierta', 'PR #2 de acme/shop, cerrada sin fusionar']);
  const card: TaskOrigin = { kind: 'trello', card: '6af591872c4200f242148384', shortLink: 'K9xY2abc', idShort: 31, board: { id: 'b', name: 'Web' }, title: 'Buscador', url: 'https://trello.com/c/K9xY2abc' };
  assert.deepEqual(row(card), [{ kind: 'card', text: 'Web #31', label: 'Web #31, tarjeta de Trello', url: 'https://trello.com/c/K9xY2abc' }]);
  const mail: TaskOrigin = { kind: 'mail', account: 'yo@example.com', messageId: 'a@b', title: 'Factura', url: 'http://mail.example.com/m/1' };
  assert.deepEqual(row(mail, [issue(7), { kind: 'card', number: 31, place: 'Web', url: 'https://trello.com/c/K9xY2abc' }]).map((l) => [l.kind, l.text, l.label]), [
    ['issue', 'Issue #7', 'Issue #7 de acme/shop'],
    ['card', 'Web #31', 'Web #31, tarjeta de Trello'],
    ['mail', 'Correo', 'Correo de yo@example.com'],
  ]);
});

test('a task written by hand or a session has only what was found, and a task with none has no row', () => {
  assert.deepEqual(row({ kind: 'own', title: 'x' }), []);
  assert.deepEqual(row({ kind: 'session', title: 'x' }, [pr(231, 'open')]).map((l) => l.text), ['PR #231']);
});

test("a link that is the origin's is not repeated, however its repository is spelled", () => {
  assert.deepEqual(row(GITHUB, [issue(214, 'Acme/Shop'), pr(231)]).map((l) => l.text), ['Issue #214', 'PR #231']);
});

test('an address that is not https on the site of its kind is no link', () => {
  const bad: TaskLink[] = [
    { kind: 'pr', number: 1, place: 'a/b', url: 'javascript:alert(1)' },
    { kind: 'pr', number: 2, place: 'a/b', url: 'http://github.com/a/b/pull/2' },
    { kind: 'issue', number: 3, place: 'a/b', url: 'https://github.com.example.com/a/b/issues/3' },
    { kind: 'card', number: 4, place: 'Web', url: 'https://github.com/a/b' },
    { kind: 'pr', number: 5, place: 'w/r', url: 'https://bitbucket.org/w/r/pull-requests/5' },
  ];
  assert.deepEqual(row({ kind: 'own', title: 'x' }, bad).map((l) => l.text), ['PR #5']);
});

// ---------------------------------------------------------------- the hub finds them (task-links.ts)

const TOKEN = 'github_pat_0123456789abcdefABCDEF';
const TRELLO_KEY = '0123456789abcdef0123456789abcdef';
const TRELLO_TOKEN = 'ATTA0123456789abcdef0123456789abcdef0123456789';

const NOW = ADDED;

interface Forge {
  /** acme/shop's pull requests: number, branch and, once ended, when it was merged. */
  pulls: { number: number; ref: string; merged?: number }[];
  issues: number[];
  /** The short numbers of the cards of the board «Web». */
  cards: number[];
  /** What listing or reading a pull request answers instead. */
  refused?: { status: number; message: string };
  /** A branch whose listing waits for this. */
  held?: { ref: string; until: Promise<void> };
}

/** GitHub's and Trello's APIs, the third-party boundaries: each call is noted as what it asks for. */
function fakeForge(forge: Forge, calls: string[]): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
    const missing = () => json({ message: 'Not Found' }, 404);
    if (url.hostname === 'api.trello.com') {
      if (url.pathname === '/1/members/me') return json({ username: 'ana', fullName: 'Ana' });
      if (url.pathname === '/1/boards/0mGPkF10') return json({ name: 'Web' });
      const card = Number(/^\/1\/boards\/0mGPkF10\/cards\/(\d+)$/.exec(url.pathname)?.[1]);
      calls.push(`card ${card}`);
      return forge.cards.includes(card) ? json({ id: 'c', shortUrl: `https://trello.com/c/card${card}` }) : missing();
    }
    if (url.pathname === '/user') return json({ login: 'octocat' });
    const api = (p: Forge['pulls'][number]) => ({ number: p.number, head: { ref: p.ref }, state: p.merged ? 'closed' : 'open', merged_at: p.merged ? new Date(p.merged).toISOString() : null });
    const n = Number(url.pathname.split('/').pop());
    if (url.pathname === '/repos/acme/shop/pulls') {
      const ref = url.searchParams.get('head')!.replace(/^acme:/, '');
      calls.push(`pulls ${ref}`);
      if (forge.held?.ref === ref) await forge.held.until;
      return forge.refused ? json({ message: forge.refused.message }, forge.refused.status) : json(forge.pulls.filter((p) => p.ref === ref).map(api));
    }
    if (url.pathname.startsWith('/repos/acme/shop/pulls/')) {
      calls.push(`pull ${n}`);
      const found = forge.pulls.find((p) => p.number === n);
      if (forge.refused) return json({ message: forge.refused.message }, forge.refused.status);
      return found ? json(api(found)) : missing();
    }
    calls.push(`issue ${n}`);
    return forge.issues.includes(n) ? json({ number: n, title: 'Avisos', state: 'open', html_url: `https://github.com/acme/shop/issues/${n}`, labels: [] }) : missing();
  }) as typeof fetch;
}

/** A window with one agent, on a branch of the folder ~/shop unless told otherwise. */
interface Win {
  id?: string;
  branch?: string;
  folder?: string;
  state?: PaneState | null;
  /** The pull request a change's review records there. */
  review?: number;
}

function snapshot(windows: Win[], status: HostInfo['status'] = 'ok'): HostInfo {
  return {
    id: 'linux-box',
    name: 'linux-box',
    status,
    serverPid: 100,
    sessions: [
      {
        id: '$1',
        name: 'shop',
        num: 1,
        icon: '',
        attached: 0,
        created: 0,
        windows: windows.map(({ id = '@1', branch, folder = '/home/ana/shop', state = 'busy', review }, index) => {
          const pane: PaneInfo = {
            id: id.replace('@', '%'),
            index: 0,
            active: true,
            command: 'claude',
            agent: 'claude',
            path: folder,
            title: '',
            icon: '',
            state,
            width: 80,
            height: 24,
            left: 0,
            top: 0,
            dead: false,
            inMode: false,
            ...(branch && { git: { branch } }),
            ...(review && { changes: [{ name: 'avisos', path: `${folder}/openspec/changes/avisos`, proposal: true, review: { pr: review, blockers: 0 } }] }),
          };
          return { id, index, name: 'claude', active: false, icon: '', state, pinned: false, autoName: false, bell: false, activity: false, zoomed: false, panes: [pane] };
        }),
      },
    ],
  };
}

const SHOP: RefContext = { repo: { host: 'github', path: 'acme/shop' } };

interface LinkRig {
  board: TaskBoard;
  links: TaskLinks;
  github: GitHubService;
  forge: Forge;
  calls: string[];
  clock: { now: number };
  panels: { connected: boolean };
  /** The machine shows these windows: the board follows them, then the links are looked at. */
  see(...windows: Win[]): Promise<void>;
  /** The links of the first task. */
  kept(): TaskLink[] | undefined;
}

/** A real board and real GitHub and Trello services over `dir`; the machine and its project are the fakes. */
function linkRig(fn: (r: LinkRig) => Promise<void>, over: { context?: RefContext; github?: boolean; trello?: boolean; forge?: Partial<Forge> } = {}): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-links-'));
    try {
      const calls: string[] = [];
      const forge: Forge = { pulls: [], issues: [], cards: [], ...over.forge };
      const clock = { now: NOW };
      const panels = { connected: true };
      const github = new GitHubService(dir, fakeForge(forge, calls));
      if (over.github !== false) await github.set(TOKEN);
      const trello = new TrelloService(dir, fakeForge(forge, calls));
      if (over.trello) await trello.set(TRELLO_KEY, TRELLO_TOKEN);
      let machine = snapshot([]);
      const unused = async (): Promise<never> => {
        throw new Error('not for a session');
      };
      const deps: BoardDeps = {
        now: () => clock.now,
        settings: () => ({ limits: {}, paused: false }),
        machines: () => [{ id: 'linux-box', name: 'linux-box', connected: true, folders: ['~/shop'] }],
        snapshot: () => machine,
        launch: async (host) => ({ host, hostName: host, session: '$1', space: 'shop', window: '@1', windowName: 'claude', pane: '%1', createdSpace: false }),
        ready: () => {},
        trello: { readCard: unused, afterLaunch: unused, afterDone: unused },
        github: {
          readForLaunch: async (repo, number) => ({ issue: { repo: String(repo), number: Number(number), title: 'Avisos', url: `https://github.com/${repo}/issues/${number}`, labels: [], state: 'open' } }),
          afterLaunch: async () => ({ assigned: true, commented: true, warnings: [] }),
          afterDone: async () => [],
        },
      };
      const board = new TaskBoard(dir, deps);
      const links = new TaskLinks({
        tasks: () => board.list,
        save: (id, found) => board.setLinks(id, found),
        snapshot: () => machine,
        context: async () => over.context ?? SHOP,
        github,
        trello,
        panels: () => panels.connected,
        now: () => clock.now,
      });
      calls.length = 0;
      try {
        await fn({
          board,
          links,
          github,
          forge,
          calls,
          clock,
          panels,
          see: async (...windows) => {
            machine = snapshot(windows);
            await board.machineChanged('linux-box', machine);
            await links.machineChanged(machine);
          },
          kept: () => board.list[0]?.links,
        });
      } finally {
        links.stop();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

const openPr = (number: number): TaskLink => pr(number, 'open');
const ended = (turn: { window?: string; from?: PaneState; to?: PaneState | null } = {}) => ({ host: { id: 'linux-box' }, window: { id: turn.window ?? '@1' }, from: turn.from ?? 'busy', to: turn.to === undefined ? 'done' : turn.to }) as const;

test(
  "a session on a branch gets the pull requests from it and, by the branch's number, its issue",
  linkRig(
    async (r) => {
      await r.see({ branch: 'feature/214-avisos' });
      assert.deepEqual(r.kept(), [issue(214), openPr(231)]);
      assert.deepEqual(r.calls.sort(), ['issue 214', 'pulls feature/214-avisos']);
    },
    // 90 was merged a month before the session was opened.
    { forge: { pulls: [{ number: 231, ref: 'feature/214-avisos' }, { number: 90, ref: 'feature/214-avisos', merged: ADDED - 30 * DAY }], issues: [214] } },
  ),
);

test(
  'tasks on the same branch of a repository are asked for once, and a snapshot with nothing new asks nothing',
  linkRig(
    async (r) => {
      await r.see({ id: '@1', branch: 'develop' }, { id: '@2', branch: 'develop' });
      await r.see({ id: '@1', branch: 'develop' }, { id: '@2', branch: 'develop' });
      assert.deepEqual(r.calls, ['pulls develop']);
      assert.deepEqual(r.board.list.map((t) => t.links), [[openPr(231)], [openPr(231)]]);
    },
    { forge: { pulls: [{ number: 231, ref: 'develop' }] } },
  ),
);

test(
  'a branch with none leaves the earlier links, and one with its own takes their place',
  linkRig(
    async (r) => {
      await r.see({ branch: 'feature/a' });
      await r.see({ branch: 'master' });
      assert.deepEqual(r.kept(), [openPr(231)]);
      await r.see({ branch: 'feature/b' });
      assert.deepEqual(r.kept(), [openPr(232)]);
      assert.deepEqual(r.calls, ['pulls feature/a', 'pulls master', 'pulls feature/b']);
    },
    { forge: { pulls: [{ number: 231, ref: 'feature/a' }, { number: 232, ref: 'feature/b' }] } },
  ),
);

test(
  'the end of a turn asks again, for the tasks of that window',
  linkRig(async (r) => {
    await r.see({ branch: 'feature/a' });
    r.forge.pulls.push({ number: 231, ref: 'feature/a' });
    r.calls.length = 0;
    await r.links.turnEnded(ended({ from: 'idle', to: 'busy' }));
    await r.links.turnEnded(ended({ window: '@2' }));
    assert.deepEqual(r.calls, []);
    await r.links.turnEnded(ended());
    assert.deepEqual(r.calls, ['pulls feature/a']);
    assert.deepEqual(r.kept(), [openPr(231)]);
    await r.links.turnEnded(ended({ to: 'idle' }));
    await r.links.turnEnded(ended({ to: null }));
    assert.equal(r.calls.length, 3);
  }),
);

test(
  'every 2 minutes it asks again, only while a panel is connected',
  linkRig(async (r) => {
    await r.see({ branch: 'feature/a' });
    r.calls.length = 0;
    const real = setImmediate;
    const settle = async () => {
      for (let i = 0; i < 20; i++) await new Promise((done) => real(done));
    };
    mock.timers.enable({ apis: ['setInterval'] });
    try {
      r.links.start();
      r.panels.connected = false;
      mock.timers.tick(120_000);
      await settle();
      assert.deepEqual(r.calls, []);
      r.panels.connected = true;
      mock.timers.tick(119_999);
      await settle();
      assert.deepEqual(r.calls, []);
      r.forge.pulls.push({ number: 231, ref: 'feature/a' });
      mock.timers.tick(1);
      await settle();
      assert.deepEqual(r.calls, ['pulls feature/a']);
      assert.deepEqual(r.kept(), [openPr(231)]);
      r.links.stop();
      mock.timers.tick(240_000);
      await settle();
      assert.equal(r.calls.length, 1);
    } finally {
      r.links.stop();
      mock.timers.reset();
    }
  }),
);

test(
  'an open pull request its branch no longer brings is followed by its number until it is merged, in Done too',
  linkRig(
    async (r) => {
      await r.see({ branch: 'feature/a' }, { id: '@2', branch: 'feature/a' });
      await r.see({ branch: 'master' });
      assert.deepEqual(r.board.list.map((t) => [t.column, t.links]), [['doing', [openPr(231)]], ['done', [openPr(231)]]]);
      r.forge.pulls[0].merged = NOW + DAY;
      r.calls.length = 0;
      await r.links.refresh();
      assert.deepEqual(r.calls.sort(), ['pull 231', 'pulls master']);
      assert.deepEqual(r.board.list.map((t) => t.links), [[pr(231, 'merged')], [pr(231, 'merged')]]);
      r.calls.length = 0;
      await r.links.refresh();
      assert.deepEqual(r.calls, ['pulls master']);
    },
    { forge: { pulls: [{ number: 231, ref: 'feature/a' }] } },
  ),
);

test(
  'a pull request read for one task is told to another that kept it from before',
  linkRig(
    async (r) => {
      await r.see({ branch: 'feature/a' }, { id: '@2', branch: 'feature/a' });
      await r.see({ branch: 'feature/a' }, { id: '@2', branch: 'master' });
      r.forge.pulls[0].merged = NOW + DAY;
      r.calls.length = 0;
      await r.links.refresh();
      assert.deepEqual(r.calls.sort(), ['pulls feature/a', 'pulls master']);
      assert.deepEqual(r.board.list.map((t) => t.links), [[pr(231, 'merged')], [pr(231, 'merged')]]);
    },
    { forge: { pulls: [{ number: 231, ref: 'feature/a' }] } },
  ),
);

test(
  "a review's pull request stays on its branch once the change is archived, and goes with a branch that has a card of its own",
  linkRig(
    async (r) => {
      const card = (number: number): TaskLink => ({ kind: 'card', number, place: 'Web', url: `https://trello.com/c/card${number}` });
      const review: TaskLink = { kind: 'pr', number: 12, place: 'acme/shop', url: 'https://bitbucket.org/acme/shop/pull-requests/12' };
      await r.see({ branch: 'feature/31-buscador' });
      await r.see({ branch: 'feature/31-buscador', review: 12 });
      assert.deepEqual(r.kept(), [card(31), review]);
      await r.see({ branch: 'feature/31-buscador' });
      assert.deepEqual(r.kept(), [card(31), review]);
      await r.see({ branch: 'feature/32-otra' });
      assert.deepEqual(r.kept(), [card(32)]);
    },
    { context: { repo: { host: 'bitbucket', path: 'acme/shop' }, trelloBoard: '0mGPkF10' }, trello: true, forge: { cards: [31, 32] } },
  ),
);

test(
  'a look that fails keeps what there was, and a missing permission is noted for Ajustes',
  linkRig(
    async (r) => {
      await r.see({ branch: 'feature/214-avisos' });
      for (const refused of [{ status: 502, message: 'Server Error' }, { status: 403, message: 'Resource not accessible by personal access token' }]) {
        r.forge.refused = refused;
        await r.links.refresh();
        assert.deepEqual(r.kept(), [issue(214), openPr(231)], refused.message);
      }
      assert.deepEqual((await r.github.info()).pullsDenied, ['acme/shop']);
    },
    { forge: { pulls: [{ number: 231, ref: 'feature/214-avisos' }], issues: [214] } },
  ),
);

test(
  'a token without the permission still links the issue',
  linkRig(
    async (r) => {
      await r.see({ branch: 'feature/214-avisos' });
      assert.deepEqual(r.kept(), [issue(214)]);
    },
    { forge: { issues: [214], refused: { status: 403, message: 'Resource not accessible by personal access token' } } },
  ),
);

test(
  "on Bitbucket the pull request of a change's review gives the link, once it is recorded",
  linkRig(
    async (r) => {
      await r.see({ branch: 'feature/214-avisos' });
      assert.equal(r.kept(), undefined);
      await r.see({ branch: 'feature/214-avisos', review: 12 });
      assert.deepEqual(r.kept(), [{ kind: 'pr', number: 12, place: 'acme/shop', url: 'https://bitbucket.org/acme/shop/pull-requests/12' }]);
      // Another branch with a review of its own.
      await r.see({ branch: 'feature/buscador', review: 13 });
      assert.deepEqual(r.kept()!.map((l) => l.number), [13]);
      assert.deepEqual(r.calls, []);
    },
    { context: { repo: { host: 'bitbucket', path: 'acme/shop' } } },
  ),
);

test(
  "without a GitHub account nothing is asked of it, and the review's pull request links all the same",
  linkRig(
    async (r) => {
      await r.see({ branch: 'feature/214-avisos', review: 12 });
      assert.deepEqual(r.kept(), [pr(12)]);
      await r.links.refresh();
      assert.deepEqual(r.calls, []);
    },
    { github: false },
  ),
);

test(
  'a project with a Trello board links the card of the number, not an issue',
  linkRig(
    async (r) => {
      await r.see({ branch: 'feature/31-buscador' });
      assert.deepEqual(r.kept(), [{ kind: 'card', number: 31, place: 'Web', url: 'https://trello.com/c/card31' }]);
      await r.see({ branch: 'feature/32-otra' });
      assert.deepEqual(r.calls.filter((c) => !c.startsWith('pulls')), ['card 31', 'card 32']);
    },
    { context: { ...SHOP, trelloBoard: '0mGPkF10' }, trello: true, forge: { cards: [31], issues: [31, 32] } },
  ),
);

test(
  'a number that is no issue links nothing, and is not asked for again at every turn',
  linkRig(async (r) => {
    await r.see({ branch: 'chore/2026-limpieza' });
    await r.links.turnEnded(ended());
    assert.equal(r.kept(), undefined);
    assert.equal(r.calls.filter((c) => c === 'issue 2026').length, 1);
    // It may have been opened since.
    r.forge.issues.push(2026);
    r.clock.now += 11 * 60_000;
    await r.links.turnEnded(ended());
    assert.deepEqual(r.kept(), [issue(2026)]);
  }),
);

test(
  'a launched task on an issue is followed in its pane, and gets no issue from its branch',
  linkRig(
    async (r) => {
      await r.board.add({ origin: GITHUB, host: 'linux-box', target: { folder: '~/shop' }, prompt: 'Hazlo', skipPermissions: false, run: 'now' });
      await r.see({ branch: 'feature/300-otro' });
      assert.deepEqual(r.kept(), [openPr(231)]);
      assert.deepEqual(r.calls, ['pulls feature/300-otro']);
    },
    { forge: { pulls: [{ number: 231, ref: 'feature/300-otro' }], issues: [300] } },
  ),
);

test(
  'an answer that comes after the agent moved on does not take the place of the newer one',
  async () => {
    let release!: () => void;
    const until = new Promise<void>((done) => (release = done));
    await linkRig(
      async (r) => {
        const slow = r.see({ branch: 'feature/a' });
        for (let i = 0; !r.calls.includes('pulls feature/a'); i++) {
          assert.ok(i < 500, 'the first branch was never asked for');
          await new Promise((done) => setImmediate(done));
        }
        await r.see({ branch: 'feature/b' });
        release();
        await slow;
        assert.deepEqual(r.kept(), [openPr(232)]);
      },
      { forge: { pulls: [{ number: 231, ref: 'feature/a' }, { number: 232, ref: 'feature/b' }], held: { ref: 'feature/a', until } } },
    )();
  },
);
