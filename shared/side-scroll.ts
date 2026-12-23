// Scrolling sideways what a program shows in the panel's terminal (a wide table, a code block),
// from a finger, a trackpad or a wheel.

/** The direction of a finger drag or a wheel gesture: `x` sideways, `y` up and down. */
export type DragAxis = 'x' | 'y';

/** How far a finger moves before its drag has a direction. */
const DRAG_START_PX = 10;

/**
 * The direction of a drag (or a wheel gesture) that has moved this far from where it started, null
 * while it is too short to tell. Asked until it answers, and the answer holds until the finger
 * lifts: a thumb moves in an arc, and following both directions would shake a table during every
 * vertical drag.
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

/** What a `WheelEvent` says about where it scrolls, and when. */
export interface WheelMove {
  deltaX: number;
  deltaY: number;
  shiftKey: boolean;
  /** The unit of the deltas: 0 pixels, 1 lines, 2 pages. */
  deltaMode: number;
  /** In milliseconds. */
  timeStamp: number;
}

/** A pause this long between two wheel events ends the gesture. */
export const WHEEL_PAUSE_MS = 150;

/** What a wheel gesture has done so far: a wheel has no start and no end, only events. */
export interface WheelGesture {
  /** The sum of its events, in pixels. */
  x: number;
  y: number;
  /** The direction it took, null until it has moved enough to tell. */
  axis: DragAxis | null;
  /** Sideways pixels not yet scrolled: less than a column. */
  rest: number;
  shift: boolean;
  /** The `timeStamp` of its last event. */
  at: number;
}

/**
 * Adds a wheel event to the gesture in course, or starts another after a pause or a change of
 * Shift. A gesture takes its direction once, over the sum of its events (`dragAxis`), and keeps
 * it: judged alone, the events of 1 or 2 pixels of a slow trackpad gesture with some drift would
 * often read as up and down. With Shift it is always sideways and the direction only says which
 * delta holds the distance: `deltaY` in Firefox, `deltaX` in Chrome.
 * @param gesture what the previous call returned, null for none.
 * @param size in pixels: a column, a row (`line`) and the width of the terminal (`page`).
 * @returns `columns` to scroll sideways now (positive: to the right), and `sideways` when the
 * event is not for xterm.
 */
export function wheelStep(
  gesture: WheelGesture | null,
  e: WheelMove,
  size: { column: number; line: number; page: number },
): { gesture: WheelGesture; columns: number; sideways: boolean } {
  const unit = e.deltaMode === 1 ? size.line : e.deltaMode === 2 ? size.page : 1;
  const dx = e.deltaX * unit;
  const dy = e.deltaY * unit;
  const current = gesture && gesture.shift === e.shiftKey && e.timeStamp - gesture.at < WHEEL_PAUSE_MS ? gesture : null;
  const x = (current?.x ?? 0) + dx;
  const y = (current?.y ?? 0) + dy;
  const known = current?.axis ?? null;
  const axis = known ?? dragAxis(x, y);
  let rest = current?.rest ?? 0;
  let columns = 0;
  if (axis && (e.shiftKey || axis === 'x')) {
    // On choosing the direction, the whole distance so far counts.
    const moved = axis === 'x' ? (known ? dx : x) : known ? dy : y;
    ({ columns, rest } = takeColumns(rest + moved, size.column));
  }
  // While the direction is unknown, only an event that moves more sideways is held back, so a scroll up or down starts at once.
  const sideways = e.shiftKey || axis === 'x' || (!axis && Math.abs(dx) > Math.abs(dy));
  return { gesture: { x, y, axis, rest, shift: e.shiftKey, at: e.timeStamp }, columns, sideways };
}
