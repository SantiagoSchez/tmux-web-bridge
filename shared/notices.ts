// Which notifications of a device are resolved, against the hub's list of open notices. The hub
// gives every notice that closes, and every list, a time from one clock that only grows, so a
// notice's time identifies it.

/**
 * The shown notices to close: those carrying a time older than the list's that is not in it. One
 * newer than the list may not be in it yet, and one without a time never closes on its own.
 */
export function resolvedNotices<T extends { at?: number }>(shown: readonly T[], open: readonly number[], at: number): T[] {
  const waiting = new Set(open);
  return shown.filter((n) => n.at !== undefined && n.at < at && !waiting.has(n.at));
}
