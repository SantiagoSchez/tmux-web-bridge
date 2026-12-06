// What the hub and the browser extension share about launching a Claude on a GitHub issue:
// the prompt template, and which repositories, numbers and page paths are an issue. The
// extension bundles this file; the hub imports it.

import type { ExtLaunchResult, GitHubIssue } from './types.js';

export const DEFAULT_GITHUB_TEMPLATE = 'Haz el issue {url}';

/** The prompt from the template: {url}, {title}, {number} and {repo} of the issue; anything else stays. */
export function renderIssueTemplate(template: string, issue: Pick<GitHubIssue, 'url' | 'title' | 'number' | 'repo'>): string {
  const vars: Record<string, string> = { url: issue.url, title: issue.title, number: String(issue.number), repo: issue.repo };
  return template.replace(/\{(url|title|number|repo)\}/g, (_, k: string) => vars[k]);
}

/** A GitHub owner (a user or an organisation) and a repository name, as GitHub allows them. */
const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const NAME = /^[A-Za-z0-9._-]{1,100}$/;
const NUMBER = /^[1-9]\d{0,9}$/;

/** Whether a repository «owner/name» is spelled as GitHub allows it. */
export function isRepoName(repo: string): boolean {
  const parts = repo.split('/');
  if (parts.length !== 2) return false;
  const [owner, name] = parts;
  return OWNER.test(owner) && NAME.test(name) && name !== '.' && name !== '..';
}

/**
 * An issue's repository («owner/name») and number, once checked to be GitHub's, or null:
 * only then do they go into an API path. The number may come as a string (a query string).
 */
export function parseIssueRef(repo: unknown, number: unknown): { repo: string; number: number } | null {
  if (typeof repo !== 'string' || !isRepoName(repo)) return null;
  const text = typeof number === 'number' ? String(number) : number;
  if (typeof text !== 'string' || !NUMBER.test(text)) return null;
  return { repo, number: Number(text) };
}

/** The issue a page of github.com is about, from its path («/owner/name/issues/42»), or null for any other page. */
export function issueFromPath(pathname: string): { repo: string; number: number } | null {
  const m = /^\/([^/]+)\/([^/]+)\/issues\/(\d+)\/?$/.exec(pathname);
  return m ? parseIssueRef(`${m[1]}/${m[2]}`, m[3]) : null;
}

/**
 * The comment left on the issue a task runs on. Unlike a card's (`commentText`), it names
 * neither the machine nor the space: an issue of a public repository is read by anyone.
 */
export function issueCommentText(r: Pick<ExtLaunchResult, 'windowName'>): string {
  return `🤖 Lanzada con twb · ventana «${r.windowName}»`;
}
