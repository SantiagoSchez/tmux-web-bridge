// Where a tooltip goes next to what it describes: beside it or under it, inside the screen.

/** The gap between a tip and what it describes, and between a tip and the screen's edges. */
const GAP = 8;

/** 'beside' suits a row of a list; 'below' a button of a bar, where a tip beside it would cover the next ones. */
export type TipPlace = 'beside' | 'below';

/**
 * A tip's top-left corner: right of the anchor, level with its top, on the left when the right
 * has no room; or, 'below', under the anchor and centred on it. Then moved inside the screen
 * with a margin on every side.
 */
export function tipPosition(
  anchor: { left: number; top: number; right: number; bottom: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  place: TipPlace = 'beside',
): { left: number; top: number } {
  const below = place === 'below';
  let left = below ? (anchor.left + anchor.right - size.width) / 2 : anchor.right + GAP;
  if (!below && left + size.width > viewport.width - GAP && anchor.left - GAP - size.width >= GAP) left = anchor.left - GAP - size.width;
  left = Math.max(GAP, Math.min(left, viewport.width - GAP - size.width));
  const top = Math.max(GAP, Math.min(below ? anchor.bottom + GAP : anchor.top, viewport.height - GAP - size.height));
  return { left, top };
}
