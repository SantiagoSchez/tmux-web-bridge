// The drawing of each agent's mascot: for each state of a pane, a pose of four frames made of
// rectangles on a grid of square pixels, the unit of every coordinate. Clawd, Claude Code's mascot,
// was the Stream Deck key's alone; now the key and the panel draw the same poses from here.
// Plain data and functions: imported by web, server and the stream-deck plugin.
//
// The grid is 16 columns wide (x from 0 to 16) and runs from row -6, above the head where a mark
// rises, to row 8, under the feet. Row 0 is the top of Clawd's body at rest. A mark (`?`, `!`, `✓`,
// `z`, a hammer) may reach one column past the 16, as Clawd's z always did. A pose is drawn in the colours
// its rectangles carry, but its marks carry none: each surface inks them its own way (the panel in the state's
// colour, the key in its own).

import { agentById, defaultAgent, type AgentId } from './agents.js';
import type { PaneInfo, PaneState } from './types.js';

/** The states a mascot has a pose for: every state of a pane but ssh, which keeps its emoji. */
export type MascotState = Exclude<PaneState, 'ssh'>;
export const MASCOT_STATES: readonly MascotState[] = ['question', 'attention', 'done', 'busy', 'idle'];

/** The glyph a state adds over its mascot, so that its poses are told apart without colour. */
export type MascotMark = '?' | '!' | '✓' | 'z' | 'hammer';

export const MASCOT_FRAMES = 4;
export const MASCOT_COLUMNS = 16;
export const MASCOT_ROWS = { top: -6, bottom: 8 } as const;

/** A rectangle of grid pixels: its corner and its size. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Shape extends Rect {
  fill: string;
}

/** Open eyes, shut ones, or the arcs of a happy face. */
export type MascotEyes = 'open' | 'closed' | 'happy';

export interface MascotFrame {
  body: Shape[];
  eyes: Shape[];
  /** The mark's rectangles, empty exactly when the pose has no mark. */
  mark: Rect[];
}

export interface MascotPose {
  mark: MascotMark | null;
  eyes: MascotEyes;
  frames: MascotFrame[];
}

export interface Mascot {
  poses: Record<MascotState, MascotPose>;
}

const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const shape = (x: number, y: number, w: number, h: number, fill: string): Shape => ({ x, y, w, h, fill });
const frames = (build: (frame: number) => MascotFrame): MascotFrame[] => Array.from({ length: MASCOT_FRAMES }, (_, f) => build(f));

// The marks, as pixel glyphs 3 to 5 columns wide whose top left corner is at (x, y).

const questionMark = (x: number, y: number): Rect[] => [rect(x, y, 3, 1), rect(x + 2, y + 1, 1, 1), rect(x + 1, y + 2, 1, 1), rect(x + 1, y + 4, 1, 1)];
const exclamationMark = (x: number, y: number): Rect[] => [rect(x, y, 2, 3), rect(x, y + 4, 2, 1)];
const checkMark = (x: number, y: number): Rect[] => [rect(x + 4, y, 1, 1), rect(x + 3, y + 1, 1, 1), rect(x, y + 2, 1, 1), rect(x + 2, y + 2, 1, 1), rect(x + 1, y + 3, 1, 1)];
const sleepMark = (x: number, y: number): Rect[] => [rect(x, y, 4, 1), rect(x + 2, y + 1, 1, 1), rect(x + 1, y + 2, 1, 1), rect(x, y + 3, 4, 1)];
/**
 * A hammer in a box of 5 × 6 pixels whose top left corner is at (x, y), in one of the four frames of its swing: the
 * head (the first rectangle, a block of at least 2 by 3) is always far heavier than the one-pixel handle. It rises
 * upright, leans back, comes forward on the slant and strikes with its handle level, then rises upright again.
 */
