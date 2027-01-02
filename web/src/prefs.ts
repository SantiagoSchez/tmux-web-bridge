// This device's settings, with their defaults. The panel reads and writes the browser's storage in
// prefsStore.ts; the dialog other programs show (launch-dialog/) imports only this module, so it
// never touches the panel's settings.

import { signal } from '@preact/signals';
import { MASCOT_JUMPS_DEFAULT } from '../../shared/board-jump';
import { COLUMN_DEFAULT } from '../../shared/column-width';
import type { LaunchAgents } from '../../shared/launch-agents';
import type { TaskLaunchMemory } from '../../shared/launch-choices';
import type { NumberShortcutId, PanelShortcutId } from '../../shared/shortcuts';
import type { ExplorerPlace } from './state';

export interface Prefs {
  termFontSize: number;
  /** The blocks of the side list folded to their titles: «Pendientes», «Espacios» and «Máquinas». */
  pendingFolded: boolean;
  spacesFolded: boolean;
  machinesFolded: boolean;
  /** "host:session name" of the spaces folded in the list. */
  collapsedSessions: string[];
  /** The teams of agents folded in the side list, by the id of the orchestrator's card. */
  foldedTeams: string[];
  /** The teams of agents folded on the board, by the id of the orchestrator's card: apart from those of the list. */
  foldedBoardTeams: string[];
  /** While you are using this device (Idle Detection), pushes go only here, and none while the app is on screen. */
  silenceWhilePresent: boolean;
  /** Light or dark, or whatever the device uses. */
  theme: 'dark' | 'light' | 'system';
  /** "Abrir proyecto" and "Recargar" start claude with --dangerously-skip-permissions instead of auto mode. */
  skipPermissions: boolean;
  /** The list of spaces: with each window's folder and git worktree or branch, or one short line per row. */
  listView: 'detailed' | 'compact';
  /** An agent's state drawn as its mascot; off, as the state's emoji (Mascot.tsx). */
  mascots: boolean;
  /** «Mascotas que saltan a la vez»: how many of «Agentes» leap at once to their new column; 0, none. */
  mascotJumps: number;
  /** The explorer of «Agentes»: the last board or repository opened, whole, which the link of «Nueva tarea» opens it on. */
  taskPlace: ExplorerPlace | null;
  /** Where the tasks of each board, repository or email account, and those written by hand, went last (keyed «trello:<board id>», «github:<owner/name>», «mail:<account>» or «own»): the folder or the temporary folder, with its row's name and the machine it was used on (only to find the folder: the machine is proposed by its load), and the last base branch of a worktree (not for «own», whose base is in `worktreeBases`). Read through `storedTaskLaunch`. */
  taskLaunch: Record<string, TaskLaunchMemory>;
  /** Tasks start in a new worktree. */
  taskWorktree: boolean;
  /** The last base branch of «Nuevo worktree» and «Nueva tarea» per folder, keyed «host\tfolder\tsub». */
  worktreeBases: Record<string, string>;
  /** The agent last launched from this device, keyed «host\tfolder\tsub» per folder and «host» per machine: what the launch dialogs propose (`proposedAgent`). */
  launchAgents: LaunchAgents;
  /** On a wide screen, the list folded into a narrow strip. */
  sidebarCollapsed: boolean;
  /** On a wide screen, the scratchpads folded into a narrow strip on the right. */
  scratchpadsCollapsed: boolean;
  /** On a wide screen, the width in px of the list and of the scratchpads while unfolded, read through `storedWidth`. */
  listWidth: number;
  padsWidth: number;
  /** The «Programados» section above the scratchpads, folded to its header. */
  scheduledFolded: boolean;
  /** The scratchpad shown, by storage position (0 blue, 1 green, 2 orange, 3 yellow, 4 purple). */
  scratchpad: number;
  /** The panel shortcuts changed on this device (Ajustes › Atajos), serialized; a missing one is its default. */
  shortcuts: Partial<Record<PanelShortcutId, string>>;
  /** The modifiers of the number shortcuts changed on this device, serialized; a missing one is its default. */
  numberShortcuts: Partial<Record<NumberShortcutId, string>>;
  /** The right column's tab: «Notas» («Programados» and the scratchpads) or «Archivos» (the open window's project tree). */
  padsTab: 'notes' | 'files';
  /** The project tree of «Archivos» also shows, dimmed, the entries git ignores and those whose name starts with «.». */
  treeHidden: boolean;
  /** «Ficheros cambiados» shows the files as a tree of folders instead of a list. */
  changesTree: boolean;
  /** «Ajustar líneas»: a file's long lines wrap instead of scrolling sideways. */
  wrapLines: boolean;
}

const DEFAULTS: Prefs = { termFontSize: 13, pendingFolded: false, spacesFolded: false, machinesFolded: false, collapsedSessions: [], foldedTeams: [], foldedBoardTeams: [], silenceWhilePresent: false, theme: 'dark', skipPermissions: false, listView: 'detailed', mascots: true, mascotJumps: MASCOT_JUMPS_DEFAULT,
  taskPlace: null, taskLaunch: {}, taskWorktree: false, worktreeBases: {}, launchAgents: {}, sidebarCollapsed: false, scratchpadsCollapsed: false, listWidth: COLUMN_DEFAULT.list, padsWidth: COLUMN_DEFAULT.pads, scheduledFolded: false, scratchpad: 0, shortcuts: {}, numberShortcuts: {},
  padsTab: 'notes', treeHidden: false, changesTree: false, wrapLines: false };

export const prefs = signal<Prefs>(DEFAULTS);

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): void {
  prefs.value = { ...prefs.value, [key]: value };
}

/** What `collapsedSessions` holds of a space: its machine and its name. */
export const spaceFoldKey = (host: string, name: string): string => `${host}:${name}`;

/** Unfolds these spaces of the list, and these teams of agents, by their orchestrator's card. */
export function unfold(spaces: readonly { host: string; name: string }[], teams: readonly string[] = []): void {
  const { collapsedSessions, foldedTeams } = prefs.value;
  const keys = spaces.map((s) => spaceFoldKey(s.host, s.name));
  if (collapsedSessions.some((k) => keys.includes(k))) setPref('collapsedSessions', collapsedSessions.filter((k) => !keys.includes(k)));
  if (foldedTeams.some((id) => teams.includes(id))) setPref('foldedTeams', foldedTeams.filter((id) => !teams.includes(id)));
}

/** Wide screen with a fine pointer: sidebar layout. */
export const isDesktop = signal(matchMedia('(min-width: 900px)').matches);
matchMedia('(min-width: 900px)').addEventListener('change', (e) => (isDesktop.value = e.matches));

/** Whether the device asks for less motion: what would glide, jumps. */
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Folds the list into a strip on the left, or unfolds it (wide screens only). */
export function toggleSidebar(): void {
  setPref('sidebarCollapsed', !prefs.value.sidebarCollapsed);
}

/** Folds the scratchpads into a strip on the right, or unfolds them (wide screens only). */
export function toggleScratchpads(): void {
  setPref('scratchpadsCollapsed', !prefs.value.scratchpadsCollapsed);
}

export const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

/** A Mac (or an iPad with a keyboard): its default shortcuts use ⌘, and they are written with its symbols. */
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * A mouse or a trackpad is the main pointer: a drop-down opens its list beside it, else in a
 * sheet (`Select.tsx`). The same query as the stylesheet's mouse-sized fields.
 */
const FINE_POINTER = matchMedia('(hover: hover) and (pointer: fine)');
export const finePointer = signal(FINE_POINTER.matches);
FINE_POINTER.addEventListener('change', (e) => (finePointer.value = e.matches));
