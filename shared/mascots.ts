// The drawing of each agent's mascot: for each state of a pane, a pose of four frames made of
// rectangles on a grid of 20 × 20 square pixels, the unit of every coordinate, with the bubble that
// says the state, the particles around it and the tempo it moves at. Clawd, Claude Code's mascot,
// Antigravity's arch and Copilot CLI's head with goggles are drawn here once, and the panel (Mascot.tsx, which adds the smooth motion in
// CSS) and the Stream Deck's key (svg.ts, in four stepped frames) both draw from it.
// Plain data and functions: imported by web, server and the stream-deck plugin.
//
// The grid fills the mascot's square box, row 0 at the top. Its top-left corner is left free of eyes
// and glyphs, for the window's number that floats there in the side tree. Colours are hex codes of the
// drawing, or tokens (`@state`, `@ink`, `@shadow`, `@spark`, `@drop`, `@limb`) that each surface paints
// its own way: the panel with the theme's colours, the key with its own.
//
// The poses are variant C («Disruptiva») of the mascot lab, a throwaway page the owner chose from three:
// the drawing code below rasterises each pose's silhouette on the grid, which is where the lab's
// shapes were drawn from.

import { agentById, defaultAgent, type AgentId } from './agents.js';
import { MASCOT_PALETTES, gradientAt, isPalette } from './mascot-palettes.js';
import type { PaneInfo, PaneState } from './types.js';

/** The states a mascot has a pose for: every state of a pane but ssh, which keeps its emoji. */
export type MascotState = Exclude<PaneState, 'ssh'>;
export const MASCOT_STATES: readonly MascotState[] = ['question', 'attention', 'done', 'busy', 'idle'];

/** The glyph that says a state: in its bubble, or the hammer, or the «z» that rise, so that its poses are told apart without colour. */
export type MascotMark = '?' | '!' | '✓' | 'z' | 'hammer';

export const MASCOT_FRAMES = 4;
/** The grid's side: columns and rows. */
export const MASCOT_GRID = 20;

/** A rectangle of grid pixels: its corner and its size. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** A rectangle with its colour: a hex code, or a token of the surface (see the top of this file). */
export interface Shape extends Rect {
  fill: string;
}

/** Open eyes, shut ones, or the arcs of a happy face. */
export type MascotEyes = 'open' | 'closed' | 'happy';

export interface MascotFrame {
  /** Everything but the eyes: the body, its limbs, the props (anvil, hammer) and the shadow. */
  body: Shape[];
  eyes: Shape[];
}

/** A moment of a motion over one cycle of a pose (`t` from 0 to 1): what the fields leave out is 0 (1 for `o` and `s`). */
export interface MotionKey {
  t: number;
  x?: number;
  y?: number;
  /** Opacity. */
  o?: number;
  /** Rotation in degrees. */
  r?: number;
  /** Scale. */
  s?: number;
  tx?: number;
  ty?: number;
}

/** The bubble of the states that wait for the owner: a box of the state's colour with a tail, its glyph in ink. */
export interface Bubble {
  glyph: '?' | '!' | '✓';
  shapes: Shape[];
  /** Where the panel's smooth motion pivots it: the tail's tip. */
  origin: { x: number; y: number };
  /** How it moves over a cycle: the panel animates it, the key sets it at each frame's moment. */
  motion: MotionKey[];
}

export type ParticleKind = 'spark' | 'flash' | 'confetti' | 'zee' | 'speed' | 'drop' | 'ray' | 'float';

/**
 * Pixels that leave the pose and fade: a spark at each blow, a «z» that rises, confetti, speed lines. They sit at
 * (`x`, `y`) with their own corner as origin, and the kind's motion, which the panel's stylesheet repeats in CSS
 * (`mascot-<kind>`) and `particlePath` writes out, takes them from there, by `dx`, `dy` or `up` where the kind has them.
 */
export interface Particle {
  kind: ParticleKind;
  shapes: Shape[];
  x: number;
  y: number;
  dx?: number;
  dy?: number;
  up?: number;
  /** Confetti: the moment of the cycle it is thrown at (0.5 for the blow's, a little later for some). */
  t0?: number;
  /** Where in its own cycle it starts, as a fraction of it (a «z» behind another). */
  delay: number;
  /** How many cycles of the pose's tempo its own lasts. */
  slow: number;
}

export interface MascotPose {
  mark: MascotMark;
  eyes: MascotEyes;
  /** The time one cycle of the four frames takes, in ms: the more urgent the state, the shorter. */
  tempo: number;
  /** The frame that best says the state, shown still when motion is reduced. */
  still: number;
  /** Whether a ring pulses behind it. */
  ring: boolean;
  frames: MascotFrame[];
  bubble: Bubble | null;
  particles: Particle[];
}

/**
 * A mascot standing awake, for where no pane is in a state (the agent selector): not one of the pane's states, so the
 * Stream Deck and the panel's states never draw it, and with no mark, since it says nothing. Eyes open, no bubble, no
 * particles, no ring, and a calm cycle of its own.
 */
export type MascotRestPose = Omit<MascotPose, 'mark'>;

export interface Mascot {
  poses: Record<MascotState, MascotPose>;
  rest: MascotRestPose;
}

// A grid of cells, each a colour or nothing, and what draws on it. Everything is nearest-neighbour, so a
// pixel stays sharp when a pose is tilted or squashed.

type Cell = string | null;
interface Grid {
  w: number;
  h: number;
  d: Cell[][];
}

const grid = (w = MASCOT_GRID, h = MASCOT_GRID): Grid => ({ w, h, d: Array.from({ length: h }, () => Array<Cell>(w).fill(null)) });

/** Fills a rectangle (its corner rounded), clipped to the grid. */
function fill(m: Grid, x: number, y: number, w: number, h: number, c: Cell): void {
  x = Math.round(x);
  y = Math.round(y);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < m.w && j < m.h) m.d[j]![i] = c;
}

function points(m: Grid, pts: readonly (readonly [number, number])[], c: Cell): void {
  for (const [x, y] of pts) fill(m, x, y, 1, 1, c);
}

/** A line of pixels (Bresenham). */
function line(m: Grid, x0: number, y0: number, x1: number, y1: number, c: Cell): void {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0);
  const sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    fill(m, x0, y0, 1, 1, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y0 += sy;
    }
  }
}

/** A grid from rows of text: `.` or a space is nothing, any other character a key of `palette` (or `#`'s colour). */
function fromRows(rows: readonly string[], palette: Record<string, string>): Grid {
  const m = grid(Math.max(...rows.map((r) => r.length)), rows.length);
  rows.forEach((r, j) =>
    [...r].forEach((ch, i) => {
      if (ch !== '.' && ch !== ' ') m.d[j]![i] = palette[ch] ?? palette['#']!;
    }),
  );
  return m;
}