const hammerMark = (x: number, y: number, f: number): Rect[] =>
  [
    // Leaning back: the head up at the left, the grip down at the right.
    [rect(x, y, 4, 2), rect(x + 2, y + 2, 1, 2), rect(x + 3, y + 3, 1, 3)],
    // Coming forward on the slant: the head up at the right, the grip down at the left.
    [rect(x + 1, y, 4, 2), rect(x + 2, y + 2, 1, 2), rect(x + 1, y + 3, 1, 3)],
    // Struck: the handle level and the head down on its end.
    [rect(x + 3, y + 2, 2, 4), rect(x, y + 4, 3, 1)],
    // Rebounding, upright.
    [rect(x, y, 5, 2), rect(x + 2, y + 2, 1, 4)],
  ][f]!;
/** Where the hammer's box sits: right of the head, its rows -6 to -1 above the body. */
const HAMMER_X = 12;
const HAMMER_Y = -6;

// Clawd: an orange block body, two dark eyes, an arm on each side and four legs.

const CLAWD_BODY = '#d97757';
const CLAWD_EYES = '#232634';
const LEGS = [3, 5, 10, 12];
const clawd = (x: number, y: number, w: number, h: number): Shape => shape(x, y, w, h, CLAWD_BODY);
const clawdEye = (x: number, y: number, w: number, h: number): Shape => shape(x, y, w, h, CLAWD_EYES);
const clawdLegs = (y: number, h: number): Shape[] => LEGS.map((x) => clawd(x, y, 1, h));

const CLAWD: Mascot = {
  poses: {
    // It bobs, and types: one arm up, then the other, while a hammer swings over its head.
    busy: {
      mark: 'hammer',
      eyes: 'open',
      frames: frames((f) => {
        const dy = f % 2;
        const leftUp = f === 0 || f === 3;
        return {
          body: [clawd(2, dy, 12, 6), clawd(0, 2 + dy - (leftUp ? 1 : 0), 2, 2), clawd(14, 2 + dy - (leftUp ? 0 : 1), 2, 2), ...clawdLegs(6 + dy, 2 - dy)],
          eyes: [clawdEye(4, 2 + dy, 1, 2), clawdEye(11, 2 + dy, 1, 2)],
          mark: hammerMark(HAMMER_X, HAMMER_Y, f),
        };
      }),
    },
    // It hops, both arms at its sides, wide-eyed, under a «!» above its right arm, one row of air between them: the left is left to the panel's number badge.
    attention: {
      mark: '!',
      eyes: 'open',
      frames: frames((f) => {
        const dy = [0, -1, 0, -1][f]!;
        // The arms hang from the body, swinging a row with the hop (up as it lands, down as it falls), so the four frames differ in the body too: the Stream Deck's key draws no mark.
        const arm = 2 + dy + [0, 0, -1, 1][f]!;
        return {
          body: [clawd(2, dy, 12, 6), clawd(0, arm, 2, 2), clawd(14, arm, 2, 2), ...clawdLegs(6 + dy, 2)],
          eyes: [clawdEye(4, 1 + dy, 1, 3), clawdEye(11, 1 + dy, 1, 3)],
          mark: exclamationMark(14, f === 0 ? -5 : -6),
        };
      }),
    },
    // It breathes with its eyes shut, and a «z» rises.
    idle: {
      mark: 'z',
      eyes: 'closed',
      frames: frames((f) => {
        const dy = f < 2 ? 0 : 1;
        const zy = [-4, -5, -5, -6][f]!;
        return {
          body: [clawd(2, dy, 12, 6 - dy), clawd(0, 3, 2, 2), clawd(14, 3, 2, 2), ...clawdLegs(6, 2)],
          eyes: [clawdEye(3, 3, 2, 1), clawdEye(11, 3, 2, 1)],
          mark: sleepMark(13, zy),
        };
      }),
    },
    // It stands still, looking up, and raises a hand under a «?».
    question: {
      mark: '?',
      eyes: 'open',
      frames: frames((f) => {
        const hand = f === 0 || f === 3 ? clawd(14, 0, 2, 3) : clawd(14, -1, 2, 4);
        return {
          body: [clawd(2, 0, 12, 6), clawd(0, f % 2 === 0 ? 2 : 3, 2, 2), hand, ...clawdLegs(6, 2)],
          eyes: [clawdEye(4, 1, 1, 2), clawdEye(11, 1, 1, 2)],
          mark: questionMark(f < 2 ? 13 : 14, -6),
        };
      }),
    },
    // It bounces with both arms up and a smile, under a «✓».
    done: {
      mark: '✓',
      eyes: 'happy',
      frames: frames((f) => {
        const dy = [0, -1, -2, -1][f]!;
        return {
          body: [clawd(2, dy, 12, 6), clawd(0, dy - 1, 2, 3), clawd(14, dy - 1, 2, 3), ...clawdLegs(6 + dy, 2)],
          eyes: [clawdEye(3, dy + 3, 1, 1), clawdEye(4, dy + 2, 1, 1), clawdEye(5, dy + 3, 1, 1), clawdEye(10, dy + 3, 1, 1), clawdEye(11, dy + 2, 1, 1), clawdEye(12, dy + 3, 1, 1)],
          mark: checkMark(12, f < 2 ? -6 : -5),
        };
      }),
    },
  },
};

