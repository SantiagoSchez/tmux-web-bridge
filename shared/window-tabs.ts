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

/** Where a tab was opened from: another tab of its window, or a drawer of the phone (the right column, the window list). None: the terminal. */
export type TabFrom = { tab: string } | { drawer: 'pads' | 'list' };

/** A tab as the back button sees it: its id and where it was opened from. */
export interface LinkedTab {
  id: string;
  from?: TabFrom;
}

/**
 * Where the back button takes tab `id`: `to`, the tab it was opened from while that one is open,
 * its drawer, or null for the terminal; and `steps`, how many presses of back its chain holds:
 * itself, each open tab its `from` leads to, and a drawer at the end. 0 for a tab not in `tabs`.
 */
export function backTarget(tabs: readonly LinkedTab[], id: string): { to: TabFrom | null; steps: number } {
  const byId = new Map(tabs.map((t) => [t.id, t]));
  const own = byId.get(id);
  if (!own) return { to: null, steps: 0 };
  const next = (t: LinkedTab): TabFrom | null => (!t.from ? null : 'drawer' in t.from ? t.from : byId.has(t.from.tab) ? t.from : null);
  const to = next(own);
  let steps = 1;
  const seen = new Set([id]);
  for (let at = to; at; ) {
    steps++;
    if ('drawer' in at || seen.has(at.tab)) break;
    seen.add(at.tab);
    at = next(byId.get(at.tab)!);
  }
  return { to, steps };
}

/**
 * The `from` to keep for tab `id` when it is opened from `from`: that one, unless it is a tab
 * whose chain of `from` leads back to `id` (or is `id`), in which case `id` keeps the one it had,
 * so the links never make a loop.
 */
export function linkFrom(tabs: readonly LinkedTab[], id: string, from: TabFrom | undefined): TabFrom | undefined {
  const own = tabs.find((t) => t.id === id)?.from;
  if (!from || 'drawer' in from) return from;
  const byId = new Map(tabs.map((t) => [t.id, t]));
  for (let at: string | undefined = from.tab, hops = 0; at && hops <= tabs.length; hops++) {
    if (at === id) return own;
    const f: TabFrom | undefined = byId.get(at)?.from;
    at = f && 'tab' in f ? f.tab : undefined;
  }
  return from;
}

/** The tabs without where they were opened from: what a window keeps once the owner leaves it. */
export function dropFrom<T extends LinkedTab>(tabs: readonly T[]): T[] {
  return tabs.map(({ from: _from, ...t }) => t as T);
}

/**
 * A window's tabs without those `drop` selects, and the tab to show: `shown` while it stays; when
 * it is dropped, the nearest remaining tab to its left (in the original order), else the window's
 * own tab, `null`. Closing one tab by hand follows the same rule.
 */
export function withoutTabs<T extends LinkedTab>(tabs: readonly T[], shown: string | null, drop: (tab: T) => boolean): { tabs: T[]; shown: string | null } {
  const kept = tabs.filter((t) => !drop(t));
  const at = shown === null ? -1 : tabs.findIndex((t) => t.id === shown);
  if (at < 0 || !drop(tabs[at])) return { tabs: kept, shown };
  for (let i = at - 1; i >= 0; i--) if (!drop(tabs[i])) return { tabs: kept, shown: tabs[i].id };
  return { tabs: kept, shown: null };
}
