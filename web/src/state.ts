import { computed, signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { spacePalette } from '../../shared/mascot-palettes';
import { listSpaces, type SpaceRef } from '../../shared/space-order';
import { spaceCards } from '../../shared/space-teams';
import { PRIO } from '../../shared/window-details';
import type { SettingsSectionId } from '../../shared/settings-sections';
import type { AccountsInfo, ActivityEvent, AgentLaunch, AgentMail, AgentMessage, AgentRule, AgentTeam, AutomationInfo, BoardTask, ConnectionInfo, CopilotAccountsInfo, DictationInfo, GeminiAccountsInfo, GitHubRepo, HostInfo, HubSettings, MachinesInfo, MachineStats, PaneInfo, PaneState, Scratchpads, SessionInfo, TaskOrigin, TrelloBoard, UsageSample, WindowInfo, WorktreeRemoval } from '../../shared/types';

export type WsStatus = 'connecting' | 'open' | 'closed';

export const wsStatus = signal<WsStatus>('connecting');
export const clientId = signal<string | null>(null);
export const vapidKey = signal<string | null>(null);
export const hosts = signal<HostInfo[]>([]);
/** The order of every machine's spaces, as the hub keeps it. */
export const spaceOrder = signal<SpaceRef[]>([]);
/** The spaces as the side list shows them, each with its number: whatever lists spaces reads this. */
export const listedSpaces = computed(() => listSpaces(spaceOrder.value, hosts.value));
export const connections = signal<ConnectionInfo[]>([]);
/** Recent readings of the usage limits (from the hub), to forecast when they run out. */
export const usageSamples = signal<UsageSample[]>([]);
/** The hub's settings, the same for every device. */
export const hubSettings = signal<HubSettings | null>(null);
/** The hub's machines as Ajustes › Máquinas edits them, and what adding one needs. */
export const machinesInfo = signal<MachinesInfo | null>(null);
/** Each connected machine's last load reading, by machine id (from the hub, at the interval of its settings). */
export const machineStats = signal<Record<string, MachineStats>>({});
/** What the hub's dictation can do right now. */
export const dictationInfo = signal<DictationInfo | null>(null);
/** The Claude accounts the hub keeps logins of, and which one each machine uses. */
export const accountsInfo = signal<AccountsInfo | null>(null);
/** The Gemini accounts of Antigravity the hub keeps, the machines that can add one, and the login the dialog has open. */
export const geminiInfo = signal<GeminiAccountsInfo | null>(null);
/** The GitHub Copilot accounts of the machines and their month's usage, as the hub reads them. */
export const copilotInfo = signal<CopilotAccountsInfo | null>(null);

/** The palette (1 to 20) the mascots of a space are drawn in: the one the owner chose for the spaces of that name, on any machine, else 1. */
export function spacePaletteOf(sessionName: string): number {
  return spacePalette(hubSettings.value?.spacePalettes, sessionName);
}

/** A space with a single window shown as one row that is both (a hub setting, on by default). */
export function isSolo(session: SessionInfo): boolean {
  return session.windows.length === 1 && hubSettings.value?.soloSpaces !== false;
}

export const ALERT_STATES: PaneState[] = ['question', 'attention', 'done'];
export { STATE_LABEL, stateLabel } from '../../shared/window-details';

export interface PaneRef {
  host: HostInfo;
  session: SessionInfo;
  window: WindowInfo;
  pane: PaneInfo;
}

/** Panes waiting for you (🙋 > 💬 > ✅), most urgent first and, of the same state, in the list's order. */
export const pending = computed<PaneRef[]>(() => {
  const list: (PaneRef & { num: number })[] = [];
  for (const { host, session, num } of listedSpaces.value) {
    if (host.status !== 'ok') continue;
    for (const window of session.windows)
      for (const pane of window.panes) if (pane.state && ALERT_STATES.includes(pane.state)) list.push({ host, session, window, pane, num });
  }
  return list.sort(
    (a, b) => PRIO[b.pane.state!] - PRIO[a.pane.state!] || a.num - b.num || a.window.index - b.window.index || a.pane.index - b.pane.index,
  );
});

export function findWindow(hostId: string, windowId: string): { host: HostInfo; session: SessionInfo; window: WindowInfo } | null {
  const host = hosts.value.find((h) => h.id === hostId);
  if (!host) return null;
  for (const session of host.sessions) {
    const window = session.windows.find((w) => w.id === windowId);
    if (window) return { host, session, window };
  }
  return null;
}

/** The pane of a window the panel works on: the one in the route, else the window's active one, else its first. */
export function paneOf(window: WindowInfo, paneId: string | null): PaneInfo | undefined {
  return window.panes.find((p) => p.id === paneId) ?? window.panes.find((p) => p.active) ?? window.panes[0];
}

export const multiHost = computed(() => hosts.value.length > 1);

/** Puts the machines in the hub's order (host ids); any it does not name keep their place at the end. */
export function applyHostOrder(ids: string[]): void {
  const rank = (h: HostInfo) => (ids.includes(h.id) ? ids.indexOf(h.id) : ids.length);
  hosts.value = [...hosts.value].sort((a, b) => rank(a) - rank(b));
}

// ---------------------------------------------------------------- toasts & dialogs

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error';
  /** A button in the notice; using it closes the notice. */
  action?: { label: string; run: () => void };
}
export const toasts = signal<Toast[]>([]);
let toastSeq = 0;
export function toast(text: string, kind: Toast['kind'] = 'info', action?: Toast['action']): void {
  const id = ++toastSeq;
  toasts.value = [...toasts.value, { id, text, kind, action }];
  // With a button it stays longer, to give time to use it.
  setTimeout(() => dismissToast(id), kind === 'error' || action ? 6000 : 3000);
}

