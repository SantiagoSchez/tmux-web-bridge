import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DEFAULT_GITHUB_TEMPLATE, issueFromPath, parseIssueRef, renderIssueTemplate } from '../../shared/github.js';
import { GitHubNotFoundError, GitHubPullRequestError, GitHubService, GitHubSetupError } from './github.js';
import { TrelloSetupError } from './trello.js';
import { workItemError } from './work-item-errors.js';

const ISSUE = { repo: 'acme/shop', number: 42, title: 'Arreglar el login en móvil', url: 'https://github.com/acme/shop/issues/42' };

// ---------------------------------------------------------------- shared/github.ts

test('the default template gives the issue to do by its address', () => {
  assert.equal(renderIssueTemplate(DEFAULT_GITHUB_TEMPLATE, ISSUE), 'Haz el issue https://github.com/acme/shop/issues/42');
});

test('the template gets every issue placeholder and keeps anything else, $-patterns of the title included', () => {
  assert.equal(
    renderIssueTemplate('{repo}#{number}: {title} ({url}) {name}', ISSUE),
    'acme/shop#42: Arreglar el login en móvil (https://github.com/acme/shop/issues/42) {name}',
  );
  assert.equal(renderIssueTemplate('{title}', { ...ISSUE, title: "precio $& y $'" }), "precio $& y $'");
});

test('an issue reference takes only a GitHub owner/name and a positive number', () => {
  assert.deepEqual(parseIssueRef('acme/shop', 42), { repo: 'acme/shop', number: 42 });
  assert.deepEqual(parseIssueRef('Acme-Corp/my.app_2', '7'), { repo: 'Acme-Corp/my.app_2', number: 7 });
  for (const repo of ['acme/../admin', 'acme/..', 'acme/.', '-acme/shop', 'acme', 'acme/shop/x', 'ac me/shop', `${'a'.repeat(40)}/shop`, `acme/${'r'.repeat(101)}`, 'acme/shop?x=1', 42]) {
    assert.equal(parseIssueRef(repo, 1), null, String(repo));
  }
  for (const n of [0, -1, 1.5, '0', '01', '12345678901', 'x', null, undefined]) {
    assert.equal(parseIssueRef('acme/shop', n), null, String(n));
  }
});

test("an issue's page path is an issue; a pull request, the list or a sub-page is not", () => {
  assert.deepEqual(issueFromPath('/acme/shop/issues/42'), { repo: 'acme/shop', number: 42 });
  assert.deepEqual(issueFromPath('/acme/shop/issues/42/'), { repo: 'acme/shop', number: 42 });
  assert.equal(issueFromPath('/acme/shop/pull/43'), null);
  assert.equal(issueFromPath('/acme/shop/issues'), null);
  assert.equal(issueFromPath('/acme/shop/issues/new'), null);
  assert.equal(issueFromPath('/acme/shop/issues/42/linked_closing_reference'), null);
  assert.equal(issueFromPath('/orgs/acme/projects/1'), null);
});

// ---------------------------------------------------------------- the hub's GitHub account

const TOKEN = 'github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz0123456789';

interface FakeOpts {
  /** The token's user cannot be assigned: GitHub answers 201 and leaves it out. */
  ignoreAssignee?: boolean;
  /** Writing (assign, comment) is refused, as with a read-only token. */
  readOnly?: boolean;
  /** The API does not answer. */
  down?: boolean;
  /** The issue 42 is already closed. */
  closed?: boolean;
  /** The pull requests of acme/shop, as the API lists them. */
  pulls?: { number: number; head: { ref: string }; state: string; merged_at: string | null; closed_at: string | null }[];
  /** What listing or reading a pull request answers instead. */
  pullsRefused?: { status: number; message: string };
  /** The list comes whole whatever `head` says, as GitHub does with a `head` it cannot read. */
  ignoresHead?: boolean;
}

/** A pull request as GitHub's API gives it: open, merged or closed without merging. */
const apiPull = (number: number, ref: string, end: { merged?: string; closed?: string } = {}) => ({
  number,
  head: { ref },
  state: end.merged || end.closed ? 'closed' : 'open',
  merged_at: end.merged ?? null,
  closed_at: end.merged ?? end.closed ?? null,
});