// Antigravity: the arch of the logo `agy` shows when it starts, a pixel «A» drawn with half blocks
// in 256-colour codes, one grid pixel for each half block. Every row says where it starts and the
// code of each pixel; null is a hole. The arch is 10 rows tall and 12 pixels wide, two
// columns in from the grid's left edge.

const ARCH: readonly { from: number; codes: readonly (number | null)[] }[] = [
  { from: 5, codes: [208, 203] },
  { from: 4, codes: [179, 208, 209, 203] },
  { from: 3, codes: [149, 143, 173, 209, 203, 203] },
  { from: 3, codes: [113, 107, 173, 209, 167, 167] },
  { from: 2, codes: [107, 71, 72, 67, 103, 98, 97, 132] },
  { from: 2, codes: [113, 72, 68, null, null, 68, 62, 97] },
  { from: 2, codes: [78, 73, null, null, null, null, 68, 68] },
  { from: 1, codes: [78, 74, 74, null, null, null, null, 69, 69, 68] },
  { from: 1, codes: [79, 75, null, null, null, null, null, null, 69, 69] },
  { from: 0, codes: [75, 75, null, null, null, null, null, null, null, null, 69, 69] },
];
const ARCH_LEFT = 2;
/** The arch's feet stand where Clawd's do: its top row is row -2 and its last is row 7. */
const ARCH_TOP = -2;
/** The rows from the top that lean when it raises itself. */
const ARCH_LEAN_ROWS = 4;
const ARCH_EYES = '#232634';

