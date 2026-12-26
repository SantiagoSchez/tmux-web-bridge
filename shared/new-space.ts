// The folder list of «Nuevo espacio» and «Nueva ventana» over the machines of the dialog: its
// groups and rows, what Enter opens and whose agent the selector proposes.

import { homePath } from './folders.js';
import type { ProjectList } from './types.js';

/** What a machine of the dialog answered. */
export interface MachineFolderList {
  host: string;
  list: ProjectList;
}

/** A folder of one machine: an added one, or one inside an added folder with subfolders. */
export interface FolderPlace {
  host: string;
  /** Its name as that machine has it. */
  name: string;
  /** What that machine takes to open it: the added folder and, inside one with subfolders, `sub`. */
  folder: string;
  sub?: string;
  /** Where it is, under ~ when it is in that machine's home folder. */
  path: string;
  missing: boolean;
}

/** A row of the list: the folders of one name, at most one of each machine, in the dialog's order. */
export interface FolderItem {
  key: string;
  name: string;
  places: FolderPlace[];
  /** In «Sueltas», its path when every machine of `shownPlaces` keeps it there, and that it is gone from all of them. */
  hint?: string;
}

/**
 * A small heading with rows under it: the added folders with subfolders of one name, or «Sueltas»,
 * the added folders without subfolders.
 */
export interface FolderGroup {
  key: string;
  name: string;
  /** The added folder of each machine that has it, in the dialog's order; none for «Sueltas». */
  places: FolderPlace[];
  children: FolderItem[];
}

/** Where a row or a heading can be opened: the machines whose disk still has it. */
export function openablePlaces(of: { places: readonly FolderPlace[] }): FolderPlace[] {
  return of.places.filter((p) => !p.missing);
}

/**
 * The places a row or a heading speaks of, by machine and path: those whose disk has the folder,
 * where picking it opens it, or all of them when none has it.
 */
export function shownPlaces(of: { places: readonly FolderPlace[] }): FolderPlace[] {
  const there = openablePlaces(of);
  return there.length ? there : [...of.places];
}

/** Folders are one whatever the case of their name. */
const nameKey = (name: string) => name.toLowerCase();

/** The first of `list` named `name` that none of the machines of `places` is in yet. */
function freeFor<T extends { name: string; places: FolderPlace[] }>(list: readonly T[], name: string, places: readonly FolderPlace[]): T | undefined {
  return list.find((e) => nameKey(e.name) === nameKey(name) && !e.places.some((p) => places.some((other) => other.host === p.host)));
}

/**
 * The groups the list shows with `query` typed, `machines` in the dialog's order. Folders of one
 * name on several machines are one heading or one row, wherever each machine keeps them; two of
 * one machine stay apart.
 */
export function folderGroups(machines: readonly MachineFolderList[], query: string): FolderGroup[] {
  const headings: FolderGroup[] = [];
  const loose: FolderItem[] = [];
  /** The headings each row's folders are in on their machines: it is found by those names too. */
  const under = new Map<FolderItem, string[]>();
  const newRow = (place: FolderPlace, heading?: string): FolderItem => {
    const row = { key: `${place.host}\t${place.folder}\t${place.sub ?? ''}`, name: place.name, places: [place] };
    under.set(row, heading === undefined ? [] : [heading]);
    return row;
  };
  for (const { host, list } of machines) {
    const placeOf = (name: string, folder: string, missing: boolean, sub?: string): FolderPlace => ({
      host,
      name,
      folder,
      ...(sub !== undefined && { sub }),
      path: homePath(sub === undefined ? folder : `${folder}/${sub}`, list.home),
      missing,
    });
    for (const f of list.folders) {
      const place = placeOf(f.name, f.path, f.missing);
      if (!f.subfolders) {
        loose.push(newRow(place));
        continue;
      }
      let heading = freeFor(headings, f.name, [place]);
      if (!heading) headings.push((heading = { key: `${host}\t${f.path}\t*`, name: f.name, places: [], children: [] }));
      heading.places.push(place);
      for (const c of f.children) {
        const inside = placeOf(c, f.path, false, c);
        const row = freeFor(heading.children, c, [inside]);
        if (row) {
          row.places.push(inside);
          under.get(row)!.push(f.name);
        } else heading.children.push(newRow(inside, f.name));
      }
    }
  }

  // A folder kept in another place on another machine joins the first row of its name, as the list shows them.
  const rows: FolderItem[] = [];
  const order = machines.map((m) => m.host);
  const join = (items: FolderItem[]) =>
    items.filter((row) => {
      const into = freeFor(rows, row.name, row.places);
      if (!into) {
        rows.push(row);
        return true;
      }
      into.places = [...into.places, ...row.places].sort((a, b) => order.indexOf(a.host) - order.indexOf(b.host));
      under.get(into)!.push(...under.get(row)!);
      return false;
    });
  const joined = headings.map((h) => {
    // One machine's folders come sorted; those of several, gathered, are sorted again.
    const children = h.places.length > 1 ? [...h.children].sort((a, b) => a.name.localeCompare(b.name, 'es')) : h.children;
    return { heading: { ...h, children: join(children) }, empty: !children.length };
  });
  // After the folders with subfolders: on their own they would read as one of the group above.
  const sueltas = join(loose);
  for (const row of sueltas) {
    const places = shownPlaces(row);
    const samePath = places.every((p) => p.path === places[0].path);
    const hint = [samePath && places[0].path, !openablePlaces(row).length && 'no está'].filter(Boolean).join(' · ');
    if (hint) row.hint = hint;
  }

  const q = query.trim().toLowerCase();
  const hit = (name: string) => nameKey(name).includes(q);
  const matching = (items: FolderItem[]) => items.filter((row) => hit(row.name) || under.get(row)!.some(hit));
  // A heading whose folders all show under others is left out; one with none says so, without a search.
  const out = joined.flatMap(({ heading, empty }) => {
    const children = matching(heading.children);
    return children.length || (empty && !q) ? [{ ...heading, children }] : [];
  });
  const children = matching(sueltas);
  if (children.length) out.push({ key: '\tsueltas', name: 'Sueltas', places: [], children });
  return out;
}

/**
 * What Enter picks: the row named as typed, or the only one left; a row of several machines asks
 * in which, as when tapped. Several rows named so give the first when one machine has them all,
 * else none. While a machine has not answered (`waiting`) it may hold that name too, so a row that
 * would be picked gives 'waiting' instead, for the dialog to say why it did not.
 */
export function enterTarget(groups: readonly FolderGroup[], query: string, waiting = false): FolderItem | 'waiting' | undefined {
  const q = query.trim();
  if (!q) return undefined;
  const usable = groups.flatMap((g) => g.children.filter((i) => openablePlaces(i).length));
  const exact = usable.filter((i) => openablePlaces(i).some((p) => p.name === q));
  const oneMachine = () => new Set(exact.flatMap((i) => openablePlaces(i).map((p) => p.host))).size === 1;
  const found = exact.length ? (exact.length === 1 || oneMachine() ? exact[0] : undefined) : usable.length === 1 ? usable[0] : undefined;
  return found && waiting ? 'waiting' : found;
}

/**
 * The machine whose proposal the agent selector shows, of the dialog's `machines`: that of the
 * open window, else the first; only one whose command starts an agent, or none.
 */
export function referenceMachine(machines: readonly string[], open: string | null, startsAgent: (host: string) => boolean): string | undefined {
  const starting = machines.filter(startsAgent);
  return starting.find((id) => id === open) ?? starting[0];
}
