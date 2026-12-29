// What the explorer of the «Agentes» board needs beyond the hub's data: the key of a Trello
// board or a GitHub repository, which ones the owner hid (a hub setting every device shares),
// where a tile's name may break, and a repository's issues arranged in a column per label.

import { isRepoName } from './github.js';

/** The most hidden places the hub keeps. */
export const HIDDEN_MAX = 500;

/** A Trello board's id: 24 hexadecimal digits. */
const BOARD_ID = /^[0-9a-f]{24}$/;

/** A board's or a repository's key: «trello:<board id>» or «github:<owner>/<name>». */
export const placeKey = (kind: 'trello' | 'github', id: string): string => `${kind}:${id}`;

const isPlaceKey = (key: unknown): key is string => {
  if (typeof key !== 'string') return false;
  if (key.startsWith('trello:')) return BOARD_ID.test(key.slice(7));
  if (key.startsWith('github:')) return isRepoName(key.slice(7));
  return false;
};

/**
 * The hidden places of a patch or of settings.json: the well-formed keys, once each, in
 * order, at most HIDDEN_MAX. A value that is not a list leaves `previous` as it was.
 */
export function sanitizeExplorerHidden(raw: unknown, previous: string[]): string[] {
  if (!Array.isArray(raw)) return previous;
  return [...new Set(raw.filter(isPlaceKey))].slice(0, HIDDEN_MAX);
}

/**
 * A board's or a repository's name in the parts a tile may break it into: after each «/»,
 * «-», «.» and «_», so «acme/tmux-web-bridge» never breaks inside a word. Joined again, the
 * parts are the name.
 */
export function nameBreaks(name: string): string[] {
  return name.match(/[^/._-]*(?:[/._-]|$)/g)?.filter(Boolean) ?? [];
}

/** Places split by whether their key is hidden, each part in the order given. */
export function splitHidden<T>(places: T[], keyOf: (p: T) => string, hidden: string[]): { shown: T[]; hidden: T[] } {
  const set = new Set(hidden);
  return { shown: places.filter((p) => !set.has(keyOf(p))), hidden: places.filter((p) => set.has(keyOf(p))) };
}

/** A column of a repository's issues: a label's name, or null for the issues without one. */
export interface LabelColumn<T> {
  label: string | null;
  items: T[];
}

/**
 * Issues in a column per label name, alphabetically without accents or case (names that
 * differ only in case are two columns, as GitHub keeps them), an issue in each column of its
 * labels, in the order given; then a column with label null for the issues without a named
 * label, only when there is one.
 */
export function labelColumns<T extends { labels: { name: string }[] }>(items: T[]): LabelColumn<T>[] {
  const byLabel = new Map<string, T[]>();
  const none: T[] = [];
  for (const item of items) {
    const names = [...new Set(item.labels.map((l) => l.name).filter(Boolean))];
    if (!names.length) none.push(item);
    for (const name of names) {
      const list = byLabel.get(name);
      if (list) list.push(item);
      else byLabel.set(name, [item]);
    }
  }
  const labels = [...byLabel.keys()].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }) || (a < b ? -1 : a > b ? 1 : 0));
  const columns: LabelColumn<T>[] = labels.map((label) => ({ label, items: byLabel.get(label)! }));
  if (none.length) columns.push({ label: null, items: none });
  return columns;
}