const NO_PERMISSION = { status: 403, message: 'Resource not accessible by personal access token' };

/** A GitHub REST API that knows the issue 42 and the pull request 43 of acme/shop; it notes every call with its body. */
function fakeGitHub(calls: string[], opts: FakeOpts = {}): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    if (opts.down) throw new TypeError('fetch failed');
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    calls.push(`${method} ${url.pathname}${url.search}${init?.body ? ` ${String(init.body)}` : ''}`);
    assert.ok(init?.signal, 'every call carries a timeout signal');
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
    const headers = (init?.headers ?? {}) as Record<string, string>;
    if (headers.Authorization !== `Bearer ${TOKEN}`) return json({ message: 'Bad credentials' }, 401);
    if (url.pathname === '/user') return json({ login: 'octocat' });
    const issue = { number: 42, title: 'Arreglar el login en móvil', html_url: 'https://github.com/acme/shop/issues/42', state: opts.closed ? 'closed' : 'open', labels: [{ name: 'bug' }, 'raw'] , body: 'Pasos:\n\n- [ ] uno\n\n![pantalla](https://example.com/p.png)' };
    const q = url.searchParams;
    if (url.pathname === '/user/repos' && method === 'GET' && q.get('sort') === 'updated' && q.get('per_page') === '100') {
      return json([
        { full_name: 'acme/shop', description: 'La tienda', updated_at: '2026-12-05T10:00:00Z', private: true },
        { full_name: 'acme/site', description: null, updated_at: '2026-11-01T10:00:00Z', private: false },
      ]);
    }
    if (url.pathname === '/repos/acme/shop/issues' && method === 'GET' && q.get('state') === 'open' && q.get('sort') === 'updated' && q.get('per_page') === '100') {
      return json([
        { ...issue, body: 'En el móvil no entra', updated_at: '2026-12-04T09:00:00Z', assignees: [{ login: 'octocat' }] },
        { ...issue, number: 43, title: 'Arreglo del login', html_url: 'https://github.com/acme/shop/pull/43', pull_request: { url: 'x' }, body: null, updated_at: '2026-12-03T09:00:00Z', assignees: [] },
        { ...issue, number: 7, title: 'Precios', html_url: 'https://github.com/acme/shop/issues/7', labels: [], body: null, updated_at: '2026-12-01T09:00:00Z' },
      ]);
    }
    const pull = /^\/repos\/acme\/shop\/pulls(?:\/(\d+))?$/.exec(url.pathname);
    if (pull && method === 'GET') {
      if (opts.pullsRefused) return json({ message: opts.pullsRefused.message }, opts.pullsRefused.status);
      const all = opts.pulls ?? [];
      if (pull[1]) {
        const one = all.find((p) => p.number === Number(pull[1]));
        return one ? json(one) : json({ message: 'Not Found' }, 404);
      }
      const head = q.get('head');
      return json(all.filter((p) => q.get('state') === 'all' && (opts.ignoresHead || head === `acme:${p.head.ref}`)));
    }
    if (opts.readOnly && method === 'PATCH') return json({ message: 'Resource not accessible by personal access token' }, 403);
    if (url.pathname === '/repos/acme/shop/issues/42' && method === 'PATCH') return json({ ...issue, ...(JSON.parse(String(init?.body)) as object) });
    // GitHub reads an owner and a repository in any case, and answers with its own spelling.
    if (url.pathname.toLowerCase() === '/repos/acme/shop/issues/42' && method === 'GET') return json(issue);
    if (url.pathname === '/repos/acme/shop/issues/43' && method === 'GET') return json({ ...issue, number: 43, pull_request: { url: 'x' } });
    if (opts.readOnly && method === 'POST') return json({ message: 'Resource not accessible by personal access token' }, 403);
    if (url.pathname === '/repos/acme/shop/issues/42/assignees' && method === 'POST') {
      const { assignees } = JSON.parse(String(init?.body)) as { assignees: string[] };
      return json({ ...issue, assignees: opts.ignoreAssignee ? [] : assignees.map((login) => ({ login })) }, 201);
    }
    if (url.pathname === '/repos/acme/shop/issues/42/comments' && method === 'POST') return json({ id: 1 }, 201);
    if (url.pathname === '/repos/acme/shop/issues/42/comments' && method === 'GET' && q.get('per_page') === '100') {
      return json([
        { id: 1, user: { login: 'ana' }, created_at: '2026-12-04T10:00:00Z', body: 'Empiezo' },
        { id: 2, user: null, created_at: '2026-12-05T10:00:00Z', body: null },
      ]);
    }
    return json({ message: 'Not Found' }, 404);
  }) as typeof fetch;
}

