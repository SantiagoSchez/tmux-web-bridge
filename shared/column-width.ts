// The width of the side columns on a wide screen: the list on the left and the scratchpads
// on the right, changed by dragging their inner edge or with the arrow keys.

/** The narrowest and the widest a side column can be while unfolded. */
export const COLUMN_MIN = 240;
export const COLUMN_MAX = 600;
/** The narrowest the window in the middle gets because of the side columns. */
export const MIDDLE_MIN = 240;
/** A drag that would leave the column narrower than this folds it into its strip: half the minimum. */
export const FOLD_BELOW = COLUMN_MIN / 2;

/** How much an arrow key widens or narrows a column. */
export const KEY_STEP = 16;

/** The list, on the left, or the scratchpads, on the right. */
export type Column = 'list' | 'pads';

/** A column's width on a device that never changed it. */
export const COLUMN_DEFAULT: Record<Column, number> = { list: 340, pads: 320 };

/** Where the width a drag asks for leaves the column: folded into its strip, or unfolded at a width. */
export type DragResult = { folded: true } | { folded: false; width: number };

/** The most a side column may take on a layout `layout` px wide whose other column is `other` px wide. */
export function columnLimit(layout: number, other: number): number {
  return layout - other - MIDDLE_MIN;
}

/** `width` within the column's limits and the middle's `limit`, never under the minimum. */
function clampWidth(width: number, limit: number): number {
  return Math.min(Math.max(width, COLUMN_MIN), Math.max(Math.min(COLUMN_MAX, limit), COLUMN_MIN));
}

/**
 * The column after a drag that asks for `raw` pixels, when the window in the middle
 * allows it at most `limit` (see `columnLimit`). The same drag that folds a column
 * unfolds it from its strip once the pointer goes past the threshold.
 */
export function dragWidth(raw: number, limit: number): DragResult {
  if (raw < FOLD_BELOW) return { folded: true };
  return { folded: false, width: clampWidth(raw, limit) };
}

/**
 * The column's width after the arrow key `key` on its edge: the arrow pointing away from
 * the middle widens it (right for the list, left for the scratchpads). Never folds the
 * column. Null for any other key.
 */
export function keyWidth(width: number, key: string, column: Column, limit: number): number | null {
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null;
  const widens = (key === 'ArrowRight') === (column === 'list');
  return clampWidth(width + (widens ? KEY_STEP : -KEY_STEP), limit);
}

/**
 * A width read back from the device's preferences: kept when it is a number within the
 * column's limits, else the column's default, so an old or broken value cannot break the layout.
 */
export function storedWidth(value: unknown, column: Column): number {
  return typeof value === 'number' && value >= COLUMN_MIN && value <= COLUMN_MAX ? value : COLUMN_DEFAULT[column];
}