/** Where a point of a source map lands on the grid: `(px, py)` falls on (`x`, `y`), then scaled, sheared (`shx`: rows slide by their height, a lean; `shy`: columns slide, a tilt) and turned `rot` degrees clockwise. */
interface Transform {
  x?: number;
  y?: number;
  px?: number;
  py?: number;
  rot?: number;
  sx?: number;
  sy?: number;
  shx?: number;
  shy?: number;
}

/** The transform's 2 × 2 matrix, turn · shear · scale, as [a, b, c, d]. */
function matrix({ rot = 0, sx = 1, sy = 1, shx = 0, shy = 0 }: Transform): [number, number, number, number] {
  const a = (rot * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const m11 = sx;
  const m12 = shx * sy;
  const m21 = shy * sx;
  const m22 = sy;
  return [c * m11 - s * m21, c * m12 - s * m22, s * m11 + c * m21, s * m12 + c * m22];
}

function transformPoint(o: Transform, u: number, v: number): [number, number] {
  const { x = 0, y = 0, px = 0, py = 0 } = o;
  const [a, b, c, d] = matrix(o);
  const lx = u - px;
  const ly = v - py;
  return [x + a * lx + b * ly, y + c * lx + d * ly];
}

/** Stamps a map onto another through a transform, each grid cell taking the nearest source cell. */
function stamp(dst: Grid, src: Grid, o: Transform): void {
  const { x = 0, y = 0, px = 0, py = 0 } = o;
  const [a, b, c, d] = matrix(o);
  const det = a * d - b * c;
  const corners = ([[0, 0], [src.w, 0], [0, src.h], [src.w, src.h]] as const).map(([u, v]) => transformPoint(o, u, v));
  const x0 = Math.floor(Math.min(...corners.map((p) => p[0])));
  const x1 = Math.ceil(Math.max(...corners.map((p) => p[0])));
  const y0 = Math.floor(Math.min(...corners.map((p) => p[1])));
  const y1 = Math.ceil(Math.max(...corners.map((p) => p[1])));
  for (let j = y0; j < y1; j++)
    for (let i = x0; i < x1; i++) {
      if (i < 0 || j < 0 || i >= dst.w || j >= dst.h) continue;
      const dx = i + 0.5 - x;
      const dy = j + 0.5 - y;
      const u = (d * dx - b * dy) / det + px;
      const v = (-c * dx + a * dy) / det + py;
      const si = Math.floor(u + 1e-6);
      const sj = Math.floor(v + 1e-6);
      if (si >= 0 && sj >= 0 && si < src.w && sj < src.h && src.d[sj]![si]) dst.d[j]![i] = src.d[sj]![si]!;
    }
}

/** A map as rectangles: the runs of one colour in a row, joined with the run above when they match. */
function toShapes(m: Grid): Shape[] {
  const out: Shape[] = [];
  let open = new Map<string, Shape>();
  for (let j = 0; j < m.h; j++) {
    const next = new Map<string, Shape>();
    let i = 0;
    while (i < m.w) {
      const c = m.d[j]![i];
      if (!c) {
        i++;
        continue;
      }
      let k = i;
      while (k < m.w && m.d[j]![k] === c) k++;
      const key = `${i},${k - i},${c}`;
      const prev = open.get(key);
      if (prev) {
        prev.h++;
        next.set(key, prev);
      } else {
        const r: Shape = { x: i, y: j, w: k - i, h: 1, fill: c };
        out.push(r);
        next.set(key, r);
      }
      i = k;
    }
    open = next;
  }
  return out;
}

const EYE = '#232634';
const ORANGE = '#d97757';
const SHADOW = '@shadow';
const LIMB = '@limb';

/** A frame from what was drawn on a grid: the eyes' rectangles apart from the rest. */
function frameOf(m: Grid): MascotFrame {
  const all = toShapes(m);
  return { body: all.filter((r) => r.fill !== EYE), eyes: all.filter((r) => r.fill === EYE) };
}
const framesOf = (draw: (frame: number) => Grid): MascotFrame[] => Array.from({ length: MASCOT_FRAMES }, (_, f) => frameOf(draw(f)));

// The props: an anvil on the right and a hammer that swings onto it.

const HAMMER = fromRows(['HHH', 'hhh', '.w.', '.w.', '.w.', '.w.'], { H: '#c6d0f5', h: '#838ba7', w: '#c08552' });

/** The anvil, columns 13 to 19, rows 14 to 17, its horn toward the mascot, and its shadow. */
function anvil(m: Grid): void {
  fill(m, 13, 14, 7, 1, '#b5bfe2');
  fill(m, 15, 15, 4, 1, '#737994');
  fill(m, 16, 16, 2, 1, '#737994');
  fill(m, 14, 17, 6, 1, '#626880');
  fill(m, 14, 18, 6, 1, SHADOW);
}

/** The hammer with its grip at (`gx`, `gy`), turned `deg` degrees from upright. */
function hammer(m: Grid, gx: number, gy: number, deg: number): void {
  stamp(m, HAMMER, { x: gx, y: gy, px: 1.5, py: 5.6, rot: deg });
}

const shadow = (m: Grid, x: number, w: number): void => fill(m, x, 18, w, 1, SHADOW);

/** A limb of 2 × 2 blocks from the shoulder to the hand. */
function limb(m: Grid, x0: number, y0: number, x1: number, y1: number, c: string): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let t = 0; t <= n; t++) fill(m, x0 + ((x1 - x0) * t) / n - 1, y0 + ((y1 - y0) * t) / n - 1, 2, 2, c);
}

// Clawd: an orange block body, two dark eyes, an arm on each side and four legs.

const body = (m: Grid, x: number, y: number, w: number, h: number): void => fill(m, x, y, w, h, ORANGE);
type ClawdEyes = 'open' | 'wide' | 'squint' | 'shut' | 'happy';
function clawdEyes(m: Grid, x: number, y: number, w: number, kind: ClawdEyes, look: readonly [number, number] = [0, 0]): void {
  const lx = x + 2 + look[0];
  const rx = x + w - 3 + look[0];
  const ly = y + 1 + look[1];
  if (kind === 'open') {
    fill(m, lx, ly, 1, 2, EYE);
    fill(m, rx, ly, 1, 2, EYE);
  } else if (kind === 'wide') {
    fill(m, lx, y + 1, 1, 3, EYE);
    fill(m, rx, y + 1, 1, 3, EYE);
  } else if (kind === 'shut') {
    fill(m, lx - 1, y + 2, 2, 1, EYE);
    fill(m, rx, y + 2, 2, 1, EYE);
  } else if (kind === 'squint') {
    fill(m, lx - 1, y + 2, 2, 1, EYE);
    fill(m, rx, y + 2, 2, 1, EYE);
    points(m, [[lx, y + 1], [rx, y + 1]], EYE);
  } else {
    const r = y + 1;
    points(m, [[lx - 1, r + 1], [lx, r], [lx + 1, r + 1], [rx - 1, r + 1], [rx, r], [rx + 1, r + 1]], EYE);
  }
}
function clawdLegs(m: Grid, x: number, w: number, y: number, h = 2): void {
  for (const dx of [1, 3, w - 4, w - 2]) fill(m, x + dx, y, 1, h, ORANGE);
}