/** The colour of a 256-colour code of the 6×6×6 cube or the grey ramp, which is all the logo uses. */
function xterm256(code: number): string {
  const steps = [0, 95, 135, 175, 215, 255];
  const grey = 8 + (code - 232) * 10;
  const rgb = code >= 232 ? [grey, grey, grey] : [Math.floor((code - 16) / 36), Math.floor(((code - 16) % 36) / 6), (code - 16) % 6].map((n) => steps[n]!);
  return `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

/** The arch moved `dy` rows, its top `ARCH_LEAN_ROWS` rows `lean` columns to the right, its runs of one colour merged. */
function arch(dy: number, lean = 0): Shape[] {
  return ARCH.flatMap((row, r) => {
    const out: Shape[] = [];
    const y = ARCH_TOP + r + dy;
    const left = ARCH_LEFT + (r < ARCH_LEAN_ROWS ? lean : 0);
    row.codes.forEach((code, i) => {
      if (code === null) return;
      const last = out[out.length - 1];
      const fill = xterm256(code);
      if (last && last.fill === fill && last.x + last.w === left + row.from + i) last.w += 1;
      else out.push(shape(left + row.from + i, y, 1, 1, fill));
    });
    return out;
  });
}

/** An eye in a column of the arch's pixels, from its row `row` (0 is the top), `dy` rows moved with the arch. */
const archEye = (column: number, row: number, dy: number, w: number, h: number): Shape => shape(ARCH_LEFT + column, ARCH_TOP + row + dy, w, h, ARCH_EYES);

const ANTIGRAVITY: Mascot = {
  poses: {
    // It floats up and down, looking around, beside its swinging hammer.
    busy: {
      mark: 'hammer',
      eyes: 'open',
      frames: frames((f) => {
        const dy = [0, -1, -2, -1][f]!;
        const look = [0, -1, 0, 1][f]!;
        return { body: arch(dy), eyes: [archEye(4 + look, 2, dy, 1, 2), archEye(7 + look, 2, dy, 1, 2)], mark: hammerMark(HAMMER_X, HAMMER_Y, f) };
      }),
    },
    // It hops, eyes wide, under a «!».
    attention: {
      mark: '!',
      eyes: 'open',
      frames: frames((f) => {
        const dy = [0, -2, -3, -1][f]!;
        return { body: arch(dy), eyes: [archEye(4, 2, dy, 1, 3), archEye(7, 2, dy, 1, 3)], mark: exclamationMark(14, f % 2 === 0 ? -6 : -5) };
      }),
    },
    // It settles with its eyes shut, and a «z» rises.
    idle: {
      mark: 'z',
      eyes: 'closed',
      frames: frames((f) => ({ body: arch(0), eyes: [archEye(3, 3, 0, 2, 1), archEye(7, 3, 0, 2, 1)], mark: sleepMark(13, [-3, -4, -5, -6][f]!) })),
    },
    // It raises itself, leaning up toward a «?», its eyes looking up.
    question: {
      mark: '?',
      eyes: 'open',
      frames: frames((f) => {
        const up = f === 1 || f === 2;
        const dy = up ? -1 : 0;
        const lean = up ? 1 : 0;
        return { body: arch(dy, lean), eyes: [archEye(4 + lean, 1, dy, 1, 2), archEye(7 + lean, 1, dy, 1, 2)], mark: questionMark(f < 2 ? 13 : 14, -6) };
      }),
    },
    // It bounces, smiling with closed arcs for eyes, under a «✓».
    done: {
      mark: '✓',
      eyes: 'happy',
      frames: frames((f) => {
        const dy = [0, -2, 0, -1][f]!;
        const eyes = [archEye(2, 4, dy, 1, 1), archEye(3, 3, dy, 1, 1), archEye(4, 4, dy, 1, 1), archEye(7, 4, dy, 1, 1), archEye(8, 3, dy, 1, 1), archEye(9, 4, dy, 1, 1)];
        return { body: arch(dy), eyes, mark: checkMark(12, f < 2 ? -6 : -5) };
      }),
    },
  },
};

/** The mascots by agent id; an id the panel does not know shows Clawd. */
export const MASCOTS: Readonly<Record<string, Mascot>> = { claude: CLAWD, agy: ANTIGRAVITY };

/** The pose of an agent's mascot in a state. An agent that is not known, or none, gives Clawd's. */
export function mascotPose(agent: string | null | undefined, state: MascotState): MascotPose {
  const mascot = agent != null && Object.hasOwn(MASCOTS, agent) ? MASCOTS[agent]! : CLAWD;
  return mascot.poses[state];
}

/** What each state is called in a mascot's accessible name, after its agent's: «Claude Code: trabajando». */
const MASCOT_STATE_LABEL: Record<MascotState, string> = {
  question: 'pregunta',
  attention: 'pide atención',
  done: 'terminado',
  busy: 'trabajando',
  idle: 'en espera',
};

/** The accessible name of an agent's mascot in a state; an agent the panel does not know is named as it is drawn, Claude Code. */
export function mascotLabel(agent: string | null | undefined, state: MascotState): string {
  return `${(agent != null ? agentById(agent) : null)?.name ?? defaultAgent.name}: ${MASCOT_STATE_LABEL[state]}`;
}

/**
 * The agent whose mascot a pane's state is drawn as: the one the kit marks it with, else the one
 * running in it, else Claude Code, since a kit that predates the mark only ran Claude Code's hooks.
 */
export function stateAgent(pane: Pick<PaneInfo, 'agent' | 'agentMark'>): AgentId {
  return pane.agentMark ?? pane.agent ?? 'claude';
}
