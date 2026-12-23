// Scrolling sideways what a program shows in the panel's terminal (a wide table, a code block),
// from a finger, a trackpad or a wheel.

/** The direction of a finger drag: `x` sideways, `y` up and down. */
export type DragAxis = 'x' | 'y';

/** How far a finger moves before its drag has a direction. */
const DRAG_START_PX = 10;

/**
 * The direction of a drag that has moved this far from where it started, null while it is too
 * short to tell. Asked until it answers, and the answer holds until the finger lifts: a thumb
 * moves in an arc, and following both directions would shake a table during every vertical drag.
 */
export function dragAxis(dx: number, dy: number): DragAxis | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_START_PX) return null;
  return Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
}

/** Splits a sideways distance into whole columns (negative: to the left) and the pixels left over. */
export function takeColumns(px: number, width: number): { columns: number; rest: number } {
  const columns = Math.trunc(px / width) || 0; // never -0
  return { columns, rest: px - columns * width };
}

/**
 * One sideways wheel step per column at a cell of the screen (0-based), as SGR mouse reports:
 * button 67, to the right, for a positive count, and 66, to the left, for a negative one.
 * xterm.js sends none itself: it drops a wheel event with no `deltaY`, and one with Shift.
 */
export function sideReports(columns: number, col: number, row: number): string {
  return `\x1b[<${columns > 0 ? 67 : 66};${col + 1};${row + 1}M`.repeat(Math.abs(columns));
}

/** What a `WheelEvent` says about where it scrolls. */
export interface WheelMove {
  deltaX: number;
  deltaY: number;
  shiftKey: boolean;
  /** The unit of the deltas: 0 pixels, 1 lines, 2 pages. */
  deltaMode: number;
}

/**
 * The sideways distance of a wheel event in pixels (positive: to the right), 0 when it moves as
 * much or more up and down. With Shift the vertical distance is the sideways one, unless the
 * browser already turned it into `deltaX` (Chrome does, Firefox does not).
 * @param line the height of a row, for a wheel that counts lines.
 * @param page the width of the terminal, for one that counts pages.
 */
export function sideDelta(e: WheelMove, line: number, page: number): number {
  const vertical = Math.abs(e.deltaX) <= Math.abs(e.deltaY);
  if (vertical && !e.shiftKey) return 0;
  const delta = vertical ? e.deltaY : e.deltaX;
  return delta * (e.deltaMode === 1 ? line : e.deltaMode === 2 ? page : 1);
}

/**
 * The sideways pixels a wheel has yet to scroll once an event moves `delta`: what the earlier
 * events left over (less than a column) counts only for more of the same gesture, so a reversal
 * or an event that moves nothing sideways drops it.
 */
export function carriedPx(rest: number, delta: number): number {
  if (delta === 0) return 0;
  return rest * delta < 0 ? delta : rest + delta;
}