type PoseDrawing = (frame: number) => Grid;

const CLAWD: Record<MascotState, PoseDrawing> = {
  // Melted into a puddle of 18 by 3 with its face peeping out, the belly rising as it breathes.
  idle: (f) => {
    const m = grid();
    const inhale = f === 1 || f === 2;
    shadow(m, 0, 20);
    fill(m, 1, 15, 18, 3, ORANGE);
    fill(m, 4, 14, 12, 1, ORANGE);
    if (inhale) fill(m, 6, 13, 8, 1, ORANGE);
    fill(m, 6, 15, 2, 1, EYE);
    fill(m, 12, 15, 2, 1, EYE);
    return m;
  },
  // On the left, it hammers the anvil on the right with a hammer that rises over its head, squashing at the blow.
  busy: (f) => {
    const m = grid();
    const sq = [-1, 0, 2, 0][f]!;
    const y = 10 + sq;
    const h = 6 - sq;
    const [gx, gy, deg] = [[11, 6.5, -65], [14.5, 9.5, 65], [13.5, 12.2, 104], [14.5, 10, 40]][f]!;
    anvil(m);
    shadow(m, 2, 12);
    body(m, 2, y, 12, h);
    clawdLegs(m, 2, 12, 16);
    fill(m, 0, 12 + Math.max(0, sq), 2, 2, ORANGE);
    hammer(m, gx!, gy!, deg!);
    limb(m, 13, y + 2, gx!, gy!, ORANGE);
    clawdEyes(m, 2, y, 12, f === 2 ? 'squint' : 'open', [1, f === 0 ? -1 : 0]);
    return m;
  },
  // It jumps high with both arms up, waving: crouched, taking off, at the top, falling.
  attention: (f) => {
    const m = grid();
    if (f === 0) {
      const w = 14;
      const x = 3;
      const y = 13;
      shadow(m, x, w);
      body(m, x, y, w, 17 - y);
      points(m, [[x + 1, 17], [x + 3, 17], [x + w - 4, 17], [x + w - 2, 17]], ORANGE);
      fill(m, x - 2, 14, 2, 2, ORANGE);
      fill(m, x + w, 14, 2, 2, ORANGE);
      clawdEyes(m, x, y, w, 'wide');
      return m;
    }
    const top = f === 2 ? 5 : 7;
    const stretch = f === 1;
    const w = stretch ? 10 : 12;
    const h = stretch ? 7 : 6;
    const x = 10 - w / 2;
    const sw = f === 2 ? 6 : 8;
    shadow(m, 10 - sw / 2, sw);
    body(m, x, top, w, h);
    clawdLegs(m, x, w, top + h, 2);
    const wave = f === 2 ? [0, -1] : f === 3 ? [-1, 0] : [0, 0];
    const out = f === 3 ? [-1, 0] : f === 2 ? [0, 1] : [0, 0];
    // Both arms up, from the sides to over the head, waving one then the other.
    fill(m, x - 2 + out[0]!, top - 3 + wave[0]!, 2, 5 - wave[0]!, ORANGE);
    fill(m, x + w + out[1]!, top - 3 + wave[1]!, 2, 5 - wave[1]!, ORANGE);
    clawdEyes(m, x, top, w, 'wide');
    return m;
  },
  // Tilted toward its question (the columns rise to the right), scratching its head with its right hand, looking up.
  question: (f) => {
    const m = grid();
    const slope = 0.34 + (f === 1 || f === 2 ? 0.1 : 0);
    const local = grid();
    body(local, 4, 10, 12, 6);
    fill(local, 2, 12, 2, 2, ORANGE);
    fill(local, 16, 7, 2, 5, ORANGE);
    fill(local, f % 2 ? 12 : 13, 7, 5, 2, ORANGE);
    const o: Transform = { x: 10, y: 15, px: 10, py: 15, shy: -slope };
    shadow(m, 4, 12);
    stamp(m, local, o);
    for (const lx of [5, 7, 12, 14]) {
      const bottom = Math.floor(transformPoint(o, lx + 0.5, 15.5)[1]) + 1;
      fill(m, lx, bottom, 1, 18 - bottom, ORANGE);
    }
    for (const ex of [7, 13]) {
      const [gx, gy] = transformPoint(o, ex + 0.5, 10.5);
      fill(m, Math.floor(gx), Math.floor(gy), 1, 2, EYE);
    }
    return m;
  },
  // Arms in a V, smiling, nearly still, with a little hop now and then.
  done: (f) => {
    const m = grid();
    const hop = [0, 0, -2, 0][f]!;
    const top = 10 + hop;
    const up = f === 1 || f === 2 ? 1 : 0;
    shadow(m, hop ? 5 : 4, hop ? 10 : 12);
    body(m, 4, top, 12, 6);
    clawdLegs(m, 4, 12, top + 6);
    // The V's arms leave from the sides, where Clawd has its arms, not from the top corners.
    fill(m, 2, top + 1, 2, 2, ORANGE);
    fill(m, 1, top - 1, 2, 2, ORANGE);
    fill(m, 0, top - 2 - up, 2, 2, ORANGE);
    fill(m, 16, top + 1, 2, 2, ORANGE);
    fill(m, 17, top - 1, 2, 2, ORANGE);
    fill(m, 18, top - 2 - up, 2, 2, ORANGE);
    clawdEyes(m, 4, top, 12, 'happy');
    return m;
  },
};

/** Clawd standing as it does when it is done, its arms at its sides: it breathes (a row taller, then back), glances to one side and blinks once. */
const CLAWD_REST: PoseDrawing = (f) => {
  const m = grid();
  const up = f === 1 || f === 2 ? 1 : 0;
  const top = 10 - up;
  shadow(m, 4, 12);
  body(m, 4, top, 12, 6 + up);
  clawdLegs(m, 4, 12, 16);
  fill(m, 2, top + 2, 2, 2, ORANGE);
  fill(m, 16, top + 2, 2, 2, ORANGE);
  clawdEyes(m, 4, top, 12, f === 3 ? 'shut' : 'open', [f === 2 ? 1 : 0, 0]);
  return m;
};

// Antigravity: the arch of the logo `agy` shows when it starts, a pixel «A» drawn with half blocks in
// 256-colour codes, one pixel for each half block. Every row says where it starts and the code of each
// pixel; null is a hole. The arch is 10 rows tall and 12 pixels wide, stamped on the grid at 1.2 times its size.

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

