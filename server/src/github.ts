import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { issueCommentText, parseIssueRef } from '../../shared/github.js';
import type { PullRef } from '../../shared/task-links.js';
import type { ExtLaunchResult, GitHubAfterLaunch, GitHubInfo, GitHubIssue, GitHubIssueSummary, GitHubRepo, WorkItemDetail } from '../../shared/types.js';

// The hub's GitHub account (Settings › GitHub): a personal access token, kept in
// dataDir/github.json (0600). With it the «Agentes» board's explorer lists the repositories
// and their open issues, a task launched on an issue reads it, assigns it to the token's user
// and comments where it runs, a done task closes its issue, and the cards link the pull
// requests of their branches (task-links.ts).

/** GitHub said no to the token, or there is none: fixed in Settings › GitHub. */
export class GitHubSetupError extends Error {}

/** GitHub answered that what was asked for does not exist (404). */
export class GitHubNotFoundError extends Error {}

/** The token may not read what was asked: it lacks a permission of its own. */
export class GitHubPermissionError extends Error {}

/** The number asked for as an issue is a pull request: nothing is launched on it. */
export class GitHubPullRequestError extends Error {}

const API = 'https://api.github.com';
/** Classic (ghp_…), fine-grained (github_pat_…) and the other kinds of GitHub token. */
const TOKEN = /^[A-Za-z0-9_]{20,255}$/;
const NO_ACCOUNT = 'El panel no tiene cuenta de GitHub: añade un token en Ajustes › GitHub.';
/** How much of an issue's description the explorer gets: it shows only its first lines. */
const MAX_BODY = 1000;

/** An issue read for a launch: the issue, or why GitHub did not give it. */
export type IssueRead = { issue: GitHubIssue; error?: undefined } | { issue?: undefined; error: string };

type Fetch = typeof fetch;

/** An issue as GitHub's REST API sends it: only what a launch uses. */
interface ApiIssue {
  number: number;
  title: string;
  html_url: string;
  state: string;
  labels?: (string | { name?: string })[];
  pull_request?: unknown;
  body?: string | null;
  updated_at?: string;
  assignees?: { login: string }[] | null;
}

/** A pull request as GitHub's REST API sends it: only what a link uses. */
interface ApiPull {
  number: number;
  state: string;
  merged_at?: string | null;
  closed_at?: string | null;
  head?: { ref?: string } | null;
}

function pullRef(p: ApiPull): PullRef {
  const state = p.merged_at ? 'merged' : p.state === 'closed' ? 'closed' : 'open';
  const endedAt = Date.parse(p.merged_at ?? p.closed_at ?? '');
  return { number: p.number, state, ...(state !== 'open' && Number.isFinite(endedAt) && { endedAt }) };
}

/** An issue's labels as the hub keeps them: their names. */
const labelNames = (labels: ApiIssue['labels']): { name: string }[] => (labels ?? []).map((l) => ({ name: typeof l === 'string' ? l : (l.name ?? '') }));

export class GitHubService {
  private readonly file: string;
  private token: string | null = null;
  /** The token's user, as last asked to GitHub (at most every 10 minutes). */
  private user: { at: number; info: GitHubInfo; login?: string } | null = null;
  /** The repositories whose pull requests the token may not read, by their name in lower case. */
  private readonly denied = new Map<string, string>();

  constructor(
    dataDir: string,
    private readonly fetchFn: Fetch = fetch,
  ) {
    this.file = join(dataDir, 'github.json');
    if (!existsSync(this.file)) return;
    try {
      const data = JSON.parse(readFileSync(this.file, 'utf8')) as { token?: unknown };
      if (typeof data.token === 'string' && TOKEN.test(data.token)) this.token = data.token;
    } catch {
      console.warn('[github] github.json ilegible: sin cuenta de GitHub');
    }
  }

  get configured(): boolean {
    return !!this.token;
  }

