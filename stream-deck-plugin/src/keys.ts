import { baseName, folderNameProblem } from '../../shared/folders.js';
import { limitLevel } from '../../shared/limits.js';
import { MASCOT_FRAMES } from '../../shared/mascots.js';
import { folderHref } from '../../shared/panel-links.js';
import { HIGH } from '../../shared/machine-stats.js';
import type { StatusFolder, StatusLimit, StatusLoad, StatusMachine, StatusPane } from '../../shared/types.js';
import { PRIO } from '../../shared/window-details.js';
import type { PluginStatus, PollView } from './poll.js';

// What each key shows, from what the keys know of the hub and the key's own settings. Pure:
// svg.ts draws a view, and the actions (src/actions/) hand it to the Stream Deck.

/** The panel's dark palette (web/src/styles.css). */
export const COLORS = {
  rest: '#303446',
  text: '#c6d0f5',
  dim: '#737994',
  /** Text over a coloured key. */
  ink: '#232634',
  question: '#ca9ee6',
  attention: '#ef9f76',
  done: '#a6d189',
  low: '#a6d189',
  mid: '#e5c890',
  high: '#e78284',
  down: '#e78284',
} as const;

/** The states a Claude key counts: a pane that waits for the owner. */
export type WaitingState = 'question' | 'attention' | 'done';

export interface KeyLine {
  text: string;
  color: string;
  size: 'small' | 'medium' | 'large';
}

export type ClawdMood = 'working' | 'calling' | 'sleeping';

export interface KeyView {
  background: string;
  /** Clawd, drawn above the lines in this mood and frame of its animation. */
  clawd?: { mood: ClawdMood; frame: number };
  /** A count in a badge at the top right corner, as an app icon's. */
  badge?: string;
  lines: KeyLine[];
}

/** The key's texts in one line, as a person reads it top to bottom. */
export function keyText(v: KeyView): string {
  return v.lines.map((l) => l.text).join(' ');
}

/**
 * Whether the Stream Deck app shows the owner's title on a key: «Mostrar título» on and a title
 * that is not blank. The app draws it; the key then leaves out its own label.
 */
export function titleShown(title: string, showTitle: boolean): boolean {
  return showTitle && title.trim() !== '';
}

const line = (text: string, size: KeyLine['size'] = 'medium', color: string = COLORS.text): KeyLine => ({ text, color, size });
const rest = (...lines: KeyLine[]): KeyView => ({ background: COLORS.rest, lines });

/** The view of a key while the plugin has no status to show, or null when it has one. */
function noStatus(view: PollView): KeyView | null {
  switch (view.kind) {
    case 'ok':
      return null;
    case 'unset':
      return rest(line('Configura', 'small'), line('el hub', 'small'));
    case 'unauthorized':
      return rest(line('Token', 'small', COLORS.high), line('no válido', 'small', COLORS.high));
    case 'offline':
      return rest(line('Sin', 'small', COLORS.high), line('conexión', 'small', COLORS.high));
    case 'connecting':
      return rest(line('Conectando…', 'small', COLORS.dim));
  }
}

// Claude esperando

export interface ClaudeSettings {
  /** Only this machine's panes (its id). */
  host?: string;
  /** Only the panes of spaces with this name (on that machine, when one is set too). */
  space?: string;
}

const WAITING: readonly string[] = ['question', 'attention', 'done'] satisfies WaitingState[];

/** The panes a Claude key follows, whatever their state: those of its machine and its space. */
function keyPanes(status: PluginStatus, s: ClaudeSettings): StatusPane[] {
  return status.machines
    .filter((m) => !s.host || m.id === s.host)
    .flatMap((m) => m.panes)
    .filter((p) => !s.space || p.space === s.space);
}

/** The panes a Claude key counts and opens, most urgent first: by state, then in the status' order (machines in the panel's order). */
export function waitingPanes(status: PluginStatus, s: ClaudeSettings): StatusPane[] {
  return keyPanes(status, s)
    .filter((p) => WAITING.includes(p.state))
    .sort((a, b) => PRIO[b.state] - PRIO[a.state]);
}

/** How long each frame of Clawd's animation lasts, and how many frames a mood loops through. */
export const FRAME_MS = 250;
export const CLAWD_FRAMES = MASCOT_FRAMES;

/**
 * Clawd, Claude Code's mascot, after what the key's panes do: calling while some wait for the
 * owner, over the most urgent state's colour, with their count and the most urgent one's window;
 * at work while one is busy; asleep otherwise. The frame comes from the clock, which the action
 * advances while the key is on screen.
 */