function withDir(fn: (dir: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-github-'));
    try {
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

const LAUNCHED = { hostName: 'linux-box', space: 'shop', windowName: 'bug/42-arreglar-el-login-en-movil' };

test(
  'the token is kept (0600) only once GitHub takes it, never shown again, and survives a restart',
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls));
    assert.deepEqual(await g.info(), { configured: false });
    await assert.rejects(g.set('corto'), /no tiene buena pinta/);
    assert.deepEqual(calls, []);
    assert.deepEqual(await g.set(` ${TOKEN} `), { configured: true, user: 'octocat' });
    assert.equal(statSync(join(dir, 'github.json')).mode & 0o777, 0o600);
    assert.ok(!JSON.stringify(await g.info()).includes(TOKEN));
    const again = new GitHubService(dir, fakeGitHub(calls));
    assert.equal(again.configured, true);
    assert.deepEqual(await again.info(true), { configured: true, user: 'octocat' });
  }),
);

test(
  'a token GitHub refuses is not kept, and the one before stays',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([]));
    await g.set(TOKEN);
    await assert.rejects(g.set('ghp_' + 'x'.repeat(36)), (err: Error) => err instanceof GitHubSetupError && /no acepta el token/.test(err.message));
    assert.deepEqual(await new GitHubService(dir, fakeGitHub([])).info(true), { configured: true, user: 'octocat' });
  }),
);

test(
  'forgetting the account leaves none, and an issue then asks for one in Ajustes › GitHub',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([]));
    await g.set(TOKEN);
    assert.deepEqual(g.forget(), { configured: false });
    assert.equal(new GitHubService(dir, fakeGitHub([])).configured, false);
    await assert.rejects(g.issue('acme/shop', 42), (err: Error) => err instanceof GitHubSetupError && /Ajustes › GitHub/.test(err.message));
  }),
);

test(
  'an issue comes with its title, address and label names',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([]));
    await g.set(TOKEN);
    assert.deepEqual(await g.issue('acme/shop', 42), {
      repo: 'acme/shop',
      number: 42,
      title: 'Arreglar el login en móvil',
      url: 'https://github.com/acme/shop/issues/42',
      labels: [{ name: 'bug' }, { name: 'raw' }],
      state: 'open',
    });
  }),
);

test(
  'an issue asked with the repository in other case is named as GitHub spells it',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([]));
    await g.set(TOKEN);
    const issue = await g.issue('ACME/Shop', 42);
    assert.equal(issue.repo, 'acme/shop');
    assert.equal(issue.url, 'https://github.com/acme/shop/issues/42');
  }),
);

test(
  'a pull request, an issue GitHub does not have, and a malformed reference are refused; the last without asking GitHub',
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls));
    await g.set(TOKEN);
    await assert.rejects(g.issue('acme/shop', 43), /es una pull request/);
    await assert.rejects(g.issue('acme/shop', 99), (err: Error) => err instanceof GitHubNotFoundError && /issue 99 de acme\/shop/.test(err.message));
    calls.length = 0;
    await assert.rejects(g.issue('acme/../admin', 1), /No se reconoce el issue/);
    await assert.rejects(g.issue('acme/shop', 0), /No se reconoce el issue/);
    assert.deepEqual(calls, []);
  }),
);

test(
  'after a launch the issue is assigned to the account and gets a comment with the window, without the machine or the space (pins the requests)',
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls));
    await g.set(TOKEN);
    calls.length = 0;
    const out = await g.afterLaunch(await g.readForLaunch('acme/shop', 42), LAUNCHED);
    assert.deepEqual(out, { assigned: true, commented: true, warnings: [] });
    assert.ok(calls.includes('POST /repos/acme/shop/issues/42/assignees {"assignees":["octocat"]}'));
    // A public repository's issue is read by anyone: the comment names neither the machine nor the space.
    const comment = calls.find((c) => c.startsWith('POST /repos/acme/shop/issues/42/comments '));
    assert.equal(comment, `POST /repos/acme/shop/issues/42/comments ${JSON.stringify({ body: '🤖 Lanzada con twb · ventana «bug/42-arreglar-el-login-en-movil»' })}`);
    assert.ok(!comment.includes(LAUNCHED.hostName) && !comment.includes(`› ${LAUNCHED.space}`));
  }),
);

