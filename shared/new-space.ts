// The folder list of «Nuevo espacio» and «Nueva ventana» over the machines of the dialog: its
// groups and rows, what Enter opens and whose agent the selector proposes.

import { homePath } from './folders.js';
import type { ProjectList } from './types.js';

/** What a machine of the dialog answered. */
export interface MachineFolderList {
  host: string;
  list: ProjectList;
}

/** A folder to open: an added one, or one inside an added folder with subfolders. */
export interface FolderItem {
  key: string;
  host: string;
  name: string;
  folder: string;
  sub?: string;
  /** Its whole path, for an added folder; those inside one go under it without. */
  hint?: string;
  missing?: boolean;
}

/**
 * A small heading with folders under it: an added folder with subfolders (its `host` and
 * `path`) and the folders inside, or «Sueltas», every machine's added folders without subfolders.
 */
export interface FolderGroup {
  key: string;
  name: string;
  host?: string;
  path?: string;
  missing?: boolean;
  children: FolderItem[];
}

/** The groups the list shows with `query` typed, `machines` in the dialog's order. */
export function folderGroups(machines: readonly MachineFolderList[], query: string): FolderGroup[] {
  const q = query.trim().toLowerCase();
  const hit = (name: string) => !q || name.toLowerCase().includes(q);
  const out: FolderGroup[] = [];
  const loose: FolderItem[] = [];
  for (const { host, list } of machines) {
    for (const f of list.folders) {
      if (f.subfolders) {
        // Found by its own name, it comes with everything inside.
        const all = f.children.map((c) => ({ key: `${host}\t${f.path}\t${c}`, host, name: c, folder: f.path, sub: c }));
        const children = hit(f.name) ? all : all.filter((c) => hit(c.name));
        if (!q || children.length) out.push({ key: `${host}\t${f.path}\t*`, name: f.name, host, path: f.path, missing: f.missing, children });
      } else if (hit(f.name)) {
        const hint = `${homePath(f.path, list.home)}${f.missing ? ' · no está' : ''}`;
        loose.push({ key: `${host}\t${f.path}\t`, host, name: f.name, hint, folder: f.path, missing: f.missing });
      }
    }
  }
  // After the folders with subfolders: on their own they would read as one of the group above.
  if (loose.length) out.push({ key: '\tsueltas', name: 'Sueltas', children: loose });
  return out;
}

/**
 * What Enter opens: the folder named as typed, or the only one left. None when the name is on
 * several machines. While a machine has not answered (`waiting`) it may hold that name too, so a
 * folder that would open gives 'waiting' instead, for the dialog to say why it did not.
 */
export function enterTarget(groups: readonly FolderGroup[], query: string, waiting = false): FolderItem | 'waiting' | undefined {
  const q = query.trim();
  if (!q) return undefined;
  const usable = groups.flatMap((g) => g.children.filter((i) => !i.missing));
  const exact = usable.filter((i) => i.name === q);
  const found = exact.length ? (exact.every((i) => i.host === exact[0].host) ? exact[0] : undefined) : usable.length === 1 ? usable[0] : undefined;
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