  private async call<T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown, token = this.token): Promise<T> {
    if (!token) throw new GitHubSetupError(NO_ACCOUNT);
    let res: Response;
    try {
      res = await this.fetchFn(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new Error('No se pudo conectar con la API de GitHub');
    }
    if (res.status === 401) throw new GitHubSetupError('GitHub no acepta el token de Ajustes › GitHub.');
    if (res.status === 404) throw new GitHubNotFoundError('GitHub no lo encuentra');
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      let message = text;
      try {
        message = (JSON.parse(text) as { message?: string }).message ?? text;
      } catch {
        // Not JSON: the text as it came.
      }
      const said = `GitHub: ${message || `error ${res.status}`} (error ${res.status})`;
      // Its limit of requests answers 403 too, with other words.
      if (res.status === 403 && message.startsWith('Resource not accessible by')) throw new GitHubPermissionError(said);
      throw new Error(said);
    }
    return (await res.json()) as T;
  }

  /** The token's user (its login), asked to GitHub at most every 10 minutes. */
  private async me(fresh = false): Promise<{ info: GitHubInfo; login?: string }> {
    if (!this.token) return { info: { configured: false } };
    if (!fresh && this.user && Date.now() - this.user.at < 600_000) return this.user;
    let entry: { at: number; info: GitHubInfo; login?: string };
    try {
      const me = await this.call<{ login: string }>('GET', '/user');
      entry = { at: Date.now(), info: { configured: true, user: me.login }, login: me.login };
    } catch (err) {
      entry = { at: Date.now(), info: { configured: true, error: (err as Error).message } };
    }
    this.user = entry;
    return entry;
  }

  /** Whether there is an account, whose, and what it may not read. Never the token. */
  async info(fresh = false): Promise<GitHubInfo> {
    const { info } = await this.me(fresh);
    return this.denied.size ? { ...info, pullsDenied: [...this.denied.values()].sort() } : info;
  }

  /** Keeps a new token, once GitHub takes it; a token it refuses leaves the one before. */
  async set(token: unknown): Promise<GitHubInfo> {
    const value = String(token ?? '').trim();
    if (!TOKEN.test(value)) throw new Error('El token de GitHub no tiene buena pinta');
    const me = await this.call<{ login: string }>('GET', '/user', undefined, value);
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify({ token: value }), { mode: 0o600 });
    renameSync(tmp, this.file);
    this.token = value;
    this.denied.clear();
    const info = { configured: true, user: me.login };
    this.user = { at: Date.now(), info, login: me.login };
    return info;
  }

  forget(): GitHubInfo {
    this.token = null;
    this.user = null;
    this.denied.clear();
    rmSync(this.file, { force: true });
    return { configured: false };
  }

  /** An issue of a repository («owner/name»), refusing a pull request and anything that is not a GitHub reference. */
  async issue(repo: unknown, number: unknown): Promise<GitHubIssue> {
    const ref = parseIssueRef(repo, number);
    if (!ref) throw new Error('No se reconoce el issue');
    const raw = await this.rawIssue(ref);
    // GitHub reads «ACME/Shop» as «acme/shop»: the repository is named as GitHub spells it, so an
    // issue opened from a page in other case is the same task as the explorer's.
    const spelled = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/\d+$/.exec(raw.html_url)?.[1];
    return {
      repo: spelled && parseIssueRef(spelled, ref.number) ? spelled : ref.repo,
      number: raw.number,
      title: raw.title,
      url: raw.html_url,
      labels: labelNames(raw.labels),
      state: raw.state === 'closed' ? 'closed' : 'open',
    };
  }

  /** An issue as GitHub gives it, refusing a pull request and naming the issue GitHub does not have. */
  private async rawIssue(ref: { repo: string; number: number }): Promise<ApiIssue> {
    let raw: ApiIssue;
    try {
      raw = await this.call<ApiIssue>('GET', `/repos/${ref.repo}/issues/${ref.number}`);
    } catch (err) {
      if (err instanceof GitHubNotFoundError) throw new GitHubNotFoundError(`GitHub no encuentra el issue ${ref.number} de ${ref.repo}`);
      throw err;
    }
    if (raw.pull_request) throw new GitHubPullRequestError(`El ${ref.number} de ${ref.repo} es una pull request, no un issue`);
    return raw;
  }

  /**
   * An issue whole for the explorer's detail: its body and its first 100 comments, oldest
   * first, as GitHub gives them. Its files are links inside the Markdown, and its task lists
   * stay there too. Refuses a pull request and an issue GitHub does not have.
   */
  async detail(repo: unknown, number: unknown): Promise<WorkItemDetail> {
    const ref = parseIssueRef(repo, number);
    if (!ref) throw new Error('No se reconoce el issue');
    type ApiComment = { user?: { login?: string } | null; created_at?: string; body?: string | null };
    const [issue, comments] = await Promise.allSettled([this.rawIssue(ref), this.call<ApiComment[]>('GET', `/repos/${ref.repo}/issues/${ref.number}/comments?per_page=100`)]);
    // The issue's own error says more (a pull request, which issue is missing) than the comments'.
    if (issue.status === 'rejected') throw issue.reason;
    if (comments.status === 'rejected') throw comments.reason;
    return {
      body: issue.value.body ?? '',
      comments: comments.value.map((c) => ({ author: c.user?.login || 'GitHub', at: c.created_at ?? '', body: c.body ?? '' })),
      attachments: [],
      checklists: [],
    };
  }

  /** The repositories the token reaches, the most recently updated first (GitHub's first 100). */
  async repos(): Promise<GitHubRepo[]> {
    const list = await this.call<{ full_name: string; description?: string | null; updated_at?: string; private?: boolean }[]>('GET', '/user/repos?sort=updated&per_page=100');
    return list.map((r) => ({ repo: r.full_name, description: r.description ?? '', updatedAt: r.updated_at ?? '', private: r.private === true }));
  }

  /** A repository's open issues, the most recently updated first (GitHub's first 100), without its pull requests. */
  async issues(repo: unknown): Promise<GitHubIssueSummary[]> {
    const ref = parseIssueRef(repo, 1);
    if (!ref) throw new Error('No se reconoce el repositorio');
    const list = await this.call<ApiIssue[]>('GET', `/repos/${ref.repo}/issues?state=open&sort=updated&per_page=100`);
    return list
      .filter((i) => !i.pull_request)
      .map((i) => ({
        repo: ref.repo,
        number: i.number,
        title: i.title,
        url: i.html_url,
        labels: labelNames(i.labels),
        state: i.state === 'closed' ? 'closed' : 'open',
        assignees: (i.assignees ?? []).map((a) => a.login),
        body: (i.body ?? '').slice(0, MAX_BODY),
        updatedAt: i.updated_at ?? '',
      }));
  }

  /** The pull requests from a branch of a repository, the last updated first. One from a fork lives in another repository and is not among them. */
  async pulls(repo: string, branch: string): Promise<PullRef[]> {
    const ref = parseIssueRef(repo, 1);
    if (!ref) throw new Error('No se reconoce el repositorio');
    const head = `${encodeURIComponent(ref.repo.split('/')[0])}:${encodeURIComponent(branch)}`;
    const list = await this.readPulls<ApiPull[]>(ref.repo, `?head=${head}&state=all&sort=updated&direction=desc&per_page=100`);
    // GitHub lists every pull request when it cannot read `head`.
    return list.filter((p) => p.head?.ref === branch).map(pullRef);
  }

  /** One pull request, for one a card keeps from a branch nothing is on any more. */
  async pull(repo: string, number: number): Promise<PullRef> {
    const ref = parseIssueRef(repo, number);
    if (!ref) throw new Error('No se reconoce la pull request');
    return pullRef(await this.readPulls<ApiPull>(ref.repo, `/${ref.number}`));
  }

  /** A reading of a repository's pull requests, noting whether the token may make it. */
  private async readPulls<T>(repo: string, rest: string): Promise<T> {
    const token = this.token;
    try {
      const out = await this.call<T>('GET', `/repos/${repo}/pulls${rest}`);
      this.denied.delete(repo.toLowerCase());
      return out;
    } catch (err) {
      // Not for the token that took its place while GitHub answered.
      if (err instanceof GitHubPermissionError && token === this.token) this.denied.set(repo.toLowerCase(), repo);
      throw err;
    }
  }

  /**
   * Once an issue's task is done: the issue is closed as completed, unless it is closed
   * already (the pull request that fixed it, or by hand). Returns the warnings; nothing else
   * changes when GitHub refuses.
   */
  async afterDone(repo: string, number: number): Promise<string[]> {
    try {
      const issue = await this.issue(repo, number);
      if (issue.state === 'open') await this.call('PATCH', `/repos/${issue.repo}/issues/${issue.number}`, { state: 'closed', state_reason: 'completed' });
      return [];
    } catch (err) {
      return [`No se pudo cerrar el issue: ${(err as Error).message}`];
    }
  }

  /**
   * An issue a task is launched on, read once before the launch (its title for the rename
   * instruction) and for what follows it. Rejects only a pull request, so nothing is launched
   * on it; any other failure is an error the task launches anyway with.
   */
  async readForLaunch(repo: unknown, number: unknown): Promise<IssueRead> {
    try {
      return { issue: await this.issue(repo, number) };
    } catch (err) {
      if (err instanceof GitHubPullRequestError) throw err;
      return { error: (err as Error).message };
    }
  }

  /**
   * Once a task is running on an issue: assigned to the token's user, and a comment saying
   * where it runs. Failures are warnings: the task was launched anyway. GitHub answers 201
   * even when it leaves out an assignee it cannot assign, so the answer is checked.
   */
  async afterLaunch(read: IssueRead, result: Pick<ExtLaunchResult, 'hostName' | 'space' | 'windowName'>): Promise<GitHubAfterLaunch> {
    const out: GitHubAfterLaunch = { assigned: false, commented: false, warnings: [] };
    const issue = read.issue;
    if (!issue) {
      out.warnings.push(`No se pudo leer el issue: ${read.error}`);
      return out;
    }
    const path = `/repos/${issue.repo}/issues/${issue.number}`;
    try {
      const { login } = await this.me();
      if (!login) throw new Error('GitHub no ha dicho de quién es el token');
      const answer = await this.call<{ assignees?: { login: string }[] }>('POST', `${path}/assignees`, { assignees: [login] });
      if ((answer.assignees ?? []).some((a) => a.login === login)) out.assigned = true;
      else out.warnings.push(`GitHub no ha asignado el issue a ${login}: el token no tiene permiso de escritura en ${issue.repo}.`);
    } catch (err) {
      out.warnings.push(`No se pudo asignar el issue: ${(err as Error).message}`);
    }
    try {
      await this.call('POST', `${path}/comments`, { body: issueCommentText(result) });
      out.commented = true;
    } catch (err) {
      out.warnings.push(`No se pudo comentar en el issue: ${(err as Error).message}`);
    }
    return out;
  }
}
