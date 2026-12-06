// The extension's API in twb (/api/ext/*) is typed in shared/types.ts.
import type { ExtLaunchRequest, ExtLaunchTarget, ExtTargets } from '../../shared/types';

export type { BranchList, ExtHostTargets, ExtLaunchRequest, ExtLaunchResult, ExtLaunchTarget, ExtTargets, GitHubIssue, TrelloCard as CardInfo } from '../../shared/types';

// ---------------------------------------------------------------- the extension's own

/**
 * What the options page sets (chrome.storage.local). The Trello and GitHub accounts, and
 * the prompt templates, live in the panel (Settings › Trello, Settings › GitHub).
 */
export interface Settings {
  /** The twb panel, e.g. https://twb.example.com (no trailing slash). */
  hubUrl: string;
  hubToken: string;
}

/** Where the last task of a place (a Trello board, a GitHub repository) went. */
export interface PlaceMemory {
  host: string;
  destination: string;
  space?: string;
  base?: string;
}

/** The last choice of the launch dialog: per place, and the checkboxes for all. */
export interface Memory {
  /**
   * By place (`trello:<board id>`, `github:<owner>/<repo>`). destination: the folder's key ('' for
   * the space's own); space: the open space's ('' for the folder's); base: the last base branch of a worktree.
   */
  places: Record<string, PlaceMemory>;
  skipPermissions: boolean;
  worktree: boolean;
}

/** What the button of a page launches a task on. */
export type Source = { kind: 'trello'; cardId: string } | { kind: 'github'; repo: string; number: number };

/** A card or an issue, as the dialog shows it and the launch sends it. */
export interface LaunchItem {
  /** What the launch request carries about it. */
  ref: Pick<ExtLaunchRequest, 'card' | 'issue'>;
  /** Where the dialog's choices are remembered: `trello:<board id>` or `github:<owner>/<repo>`. */
  place: string;
  title: string;
  /** The prompt from the panel's template. */
  prompt: string;
  /** The worktree (and branch) it suggests. */
  worktree: string;
}

/** Everything the dialog shows when it opens. */
export interface LaunchContext {
  item: LaunchItem;
  targets: ExtTargets;
  remembered?: PlaceMemory;
  skipPermissions: boolean;
  worktree: boolean;
}

/** From the content script to the service worker. */
export type Request =
  | { type: 'context'; source: Source }
  | { type: 'launch'; item: LaunchItem; req: ExtLaunchRequest; destination: string; space: string; worktree: boolean }
  /** The branches of origin of a launch target's repository, for a new worktree's base. */
  | { type: 'branches'; host: string; target: ExtLaunchTarget }
  | { type: 'openOptions' }
  /** A newer version waiting on disk (the kit downloaded it), or null. */
  | { type: 'update' }
  /** Its card in chrome://extensions, where it reloads. */
  | { type: 'openExtensions' };

export type Reply<T> = { ok: true; data: T } | { ok: false; error: string; setup?: boolean };
