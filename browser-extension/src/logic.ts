import { githubOrigin, trelloOrigin } from '../../shared/board';
import { issueFromPath, renderIssueTemplate } from '../../shared/github';
import { renderTemplate } from '../../shared/trello';
import { itemWorktreeName } from '../../shared/worktree';
import type { CardInfo, GitHubIssue, LaunchItem, PlaceMemory } from './types';

// What the dialog, the panel and the hub share lives in shared/: the folders and the comment
// in launch.ts, a task's origin and what adding it says in board.ts, Trello's template and
// Doing list in trello.ts, GitHub's in github.ts, the worktree names in worktree.ts, and the
// messages of «Abrir carpeta» on this computer in local-folder.ts.
// This extension bundles them.
export { addedNotices, type AddedNotice } from '../../shared/board';
export { commentText, folderGroups, folderKey, folderTarget, spaceName, type Destination, type DestinationGroup } from '../../shared/launch';
export { DEFAULT_TEMPLATE, findDoingList, renderTemplate } from '../../shared/trello';
export { DEFAULT_GITHUB_TEMPLATE, issueFromPath, parseIssueRef, renderIssueTemplate } from '../../shared/github';
export { itemWorktreeName, pickBase, worktreeNameProblem, worktreeWindowName } from '../../shared/worktree';
export { isPanelToExt, localRevealResult } from '../../shared/local-folder';

/** The panel's address as the extension keeps it: http(s), origin and path, no trailing slash. */
export function normalizeHubUrl(value: string): string {
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('La dirección tiene que empezar por https://');
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

/** A Trello card for the dialog: its choices are remembered per board. */
export function trelloItem(card: CardInfo, template: string): LaunchItem {
  return {
    origin: trelloOrigin(card),
    place: `trello:${card.board.id}`,
    title: card.name,
    prompt: renderTemplate(template, card),
    worktree: itemWorktreeName({ number: card.idShort, title: card.name, labels: card.labels }),
  };
}

/** A GitHub issue for the dialog: its choices are remembered per repository. */
export function githubItem(issue: GitHubIssue, template: string): LaunchItem {
  return {
    origin: githubOrigin(issue),
    place: `github:${issue.repo}`,
    title: issue.title,
    prompt: renderIssueTemplate(template, issue),
    worktree: itemWorktreeName(issue),
  };
}

/** The issue a link on github.com points to (its page, maybe at a comment), or null. */
export function issueFromHref(href: string): { repo: string; number: number } | null {
  let url: URL;
  try {
    url = new URL(href, 'https://github.com');
  } catch {
    return null;
  }
  return url.origin === 'https://github.com' ? issueFromPath(url.pathname) : null;
}

/** Whether a page of github.com is a repository's issue list, whose rows get a button. */
export function isIssueList(pathname: string): boolean {
  return /^\/[^/]+\/[^/]+\/issues\/?$/.test(pathname);
}

/** A place's memory as saved: one of before (a folder key in `destination`, an open space in `space` or `destination`) still reads, its space left out. */
export function placeMemory(raw: unknown): PlaceMemory | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as { host?: unknown; folder?: unknown; destination?: unknown; base?: unknown };
  if (typeof r.host !== 'string') return undefined;
  const key = typeof r.folder === 'string' ? r.folder : typeof r.destination === 'string' ? r.destination : '';
  const m: PlaceMemory = { host: r.host, folder: /^(folder|sub):/.test(key) ? key : '' };
  if (typeof r.base === 'string') m.base = r.base;
  return m;
}

/** A place's memory after a task added there: a task without a worktree keeps the base remembered for the next one. */
export function rememberPlace(prev: PlaceMemory | undefined, choice: { host: string; folder: string; worktree: boolean; base?: string }): PlaceMemory {
  const base = choice.worktree && choice.base ? choice.base : prev?.base;
  return base ? { host: choice.host, folder: choice.folder, base } : { host: choice.host, folder: choice.folder };
}

/**
 * Whether the answer to a new endpoint means a hub older than it. A released hub answers a
 * route it does not know with a 404, or, before it knows it as the extension's, with a 401
 * or a 403 of its panel's own checks: those are an older hub only while the same token still
 * reads `/api/ext/targets`, and a token problem otherwise.
 */
export function olderHub(status: number, tokenWorks: boolean): boolean {
  return status === 404 || ((status === 401 || status === 403) && tokenWorks);
}

/** What a failed answer of the hub tells the owner: the hub's own words, or a hub older than the call, or the options to fix. */
export function hubFailure(status: number, body: string, tooOld: string): { message: string; setup: boolean } {
  if (status === 401) return { message: 'twb no acepta el token: genera otro en Ajustes › Extensión y pégalo en las opciones.', setup: true };
  if (status === 404) return { message: tooOld, setup: false };
  try {
    const data = JSON.parse(body) as { error?: unknown; message?: unknown };
    const said = typeof data.error === 'string' ? data.error : typeof data.message === 'string' ? data.message : '';
    if (said) return { message: said, setup: false };
  } catch {
    // Not JSON: a proxy's page, say.
  }
  return { message: `twb: ${body.trim() || `HTTP ${status}`}`, setup: false };
}
