// What the dialog and the hub share lives in shared/: destinations and the comment in
// launch.ts, Trello's template and Doing list in trello.ts, GitHub's in github.ts, and the
// worktree names in worktree.ts. This extension bundles them.
export { commentText, folderGroups, launchTarget, rememberedChoice, spaceChoices, spaceName, type Destination, type DestinationGroup } from '../../shared/launch';
export { DEFAULT_TEMPLATE, findDoingList, renderTemplate } from '../../shared/trello';
export { DEFAULT_GITHUB_TEMPLATE, issueFromPath, renderIssueTemplate } from '../../shared/github';
export { itemWorktreeName, pickBase, worktreeNameProblem, worktreeWindowName } from '../../shared/worktree';

/** The panel's address as the extension keeps it: http(s), origin and path, no trailing slash. */
export function normalizeHubUrl(value: string): string {
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('La dirección tiene que empezar por https://');
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}