test(
  'an assignee GitHub ignores, and writes it refuses, are warnings; the launch is not undone',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([], { ignoreAssignee: true }));
    await g.set(TOKEN);
    const ignored = await g.afterLaunch(await g.readForLaunch('acme/shop', 42), LAUNCHED);
    assert.equal(ignored.assigned, false);
    assert.equal(ignored.commented, true);
    assert.match(ignored.warnings.join('\n'), /no ha asignado el issue a octocat/);

    const ro = new GitHubService(dir, fakeGitHub([], { readOnly: true }));
    const out = await ro.afterLaunch(await ro.readForLaunch('acme/shop', 42), LAUNCHED);
    assert.equal(out.assigned, false);
    assert.equal(out.commented, false);
    assert.equal(out.warnings.length, 2);
  }),
);

test(
  'an issue GitHub cannot give is an error the launch carries on with, and after it nothing is assigned or commented',
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls));
    await g.set(TOKEN);
    const down = new GitHubService(dir, fakeGitHub(calls, { down: true }));
    const read = await down.readForLaunch('acme/shop', 42);
    assert.equal(read.issue, undefined);
    assert.match(read.error ?? '', /No se pudo conectar con la API de GitHub/);
    calls.length = 0;
    const out = await g.afterLaunch(read, LAUNCHED);
    assert.deepEqual(out, { assigned: false, commented: false, warnings: [`No se pudo leer el issue: ${read.error}`] });
    assert.deepEqual(calls, []);
  }),
);

test(
  'a launch reads its issue first: a pull request is refused (400, before anything launches), an issue GitHub lacks carries on with an error',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([]));
    await g.set(TOKEN);
    assert.equal((await g.readForLaunch('acme/shop', 42)).issue?.title, 'Arreglar el login en móvil');
    const missing = await g.readForLaunch('acme/shop', 99);
    assert.match(missing.error ?? '', /GitHub no encuentra el issue 99 de acme\/shop/);
    const pr = await g.readForLaunch('acme/shop', 43).then(
      () => assert.fail('a pull request should not launch'),
      (err: unknown) => workItemError(err),
    );
    assert.deepEqual(pr, { status: 400, body: { error: 'El 43 de acme/shop es una pull request, no un issue', setup: false } });
  }),
);

test(
  'an error the routes of a work item answer: no account or a refused token is 409 with setup, a pull request or a malformed issue 400, and the token is never in it',
  withDir(async (dir) => {
    const errorOf = async (p: Promise<unknown>) => p.then(() => assert.fail('it should fail'), (err: unknown) => workItemError(err));
    const none = new GitHubService(dir, fakeGitHub([]));
    assert.deepEqual(await errorOf(none.issue('acme/shop', 42)), {
      status: 409,
      body: { error: 'El panel no tiene cuenta de GitHub: añade un token en Ajustes › GitHub.', setup: true },
    });
    assert.deepEqual(workItemError(new TrelloSetupError('Trello no acepta el token')), { status: 409, body: { error: 'Trello no acepta el token', setup: true } });

    const g = new GitHubService(dir, fakeGitHub([]));
    await g.set(TOKEN);
    const pr = await errorOf(g.issue('acme/shop', 43));
    assert.equal(pr.status, 400);
    assert.equal(pr.body.setup, false);
    assert.equal((await errorOf(g.issue('acme', 42))).status, 400);
    const refused = await errorOf(g.set('ghp_' + 'x'.repeat(36)));
    assert.equal(refused.status, 409);
    for (const reply of [pr, refused]) assert.ok(!JSON.stringify(reply).includes(TOKEN) && !JSON.stringify(reply).includes('ghp_'));
  }),
);

