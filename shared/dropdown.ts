// The panel's drop-down: the text and the groups of its options, where the list of a mouse opens,
// how the keys move through it, and its search.
import { fold } from './text.js';

/** An option of a drop-down. Options of one group come one after another. */
export interface SelectOption {
  value: string;
  label: string;
  /** What tells it apart besides its name (a folder's machine, a machine's count): shown apart where there is room. */
  detail?: string;
  /** Its detail is a warning: a machine with no room left. */
  warn?: boolean;
  disabled?: boolean;
  group?: string;
}

/** An option as one text, for whatever holds no more: «shop · mac». */
export function optionText({ label, detail }: Pick<SelectOption, 'label' | 'detail'>): string {
  return detail ? `${label} · ${detail}` : label;
}

/** The options of one group that come together, each run with where it starts in the list. */
export function optionRuns<T extends SelectOption>(options: readonly T[]): { group?: string; from: number; options: T[] }[] {
  const runs: { group?: string; from: number; options: T[] }[] = [];
  options.forEach((o, i) => {
    const last = runs[runs.length - 1];
    if (last && last.group === o.group) last.options.push(o);
    else runs.push({ group: o.group, from: i, options: [o] });
  });
  return runs;
}

/** The margin between the list and the screen's edges. */
const MARGIN = 8;
/** The gap between the drop-down and its list. */
const GAP = 4;
/** The option count from which the list shows its search field. */
const SEARCH_FROM = 11;

/** Whether a list of this many options shows its search field. */
export function showsSearch(count: number): boolean {
  return count >= SEARCH_FROM;
}

/**
 * Where the list goes: below the drop-down when it fits there or there is more room below
 * than above, else above; at least as wide as the drop-down, inside the screen with a margin
 * on every side, and no taller than the room on its side (`maxHeight`), where it scrolls.
 * `side` keeps the side it opened on, so a list the search shrinks does not jump across.
 */
export function dropdownPlacement(
  anchor: { left: number; top: number; right: number; bottom: number },
  list: { width: number; height: number },
  viewport: { width: number; height: number },
  side?: 'above' | 'below',
): { left: number; top: number; width: number; maxHeight: number; above: boolean } {
  const width = Math.min(Math.max(anchor.right - anchor.left, list.width), viewport.width - 2 * MARGIN);
  const left = Math.max(MARGIN, Math.min(anchor.left, viewport.width - MARGIN - width));
  const roomBelow = viewport.height - MARGIN - (anchor.bottom + GAP);
  const roomAbove = anchor.top - GAP - MARGIN;
  const below = side ? side === 'below' : list.height <= roomBelow || roomBelow >= roomAbove;
  if (below) {
    return { left, top: anchor.bottom + GAP, width, maxHeight: Math.max(0, roomBelow), above: false };
  }
  const height = Math.min(list.height, roomAbove);
  return { left, top: anchor.top - GAP - height, width, maxHeight: roomAbove, above: true };
}

/** The next option that can be chosen from `from` in the direction of `dir`; `from` when there is none. */
export function stepOption(options: readonly SelectOption[], from: number, dir: 1 | -1): number {
  for (let i = from + dir; i >= 0 && i < options.length; i += dir) if (!options[i].disabled) return i;
  return from;
}

/** The first or the last option that can be chosen, or -1 when none can. */
export function edgeOption(options: readonly SelectOption[], edge: 'first' | 'last'): number {
  const i = edge === 'first' ? stepOption(options, -1, 1) : stepOption(options, options.length, -1);
  return i === -1 || i === options.length ? -1 : i;
}

/**
 * The next option after `from` that can be chosen and starts with `letter`, going round to
 * the start, accents and case ignored; `from` when none does.
 */
export function typeAhead(options: readonly SelectOption[], from: number, letter: string): number {
  const key = fold(letter);
  for (let k = 1; k <= options.length; k++) {
    const i = (((from + k) % options.length) + options.length) % options.length;
    if (!options[i].disabled && fold(options[i].label).startsWith(key)) return i;
  }
  return from;
}

/** The options whose text (label and detail) holds the query, accents and case ignored, in their order: a group with no match goes. */
export function filterOptions<T extends SelectOption>(options: readonly T[], query: string): T[] {
  const q = fold(query.trim());
  return q ? options.filter((o) => fold(optionText(o)).includes(q)) : [...options];
}

/** The option whose value is the drop-down's, or none: no other option stands in for a value they lack. */
export function chosenOption<T extends SelectOption>(options: readonly T[], value: string): T | undefined {
  return options.find((o) => o.value === value);
}