/** The colour of a 256-colour code of the 6×6×6 cube or the grey ramp, which is all the logo uses. */
function xterm256(code: number): string {
  const steps = [0, 95, 135, 175, 215, 255];
  const grey = 8 + (code - 232) * 10;
  const rgb = code >= 232 ? [grey, grey, grey] : [Math.floor((code - 16) / 36), Math.floor(((code - 16) % 36) / 6), (code - 16) % 6].map((n) => steps[n]!);
  return `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

const ARCH_MAP: Grid = (() => {
  const m = grid(12, ARCH.length);
  ARCH.forEach((row, j) =>
    row.codes.forEach((code, i) => {
      if (code !== null) m.d[j]![row.from + i] = xterm256(code);
    }),
  );
  return m;
})();

const ARCH_SCALE = 1.2;
/** The arch on the grid: its bottom centre at (10 + dx, 18 + dy), scaled and turned about that point. */
const archAt = ({ dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, shx = 0 }: { dx?: number; dy?: number; rot?: number; sx?: number; sy?: number; shx?: number }): Transform => ({
  x: 10 + dx,
  y: 18 + dy,
  px: 6,
  py: 10,
  rot,
  sx: sx * ARCH_SCALE,
  sy: sy * ARCH_SCALE,
  shx,
});

type ArchEyes = 'open' | 'up' | 'wide' | 'squint' | 'closed' | 'happy';
/** The arch's eyes in the columns and rows of its own pixels, carried through its transform. */
function archEyes(m: Grid, o: Transform, kind: ArchEyes, look = 0): void {
  const at = (u: number, v: number): [number, number] => {
    const [x, y] = transformPoint(o, u + 0.5, v + 0.5);
    return [Math.floor(x), Math.floor(y)];
  };
  const cell = (u: number, v: number, w = 1, h = 1): void => {
    const [x, y] = at(u, v);
    fill(m, x, y, w, h, EYE);
  };
  if (kind === 'open') {
    cell(4 + look, 2, 1, 2);
    cell(7 + look, 2, 1, 2);
  } else if (kind === 'up') {
    cell(4 + look, 1, 1, 2);
    cell(7 + look, 1, 1, 2);
  } else if (kind === 'wide') {
    cell(4, 2, 1, 3);
    cell(7, 2, 1, 3);
  } else if (kind === 'squint') {
    cell(3 + look, 3, 2, 1);
    cell(7 + look, 3, 2, 1);
  } else if (kind === 'closed') {
    cell(3, 3, 2, 1);
    cell(7, 3, 2, 1);
  } else {
    for (const u of [4, 7]) {
      const [x, y] = at(u, 2);
      points(m, [[x - 1, y + 1], [x, y], [x + 1, y + 1]], EYE);
    }
  }
}

/** A little arm of a stick from the arch's side (u, v) to the hand, with a fist of 2 × 2. */
function archArm(m: Grid, o: Transform, u: number, v: number, hx: number, hy: number): void {
  const [sx, sy] = transformPoint(o, u, v);
  line(m, sx, sy, hx, hy, LIMB);
  fill(m, Math.round(hx) - (hx < sx ? 1 : 0), Math.round(hy) - 1, 2, 2, LIMB);
}

const ANTIGRAVITY: Record<MascotState, PoseDrawing> = {
  // Squashed against the floor, asleep, swelling a little as it breathes.
  idle: (f) => {
    const m = grid();
    const o = archAt({ sy: 0.4 + (f === 1 || f === 2 ? 0.1 : 0), sx: 1.5 });
    shadow(m, 2, 16);
    stamp(m, ARCH_MAP, o);
    archEyes(m, o, 'closed');
    return m;
  },
  // On the left: it rears back, strikes the anvil leaning forward and rebounds.
  busy: (f) => {
    const m = grid();
    const rot = [-9, 2, 12, 3][f]!;
    const sy = [1.12, 1, 0.82, 1][f]!;
    const o = archAt({ dx: -3, rot, sy, sx: 2 - sy });
    const [gx, gy, deg] = [[10, 6, -65], [14.5, 9.5, 65], [13.5, 12.2, 104], [14.5, 10, 40]][f]!;
    anvil(m);
    shadow(m, 1, 12);
    stamp(m, ARCH_MAP, o);
    hammer(m, gx!, gy!, deg!);
    const [sx0, sy0] = transformPoint(o, 10.5, 4.5);
    line(m, sx0, sy0, gx!, gy!, LIMB);
    fill(m, Math.round(gx!) - 1, Math.round(gy!) - 1, 2, 2, LIMB);
    // Rearing back it looks up toward the hammer, a column further than the lab drew it (2, not 1): at 1 its left eye sat under the number's badge in the compact tree.
    archEyes(m, o, f === 2 ? 'squint' : f === 0 ? 'up' : 'open', f === 0 ? 2 : 1);
    return m;
  },
  // It jumps stretching, lands squashed, with both little arms up, waving.
  attention: (f) => {
    const m = grid();
    const dy = [0, -3, -5, -3][f]!;
    const sy = f === 0 ? 0.65 : f === 1 ? 1.3 : 1;
    const sx = f === 0 ? 2 - 0.65 : f === 1 ? 2 - 1.3 : 1;
    const o = archAt({ dy, sy, sx });
    const sw = f === 2 ? 6 : f === 0 ? 14 : 9;
    shadow(m, 10 - Math.floor(sw / 2), sw);
    stamp(m, ARCH_MAP, o);
    const [lx, ly] = transformPoint(o, 1.5, 4.5);
    const [rx, ry] = transformPoint(o, 10.5, 4.5);
    const wave = [[-2, -3, 2, -3], [-1, -6, 1, -5], [-1, -5, 1, -6], [-1, -6, 1, -5]][f]!;
    archArm(m, o, 1.5, 4.5, lx + wave[0]!, ly + wave[1]!);
    archArm(m, o, 10.5, 4.5, rx + wave[2]!, ry + wave[3]!);
    archEyes(m, o, 'wide');
    return m;
  },
  // Leaning, it scratches its crown with its right arm, looking up.
  question: (f) => {
    const m = grid();
    const lean = 0.45 + (f === 1 || f === 2 ? 0.12 : 0);
    const o = archAt({ shx: -lean });
    shadow(m, 4, 13);
    stamp(m, ARCH_MAP, o);
    const [hx, hy] = transformPoint(o, 8.5 + (f % 2 ? -1 : 0), -0.8);
    archArm(m, o, 10.5, 4.5, hx + 1, hy);
    archEyes(m, o, 'up', 1);
    return m;
  },
  // Its little arms in a V and happy eyes, nearly still, with a hop now and then.
  done: (f) => {
    const m = grid();
    const hop = [0, 0, -2, 0][f]!;
    const up = f === 1 || f === 2 ? 1 : 0;
    const o = archAt({ dy: hop });
    shadow(m, hop ? 5 : 4, hop ? 10 : 12);
    stamp(m, ARCH_MAP, o);
    const [lx, ly] = transformPoint(o, 1.5, 4.5);
    const [rx, ry] = transformPoint(o, 10.5, 4.5);
    archArm(m, o, 1.5, 4.5, lx - 4, ly - 2 - up);
    archArm(m, o, 10.5, 4.5, rx + 4, ry - 2 - up);
    archEyes(m, o, 'happy');
    return m;
  },
};

/** The arch upright with its little arms hanging at its sides: it breathes (a little taller and narrower, then back), glances to one side and blinks once. */
const ARCH_REST: PoseDrawing = (f) => {
  const m = grid();
  const inhale = f === 1 || f === 2;
  const o = archAt({ sy: inhale ? 1.08 : 1, sx: inhale ? 0.97 : 1 });
  shadow(m, 4, 12);
  stamp(m, ARCH_MAP, o);
  const [lx, ly] = transformPoint(o, 1.5, 4.5);
  const [rx, ry] = transformPoint(o, 10.5, 4.5);
  archArm(m, o, 1.5, 4.5, lx - 1, ly + 3);
  archArm(m, o, 10.5, 4.5, rx + 1, ry + 3);
  archEyes(m, o, f === 3 ? 'closed' : 'open', f === 2 ? 1 : 0);
  return m;
};

// Copilot CLI: the head with goggles of the logo it shows when it starts (`╭─╮╭─╮` over its face), as
// pixels: a purple head with two goggles, their rims and lenses, on its brow, and its eyes on the face
// under them, where a palette's eye colour stands out against its body colour, as Clawd's do. 12 pixels
// wide and 10 rows tall, stamped and moved as Antigravity's arch is.

/** The colour of Copilot's head in its own colours. */
export const COPILOT_PURPLE = '#8957e5';
const COPILOT_MAP: Grid = fromRows(
  [
    '..HHHHHHHH..',
    '.HGGGHHGGGH.',
    'HGLLGHHGLLGH',
    'HGGGGHHGGGGH',
    'HHHHHHHHHHHH',
    'HHHHHHHHHHHH',
    'HHHHHHHHHHHH',
    'HHHHHHHHHHHH',
    '.HHHHHHHHHH.',
    '..HHHHHHHH..',
  ],
  { H: COPILOT_PURPLE, G: '#e6edf3', L: '#6e40c9' },
);

/** Copilot's head on the grid: its bottom centre at (10 + dx, 18 + dy), as the arch. */
const copilotAt = archAt;

/** Copilot's eyes on its face, in the columns and rows of its own pixels, carried through its transform. */
function copilotEyes(m: Grid, o: Transform, kind: ArchEyes, look = 0): void {
  const at = (u: number, v: number): [number, number] => {
    const [x, y] = transformPoint(o, u + 0.5, v + 0.5);
    return [Math.floor(x), Math.floor(y)];
  };
  const cell = (u: number, v: number, w = 1, h = 1): void => {
    const [x, y] = at(u, v);
    fill(m, x, y, w, h, EYE);
  };
  if (kind === 'open') {
    cell(3 + look, 6, 1, 2);
    cell(8 + look, 6, 1, 2);
  } else if (kind === 'up') {
    cell(3 + look, 5, 1, 2);
    cell(8 + look, 5, 1, 2);
  } else if (kind === 'wide') {
    cell(3, 5, 1, 3);
    cell(8, 5, 1, 3);
  } else if (kind === 'squint') {
    cell(2 + look, 7, 2, 1);
    cell(8 + look, 7, 2, 1);
  } else if (kind === 'closed') {
    cell(2, 7, 2, 1);
    cell(8, 7, 2, 1);
  } else {
    for (const u of [3, 8]) {
      const [x, y] = at(u, 6);
      points(m, [[x - 1, y + 1], [x, y], [x + 1, y + 1]], EYE);
    }
  }
}

const COPILOT: Record<MascotState, PoseDrawing> = {
  // Squashed against the floor, asleep, swelling a little as it breathes.
  idle: (f) => {
    const m = grid();
    const o = copilotAt({ sy: 0.38 + (f === 1 || f === 2 ? 0.08 : 0), sx: 1.4 });
    shadow(m, 2, 16);
    stamp(m, COPILOT_MAP, o);
    copilotEyes(m, o, 'closed');
    return m;
  },
  // On the left: it rears back, strikes the anvil leaning forward and rebounds.
  busy: (f) => {
    const m = grid();
    const rot = [-9, 2, 12, 3][f]!;
    const sy = [1.12, 1, 0.82, 1][f]!;
    const o = copilotAt({ dx: -3, rot, sy, sx: 2 - sy });
    const [gx, gy, deg] = [[10, 6, -65], [14.5, 9.5, 65], [13.5, 12.2, 104], [14.5, 10, 40]][f]!;
    anvil(m);
    shadow(m, 1, 12);
    stamp(m, COPILOT_MAP, o);
    hammer(m, gx!, gy!, deg!);
    const [sx0, sy0] = transformPoint(o, 11, 6.5);
    line(m, sx0, sy0, gx!, gy!, LIMB);
    fill(m, Math.round(gx!) - 1, Math.round(gy!) - 1, 2, 2, LIMB);
    copilotEyes(m, o, f === 2 ? 'squint' : f === 0 ? 'up' : 'open', f === 0 ? 1 : 0);
    return m;
  },
  // It jumps stretching, lands squashed, with both little arms up, waving.
  attention: (f) => {
    const m = grid();
    const dy = [0, -3, -5, -3][f]!;
    const sy = f === 0 ? 0.65 : f === 1 ? 1.3 : 1;
    const sx = f === 0 ? 2 - 0.65 : f === 1 ? 2 - 1.3 : 1;
    const o = copilotAt({ dy, sy: f === 1 ? 1.1 : sy, sx: f === 1 ? 2 - 1.1 : sx });
    const sw = f === 2 ? 6 : f === 0 ? 14 : 9;
    shadow(m, 10 - Math.floor(sw / 2), sw);
    stamp(m, COPILOT_MAP, o);
    const [lx, ly] = transformPoint(o, 0.5, 6.5);
    const [rx, ry] = transformPoint(o, 11.5, 6.5);
    const wave = [[-2, -3, 2, -3], [-1, -6, 1, -5], [-1, -5, 1, -6], [-1, -6, 1, -5]][f]!;
    archArm(m, o, 0.5, 6.5, lx + wave[0]!, ly + wave[1]!);
    archArm(m, o, 11.5, 6.5, rx + wave[2]!, ry + wave[3]!);
    copilotEyes(m, o, 'wide');
    return m;
  },
  // Leaning, it scratches the top of its head with its right arm, looking up.
  question: (f) => {
    const m = grid();
    const lean = 0.35 + (f === 1 || f === 2 ? 0.1 : 0);
    const o = copilotAt({ shx: -lean });
    shadow(m, 4, 13);
    stamp(m, COPILOT_MAP, o);
    const [hx, hy] = transformPoint(o, 8.5 + (f % 2 ? -1 : 0), -0.8);
    archArm(m, o, 11.5, 6.5, hx + 1, hy);
    copilotEyes(m, o, 'up', 1);
    return m;
  },
  // Its little arms in a V and happy eyes, nearly still, with a hop now and then.
  done: (f) => {
    const m = grid();
    const hop = [0, 0, -2, 0][f]!;
    const up = f === 1 || f === 2 ? 1 : 0;
    const o = copilotAt({ dy: hop });
    shadow(m, hop ? 5 : 4, hop ? 10 : 12);
    stamp(m, COPILOT_MAP, o);
    const [lx, ly] = transformPoint(o, 0.5, 6.5);
    const [rx, ry] = transformPoint(o, 11.5, 6.5);
    archArm(m, o, 0.5, 6.5, lx - 3, ly - 3 - up);
    archArm(m, o, 11.5, 6.5, rx + 3, ry - 3 - up);
    copilotEyes(m, o, 'happy');
    return m;
  },
};

/** Copilot's head upright with its little arms hanging at its sides: it breathes, glances to one side and blinks once. */
const COPILOT_REST: PoseDrawing = (f) => {
  const m = grid();
  const inhale = f === 1 || f === 2;
  const o = copilotAt({ sy: inhale ? 1.08 : 1, sx: inhale ? 0.97 : 1 });
  shadow(m, 4, 12);
  stamp(m, COPILOT_MAP, o);
  const [lx, ly] = transformPoint(o, 0.5, 6.5);
  const [rx, ry] = transformPoint(o, 11.5, 6.5);
  archArm(m, o, 0.5, 6.5, lx - 1, ly + 3);
  archArm(m, o, 11.5, 6.5, rx + 1, ry + 3);
  copilotEyes(m, o, f === 3 ? 'closed' : 'open', f === 2 ? 1 : 0);
  return m;
};

// The bubble: a box of 9 by 9 with its corners cut, a tail toward the head, and the glyph in ink.

const GLYPHS: Record<'?' | '!' | '✓', readonly string[]> = {
  '?': ['.###.', '##.##', '...##', '..##.', '..##.', '.....', '..##.'],
  '!': ['##', '##', '##', '##', '##', '..', '##'],
  '✓': ['.....##', '....##.', '##.##..', '.###...', '..#....'],
};
const BUBBLE = { x: 11, y: 0, w: 9, h: 9 };

function bubbleOf(glyph: '?' | '!' | '✓', motion: MotionKey[]): Bubble {
  const { x, y, w, h } = BUBBLE;
  const m = grid();
  fill(m, x + 1, y, w - 2, h, '@state');
  fill(m, x, y + 1, w, h - 2, '@state');
  points(m, [[x + 2, y + h], [x + 1, y + h + 1]], '@state');
  const g = GLYPHS[glyph];
  const gw = Math.max(...g.map((r) => r.length));
  const gx = x + Math.floor((w - gw) / 2);
  const gy = y + Math.floor((h - g.length) / 2);
  g.forEach((r, j) =>
    [...r].forEach((ch, i) => {
      if (ch === '#') fill(m, gx + i, gy + j, 1, 1, '@ink');
    }),
  );
  return { glyph, shapes: toShapes(m), origin: { x: x + 1.5, y: y + h + 1.5 }, motion };
}

// The particles. `shapes` are the pixels around the particle's own corner.

const pixels = (rows: readonly string[], color: string): Shape[] => toShapes(fromRows(rows, { '#': color }));
const PARTICLE_SHAPES = {
  dot: (c: string): Shape[] => [{ x: 0, y: 0, w: 1, h: 1, fill: c }],
  dot2: (c: string): Shape[] => [{ x: 0, y: 0, w: 2, h: 2, fill: c }],
  strip: (c: string): Shape[] => [{ x: 0, y: 0, w: 1, h: 2, fill: c }],
  vline3: (c: string): Shape[] => [{ x: 0, y: 0, w: 1, h: 3, fill: c }],
  hray: (c: string): Shape[] => [{ x: 0, y: 0, w: 2, h: 1, fill: c }],
  star: (c: string): Shape[] => pixels(['.#.', '###', '.#.'], c),
  z4: (c: string): Shape[] => pixels(['####', '..#.', '.#..', '####'], c),
  q: (c: string): Shape[] => pixels(['###', '..#', '.#.', '...', '.#.'], c),
  drop: (c: string): Shape[] => pixels(['.#', '##'], c),
};
type ParticleShape = keyof typeof PARTICLE_SHAPES;

const CONFETTI = ['#e64553', '#40a02b', '#1e66f5', '#df8e1d', '#8839ef', '#04a5e5'];

const particle = (kind: ParticleKind, shape: ParticleShape, color: string, x: number, y: number, extra: Partial<Particle> = {}): Particle => ({
  kind,
  shapes: PARTICLE_SHAPES[shape](color),
  x,
  y,
  delay: 0,
  slow: 1,
  ...extra,
});

/** Where a particle is, how visible, turned and scaled, at the moment `t` of one cycle of its own (0 to 1), as keys. */
export function particlePath(p: Particle): MotionKey[] {
  const { x, y, dx = 0, dy = 0, up = 0, t0 = 0.5 } = p;
  switch (p.kind) {
    // A spark leaves the blow (the third frame, at half the cycle) and goes out.
    case 'spark':
      return [{ t: 0, x, y, o: 0 }, { t: 0.49, x, y, o: 0 }, { t: 0.5, x, y, o: 1 }, { t: 0.7, x: x + dx, y: y + dy, o: 1 }, { t: 0.78, x: x + dx * 1.15, y: y + dy * 1.15 + 1, o: 0 }, { t: 1, x, y, o: 0 }];
    case 'flash':
      return [{ t: 0, x, y, o: 0 }, { t: 0.49, x, y, o: 0 }, { t: 0.5, x, y, o: 1 }, { t: 0.62, x, y, o: 0 }, { t: 1, x, y, o: 0 }];
    // Confetti is thrown with the hop and falls turning.
    case 'confetti':
      return [
        { t: 0, x, y, o: 0 },
        { t: t0 - 0.01, x, y, o: 0 },
        { t: t0, x, y, o: 1, r: 0 },
        { t: t0 + 0.1, x: x + dx, y: y - up, o: 1, r: 90 },
        { t: Math.min(0.97, t0 + 0.4), x: x + dx * 1.6, y: y + 4, o: 0, r: 270 },
        { t: 1, x, y, o: 0 },
      ];
    // A «z» drifts up and away from the head to the right, growing a little, in view for about 84% of its cycle (it fades in
    // just after its birth and out near the top). It lingers a moment at its birth, rises fastest through the middle of its
    // cycle and slows near the top, so the other «z» of the pose, half a cycle behind, sits five rows off it at the Stream
    // Deck key's frames (which sample the quarters of a cycle and paint a «z» whole, four rows tall, on whole pixels): a
    // clear row lies between the two, corners included. It is born clear of the body (see `particlesOf`).
    case 'zee':
      return [
        { t: 0, x, y, o: 0, s: 0.72 },
        { t: 0.05, x: x + 0.2, y: y - 0.1, o: 1, s: 0.73 },
        { t: 0.125, x: x + 0.5, y: y - 0.3, o: 1, s: 0.74 },
        { t: 0.625, x: x + 2.4, y: y - 5.3, o: 1, s: 0.82 },
        { t: 0.78, x: x + 3, y: y - 6.3, o: 1, s: 0.84 },
        { t: 0.88, x: x + 3.4, y: y - 7, o: 0, s: 0.85 },
        { t: 1, x, y, o: 0, s: 0.72 },
      ];
    // Speed lines under the body while it rises.
    case 'speed':
      return [{ t: 0, x, y, o: 0 }, { t: 0.22, x, y, o: 0 }, { t: 0.26, x, y, o: 0.9 }, { t: 0.5, x, y: y + 2, o: 0 }, { t: 1, x, y, o: 0 }];
    // Drops of sweat fly off as it lands.
    case 'drop':
      return [{ t: 0, x, y, o: 1 }, { t: 0.18, x: x + dx, y: y + dy, o: 1 }, { t: 0.26, x: x + dx * 1.3, y: y + dy + 2, o: 0 }, { t: 1, x, y, o: 0 }];
    // Alarm rays around the head, at the top of the jump.
    case 'ray':
      return [{ t: 0, x, y, o: 0 }, { t: 0.45, x, y, o: 0 }, { t: 0.5, x, y, o: 1 }, { t: 0.7, x: x + dx, y, o: 0 }, { t: 1, x, y, o: 0 }];
    // A small «?» floats up beside the head (a cycle twice as long as the pose's).
    case 'float':
      return [{ t: 0, x, y, o: 0 }, { t: 0.15, x, y: y - 1, o: 1 }, { t: 0.5, x: x - 1, y: y - 3, o: 1 }, { t: 0.8, x: x - 1.5, y: y - 5, o: 0 }, { t: 1, x, y, o: 0 }];
  }
}

/** The keys' value at the moment `t`, interpolated between the two keys it lies between. */
function sample(keys: readonly MotionKey[], t: number): Required<Omit<MotionKey, 't'>> {
  let a = keys[0]!;
  let b = keys[keys.length - 1]!;
  for (let i = 0; i < keys.length - 1; i++)
    if (t >= keys[i]!.t && t <= keys[i + 1]!.t) {
      a = keys[i]!;
      b = keys[i + 1]!;
      break;
    }
  const u = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
  const lerp = (p: number | undefined, q: number | undefined, d: number): number => (p ?? d) + ((q ?? d) - (p ?? d)) * u;
  return { x: lerp(a.x, b.x, 0), y: lerp(a.y, b.y, 0), o: lerp(a.o, b.o, 1), r: lerp(a.r, b.r, 0), s: lerp(a.s, b.s, 1), tx: lerp(a.tx, b.tx, 0), ty: lerp(a.ty, b.ty, 0) };
}

/** A particle's position, opacity, turn and scale when the pose is at the moment `t` of its cycle (0 to 1). */
export function particleAt(p: Particle, t: number): { x: number; y: number; o: number; r: number; s: number } {
  const { x, y, o, r, s } = sample(particlePath(p), (t / p.slow + p.delay) % 1);
  return { x, y, o, r, s };
}

/** How far a bubble is moved, and scaled, when the pose is at the moment `t` of its cycle. */
export function bubbleOffsetAt(b: Bubble, t: number): { tx: number; ty: number; s: number } {
  const { tx, ty, s } = sample(b.motion, t);
  return { tx, ty, s };
}

/** The pose's particles. */
function particlesOf(state: MascotState): Particle[] {
  if (state === 'busy') {
    const sparks = ([[-2, -3], [2, -3], [3, -1], [-3, -1], [0, -4], [1, -2]] as const).map(([dx, dy], i) => particle('spark', i < 3 ? 'dot2' : 'dot', i % 2 ? '@state' : '@spark', 17, 13, { dx, dy }));
    return [...sparks, particle('flash', 'star', '@spark', 16, 12)];
  }
  // Two small «z», a half cycle apart, born a row above the highest pixel of any idle frame (the arch's, at row 12) and rising to the upper right, away from the head, together most of the time.
  if (state === 'idle') return [0, 1].map((i) => particle('zee', 'z4', '@state', 12 - i, 7, { delay: i / 2 }));
  if (state === 'done')
    return Array.from({ length: 12 }, (_, i) => {
      const dx = (i % 2 ? 1 : -1) * (1 + (i % 3));
      return particle('confetti', i % 2 ? 'strip' : 'dot', CONFETTI[i % CONFETTI.length]!, 4 + ((i * 7) % 13), 6, { dx, up: 5 + (i % 4), t0: 0.5 + (i % 3) * 0.02 });
    });
  if (state === 'attention')
    return [
      ...[6, 10, 13].map((x) => particle('speed', 'vline3', '@state', x, 14)),
      particle('drop', 'drop', '@drop', 3, 12, { dx: -2, dy: -2 }),
      particle('drop', 'drop', '@drop', 16, 12, { dx: 2, dy: -2 }),
      particle('ray', 'hray', '@state', 2, 6, { dx: -1 }),
      particle('ray', 'hray', '@state', 16, 5, { dx: 1 }),
    ];
  return [particle('float', 'q', '@state', 8, 6, { slow: 2 }), particle('float', 'q', '@state', 5, 9, { slow: 2, delay: 0.5 })];
}

/** The bubble's motion by state: a question bubble sways and bobs, an attention one pops in and shakes, a done one jumps once. */
const BUBBLE_MOTION: Partial<Record<MascotState, MotionKey[]>> = {
  question: [{ t: 0, tx: -0.6, s: 1.06 }, { t: 0.25, ty: -1.2 }, { t: 0.5, tx: 0.6, s: 1 }, { t: 0.75, ty: -1.2 }, { t: 1, tx: -0.6, s: 1.06 }],
  attention: [{ t: 0, s: 1.25 }, { t: 0.04, tx: -1 }, { t: 0.08, tx: 1 }, { t: 0.12, tx: -0.6, s: 1.1 }, { t: 0.25, s: 1 }, { t: 1, s: 1.25 }],
  done: [{ t: 0 }, { t: 0.48 }, { t: 0.55, ty: -1.5, s: 1.15 }, { t: 0.72 }, { t: 1 }],
};

/** What a state is, apart from its drawing. */
const POSE: Record<MascotState, Omit<MascotPose, 'frames' | 'bubble' | 'particles'>> = {
  question: { mark: '?', eyes: 'open', tempo: 720, still: 1, ring: true },
  attention: { mark: '!', eyes: 'open', tempo: 480, still: 2, ring: true },
  done: { mark: '✓', eyes: 'happy', tempo: 3600, still: 2, ring: false },
  busy: { mark: 'hammer', eyes: 'open', tempo: 640, still: 2, ring: false },
  idle: { mark: 'z', eyes: 'closed', tempo: 4000, still: 1, ring: false },
};

/** What the rest pose is, apart from its drawing: slow, as a figure that waits and has nothing to say. */
const REST: Omit<MascotRestPose, 'frames' | 'bubble' | 'particles'> = { eyes: 'open', tempo: 2400, still: 0, ring: false };

function mascotOf(drawings: Record<MascotState, PoseDrawing>, rest: PoseDrawing): Mascot {
  const poses = {} as Record<MascotState, MascotPose>;
  for (const state of MASCOT_STATES) {
    const info = POSE[state];
    poses[state] = {
      ...info,
      frames: framesOf(drawings[state]),
      bubble: info.mark === '?' || info.mark === '!' || info.mark === '✓' ? bubbleOf(info.mark, BUBBLE_MOTION[state]!) : null,
      particles: particlesOf(state),
    };
  }
  return { poses, rest: { ...REST, frames: framesOf(rest), bubble: null, particles: [] } };
}

const CLAWD_MASCOT = mascotOf(CLAWD, CLAWD_REST);
const ANTIGRAVITY_MASCOT = mascotOf(ANTIGRAVITY, ARCH_REST);
const COPILOT_MASCOT = mascotOf(COPILOT, COPILOT_REST);

/** The mascots by agent id; an id the panel does not know shows Clawd. */
export const MASCOTS: Readonly<Record<string, Mascot>> = { claude: CLAWD_MASCOT, agy: ANTIGRAVITY_MASCOT, copilot: COPILOT_MASCOT };

/** The mascot of an agent, and the id it is cached under; an agent that is not known, or none, is Clawd. */
function mascotFor(agent: string | null | undefined): { id: string; mascot: Mascot } {
  return agent != null && Object.hasOwn(MASCOTS, agent) ? { id: agent, mascot: MASCOTS[agent]! } : { id: 'claude', mascot: CLAWD_MASCOT };
}

/**
 * Where along the arch, from 0 at its left foot over 0.5 at its top to 1 at its right foot, each of its colours sits:
 * the mean, over the cells of that colour on the arch's own map, of the angle of the cell around the arch's base centre.
 * Worked out once, as the palettes' gradients are laid along it.
 */
const ARCH_POSITION: ReadonlyMap<string, number> = (() => {
  const sums = new Map<string, { sum: number; n: number }>();
  ARCH_MAP.d.forEach((row, j) =>
    row.forEach((colour, i) => {
      if (!colour) return;
      const u = 1 - Math.atan2(10 - (j + 0.5), i + 0.5 - 6) / Math.PI;
      const acc = sums.get(colour) ?? { sum: 0, n: 0 };
      sums.set(colour, { sum: acc.sum + u, n: acc.n + 1 });
    }),
  );
  return new Map([...sums].map(([colour, { sum, n }]) => [colour, sum / n]));
})();

/** The colours of one palette for one agent: what each literal colour of the drawing turns into, and what it leaves alone. */
function recolourer(agent: string, palette: number): (fill: string) => string {
  const colours = MASCOT_PALETTES[palette - 1]!;
  if (agent === 'agy') {
    const { stops, eye } = colours.agy;
    const arch = new Map([...ARCH_POSITION].map(([colour, u]) => [colour, gradientAt(stops, u)]));
    return (fill) => (fill === EYE ? eye : (arch.get(fill) ?? fill));
  }
  // Copilot's head takes the palette's body colour, as Clawd does; its goggles and visor stay.
  if (agent === 'copilot') return (fill) => (fill === COPILOT_PURPLE ? colours.claude.body : fill === EYE ? colours.claude.eye : fill);
  return (fill) => (fill === ORANGE ? colours.claude.body : fill === EYE ? colours.claude.eye : fill);
}

/** Frames with their body and eyes repainted; the shapes stay where they are, and two that end up one colour stay two. */
function recolourFrames(frames: readonly MascotFrame[], recolour: (fill: string) => string): MascotFrame[] {
  const paint = (shapes: readonly Shape[]): Shape[] => shapes.map((r) => ({ ...r, fill: recolour(r.fill) }));
  return frames.map((f) => ({ body: paint(f.body), eyes: paint(f.eyes) }));
}

/** The recoloured poses already built, by agent, state (or `rest`) and palette. */
const RECOLOURED = new Map<string, MascotPose | MascotRestPose>();

/**
 * The pose of an agent's mascot in a state, in the colours of a palette (1 to 20, the original colours by default). A
 * palette that is none gives the original. A recoloured pose is built the first time it is asked for and kept, so the
 * same arguments give the same object. An agent that is not known, or none, gives Clawd's.
 */
export function mascotPose(agent: string | null | undefined, state: MascotState, palette = 1): MascotPose {
  const { id, mascot } = mascotFor(agent);
  const pose = mascot.poses[state];
  if (palette === 1 || !isPalette(palette)) return pose;
  const key = `${id}:${state}:${palette}`;
  let recoloured = RECOLOURED.get(key) as MascotPose | undefined;
  if (!recoloured) {
    recoloured = { ...pose, frames: recolourFrames(pose.frames, recolourer(id, palette)) };
    RECOLOURED.set(key, recoloured);
  }
  return recoloured;
}

/** The pose of an agent's mascot standing awake, with no state, in the colours of a palette; an agent that is not known, or none, gives Clawd's. */
export function mascotRestPose(agent: string | null | undefined, palette = 1): MascotRestPose {
  const { id, mascot } = mascotFor(agent);
  if (palette === 1 || !isPalette(palette)) return mascot.rest;
  const key = `${id}:rest:${palette}`;
  let recoloured = RECOLOURED.get(key);
  if (!recoloured) {
    recoloured = { ...mascot.rest, frames: recolourFrames(mascot.rest.frames, recolourer(id, palette)) };
    RECOLOURED.set(key, recoloured);
  }
  return recoloured;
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
  return `${mascotAgentName(agent)}: ${MASCOT_STATE_LABEL[state]}`;
}

/** The accessible name of an agent's mascot at rest, which has no state to say: the agent's name alone. */
export const mascotRestLabel = mascotAgentName;

function mascotAgentName(agent: string | null | undefined): string {
  return (agent != null ? agentById(agent) : null)?.name ?? defaultAgent.name;
}

/**
 * The agent whose mascot a pane's state is drawn as: the one the kit marks it with, else the one
 * running in it, else Claude Code, since a kit that predates the mark only ran Claude Code's hooks.
 */
export function stateAgent(pane: Pick<PaneInfo, 'agent' | 'agentMark'>): AgentId {
  return pane.agentMark ?? pane.agent ?? 'claude';
}
