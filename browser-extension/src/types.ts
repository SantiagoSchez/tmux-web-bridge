// The extension's API in twb (/api/ext/*) is typed in shared/types.ts.
import type { AgentId } from '../../shared/agents';
import type { ExtLaunchTarget, ExtTargets, LocalRevealRequest, TaskOrigin, TaskRequest } from '../../shared/types';

export type { BoardTask, BranchList, ExtHostTargets, ExtLaunchTarget, ExtTargets, ExtToPanel, GitHubIssue, LocalHelperRequest, LocalRevealRequest, LocalRevealResult, PanelToExt, TaskAddResult, TaskOrigin, TaskRequest, TrelloCard as CardInfo } from '../../shared/types';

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
  /** The machine it went to: it only tells which folder it was, and is not proposed again. */
  host: string;
  /** The folder's key on that machine (folderKey); '' when none. */
  folder: string;
  /** The name of the folder's row, by which another machine's is found; missing in a memory from before. */
  name?: string;
  /** The last task went to a temporary folder; `folder` is '' then. */
  temp?: true;
  /** The last base branch of a worktree. */
  base?: string;
}

/** The last choice of the launch dialog: per place, and the checkboxes for all. */
export interface Memory {
  /** By place: `trello:<board id>`, `github:<owner>/<repo>`. */
  places: Record<string, PlaceMemory>;
  skipPermissions: boolean;
  worktree: boolean;
  /** The agent of the last task added for each machine and folder, keyed `host\tfolderKey`. */
  agents: Record<string, AgentId>;
}

/** What the button of a page adds a task on. */
export type Source = { kind: 'trello'; cardId: string } | { kind: 'github'; repo: string; number: number };

/** A card or an issue, as the dialog shows it and the task carries it. */
export interface LaunchItem {
  origin: TaskOrigin;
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
  agents: Record<string, AgentId>;
}

/** From the content scripts (and the options page) to the service worker. */
export type Request =
  | { type: 'context'; source: Source }
  /** A task on the item, to the queue or run now; answers a TaskAddResult. */
  | { type: 'add'; item: LaunchItem; req: Omit<TaskRequest, 'origin'>; worktree: boolean; folderName: string }
  /** The branches of origin of a launch target's repository, for a new worktree's base. */
  | { type: 'branches'; host: string; target: Exclude<ExtLaunchTarget, { temp: true }> }
  | { type: 'openOptions' }
  /** A newer version waiting on disk (the kit downloaded it), or null. */
  | { type: 'update' }
  /** Its card in chrome://extensions, where it reloads. */
  | { type: 'openExtensions' }
  /** Whether the native messaging helper answers here: a LocalRevealResult (from the panel's pages and the options). */
  | { type: 'helper' }
  /** «Abrir carpeta» on this computer, through the helper: a LocalRevealResult (from the panel's pages only). */
  | { type: 'reveal'; req: LocalRevealRequest };

export type Reply<T> = { ok: true; data: T } | { ok: false; error: string; setup?: boolean };
