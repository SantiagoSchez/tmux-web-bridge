import type { BoardColumn } from './types.js';
import { MASCOT_PALETTES, isPalette } from './mascot-palettes.js';
import { COPILOT_PURPLE } from './mascots.js';

/** How many mascots jump at once when the device has not said. */
export const MASCOT_JUMPS_DEFAULT = 6;

/** The most mascots a device can ask to jump at once. */
export const MASCOT_JUMPS_MAX = 50;

/** The side of a pixel of the trail, the size of the mascot's own on the board. */
export const TRAIL_PX = 2.6;

/** How long a point of the trail lives after the mascot passes it. */
export const TRAIL_FADE_MS = 420;

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ColumnChange {
  id: string;
  from: BoardColumn;
  to: BoardColumn;
}

/** How a card goes to its new column: its mascot leaps there, or it fades out of one and into the other. */
export type Movement = 'jump' | 'fade';

/** A point of the trail: a cell of the grid and when the mascot passes it, from 0 to 1 of the arc. */
export interface TrailPoint extends Point {
  u: number;
}

const within = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);

/** The nearest point of `box` to `p`. */
export const clampInto = (p: Point, box: Box): Point => ({ x: within(p.x, box.left, box.right), y: within(p.y, box.top, box.bottom) });

/**
 * The parabola of a jump between two places, both brought inside `board`: where the mascot is at
 * each `u` from 0 to 1, and how long it takes. It peaks above the higher end by more the farther it
 * goes, or at the board's top.
 */
export function jumpArc(from: Point, to: Point, board: Box): { at: (u: number) => Point; duration: number } {
  const a = clampInto(from, board);
  const b = clampInto(to, board);
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  const apex = Math.max(board.top, Math.min(a.y, b.y) - Math.min(130, 46 + distance * 0.14));
  const up = a.y - apex;
  const down = b.y - apex;
  // The share of the time spent going up, as under one gravity both ways.
  const peak = up + down ? Math.sqrt(up) / (Math.sqrt(up) + Math.sqrt(down)) : 0;
  const height = (u: number) => {
    if (u < peak) return apex + up * ((peak - u) / peak) ** 2;
    return peak < 1 ? apex + down * ((u - peak) / (1 - peak)) ** 2 : b.y;
  };
  return { at: (u) => ({ x: a.x + (b.x - a.x) * u, y: height(u) }), duration: Math.min(720, 440 + distance * 0.25) };
}

/**
 * The points of the trail along an arc, snapped to the grid of the mascot's pixels and each next to
 * the one before: squares drawn anywhere else leave hairlines between them.
 */
export function trailPoints(at: (u: number) => Point): TrailPoint[] {
  const points: TrailPoint[] = [];
  let column = 0;
  let row = 0;
  const samples = 600;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const p = at(u);
    const x = Math.round(p.x / TRAIL_PX);
    const y = Math.round(p.y / TRAIL_PX);
    const steps = points.length ? Math.max(Math.abs(x - column), Math.abs(y - row)) : 1;
    for (let step = 1; step <= steps; step++) {
      const left = steps - step;
      points.push({ x: (x - Math.round(((x - column) * left) / steps)) * TRAIL_PX, y: (y - Math.round(((y - row) * left) / steps)) * TRAIL_PX, u });
    }
    column = x;
    row = y;
  }
  return points;
}

/** How many pixels tall the trail is where it has `life` left, from 1 just passed to 0 gone. */
export const trailRows = (life: number): number => Math.max(1, Math.round(life * 7));

/** Whether a pixel of the trail is still there: past 55 % of its life, more of them have dropped, scattered. */
export const trailShows = (point: number, row: number, life: number): boolean => life >= 0.55 || (point * 7 + row * 13) % 10 <= life * 18;

/** The colours of a jump's trail, side by side: those of the agent's mascot in the space's palette. */
export function trailInk(agent: string | undefined, palette: number): readonly string[] {
  const n = isPalette(palette) ? palette : 1;
  const colours = MASCOT_PALETTES[n - 1]!;
  if (agent === 'agy') return colours.agy.stops;
  // Palette 1 leaves each mascot its own colours, and Copilot's head is not Clawd's orange.
  return [agent === 'copilot' && n === 1 ? COPILOT_PURPLE : colours.claude.body];
}

/** The tasks on the board before and after that are in another column now: neither new ones nor gone ones. */
export function columnChanges(before: ReadonlyMap<string, BoardColumn>, after: ReadonlyMap<string, BoardColumn>): ColumnChange[] {
  return [...after].flatMap(([id, to]) => {
    const from = before.get(id);
    return from && from !== to ? [{ id, from, to }] : [];
  });
}

/**
 * How each card that changed column moves. One with neither column in view moves nothing: only the
 * counts change. The rest jump up to `limit` mascots in the air at once, `flying` of them already
 * there; beyond it, or with `still`, they fade.
 */
export function planMoves(changes: readonly ColumnChange[], { still, limit, flying, inView }: { still: boolean; limit: number; flying: number; inView: (column: BoardColumn) => boolean }): Map<string, Movement> {
  let free = still ? 0 : limit - flying;
  return new Map(changes.filter((c) => inView(c.from) || inView(c.to)).map((c) => [c.id, free-- > 0 ? 'jump' : 'fade']));
}

const isMascotJumps = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MASCOT_JUMPS_MAX;

/** The number of jumps at once as a device keeps it: anything that is not one counts as the default. */
export const storedMascotJumps = (v: unknown): number => (isMascotJumps(v) ? v : MASCOT_JUMPS_DEFAULT);

/** The number of jumps at once the owner writes, or null when it is not one. */
export function parseMascotJumps(typed: string): number | null {
  const written = typed.trim();
  return /^\d+$/.test(written) && isMascotJumps(Number(written)) ? Number(written) : null;
}