test(
  'the repositories the token reaches come most recently updated first',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([]));
    await g.set(TOKEN);
    assert.deepEqual(await g.repos(), [
      { repo: 'acme/shop', description: 'La tienda', updatedAt: '2026-12-05T10:00:00Z', private: true },
      { repo: 'acme/site', description: '', updatedAt: '2026-11-01T10:00:00Z', private: false },
    ]);
  }),
);

test(
  "a repository's open issues come without its pull requests, with what the explorer shows of each",
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([]));
    await g.set(TOKEN);
    assert.deepEqual(await g.issues('acme/shop'), [
      { ...ISSUE, labels: [{ name: 'bug' }, { name: 'raw' }], state: 'open', assignees: ['octocat'], body: 'En el móvil no entra', updatedAt: '2026-12-04T09:00:00Z' },
      { repo: 'acme/shop', number: 7, title: 'Precios', url: 'https://github.com/acme/shop/issues/7', labels: [], state: 'open', assignees: [], body: '', updatedAt: '2026-12-01T09:00:00Z' },
    ]);
  }),
);

test(
  'a repository that cannot be a GitHub one is refused before asking GitHub',
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls));
    await g.set(TOKEN);
    calls.length = 0;
    for (const repo of ['acme/../admin', 'acme', 'acme/shop/x']) await assert.rejects(g.issues(repo), /No se reconoce el repositorio/, repo);
    assert.deepEqual(calls, []);
  }),
);

test(
  "a done task closes its issue as completed (pins GitHub's request)",
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls));
    await g.set(TOKEN);
    calls.length = 0;
    assert.deepEqual(await g.afterDone('acme/shop', 42), []);
    assert.ok(calls.includes('PATCH /repos/acme/shop/issues/42 {"state":"closed","state_reason":"completed"}'), calls.join('\n'));
  }),
);

test(
  'an issue already closed, by the pull request or by hand, is left as it is',
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls, { closed: true }));
    await g.set(TOKEN);
    calls.length = 0;
    assert.deepEqual(await g.afterDone('acme/shop', 42), []);
    assert.ok(!calls.some((c) => c.startsWith('PATCH')), calls.join('\n'));
  }),
);

test(
  'a token that cannot close the issue, or an issue GitHub cannot give, is a warning',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([], { readOnly: true }));
    await g.set(TOKEN);
    assert.match((await g.afterDone('acme/shop', 42))[0], /^No se pudo cerrar el issue: GitHub: Resource not accessible/);
    assert.match((await g.afterDone('acme/shop', 99))[0], /^No se pudo cerrar el issue: GitHub no encuentra el issue 99/);
  }),
);

test(
  'an issue whole comes with its body and its comments oldest first, and no attachments or checklists of its own',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([]));
    await g.set(TOKEN);
    assert.deepEqual(await g.detail('acme/shop', 42), {
      body: 'Pasos:\n\n- [ ] uno\n\n![pantalla](https://example.com/p.png)',
      comments: [
        { author: 'ana', at: '2026-12-04T10:00:00Z', body: 'Empiezo' },
        { author: 'GitHub', at: '2026-12-05T10:00:00Z', body: '' },
      ],
      attachments: [],
      checklists: [],
    });
  }),
);

test(
  'a pull request, an issue GitHub lacks and a malformed reference are not read whole; the last without asking GitHub',
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls));
    await g.set(TOKEN);
    await assert.rejects(g.detail('acme/shop', 43), GitHubPullRequestError);
    await assert.rejects(g.detail('acme/shop', 99), (err: Error) => err instanceof GitHubNotFoundError && /GitHub no encuentra el issue 99 de acme\/shop/.test(err.message));
    calls.length = 0;
    await assert.rejects(g.detail('acme/../admin', 1), /No se reconoce el issue/);
    assert.deepEqual(calls, []);
  }),
);

// ---------------------------------------------------------------- the pull requests of a branch

const BRANCH = 'feature/214-a&b#c';
const PULLS = [apiPull(231, BRANCH), apiPull(90, BRANCH, { merged: '2026-12-02T10:00:00Z' }), apiPull(12, BRANCH, { closed: '2026-11-30T09:00:00Z' }), apiPull(7, 'master')];

