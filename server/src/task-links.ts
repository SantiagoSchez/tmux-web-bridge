// The links the hub finds for the tasks of the «Agentes» board (shared/task-links.ts): the pull
// requests of each one's branch and, for a task on no issue and no card, the card or issue of
// the number its branch starts with. A branch is looked at when it is new, when a turn of its
// window ends and every REFRESH_MS while a panel is connected. A task keeps what was found: an
// open pull request no look brings again is followed by its number.

import { parseIssueRef } from '../../shared/github.js';
import { refUrl } from '../../shared/refs.js';
import { taskWindow } from '../../shared/board.js';
import { branchNumber, countedPulls, keptLinks, MAX_PULLS, type PullRef } from '../../shared/task-links.js';
import type { BoardTask, HostInfo, PaneState, RefContext, RefRepo, TaskLink } from '../../shared/types.js';
import { GitHubNotFoundError, GitHubPullRequestError, type GitHubService } from './github.js';
import { TrelloNotFoundError, type TrelloService } from './trello.js';

const REFRESH_MS = 120_000;
/** How long a project's repository and board, and what a branch's number is, are not asked for again. */
const KEEP_MS = 600_000;
const MAX_BRANCH = 255;
/** «workspace/repo», none of its parts «.» or «..»: a machine says it, and it ends up in an address. */
const BITBUCKET_PATH = /^(?!\.{1,2}\/)[\w.-]+\/(?!\.{1,2}$)[\w.-]+$/;

export interface TaskLinksDeps {
  tasks(): BoardTask[];
  save(id: string, links: TaskLink[]): void;
  /** The machine's last snapshot. */
  snapshot(host: string): HostInfo | undefined;
  /** The repository and the Trello board of the project of a folder of a machine. */
  context(host: string, folder: string): Promise<RefContext>;
  github: Pick<GitHubService, 'configured' | 'pulls' | 'pull' | 'issue'>;
  trello: Pick<TrelloService, 'configured' | 'cardByNumber'>;
  /** Whether a panel is connected: without one nobody sees a link change. */
  panels(): boolean;
  now?: () => number;
}

/** Where a task's work is: what a look at its links starts from. */
interface At {
  host: string;
  folder: string;
  branch: string;
  /** The pull requests the reviews of the changes there record. */
  reviews: number[];
}

/** The end of a turn of an agent of a window, as the hub's transitions tell it. */
export interface TurnTransition {
  host: { id: string };
  window: { id: string };
  from: PaneState | null;
  to: PaneState | null;
}

export class TaskLinks {
  private timer: ReturnType<typeof setInterval> | null = null;
  private refreshing = false;
  /** Counts what makes the hub look: one reading of a branch serves every task of the same event. */
  private event = 0;
  /** The folder, branch and reviews of each task at its last snapshot. */
  private readonly seen = new Map<string, string>();
  /** The event of each task's newest look: an older one saves nothing. */
  private readonly newest = new Map<string, number>();
  private readonly listings = new Map<string, { event: number; pulls: Promise<PullRef[]> }>();
  private readonly kept = new Map<string, { at: number; value: Promise<unknown> }>();
  /** What failed and why, so that the log says it once until it works. */
  private readonly failing = new Map<string, string>();

  constructor(private readonly deps: TaskLinksDeps) {}

