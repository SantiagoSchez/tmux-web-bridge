// Moving one item of an ordered list of ids, as the panel's list does when a machine,
// a space or a window is dragged or moved from its menu.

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
