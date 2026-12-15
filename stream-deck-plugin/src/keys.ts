import { limitLevel } from '../../shared/limits.js';
import { HIGH } from '../../shared/machine-stats.js';
import type { StatusLimit, StatusLoad, StatusPane } from '../../shared/types.js';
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

export type StateIcon = 'question' | 'attention' | 'done';

export interface KeyLine {
  text: string;
  color: string;
  size: 'small' | 'medium' | 'large';
}

export type ClawdMood = 'working' | 'calling' | 'sleeping';

export interface KeyView {
  background: string;
  /** The most urgent waiting state's icon, drawn above the lines. */
  icon?: StateIcon;
  /** Clawd, drawn above the lines in this mood and frame of its animation. */
  clawd?: { mood: ClawdMood; frame: number };
  lines: KeyLine[];
}

/** The key's texts in one line, as a person reads it top to bottom. */
export function keyText(v: KeyView): string {
  return v.lines.map((l) => l.text).join(' ');
}

/** The owner's title of a key (the Stream Deck app's title field), or undefined when it is empty. */
export function ownTitle(title: string | undefined): string | undefined {
  const t = title?.trim();
  return t ? t : undefined;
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

const WAITING: readonly string[] = ['question', 'attention', 'done'] satisfies StateIcon[];

/** The panes a Claude key counts and opens, most urgent first: by state, then in the status' order (machines in the panel's order). */
export function waitingPanes(status: PluginStatus, s: ClaudeSettings): StatusPane[] {
  return status.machines
    .filter((m) => !s.host || m.id === s.host)
    .flatMap((m) => m.panes)
    .filter((p) => WAITING.includes(p.state) && (!s.space || p.space === s.space))
    .sort((a, b) => PRIO[b.state] - PRIO[a.state]);
}

export function claudeView(view: PollView, s: ClaudeSettings, title?: string): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  const label = ownTitle(title);
  const panes = waitingPanes(view.status, s);
  const first = panes[0];
  if (!first) return rest(...(label ? [line(label, 'small', COLORS.dim)] : []), line('0', 'large', COLORS.dim));
  const icon = first.state as StateIcon;
  const lines = [line(String(panes.length), 'large', COLORS.ink), line(first.windowName, 'small', COLORS.ink)];
  // The title takes the icon's place: all four do not fit in the key, and its colour still tells the state.
  if (label) return { background: COLORS[icon], lines: [line(label, 'small', COLORS.ink), ...lines] };
  return { background: COLORS[icon], icon, lines };
}

// Tareas

export function tasksView(view: PollView, title?: string): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  const { inbox, doing } = view.status.tasks;
  return rest(line(ownTitle(title) ?? 'Tareas', 'small', COLORS.dim), line(`Inbox ${inbox}`), line(`Doing ${doing}`, 'medium', doing > 0 ? COLORS.mid : COLORS.text));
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

function limitLine(label: string, l: StatusLimit | undefined): KeyLine {
  if (!l) return line(`${label} —`, 'medium', COLORS.dim);
  return line(`${label} ${l.pct} %`, 'medium', COLORS[limitLevel(l.pct)]);
}

export function limitsView(view: PollView, s: LimitsSettings, title?: string, now = 0): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  if (!s.account) return rest(line('Elige una cuenta', 'small', COLORS.dim));
  // A hub older than the plugin gives no accounts: their use is unknown, not gone.
  const accounts = view.status.accounts;
  if (!accounts) return rest(line('Límites', 'small', COLORS.dim), limitLine('5 h', undefined), limitLine('Sem', undefined));
  if (s.account === ALL_ACCOUNTS) {
    // The turn comes from the clock, so the key needs no timer of its own: it is redrawn at each answer.
    const acc = accounts[Math.floor(now / ROTATE_MS) % accounts.length];
    if (!acc) return rest(line('Sin cuentas', 'small', COLORS.dim));
    return rest(line(acc.alias, 'small', COLORS.dim), limitLine('5 h', acc.fiveHour), limitLine('Sem', acc.sevenDay));
  }
  const acc = accounts.find((a) => a.id === s.account);
  if (!acc) return rest(line('Sin cuenta', 'small', COLORS.high));
  return rest(line(ownTitle(title) ?? acc.alias, 'small', COLORS.dim), limitLine('5 h', acc.fiveHour), limitLine('Sem', acc.sevenDay));
}

// Clawd

/** How long each frame of Clawd's animation lasts, and how many frames a mood loops through. */
export const FRAME_MS = 250;
export const CLAWD_FRAMES = 4;

/**
 * Clawd, Claude Code's mascot, after what the panes do: calling while one waits for the owner,
 * at work while one is busy, asleep otherwise. The frame comes from the clock, which the action
 * advances while the key is on screen.
 */
export function clawdView(view: PollView, title: string | undefined, now: number): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  const frame = Math.floor(now / FRAME_MS) % CLAWD_FRAMES;
  const label = ownTitle(title);
  const first = waitingPanes(view.status, {})[0];
  const busy = view.status.machines.some((m) => m.panes.some((p) => p.state === 'busy'));
  const mood: ClawdMood = first ? 'calling' : busy ? 'working' : 'sleeping';
  const background = first ? COLORS[first.state as StateIcon] : COLORS.rest;
  return { background, clawd: { mood, frame }, lines: label ? [line(label, 'small', first ? COLORS.ink : COLORS.dim)] : [] };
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

export function machineView(view: PollView, s: MachineSettings, title?: string): KeyView {
  if (view.kind !== 'ok') return noStatus(view)!;
  if (!s.host) return rest(line('Elige una máquina', 'small', COLORS.dim));
  const m = view.status.machines.find((x) => x.id === s.host);
  const label = ownTitle(title);
  if (!m) return rest(line(label ?? s.host, 'small', COLORS.dim), line('Sin máquina', 'small', COLORS.high));
  const name = label ?? m.name;
  if (m.status === 'error') return { background: COLORS.down, lines: [line(name, 'small', COLORS.ink), line('Sin conexión', 'small', COLORS.ink)] };
  if (m.status !== 'ok') return rest(line(name, 'small', COLORS.dim), line('Conectando…', 'small', COLORS.dim));
  const metrics: Metric[] = [s.first ?? 'cpu'];
  const second = s.second ?? 'mem';
  if (second !== 'none' && second !== metrics[0]) metrics.push(second);
  return rest(line(name, 'small', COLORS.dim), ...metrics.map((x) => metricLine(x, m.load)));
}
