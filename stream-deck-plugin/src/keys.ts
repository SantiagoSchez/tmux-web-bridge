import { baseName, folderNameProblem } from '../../shared/folders.js';
import { limitLevel } from '../../shared/limits.js';
import { MASCOT_FRAMES, MASCOTS, mascotPose, type MascotState } from '../../shared/mascots.js';
import { folderHref } from '../../shared/panel-links.js';
import { HIGH } from '../../shared/machine-stats.js';
import type { StatusFolder, StatusLimit, StatusLoad } from '../../shared/types.js';
import { PRIO } from '../../shared/window-details.js';
import type { PluginMachine, PluginPane, PluginStatus, PollView } from './poll.js';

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
  /** The colours of a state that does not wait: the particles of a mascot at work or asleep, over the resting background. */
  busy: '#e5c890',
  idle: '#8caaee',
  /** The colours of the sparks a mascot at work throws and of the drops of sweat it sheds, over the resting background: the panel's `--px-spark` and `--px-drop`. */
  spark: '#f9e2af',
  drop: '#99d1db',
  low: '#a6d189',
  mid: '#e5c890',
  high: '#e78284',
  down: '#e78284',
} as const;

/** The states an agent key counts: a pane that waits for the owner. */
export type WaitingState = 'question' | 'attention' | 'done';

export interface KeyLine {
  text: string;
  color: string;
  size: 'small' | 'medium' | 'large';
  /** Never cut: it takes a smaller type when it does not fit, as a count and its words. */
  whole?: boolean;
}

/** The mascot a key draws: an agent's, in a state's pose and a frame of its animation. */
export interface KeyMascot {
  /** An agent's id (`claude`, `agy` or `copilot`). */
  agent: string;
  state: MascotState;
  frame: number;
  /** The palette (1 to 20) the mascot is drawn in: the one of its pane's space, 1 for the original colours. */
  palette: number;
}

export interface KeyView {
  background: string;
  /** An agent's mascot, drawn above the lines. */
  mascot?: KeyMascot;
  /** A count in a badge at the top left corner, as an app icon's. */
  badge?: string;
  lines: KeyLine[];
  /** For a view that moves with the clock: when (ms, on the clock the view was made at) its image changes next. */
  nextFrameAt?: number;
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

// Agente esperando

export interface AgentSettings {
  /** Only this machine's panes (its id). */
  host?: string;
  /** Only the panes of spaces with this name (on that machine, when one is set too). */
  space?: string;
  /** The agent whose mascot sleeps on the key while none of its panes waits or works (an agent's id); Clawd's when missing. */
  mascot?: string;
}

const WAITING: readonly string[] = ['question', 'attention', 'done'] satisfies WaitingState[];

/** An agent as the key draws it: one the plugin has no mascot for, or none (a hub older than the plugin names no pane's agent), is Claude Code's. */
const agentOf = (id: string | undefined): string => (id !== undefined && Object.hasOwn(MASCOTS, id) ? id : 'claude');

/** The panes an agent key follows, whatever their state: those of its machine and its space. */
function keyPanes(status: PluginStatus, s: AgentSettings): PluginPane[] {
  return status.machines
    .filter((m) => !s.host || m.id === s.host)
    .flatMap((m) => m.panes)
    .filter((p) => !s.space || p.space === s.space);
}

/** The panes an agent key counts and opens, most urgent first: by state, then in the status' order (machines in the panel's order). */
export function waitingPanes(status: PluginStatus, s: AgentSettings): PluginPane[] {
  return keyPanes(status, s)
    .filter((p) => WAITING.includes(p.state))
    .sort((a, b) => PRIO[b.state] - PRIO[a.state]);
}

/** How long one frame of a pose lasts: a quarter of the pose's tempo, as on the panel. */
const frameMs = (agent: string, state: MascotState): number => mascotPose(agent, state).tempo / MASCOT_FRAMES;

/** The mascot of `agent` in `state`, at the frame the clock `now` (ms) is at in the pose's own tempo, and the moment that frame ends. */
function mascotAt(agent: string, state: MascotState, palette: number, now: number): Pick<KeyView, 'mascot' | 'nextFrameAt'> {
  const frame = frameMs(agent, state);
  return { mascot: { agent, state, frame: Math.floor(now / frame) % MASCOT_FRAMES, palette }, nextFrameAt: (Math.floor(now / frame) + 1) * frame };
}

/**
 * The mascot of the agent the key's panes report, in the pose of what they do: while some wait for
 * the owner, the most urgent one's agent in its state, over that state's colour, with their count
 * and the most urgent one's window; else, with no count, the first busy pane's agent at work; else
 * the key's default mascot asleep. The palette is the pane's (1 for a hub that gives none, and for the mascot asleep). The frame comes from the clock, at the pose's own tempo, and
 * the view says when it changes (`nextFrameAt`), when the action draws the key again.
 */
export function agentView(view: PollView, s: AgentSettings, now: number): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  const panes = waitingPanes(view.status, s);
  const first = panes[0];
  if (first)
    return {
      background: COLORS[first.state as WaitingState],
      ...mascotAt(agentOf(first.agent), first.state as WaitingState, first.palette ?? 1, now),
      badge: String(panes.length),
      lines: [line(first.windowName, 'small', COLORS.ink)],
    };
  const busy = keyPanes(view.status, s).find((p) => p.state === 'busy');
  return { background: COLORS.rest, ...(busy ? mascotAt(agentOf(busy.agent), 'busy', busy.palette ?? 1, now) : mascotAt(agentOf(s.mascot), 'idle', 1, now)), lines: [] };
}

// Agentes

/** A key's label line, left out while the app shows the owner's title in its place. */
const label = (titled: boolean, text: string, color: string = COLORS.dim): KeyLine[] => (titled ? [] : [line(text, 'small', color)]);

export function tasksView(view: PollView, titled = false): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  const { inbox, doing } = view.status.tasks;
  const count = (text: string, color?: string): KeyLine => ({ ...line(text, 'medium', color), whole: true });
  return rest(...label(titled, 'Agentes'), count(`En cola ${inbox}`), count(`En marcha ${doing}`, doing > 0 ? COLORS.mid : COLORS.text));
}

// Límites de las cuentas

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
function shortcutTarget(status: PluginStatus, s: ShortcutSettings): { machine?: PluginMachine; folder?: StatusFolder; sub?: string } {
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
