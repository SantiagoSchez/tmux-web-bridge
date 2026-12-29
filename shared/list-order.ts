// Moving one item of an ordered list of ids, as the panel's list does when a machine,
// a space or a window is dragged or moved from its menu, and the geometry of that drag.

/**
 * The ids with `id` moved so it lands before the one now at `index` (the list's length,
 * or more, means last). Null when it would not move: an unknown id, or a drop in its own
 * place or right after it, so the caller sends nothing.
 */
export function moveItem(ids: readonly string[], id: string, index: number): string[] | null {
  const from = ids.indexOf(id);
  const to = Math.min(Math.max(index, 0), ids.length);
  if (from < 0 || to === from || to === from + 1) return null;
  const list = ids.filter((x) => x !== id);
  list.splice(to > from ? to - 1 : to, 0, id);
  return list;
}

/**
 * Where a row dragged to the gap `gap` of those shown goes in the whole order, when a list shows
 * some of its rows and not others: the place (moveItem) right before the shown row now at `gap`, or
 * last with none. `shown` are the ids of the rows shown, in the order of `ids`. Null when the row
 * stays where it shows (its own gap or the next one) or is not shown, so nothing moves.
 */
export function shownPlace(ids: readonly string[], shown: readonly string[], id: string, gap: number): number | null {
  const from = shown.indexOf(id);
  const to = Math.min(Math.max(gap, 0), shown.length);
  if (from < 0 || to === from || to === from + 1) return null;
  return to === shown.length ? ids.length : ids.indexOf(shown[to]);
}

/** The places of the whole order that «Subir», «Bajar» and «Poner arriba del todo» move a row to; null where one is disabled. */
export interface MenuPlaces {
  up: number | null;
  down: number | null;
  top: number | null;
}

/** The menu's moves of a shown row (see shownPlace): past the shown row above or below it, or first in the whole order. */
export function menuPlaces(ids: readonly string[], shown: readonly string[], id: string): MenuPlaces {
  const at = shown.indexOf(id);
  return { up: shownPlace(ids, shown, id, at - 1), down: shownPlace(ids, shown, id, at + 2), top: at > 0 ? 0 : null };
}

/**
 * The order of a machine's spaces, as the list and the kit's status bar show them: space
 * number (the order chosen in the panel), then session id; spaces without a number last.
 */
export function bySpaceOrder(a: { id: string; num?: number | null }, b: { id: string; num?: number | null }): number {
  return (a.num ?? 1e9) - (b.num ?? 1e9) || Number(a.id.slice(1)) - Number(b.id.slice(1));
}

/**
 * The windows in the order of `order`, the k-th on the k-th smallest of the indices they
 * have, so the space keeps its indices: what the hub's swaps leave in tmux. An id that is
 * not among `windows` is skipped.
 */
export function reindexed<T extends { id: string; index: number }>(windows: readonly T[], order: readonly string[]): T[] {
  const byId = new Map(windows.map((w) => [w.id, w]));
  const picked = order.flatMap((id) => byId.get(id) ?? []);
  const indices = picked.map((w) => w.index).sort((a, b) => a - b);
  return picked.map((w, k) => ({ ...w, index: indices[k] }));
}

/** The top and bottom of a list or of one of its rows, on the screen. */
export interface Extent {
  top: number;
  bottom: number;
}

/**
 * The index where a row dragged to `y` would land among `rows`, in their order: before the
 * first whose middle is below it (their count: last). Null when it would land nowhere: out of
 * `box`, the visible part of the list, or above the first row or below the last.
 */
export function dropIndex(y: number, box: Extent, rows: readonly Extent[]): number | null {
  if (!rows.length || y < box.top || y > box.bottom) return null;
  if (y < rows[0].top || y > rows[rows.length - 1].bottom) return null;
  const at = rows.findIndex((r) => y < (r.top + r.bottom) / 2);
  return at < 0 ? rows.length : at;
}

/** Near the list's top or bottom edge (px, at most a third of its height), a drag scrolls it by SCROLL_STEP px a frame. */
const EDGE = 48;
const SCROLL_STEP = 8;
/** How far (px) the pointer goes towards an edge before it scrolls: more than the wobble of a finger. */
const EDGE_SLOP = 8;

/**
 * How many px a drag with the pointer at `y`, near an edge of `box` or beyond it, scrolls the list
 * in one frame: negative upwards. An edge scrolls only once the pointer has moved towards it from
 * `from`, where the row was pressed: a row lifted inside an edge and held still moves nothing.
 */
export function edgeStep(y: number, box: Extent, from: number): number {
  const edge = Math.min(EDGE, (box.bottom - box.top) / 3);
  if (y < box.top + edge && y < from - EDGE_SLOP) return -SCROLL_STEP;
  return y > box.bottom - edge && y > from + EDGE_SLOP ? SCROLL_STEP : 0;
}
