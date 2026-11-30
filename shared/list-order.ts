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
