// The rules of the panel's search («Buscar»): what each tab lists for what the owner typed, and in
// which order. Every word typed has to be in an entry, in any order, ignoring case and accents.
// «Ventanas» keeps its own rule (Palette.tsx).

import { fold } from './text.js';

/** A path ready to match: folded whole, and its name. */
interface Path {
  path: string;
  all: string;
  name: string;
}

const prepared = new WeakMap<readonly string[], Path[]>();
const wordsOf = (query: string) => fold(query).split(/\s+/).filter(Boolean);
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The list's paths folded and in the order of a tie, once per list and not per key typed. */
function prepare(files: readonly string[]): Path[] {
  let list = prepared.get(files);
  if (!list) {
    list = files.map((path) => {
      const all = fold(path);
      return { path, all, name: all.slice(all.lastIndexOf('/') + 1) };
    });
    list.sort((a, b) => a.path.length - b.path.length || compare(a.all, b.all));
    prepared.set(files, list);
  }
  return list;
}

/**
 * «Ficheros»: the first `max` of the paths that hold every word typed: those whose name starts
 * with the text, then those whose name has every word, then the rest; within each, the shorter
 * path first, then in alphabetical order. With nothing typed, the first ones as they come.
 * The paths are folded once per list: give a new array when its files change.
 */
export function rankFiles(files: readonly string[], query: string, max: number): string[] {
  const words = wordsOf(query);
  if (!words.length) return files.slice(0, max);
  const text = words.join(' ');
  const tiers: string[][] = [[], [], []];
  for (const f of prepare(files))
    if (words.every((w) => f.all.includes(w))) tiers[f.name.startsWith(text) ? 0 : words.every((w) => f.name.includes(w)) ? 1 : 2].push(f.path);
  return tiers.flat().slice(0, max);
}

/**
 * «Acciones»: the actions whose label and hint hold every word typed, in the order of the list
 * (all of them with nothing typed).
 */
export function rankActions<T extends { label: string; hint?: string }>(list: readonly T[], query: string): T[] {
  const words = wordsOf(query);
  return list.filter((a) => {
    const all = fold(`${a.label} ${a.hint ?? ''}`);
    return words.every((w) => all.includes(w));
  });
}

/**
 * The branches «Toda la rama» can be compared with, in the order they are offered: the one the
 * current branch started from (`defaultBase`, a branch of origin or a local one), whose value
 * is '' since the hub takes it when none is asked, then the other branches of origin.
 */
export function branchChoices(defaultBase: string | undefined, branches: readonly string[]): { value: string; label: string }[] {
  const others = branches.filter((b) => `origin/${b}` !== defaultBase).map((b) => ({ value: b, label: `origin/${b}` }));
  return defaultBase ? [{ value: '', label: defaultBase }, ...others] : others;
}
