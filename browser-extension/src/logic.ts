import { issueFromPath, renderIssueTemplate } from '../../shared/github';
import { renderTemplate } from '../../shared/trello';
import { itemWorktreeName } from '../../shared/worktree';
import type { CardInfo, GitHubIssue, LaunchItem } from './types';

// What the dialog and the hub share lives in shared/: destinations and the comment in
// launch.ts, Trello's template and Doing list in trello.ts, GitHub's in github.ts, and the
// worktree names in worktree.ts. This extension bundles them.
export { commentText, folderGroups, launchTarget, rememberedChoice, spaceChoices, spaceName, type Destination, type DestinationGroup } from '../../shared/launch';
export { DEFAULT_TEMPLATE, findDoingList, renderTemplate } from '../../shared/trello';
export { DEFAULT_GITHUB_TEMPLATE, issueFromPath, parseIssueRef, renderIssueTemplate } from '../../shared/github';
export { itemWorktreeName, pickBase, worktreeNameProblem, worktreeWindowName } from '../../shared/worktree';

/** The panel's address as the extension keeps it: http(s), origin and path, no trailing slash. */
export function normalizeHubUrl(value: string): string {
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('La dirección tiene que empezar por https://');
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

/** A Trello card for the dialog: its choices are remembered per board. */
export function trelloItem(card: CardInfo, template: string): LaunchItem {
  return {
    ref: { card: card.id },
    place: `trello:${card.board.id}`,
    title: card.name,
    prompt: renderTemplate(template, card),
    worktree: itemWorktreeName({ number: card.idShort, title: card.name, labels: card.labels }),
  };
}

/** A GitHub issue for the dialog: its choices are remembered per repository. */
export function githubItem(issue: GitHubIssue, template: string): LaunchItem {
  return {
    ref: { issue: { repo: issue.repo, number: issue.number } },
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
