// The tabs of an open window (window-tabs), kept pure so server/src/window-tabs.test.ts runs them.

/**
 * The tab to show after `step` (1 the next, -1 the previous) from `shown` among a window's tabs
 * `ids`, round both ways through the window's own tab, which is `null`. A shown id no longer in
 * the list counts as the window's own tab.
 */
export function stepTab(ids: readonly string[], shown: string | null, step: 1 | -1): string | null {
  const ring: (string | null)[] = [null, ...ids];
  const at = Math.max(0, ring.indexOf(shown));
  return ring[(at + step + ring.length) % ring.length];
}
