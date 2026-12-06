import { GitHubSetupError } from './github.js';
import { TrelloSetupError } from './trello.js';

/** What a route about a work item (a Trello card, a GitHub issue) answers to an error. */
export interface WorkItemErrorReply {
  status: 400 | 409;
  body: { error: string; setup: boolean };
}

/**
 * An error fixed in Settings › Trello or Settings › GitHub (no account, a token the
 * service refuses) answers 409 with `setup: true`, for the extension to offer the
 * settings; any other, 400 with its message.
 */
export function workItemError(err: unknown): WorkItemErrorReply {
  const setup = err instanceof TrelloSetupError || err instanceof GitHubSetupError;
  return { status: setup ? 409 : 400, body: { error: err instanceof Error ? err.message : String(err), setup } };
}