export function claudeView(view: PollView, s: ClaudeSettings, now: number): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  const frame = Math.floor(now / FRAME_MS) % CLAWD_FRAMES;
  const panes = waitingPanes(view.status, s);
  const first = panes[0];
  if (first)
    return {
      background: COLORS[first.state as WaitingState],
      clawd: { mood: 'calling', frame },
      badge: String(panes.length),
      lines: [line(first.windowName, 'small', COLORS.ink)],
    };
  const busy = keyPanes(view.status, s).some((p) => p.state === 'busy');
  return { background: COLORS.rest, clawd: { mood: busy ? 'working' : 'sleeping', frame }, lines: [] };
}

// Tareas

/** A key's label line, left out while the app shows the owner's title in its place. */
const label = (titled: boolean, text: string, color: string = COLORS.dim): KeyLine[] => (titled ? [] : [line(text, 'small', color)]);

export function tasksView(view: PollView, titled = false): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  const { inbox, doing } = view.status.tasks;
  return rest(...label(titled, 'Tareas'), line(`Inbox ${inbox}`), line(`Doing ${doing}`, 'medium', doing > 0 ? COLORS.mid : COLORS.text));
}

// Límites de Claude

export interface LimitsSettings {
  /** The account's id, or ALL_ACCOUNTS. */
  account?: string;
}

/** The account value «Todas»: every account in turn. An account id is `accountUuid:organizationUuid`, never this. */
export const ALL_ACCOUNTS = '*';
/** How long «Todas» shows each account. */
export const ROTATE_MS = 5_000;

/** Where a «Todas» key's turn stands: at `step` at the time `at` (ms), moving on every ROTATE_MS. */
export interface Rotation {
  step: number;
  at: number;
}

/** A key nobody pressed: every such key shows the same account, from the clock alone. */
export const START_ROTATION: Rotation = { step: 0, at: 0 };

/** The turn of a «Todas» key at `now`: which account it shows, before wrapping around the list. */
export function rotationTurn(r: Rotation, now: number): number {
  return r.step + Math.floor((now - r.at) / ROTATE_MS);
}

/** A press on a «Todas» key: the next account at once, for a full ROTATE_MS. */
export function nextRotation(r: Rotation, now: number): Rotation {
  return { step: rotationTurn(r, now) + 1, at: now };
}

function limitLine(label: string, l: StatusLimit | undefined): KeyLine {
  if (!l) return line(`${label} —`, 'medium', COLORS.dim);
  return line(`${label} ${l.pct} %`, 'medium', COLORS[limitLevel(l.pct)]);
}

export function limitsView(view: PollView, s: LimitsSettings, titled = false, turn = 0): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  if (!s.account) return rest(line('Elige una cuenta', 'small', COLORS.dim));
  // A hub older than the plugin gives no accounts: their use is unknown, not gone.
  const accounts = view.status.accounts;
  if (!accounts) return rest(line('Límites', 'small', COLORS.dim), limitLine('5 h', undefined), limitLine('Sem', undefined));
  if (s.account === ALL_ACCOUNTS) {
    // The alias stays under the owner's title: it is what tells the accounts apart.
    const acc = accounts[turn % accounts.length];
    if (!acc) return rest(line('Sin cuentas', 'small', COLORS.dim));
    return rest(line(acc.alias, 'small', COLORS.dim), limitLine('5 h', acc.fiveHour), limitLine('Sem', acc.sevenDay));
  }
  const acc = accounts.find((a) => a.id === s.account);
  if (!acc) return rest(line('Sin cuenta', 'small', COLORS.high));
  return rest(...label(titled, acc.alias), limitLine('5 h', acc.fiveHour), limitLine('Sem', acc.sevenDay));
}

// Máquina

export type Metric = keyof StatusLoad;

export interface MachineSettings {
  /** The machine's id. */
  host?: string;
  first?: Metric;
  second?: Metric | 'none';
}

const METRIC: Record<Metric, { label: string; unit: string }> = {
  cpu: { label: 'CPU', unit: ' %' },
  mem: { label: 'Mem', unit: ' %' },
  temp: { label: 'Temp', unit: ' °C' },
  disk: { label: 'Disco', unit: ' %' },
};