  start(): void {
    this.timer ??= setInterval(() => {
      if (this.deps.panels()) void this.refresh();
    }, REFRESH_MS);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Looks for the links of the tasks of a machine whose branch is new. */
  async machineChanged(info: HostInfo): Promise<void> {
    const event = ++this.event;
    const looks: Promise<unknown>[] = [];
    for (const task of this.deps.tasks()) {
      if (task.host !== info.id) continue;
      const at = this.at(task, info);
      if (!at) continue;
      const key = JSON.stringify(at);
      if (this.seen.get(task.id) === key) continue;
      this.seen.set(task.id, key);
      looks.push(this.look(task, at, event));
    }
    await Promise.all(looks);
  }

  /** Looks again for the links of the tasks of a window where a turn ended. */
  async turnEnded({ host, window, from, to }: TurnTransition): Promise<void> {
    if (to !== 'done' && !(from === 'busy' && (to === 'idle' || to === null))) return;
    const info = this.deps.snapshot(host.id);
    if (!info) return;
    const event = ++this.event;
    await Promise.all(
      this.deps.tasks().map((task) => {
        const at = task.host === host.id && task.window?.window === window.id ? this.at(task, info) : null;
        return at ? this.look(task, at, event) : null;
      }),
    );
  }

  /** Looks again for every task's links, then for the open pull requests no branch brought. */
  async refresh(): Promise<void> {
    if (this.refreshing) return;
    this.refreshing = true;
    try {
      const event = ++this.event;
      const tasks = this.deps.tasks();
      this.forget(tasks);
      const read = await Promise.all(
        tasks.map((task) => {
          const info = this.deps.snapshot(task.host);
          const at = info && this.at(task, info);
          return at ? this.look(task, at, event) : [];
        }),
      );
      await this.followOpen(new Map(read.flat()));
    } finally {
      this.refreshing = false;
    }
  }

  /** Where a task's work is now: nowhere without its window on a machine that answers, on a branch. */
  private at(task: BoardTask, info: HostInfo): At | null {
    if (task.column === 'done') return null;
    const found = taskWindow(task, info);
    const pane = found && (found.window.panes.find((p) => p.id === task.window!.pane) ?? found.pane);
    const branch = pane?.git?.branch;
    if (!pane?.path || !branch || branch.length > MAX_BRANCH) return null;
    const reviews = [...new Set((pane.changes ?? []).flatMap((c) => (Number.isSafeInteger(c.review?.pr) && c.review!.pr! > 0 ? [c.review!.pr!] : [])))];
    return { host: task.host, folder: pane.path, branch, reviews: reviews.slice(0, MAX_PULLS) };
  }

  /** Looks for a task's links and saves what it keeps; the pull requests GitHub listed, by repository and number. */
  private async look(task: BoardTask, at: At, event: number): Promise<[string, PullRef][]> {
    this.newest.set(task.id, event);
    const context = await this.attempt(`proyecto de ${at.folder} en ${at.host}`, () => this.remember(`context ${at.host} ${at.folder}`, () => this.deps.context(at.host, at.folder)));
    if (!context) return [];
    const found: TaskLink[] = [];
    const failed = new Set<TaskLink['kind']>();
    const listed: [string, PullRef][] = [];
    const { github } = this.deps;
    const repo = validRepo(context.repo);

    if (task.origin.kind !== 'github' && task.origin.kind !== 'trello') {
      const n = branchNumber(at.branch);
      if (n !== null) {
        const kind = context.trelloBoard ? 'card' : 'issue';
        const link = context.trelloBoard ? await this.card(context.trelloBoard, n) : repo?.host === 'github' ? await this.issue(repo.path, n) : null;
        if (link) found.push(link);
        else if (link === undefined) failed.add(kind);
      }
    }

    const asked = repo?.host === 'github' && github.configured;
    if (asked) {
      const pulls = await this.attempt(`pull requests de ${repo.path}`, () => this.listing(repo.path, at.branch, event));
      if (!pulls) failed.add('pr');
      else {
        listed.push(...pulls.map((p): [string, PullRef] => [pullKey(repo.path, p.number), p]));
        for (const p of countedPulls(pulls, task.addedAt)) found.push({ kind: 'pr', number: p.number, place: repo.path, url: refUrl('pr', p.number, repo)!, state: p.state });
      }
    }

    if (this.newest.get(task.id) !== event) return listed;
    const current = this.deps.tasks().find((t) => t.id === task.id);
    if (!current) return listed;
    const old = current.links ?? [];
    if (!asked) {
      // A review says of its pull request, not that a branch has none: an archived change takes
      // its review away. The task keeps those it has unless the branch brings another card or issue.
      if (!at.reviews.length && found.every((f) => old.some((o) => o.kind === f.kind && o.number === f.number))) failed.add('pr');
      for (const n of at.reviews) {
        const url = repo && refUrl('pr', n, repo);
        if (url) found.push({ kind: 'pr', number: n, place: repo.path, url });
      }
    }
    this.deps.save(task.id, keptLinks(old, found, failed));
    return listed;
  }

  /**
   * The state of the pull requests the tasks keep as open: what this round's listings said of
   * them, and the others read one by one.
   */
  private async followOpen(states: Map<string, PullRef>): Promise<void> {
    if (!this.deps.github.configured) return;
    const open = new Map<string, TaskLink>();
    for (const task of this.deps.tasks())
      for (const link of task.links ?? [])
        if (isOpenPull(link) && !states.has(pullKey(link.place, link.number))) open.set(pullKey(link.place, link.number), link);
    await Promise.all(
      [...open].map(async ([key, link]) => {
        const pull = await this.attempt(`pull request ${link.number} de ${link.place}`, () => this.deps.github.pull(link.place, link.number));
        if (pull) states.set(key, pull);
      }),
    );
    for (const task of this.deps.tasks()) {
      const links = task.links?.map((l) => {
        const now = isOpenPull(l) ? states.get(pullKey(l.place, l.number)) : undefined;
        return now ? { ...l, state: now.state } : l;
      });
      if (links) this.deps.save(task.id, links);
    }
  }

  private listing(repo: string, branch: string, event: number): Promise<PullRef[]> {
    const key = `${repo.toLowerCase()} ${branch}`;
    let last = this.listings.get(key);
    if (!last || last.event < event) this.listings.set(key, (last = { event, pulls: this.deps.github.pulls(repo, branch) }));
    return last.pulls;
  }

  /** The card of a board with that short number; null when there is none to link, undefined when it could not be read. */
  private async card(board: string, n: number): Promise<TaskLink | null | undefined> {
    const { trello } = this.deps;
    if (!trello.configured) return undefined;
    return this.attempt(`tarjeta ${n} del tablero ${board}`, () =>
      this.remember(`card ${board} ${n}`, async (): Promise<TaskLink | null> => {
        try {
          const card = await trello.cardByNumber(board, String(n));
          return { kind: 'card', number: n, place: card.board, url: card.url };
        } catch (err) {
          if (err instanceof TrelloNotFoundError) return null;
          throw err;
        }
      }),
    );
  }

  /** The issue of a repository with that number, as card() answers. */
  private async issue(repo: string, n: number): Promise<TaskLink | null | undefined> {
    const { github } = this.deps;
    if (!github.configured) return undefined;
    return this.attempt(`issue ${n} de ${repo}`, () =>
      this.remember(`issue ${repo.toLowerCase()} ${n}`, async (): Promise<TaskLink | null> => {
        try {
          const issue = await github.issue(repo, n);
          return { kind: 'issue', number: issue.number, place: issue.repo, url: issue.url };
        } catch (err) {
          if (err instanceof GitHubNotFoundError || err instanceof GitHubPullRequestError) return null;
          throw err;
        }
      }),
    );
  }

  /** `read`, once every KEEP_MS for a key; what fails is read again the next time. */
  private remember<T>(key: string, read: () => Promise<T>): Promise<T> {
    const now = this.deps.now?.() ?? Date.now();
    const last = this.kept.get(key);
    if (last && now - last.at < KEEP_MS) return last.value as Promise<T>;
    const value = read();
    const entry = { at: now, value };
    this.kept.set(key, entry);
    value.catch(() => {
      if (this.kept.get(key) === entry) this.kept.delete(key);
    });
    return value;
  }

  /** What `read` gives, or undefined when it fails: the card says nothing of it, the log does, once. */
  private async attempt<T>(what: string, read: () => Promise<T>): Promise<T | undefined> {
    try {
      const out = await read();
      this.failing.delete(what);
      return out;
    } catch (err) {
      const why = (err as Error).message;
      if (this.failing.get(what) !== why) console.warn(`[enlaces] No se pudo leer ${what}: ${why}`);
      this.failing.set(what, why);
      return undefined;
    }
  }

  /** Drops what is kept of tasks, listings and readings that are of no use any more. */
  private forget(tasks: BoardTask[]): void {
    const ids = new Set(tasks.map((t) => t.id));
    for (const map of [this.seen, this.newest]) for (const id of map.keys()) if (!ids.has(id)) map.delete(id);
    const now = this.deps.now?.() ?? Date.now();
    for (const [key, { at }] of this.kept) if (now - at >= KEEP_MS) this.kept.delete(key);
    this.listings.clear();
  }
}

const isOpenPull = (l: TaskLink): boolean => l.kind === 'pr' && l.state === 'open';
const pullKey = (repo: string, n: number): string => `${repo.toLowerCase()}#${n}`;

/** The repository a machine says a project has, when its name can be one of its site. */
function validRepo(repo: RefRepo | undefined): RefRepo | undefined {
  if (!repo) return undefined;
  const ok = repo.host === 'github' ? !!parseIssueRef(repo.path, 1) : BITBUCKET_PATH.test(repo.path);
  return ok ? repo : undefined;
}