export function dismissToast(id: number): void {
  toasts.value = toasts.value.filter((t) => t.id !== id);
}

export type Dialog =
  /** extra: one more button, beside Cancel (closes the dialog first). */
  | { kind: 'prompt'; title: string; label?: string; value: string; placeholder?: string; confirm: string; onSubmit: (v: string) => void; noFocus?: boolean; extra?: { label: string; title?: string; run: () => void } }
  /**
   * permissions: shows the «Saltarse los permisos» box (prefs.skipPermissions) for the Claude it starts.
   * points: a list shown under the message (what removing an account does to each machine).
   * worktreesOf: a window about to close, whose worktrees the dialog offers to delete; onSubmit
   * gets the ticked ones, if any.
   */
  | { kind: 'confirm'; title: string; message: string; points?: string[]; confirm: string; cancel?: string; danger?: boolean; resume?: ClaudeResume[]; permissions?: boolean; worktreesOf?: { host: string; window: string }; onSubmit: (worktrees?: WorktreeRemoval[]) => void }
  /**
   * top: shown above the items, and the menu stays open while it is used (the font size).
   * task: the task whose «⋯» menu it is, whose card stays in its column meanwhile (boardSettle.ts).
   */
  | { kind: 'menu'; title: string; subtitle?: string; top?: ComponentChildren; items: MenuItem[]; task?: string }
  /** «Nuevo espacio» from a folder of one of `hosts`, or, with `session` (and its machine alone), «Nuevo agente» of that space. */
  | { kind: 'project'; hosts: HostInfo[]; session?: SessionInfo }
  /**
   * A Claude login from the panel. host: the machine to switch to it right after;
   * account: the account it is meant for (re-login), if any.
   */
  | { kind: 'claudeLogin'; host?: string; account?: string }
  /** The login of a Gemini account (agy's), run on one of the hub's machines; account: the one it is meant for (a new login of it), if any. */
  | { kind: 'geminiLogin'; account?: string }
  /** A note written and placed from the keyboard (the quick note shortcut). */
  | { kind: 'quickNote' }
  /** The form of an automation: a new one, or one made from `from`, which `as` changes, copies or resumes. */
  | { kind: 'automation'; from?: AutomationInfo; as?: 'edit' | 'copy' | 'resume' }
  /** «Colores de las mascotas» of a space: its name (what the hub keeps the choice under). */
  | { kind: 'mascotPalette'; session: string }
  /** A waiting message between agents, its card over the terminal (a tap on it in the strip under it). */
  | { kind: 'agentAsk'; id: number };

