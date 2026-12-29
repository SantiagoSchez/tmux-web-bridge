// The links of a task of the «Agentes» board to what it is about: which of them the hub keeps
// (server/src/task-links.ts) and the row the board shows them in, where the link of the task's
// origin joins the ones found.

import type { BoardTask, PullRequestState, TaskLink, TaskOrigin } from './types.js';

/** A pull request as the hub reads it; `endedAt` (epoch ms) once it was merged or closed. */
export interface PullRef {
  number: number;
  state: PullRequestState;
  endedAt?: number;
}

/** How many pull requests of a branch a task keeps. */
export const MAX_PULLS = 5;

/**
 * The pull requests of a branch that are a task's: the open ones, and those merged or closed
 * after it was added, so that a long-lived branch brings none of its old ones. The open ones
 * first, then the last to end.
 */
export function countedPulls(pulls: PullRef[], addedAt: number): PullRef[] {
  const counted = pulls.filter((p) => p.state === 'open' || (p.endedAt ?? 0) > addedAt);
  const rank = (p: PullRef) => (p.state === 'open' ? Number.POSITIVE_INFINITY : p.endedAt!);
  // Two open ones rank alike: Infinity - Infinity is no order.
  return counted.sort((a, b) => (rank(a) === rank(b) ? a.number - b.number : rank(b) - rank(a))).slice(0, MAX_PULLS);
}

/** The number a branch's name starts with after its prefix («feature/214-…»), which may be an issue's or a card's. */
export function branchNumber(branch: string): number | null {
  const n = Number(/(?:^|\/)([1-9]\d{0,6})(?:[-_][^/]*)?$/.exec(branch)?.[1] ?? NaN);
  return Number.isNaN(n) ? null : n;
}

const same = (a: TaskLink, b: TaskLink): boolean => a.kind === b.kind && a.number === b.number && a.place.toLowerCase() === b.place.toLowerCase();

/**
 * What a task keeps after a look at its branch: what was found, in the place of what it had,
 * or what it had when nothing was. `failed`: the kinds that could not be looked for, of which
 * it loses none.
 */
export function keptLinks(old: TaskLink[], found: TaskLink[], failed: ReadonlySet<TaskLink['kind']>): TaskLink[] {
  if (!found.length) return old;
  return [...found, ...old.filter((o) => failed.has(o.kind) && !found.some((f) => same(f, o)))];
}

/** A link of a task as the board shows it, in a card and in its detail. */
export interface TaskLinkItem {
  kind: TaskLink['kind'] | 'mail';
  /** What it reads: «Issue #214», «Web #31», «Correo», «PR #231». */
  text: string;
  /** Its accessible name: the text and then where it lives, and a pull request's state. */
  label: string;
  url: string;
  state?: PullRequestState;
}

const STATE_WORDS: Record<PullRequestState, string> = { open: 'abierta', merged: 'fusionada', closed: 'cerrada sin fusionar' };
/** The sites a link of each kind may open: what a machine says of a project is not trusted with another. */
const SITES: Record<TaskLink['kind'], readonly string[]> = {
  issue: ['https://github.com/', 'https://bitbucket.org/'],
  card: ['https://trello.com/'],
  pr: ['https://github.com/', 'https://bitbucket.org/'],
};
const ORDER: readonly TaskLinkItem['kind'][] = ['issue', 'card', 'mail', 'pr'];

function item(l: TaskLink): TaskLinkItem {
  switch (l.kind) {
    case 'issue':
      return { kind: 'issue', text: `Issue #${l.number}`, label: `Issue #${l.number} de ${l.place}`, url: l.url };
    case 'card': {
      const text = `${l.place || 'Trello'} #${l.number}`;
      return { kind: 'card', text, label: `${text}, tarjeta de Trello`, url: l.url };
    }
    case 'pr': {
      const text = `PR #${l.number}`;
      return { kind: 'pr', text, label: `${text} de ${l.place}${l.state ? `, ${STATE_WORDS[l.state]}` : ''}`, url: l.url, ...(l.state && { state: l.state }) };
    }
  }
}

/** The link to what the task is on: its issue, card or email. A task written by hand, an agent's launch and a session have none. */
function originItem(o: TaskOrigin): TaskLinkItem | null {
  switch (o.kind) {
    case 'github':
      return item({ kind: 'issue', number: o.number, place: o.repo, url: o.url });
    case 'trello':
      return item({ kind: 'card', number: o.idShort, place: o.board.name, url: o.url });
    case 'mail':
      return { kind: 'mail', text: 'Correo', label: `Correo de ${o.account}`, url: o.url };
    case 'own':
    case 'agent':
    case 'session':
      return null;
  }
}

/** The links of a task in the order they show: its issue, its card, its email and its pull requests, each once. */
export function linkRow({ origin, links = [] }: Pick<BoardTask, 'origin' | 'links'>): TaskLinkItem[] {
  const found = links.filter((l) => SITES[l.kind]?.some((site) => l.url.startsWith(site))).sort((a, b) => a.number - b.number);
  const own = originItem(origin);
  const out = [...(own ? [own] : []), ...found.map(item)];
  const seen = new Set<string>();
  return out
    .filter((l) => {
      const url = l.url.toLowerCase();
      if (seen.has(url)) return false;
      seen.add(url);
      return true;
    })
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}
