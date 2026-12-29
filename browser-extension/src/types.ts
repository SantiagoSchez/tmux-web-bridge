// The extension's API in twb (/api/ext/*) is typed in shared/types.ts.
import type { AddedNotice } from '../../shared/board';
import type { LaunchMemory, LaunchTheme } from '../../shared/launch-dialog';
import type { ExtLaunchTarget, LocalRevealRequest, TaskOrigin, TaskRequest } from '../../shared/types';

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

/**
 * The last choice of the dialog (chrome.storage.local), as the dialog handed it back: per place,
 * and the checkboxes for all. It is kept unread, as any version of the dialog wrote it.
 */
export interface StoredMemory {
  /** By place: `trello:<board id>`, `github:<owner>/<repo>`. */
  places?: Record<string, unknown>;
  skipPermissions?: boolean;
  worktree?: boolean;
  /** The agent of the last task added for each machine and folder, keyed `host\tfolderKey`. */
  agents?: Record<string, unknown>;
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

/** The card the dialog's page shows when the hub's dialog cannot open. */
export interface DialogCard {
  text: string;
  /** Offers «Abrir opciones». */
  options?: true;
}

/**
 * To the service worker. `open` and `discard` come from the content script; `start`,
 * `context`, `branches` and `add` only from the dialog's page, with the key of its opening.
 */
export type Request =
  /** A dialog about to open: answers its key. */
  | { type: 'open'; source: Source }
  /** The dialog is gone: its key is forgotten. */
  | { type: 'discard'; key: string }
  /** The panel's address, to load its dialog; or the card saying why there is none. */
  | { type: 'start'; key: string }
  /** A LaunchContext: the targets, the card or issue and what is remembered. */
  | { type: 'context'; key: string }
  /** The branches of origin of a launch target's repository, for a new worktree's base. */
  | { type: 'branches'; key: string; host: string; target: ExtLaunchTarget }
  /** A task on the item, to the queue or run now; answers a TaskAddResult. */
  | { type: 'add'; key: string; request: Omit<TaskRequest, 'origin'>; remember: LaunchMemory }
  | { type: 'openOptions' }
  /** A newer version waiting on disk (the kit downloaded it), or null. */
  | { type: 'update' }
  /** Its card in chrome://extensions, where it reloads. */
  | { type: 'openExtensions' }
  /** Whether the native messaging helper answers here: a LocalRevealResult (from the panel's pages and the options). */
  | { type: 'helper' }
  /** «Abrir carpeta» on this computer, through the helper: a LocalRevealResult (from the panel's pages only). */
  | { type: 'reveal'; req: LocalRevealRequest };

export type Reply<T> = { ok: true; data: T } | { ok: false; error: string; setup?: boolean; card?: DialogCard };

// ---------------------------------------------------------------- content script and dialog page

/**
 * The first message of the content script to the dialog's page, posted to its frame alone with
 * one end of a MessageChannel: nothing else goes through the site's window.
 */
export interface ShellHello {
  twb: 'launch-shell';
  theme: LaunchTheme;
  /** The card's or issue's name as the page shows it, until the panel reads it. */
  name: string;
}

/** Then, over the channel, from the content script. */
export type ToShell =
  | { type: 'theme'; theme: LaunchTheme }
  /** The dialog's frame has the focus again. */
  | { type: 'focus' }
  /** The back button, or a close request of the browser, with a list open. */
  | { type: 'closeList' };

/** Over the channel, from the dialog's page. */
export type FromShell =
  | { type: 'list'; open: boolean }
  /** A task is on its way (true) or answered: meanwhile the content script does not remove the dialog by itself. */
  | { type: 'busy'; busy: boolean }
  /** Out of the dialog. With `pending` a task is on its way: hide it and wait for `done`. */
  | { type: 'close'; pending: boolean }
  /** It is over: remove the dialog and say the notices. */
  | { type: 'done'; notices: AddedNotice[] };