/** A Claude about to be closed, and the command that resumes its conversation later. */
export interface ClaudeResume {
  label: string;
  /** Its session id; missing when the host-kit saved none that can be used (resumed with --continue). */
  session?: string;
  command: string;
}

export interface MenuItem {
  label: string;
  /** A glyph, or an icon of icons.tsx. */
  icon?: ComponentChildren;
  /** At the right of the label, as a count. */
  end?: ComponentChildren;
  danger?: boolean;
  disabled?: boolean;
  run: () => void;
}

export const dialog = signal<Dialog | null>(null);
/**
 * The step of the open dialog that the phone's back button leaves before the dialog
 * («¿En qué máquina?» and the ⋯ of a folder in «Nuevo espacio»), or null. Set by that step
 * while it shows: `back` leaves it, and `depth` counts the steps down to the dialog's first
 * screen (2 for the ⋯ reached through «¿En qué máquina?»), each with its history entry.
 */
export const dialogStep = signal<{ back: () => void; depth: number } | null>(null);
export const sheet = signal<'connections' | 'settings' | 'activity' | null>(null);

/** The tasks of the «Agentes» board (from the hub), in every column. */
export const tasks = signal<BoardTask[]>([]);
/** Whether they have arrived since the panel loaded: until then, `tasks` being empty says nothing. */
export const tasksArrived = signal(false);

/**
 * Counts the number shortcuts that landed on a window: the list of spaces then looks for its row
 * again, also when that window was already open (useFollowOpenWindow).
 */
export const shortcutLandings = signal(0);

/** A space's row among all of them: session ids repeat across machines. */
export const spaceRowId = (host: HostInfo, session: SessionInfo): string => `${host.id} ${session.id}`;

/** The cards of the side list: each space with the teams of agents under its windows (spaceCards). */
export const spaceCardList = computed(() => spaceCards(listedSpaces.value, tasks.value));

/** What the hub's clock is ahead of this device's, as heard with the tasks (design D18). */
export const hubAhead = signal(0);

/** A board or a repository opened in the explorer of the «Agentes» board. */
export type ExplorerPlace = { kind: 'trello'; board: TrelloBoard } | { kind: 'github'; repo: GitHubRepo };

/** A card or an issue as the explorer of the «Agentes» board lists it. */
export interface ExplorerItem {
  /** A card or an issue: what the explorer reads. */
  origin: Extract<TaskOrigin, { kind: 'trello' | 'github' }>;
  number: number;
  labels: { name: string; color?: string | null }[];
  /** Its members (a card) or assignees (an issue). */
  people: string[];
  desc: string;
  updatedAt: string;
}

/**
 * What is open over the «Agentes» board, each step a layer of the phone's back button: the
 * explorer, with the board or repository it shows, the item it shows whole (`viewing`) and
 * the item whose form it shows (`picked`, over the detail when it came from there), the
 * form of an Inbox task, «Nueva tarea» or «Límites de la cola».
 */
export const taskLayer = signal<{ kind: 'explorer'; place?: ExplorerPlace; viewing?: ExplorerItem; picked?: ExplorerItem } | { kind: 'edit'; task: BoardTask } | { kind: 'new' } | { kind: 'limits' } | null>(null);

/**
 * The task (its id) whose detail is open beside the «Agentes» board, or over it on a phone. A signal
 * of its own, since a window of taskLayer can be open over it; opened with openDetail (taskBoard.ts).
 */
export const taskDetail = signal<string | null>(null);