function metricLine(m: Metric, load: StatusLoad | undefined): KeyLine {
  const v = load?.[m];
  if (v === undefined) return line(`${METRIC[m].label} —`, 'medium', COLORS.dim);
  const text = m === 'temp' ? `${v}${METRIC.temp.unit}` : `${METRIC[m].label} ${v}${METRIC[m].unit}`;
  return line(text, 'medium', v > HIGH[m] ? COLORS.high : COLORS.text);
}

export function machineView(view: PollView, s: MachineSettings, titled = false): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  if (!s.host) return rest(line('Elige una máquina', 'small', COLORS.dim));
  const m = view.status.machines.find((x) => x.id === s.host);
  if (!m) return rest(...label(titled, s.host), line('Sin máquina', 'small', COLORS.high));
  if (m.status === 'error') return { background: COLORS.down, lines: [...label(titled, m.name, COLORS.ink), line('Sin conexión', 'small', COLORS.ink)] };
  if (m.status !== 'ok') return rest(...label(titled, m.name), line('Conectando…', 'small', COLORS.dim));
  const metrics: Metric[] = [s.first ?? 'cpu'];
  const second = s.second ?? 'mem';
  if (second !== 'none' && second !== metrics[0]) metrics.push(second);
  return rest(...label(titled, m.name), ...metrics.map((x) => metricLine(x, m.load)));
}

// Atajo

export interface ShortcutSettings {
  /** The machine's id. */
  host?: string;
  /** One of its folders of «Nuevo espacio», as `folderKey` names it. */
  folder?: string;
  /** A subfolder's name, for a folder with subfolders. */
  sub?: string;
}

/**
 * A folder of a machine as a shortcut key's setting names it: its path, followed by `/*` for a
 * folder with subfolders, since a machine may hold the same path on its own and with subfolders
 * (`sameFolder` of shared/folders.ts).
 */
export const folderKey = (f: StatusFolder): string => (f.subfolders ? `${f.path}/*` : f.path);

/** The key's machine and folder, as the hub gives them now, and the subfolder that applies. */
function shortcutTarget(status: PluginStatus, s: ShortcutSettings): { machine?: StatusMachine; folder?: StatusFolder; sub?: string } {
  const machine = status.machines.find((m) => m.id === s.host);
  const folder = machine?.folders?.find((f) => folderKey(f) === s.folder);
  return { machine, folder, sub: folder?.subfolders ? s.sub?.trim() || undefined : undefined };
}

/**
 * The folder's name (its subfolder's, when it has one) and the machine's below, or what keeps the
 * key from opening it: a machine down or connecting, gone from the hub, a folder gone from its
 * list (or a hub that gives none), a folder with subfolders with no subfolder set or one the panel
 * would refuse.
 */
export function shortcutView(view: PollView, s: ShortcutSettings, titled = false): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  if (!s.host) return rest(line('Elige una máquina', 'small', COLORS.dim));
  if (!s.folder) return rest(line('Elige una carpeta', 'small', COLORS.dim));
  const { machine, folder, sub } = shortcutTarget(view.status, s);
  const refused = sub !== undefined && folderNameProblem(sub) !== null;
  const shown = (refused ? undefined : sub) ?? folder?.name ?? baseName(s.folder.replace(/\/\*$/, ''));
  const name = (color: string = COLORS.text): KeyLine[] => (titled ? [] : [line(shown, 'medium', color)]);
  if (!machine) return rest(...name(), line('Sin máquina', 'small', COLORS.high));
  if (!folder) return rest(...name(), line('Sin carpeta', 'small', COLORS.high));
  if (folder.subfolders && !sub) return rest(...name(), line('Escribe la subcarpeta', 'small', COLORS.mid));
  if (refused) return rest(...name(), line('Subcarpeta no válida', 'small', COLORS.high));
  if (machine.status === 'error') return { background: COLORS.down, lines: [...name(COLORS.ink), line('Sin conexión', 'small', COLORS.ink)] };
  if (machine.status !== 'ok') return rest(...name(), line('Conectando…', 'small', COLORS.dim));
  return rest(...name(), line(machine.name, 'small', COLORS.dim));
}

/** The panel link a press on a shortcut key opens, or null while the key shows why it cannot. */
export function shortcutLink(view: PollView, s: ShortcutSettings): string | null {
  if (view.kind !== 'ok' || !s.host) return null;
  const { machine, folder, sub } = shortcutTarget(view.status, s);
  if (machine?.status !== 'ok' || !folder || (folder.subfolders && (!sub || folderNameProblem(sub) !== null))) return null;
  return folderHref(machine.id, folder.path, sub);
}
