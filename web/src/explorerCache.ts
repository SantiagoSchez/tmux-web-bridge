// What the explorer of «Agentes» keeps on this device of what it read from Trello and GitHub,
// in localStorage under its own key (apart from the preferences: it is data read from
// elsewhere, larger, and rewritten on every reading). What a kept value is worth and what to
// drop is decided in shared/explorer-cache.ts; this module only reads and writes the key.

import { cachedEntry, explorerAccount, readExplorerCache, withEntry, type AccountAnswer, type ExplorerCacheData } from '../../shared/explorer-cache';

const KEY = 'tmux-web-bridge:explorer';

/** The two keys that are never dropped: the boards and the repositories. */
const LISTS = ['places:trello', 'places:github'];

/** What is kept, read once per page load and then kept in step with what is written. */
let data: ExplorerCacheData | null = null;

function kept(): ExplorerCacheData {
  if (data) return data;
  try {
    data = readExplorerCache(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    // Private mode, or a value that is not JSON: nothing kept.
    data = readExplorerCache(null);
  }
  return data;
}

function save(next: ExplorerCacheData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/** Whose kept values show for an origin, from what the hub said of its account (see explorerAccount). */
export function keptAccount(origin: 'trello' | 'github', answer: AccountAnswer): string | undefined {
  return explorerAccount(kept(), origin, answer);
}

/** The value kept under `key`, read with `account`, if it still has the shape `isValue` checks. */
export function keptValue<T>(key: string, account: string, isValue: (v: unknown) => v is T[]) {
  return cachedEntry(kept(), key, account, Date.now(), isValue);
}

/**
 * Keeps `value` under `key`, read now with `account`. When the browser refuses (its storage is
 * full), only the boards, the repositories and this place are kept, and it tries once more;
 * if that fails too, nothing is kept and the explorer reads everything as it did before.
 */
export function keep(key: string, account: string, value: unknown[]): void {
  const next = withEntry(kept(), key, account, value, Date.now());
  data = next;
  if (save(next)) return;
  const slim: ExplorerCacheData = { version: 1, entries: Object.fromEntries(Object.entries(next.entries).filter(([k]) => k === key || LISTS.includes(k))) };
  data = slim;
  save(slim);
}

/** Drops everything kept, on a logout: it holds titles and descriptions of private boards and repositories. */
export function forgetExplorer(): void {
  data = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Private mode: nothing was kept.
  }
}