/**
 * The conversation between agents open over the board: the card (its id) whose agent's it is, and the
 * other end it was opened on (an endKey of shared/board-messages.ts), with the message pressed to
 * open it, which takes the focus back. Opened with openTalk (taskBoard.ts).
 */
export interface TaskTalk {
  task: string;
  other?: string;
  from?: HTMLElement;
  /** Set as it closes for a detail that opens, which takes the focus. */
  gaveWay?: boolean;
}
export const taskTalk = signal<TaskTalk | null>(null);

/** The activity of the last days, newest first (see ActivityEvent). */
export const activity = signal<ActivityEvent[]>([]);

/** The agents' messages waiting for the owner's decision (from the hub; see agent-messenger.ts). */
export const agentMessages = signal<AgentMessage[]>([]);
/** The messages between agents the board shows: those accepted and not delivered, and the last one delivered to each (from the hub; see shared/board-messages.ts boardMail). */
export const agentMail = signal<AgentMail[]>([]);
/** The launches of agents waiting for the owner's decision (from the hub; see agent-launcher.ts). Empty on a hub that has none. */
export const agentLaunches = signal<AgentLaunch[]>([]);
/** The orchestrators with the team permission (from the hub). */
export const agentTeams = signal<AgentTeam[]>([]);

/** What an agent asks that waits for the owner: its messages and its launches, which share their ids, the oldest first. */
export const agentAsks = computed(() =>
  [...agentMessages.value.filter((m) => m.status === 'pending'), ...agentLaunches.value.filter((l) => l.status === 'pending')].sort((a, b) => a.id - b.id),
);
/** The rules that let two spaces' agents message each other without asking (from the hub). */
export const agentRules = signal<AgentRule[] | null>(null);

/** Every automation with its next run and its history (from the hub). null until the hub sends them. */
export const automations = signal<AutomationInfo[] | null>(null);

/** The notes of the five scratchpads by storage position (from the hub). */
export const scratchpads = signal<Scratchpads>([[], [], [], [], []]);

/** A section of «Ajustes» (`shared/settings-sections.ts` holds them, in their blocks and order). */
export type SettingsTab = SettingsSectionId;
/** The settings section shown; null: the list of sections on the phone, the first one on a big screen. */
export const settingsTab = signal<SettingsTab | null>(null);

/** Opens the settings at the start. */
export function openSettings(): void {
  settingsTab.value = null;
  sheet.value = 'settings';
}
/** The machine whose folders the «Carpetas» tab shows (null: the first one). */
export const folderHost = signal<string | null>(null);

/** Opens the settings on a machine's folders for «Nuevo espacio». */
export function openFolderSettings(hostId: string): void {
  folderHost.value = hostId;
  settingsTab.value = 'folders';
  sheet.value = 'settings';
}

/** Opens the form of an automation: of a new one without `from`; `as` says what is made of `from`. */
export function openAutomation(from?: AutomationInfo, as: 'edit' | 'copy' | 'resume' = 'edit'): void {
  dialog.value = { kind: 'automation', from, as: from && as };
}
/** The list as a drawer over a window, on phones. */
export const drawerOpen = signal(false);
/** The scratchpads as a drawer from the right edge, on phones. */
export const scratchpadsOpen = signal(false);
/**
 * A terminal that takes the keyboard on a computer. A pane: a scratchpad note was just pasted
 * into it, or the quick note closed over it with nothing else to give the focus to. `null`:
 * the terminal shown, because a window was opened (`openWindow`), unless a sheet is open.
 */
export const terminalFocus = signal<{ pane: string | null; at: number } | null>(null);
/** The search (⌘K / Ctrl+Shift+K, changed in Ajustes › Atajos): windows, actions, files and branches. */
export const paletteOpen = signal(false);
/** Closes the drop-down that is open (`Select.tsx`), or null with none; on a touch screen, where it is a sheet, it is a layer of the back button. */
export const openDropdown = signal<(() => void) | null>(null);