test(
  'the pull requests of a branch come with their state and when they ended, the owner and the branch encoded in the address (pins the request)',
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls, { pulls: PULLS }));
    await g.set(TOKEN);
    calls.length = 0;
    assert.deepEqual(await g.pulls('acme/shop', BRANCH), [
      { number: 231, state: 'open' },
      { number: 90, state: 'merged', endedAt: Date.parse('2026-12-02T10:00:00Z') },
      { number: 12, state: 'closed', endedAt: Date.parse('2026-11-30T09:00:00Z') },
    ]);
    assert.deepEqual(calls, ['GET /repos/acme/shop/pulls?head=acme:feature%2F214-a%26b%23c&state=all&sort=updated&direction=desc&per_page=100']);
    assert.deepEqual(await g.pull('acme/shop', 90), { number: 90, state: 'merged', endedAt: Date.parse('2026-12-02T10:00:00Z') });
  }),
);

test(
  'a list that did not keep to the branch gives only the pull requests of that branch',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([], { pulls: PULLS, ignoresHead: true }));
    await g.set(TOKEN);
    assert.deepEqual((await g.pulls('acme/shop', BRANCH)).map((p) => p.number), [231, 90, 12]);
  }),
);

test(
  'a repository that cannot be a GitHub one has no pull requests to ask for',
  withDir(async (dir) => {
    const calls: string[] = [];
    const g = new GitHubService(dir, fakeGitHub(calls));
    await g.set(TOKEN);
    calls.length = 0;
    for (const repo of ['acme/..', 'acme', 'acme/shop/x']) await assert.rejects(g.pulls(repo, 'main'), /No se reconoce el repositorio/, repo);
    await assert.rejects(g.pull('acme/shop', 0), /No se reconoce/);
    assert.deepEqual(calls, []);
  }),
);

test(
  'a token that may not read the pull requests is said with the repository, until GitHub answers for it',
  withDir(async (dir) => {
    const opts: FakeOpts = { pulls: PULLS, pullsRefused: NO_PERMISSION };
    const g = new GitHubService(dir, fakeGitHub([], opts));
    await g.set(TOKEN);
    await assert.rejects(g.pulls('acme/shop', BRANCH), /Resource not accessible/);
    assert.deepEqual(await g.info(), { configured: true, user: 'octocat', pullsDenied: ['acme/shop'] });
    assert.deepEqual(await g.info(true), { configured: true, user: 'octocat', pullsDenied: ['acme/shop'] });
    delete opts.pullsRefused;
    // The same repository in other case.
    await g.pull('Acme/Shop', 231).catch(() => {});
    await g.pulls('acme/shop', BRANCH);
    assert.deepEqual(await g.info(), { configured: true, user: 'octocat' });
  }),
);

test(
  'another 403, such as the limit of requests, a 404 and a network that fails are no missing permission',
  withDir(async (dir) => {
    for (const refused of [{ status: 403, message: 'API rate limit exceeded for user ID 1.' }, { status: 404, message: 'Not Found' }, { status: 500, message: 'Resource not accessible' }]) {
      const g = new GitHubService(dir, fakeGitHub([], { pullsRefused: refused }));
      await g.set(TOKEN);
      await assert.rejects(g.pulls('acme/shop', BRANCH));
      assert.deepEqual(await g.info(), { configured: true, user: 'octocat' }, refused.message);
    }
    const opts: FakeOpts = {};
    const g = new GitHubService(dir, fakeGitHub([], opts));
    await g.set(TOKEN);
    opts.down = true;
    await assert.rejects(g.pull('acme/shop', 231), /No se pudo conectar/);
    assert.deepEqual(await g.info(), { configured: true, user: 'octocat' });
  }),
);

test(
  'a new token, or none, forgets the repositories that refused the one before',
  withDir(async (dir) => {
    const g = new GitHubService(dir, fakeGitHub([], { pullsRefused: NO_PERMISSION }));
    await g.set(TOKEN);
    await assert.rejects(g.pulls('acme/shop', BRANCH));
    assert.deepEqual(await g.set(TOKEN), { configured: true, user: 'octocat' });
    assert.deepEqual(await g.info(), { configured: true, user: 'octocat' });
    await assert.rejects(g.pulls('acme/shop', BRANCH));
    g.forget();
    assert.deepEqual(await g.info(), { configured: false });
  }),
);
