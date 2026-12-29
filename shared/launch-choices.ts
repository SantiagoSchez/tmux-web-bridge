// Where a launch form sends an agent: the folder list over every machine, the machines that have
// each folder and the one proposed, and what is remembered of the choice. Pure: the panel's launch
// forms feed it what /api/targets answers and what the device kept (`taskLaunch` of
// web/src/prefs.ts), and the browser extension's dialog the same (it bundles this file).

import { folderKey } from './launch.js';
import { folderGroups as mergedFolders } from './new-space.js';
import { isTempTarget, type MachineLoad } from './board.js';
import { baseName, childPath } from './folders.js';
import type { ExtHostTargets, TaskTarget } from './types.js';

/** The key of the temporary folder's row. No folder's key looks like it: those start with `folder:` or `sub:`. It also keys the agent remembered for a machine's temporary tasks. */
export const TEMP_KEY = 'temp';

/** The key of a target on its machine: the temporary folder's, or the folder's key of `folderKey` (the one the extension stores). */
export function targetKey(t: TaskTarget): string {
  return 'temp' in t ? TEMP_KEY : folderKey(t);
}

/** What the task form remembers per board, repository or email account: the machine, where it went and the last base branch of a worktree. */
export interface TaskLaunchMemory {
  host: string;
  target: TaskTarget;
  base?: string;
  /** The name of the folder's row, by which another machine's is found; missing in a memory from before. */
  name?: string;
}

/**
 * A remembered choice as read back from the device's storage, which may hold one written before the
 * temporary folder existed (a folder) or garbage; undefined when it is no choice.
 */
export function storedTaskLaunch(raw: unknown): TaskLaunchMemory | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { host, target, base, name } = raw as { host?: unknown; target?: unknown; base?: unknown; name?: unknown };
  if (typeof host !== 'string' || typeof target !== 'object' || target === null) return undefined;
  const t = target as { temp?: unknown; folder?: unknown; sub?: unknown };
  const memory = (to: TaskTarget): TaskLaunchMemory => ({
    host,
    target: to,
    ...(typeof base === 'string' ? { base } : {}),
    ...(typeof name === 'string' && name ? { name } : {}),
  });
  if (t.temp === true) return memory({ temp: true });
  if (typeof t.folder !== 'string') return undefined;
  return memory({ folder: t.folder, ...(typeof t.sub === 'string' ? { sub: t.sub } : {}) });
}

/** A machine that has the folder of a row, and what it takes to open it there. */
export interface RowPlace {
  host: string;
  /** The machine's name; its id when the panel no longer has it. */
  hostName: string;
  connected: boolean;
  target: TaskTarget;
  /** Where the machine keeps the folder; '' for the temporary folder. */
  path: string;
  /** Set on the place of what is being edited when its machine's folders were read and this one was not among them. */
  lost?: true;
}

/** A row of the folder list: the folders of one name, at most one of each machine. */
export interface LaunchFolder {
  key: string;
  name: string;
  /** What the list calls it: its name, with its path when another row of its heading has that name. */
  label: string;
  /** With several machines connected, the machine that has it or how many do; the temporary folder names none. */
  detail?: string;
  /** The heading it shows under; the temporary folder has none. */
  group?: string;
  places: RowPlace[];
}

/** The heading of the added folders without subfolders, as `folderGroups` of new-space.ts names it. */
const LOOSE = 'Sueltas';
const TEMP_NAME = 'Carpeta temporal';

/** Names are one whatever their case, as `folderGroups` of new-space.ts merges them. */
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** A row before it has its texts, which depend on the other rows and on the machines. */
type Row = Omit<LaunchFolder, 'label' | 'detail'>;

function rowPlace(hosts: readonly ExtHostTargets[], host: string, target: TaskTarget, path: string): RowPlace {
  const h = hosts.find((x) => x.id === host);
  return { host, hostName: h?.name ?? host, connected: h?.status === 'ok', target, path };
}

/** A row's texts in the list, among the other rows and with this many machines connected (`label` and `detail` of `LaunchFolder`). */
function rowTexts(row: Row, rows: readonly Row[], connected: number): Pick<LaunchFolder, 'label' | 'detail'> {
  if (row.key === TEMP_KEY) return { label: row.name };
  const twin = rows.some((o) => o !== row && o.group === row.group && sameName(o.name, row.name));
  const label = twin ? `${row.name} · ${row.places[0]!.path}` : row.name;
  if (connected < 2) return { label };
  return { label, detail: row.places.length === 1 ? row.places[0]!.hostName : `${row.places.length} máquinas` };
}

/** Where a task that is being edited opens, as it was saved. */
export interface SavedPlace {
  host: string;
  target: TaskTarget;
}

/**
 * Adds the place of what is being edited when its machine is not connected or no longer offers the
 * folder, so that saving without touching it keeps both: to the row of its name, else to a row of
 * its own.
 */
function addSaved(rows: Row[], hosts: readonly ExtHostTargets[], temp: boolean, { host, target }: SavedPlace): void {
  if (rowWith(rows, host, targetKey(target))) return;
  const order = (p: RowPlace) => {
    const i = hosts.findIndex((h) => h.id === p.host);
    return i < 0 ? hosts.length : i;
  };
  const add = (row: Row, place: RowPlace) => {
    row.places = [...row.places, place].sort((a, b) => order(a) - order(b));
  };
  if (isTempTarget(target)) {
    if (!temp) return;
    let row = rows.find((r) => r.key === TEMP_KEY);
    if (!row) rows.unshift((row = { key: TEMP_KEY, name: TEMP_NAME, places: [] }));
    add(row, rowPlace(hosts, host, target, ''));
    return;
  }
  const { folder, sub } = target;
  const folders = hosts.find((h) => h.id === host)?.folders;
  // Only a list that was read says the machine lost the folder.
  const place: RowPlace = { ...rowPlace(hosts, host, target, sub === undefined ? folder : childPath(folder, sub)), ...(folders && { lost: true }) };
  // The machine's own name for the added folder, while it still lists it.
  const added = folders?.find((f) => f.path === folder && !!f.subfolders === (sub !== undefined));
  const name = sub ?? added?.name ?? baseName(folder);
  const group = sub === undefined ? LOOSE : (added?.name ?? headingOf(target));
  const same = rowsNamed(rows, name, group).find((row) => !placeOn(row, host));
  if (same) return add(same, place);
  // With the rows of its heading; a heading of its own goes before the loose folders, which stay last.
  const last = rows.map((row) => row.group).lastIndexOf(group);
  const loose = rows.findIndex((row) => row.group === LOOSE);
  const at = last >= 0 ? last + 1 : group !== LOOSE && loose >= 0 ? loose : rows.length;
  rows.splice(at, 0, { key: `${host}\t${folder}\t${sub ?? ''}`, name, group, places: [place] });
}

/**
 * The folder list of a launch form, over the machines of the panel in its order: with `temp`,
 * «Carpeta temporal» first, then the folders of every connected machine, merged by name as
 * «Nuevo espacio» merges them. Folders gone from the disk are left out before merging, so a row
 * holds only machines where it opens. `saved`, the place of what is being edited, is added when
 * the list does not have it.
 */
export function launchFolders(hosts: readonly ExtHostTargets[], temp: boolean, saved?: SavedPlace): LaunchFolder[] {
  const connected = hosts.filter((h) => h.status === 'ok');
  const rows: Row[] = [];
  if (temp && connected.length) {
    rows.push({ key: TEMP_KEY, name: TEMP_NAME, places: connected.map((h) => rowPlace(hosts, h.id, { temp: true }, '')) });
  }
  // The targets carry no HOME: paths show as each machine has them.
  const lists = connected.map((h) => ({ host: h.id, list: { home: '', folders: (h.folders ?? []).filter((f) => !f.missing) } }));
  for (const g of mergedFolders(lists, '')) {
    for (const item of g.children) {
      const places = item.places.map((p) => rowPlace(hosts, p.host, { folder: p.folder, ...(p.sub !== undefined && { sub: p.sub }) }, p.path));
      rows.push({ key: item.key, name: item.name, group: g.name, places });
    }
  }
  if (saved) addSaved(rows, hosts, temp, saved);
  return rows.map((row) => ({ ...row, ...rowTexts(row, rows, connected.length) }));
}

/**
 * The list of a form that edits something until the targets arrive, or when their request fails:
 * the saved place alone, on its machine as the panel knows it. Its row names no machine, as how
 * many have the folder is not known yet.
 */
export function savedFolders(machines: readonly Pick<ExtHostTargets, 'id' | 'name' | 'status'>[], saved: SavedPlace): LaunchFolder[] {
  const rows: Row[] = [];
  // A saved temporary place comes from a form that offers that folder, so it is always listed.
  addSaved(rows, machines.map(({ id, name, status }) => ({ id, name, status, spaces: [] })), true, saved);
  return rows.map((row) => ({ ...row, label: row.name }));
}

/** A machine's load, or undefined when it is not known (a hub that gives none). */
export type LoadOf = (host: string) => MachineLoad | undefined;

/** The place of a row on a machine: the target of a form is this, never kept apart. */
export function placeOn(row: Pick<LaunchFolder, 'places'> | undefined, host: string): RowPlace | undefined {
  return row?.places.find((p) => p.host === host);
}

/**
 * The machine proposed for a row: the smallest share of its limit in course, then the fewer tasks
 * in course, then the first in the panel's order. A machine whose load is not known goes last,
 * and one that cannot open the folder, without connection or having lost it, after that: a row
 * only holds one for what is being edited.
 */
export function leastLoaded(row: LaunchFolder, loadOf: LoadOf): string {
  const rank = (p: RowPlace) => {
    const load = loadOf(p.host);
    const away = p.connected && !p.lost ? 0 : 1;
    return load ? [away, 0, load.running / load.limit, load.running] : [away, 1, 0, 0];
  };
  const ranked = row.places.map((p) => ({ host: p.host, rank: rank(p) }));
  // The sort is stable: machines ranked alike stay in the panel's order.
  return ranked.sort((a, b) => a.rank.reduce((d, v, i) => d || v - b.rank[i]!, 0))[0]!.host;
}

/**
 * The machine a form shows once `row` is chosen (or first shown): `current` when it was chosen by
 * hand and has the row, else the least loaded, which no longer counts as chosen by hand. The forms
 * call it only then, so the proposal does not move while the loads change.
 */
export function machineFor(row: LaunchFolder, current: string, byHand: boolean, loadOf: LoadOf): { host: string; byHand: boolean } {
  return byHand && placeOn(row, current) ? { host: current, byHand: true } : { host: leastLoaded(row, loadOf), byHand: false };
}

/**
 * Whether `row` is the folder of what is being edited, on whichever of its machines. The saved base
 * branch of a new worktree belongs to it: another folder may be another repository.
 */
export function isSavedFolder(row: LaunchFolder | undefined, saved: SavedPlace | undefined): boolean {
  return !!row && !!saved && !!rowOf([row], saved.host, saved.target);
}

/**
 * The base branch a form saves for a new worktree: the one of its list (`listed`, where '' is the
 * project's base and saves none), else, while the list is not read, `start`, the one the form started
 * with: the remembered one of a new form, or the saved one of an edit, which only its own folder keeps.
 */
export function launchBase(listed: string | undefined, start: string | undefined, row: LaunchFolder | undefined, saved: SavedPlace | undefined): string | undefined {
  if (listed !== undefined) return listed || undefined;
  return !saved || isSavedFolder(row, saved) ? start : undefined;
}

/** The row where a machine opens a target; undefined when the list does not have it. */
export function rowOf(rows: readonly LaunchFolder[], host: string, target: TaskTarget): LaunchFolder | undefined {
  return rowWith(rows, host, targetKey(target));
}

function rowWith<T extends Row>(rows: readonly T[], host: string, key: string): T | undefined {
  return rows.find((row) => row.places.some((p) => p.host === host && targetKey(p.target) === key));
}

/** The target of a key of `targetKey`; undefined for no key of one. */
export function keyTarget(key: string): TaskTarget | undefined {
  return key === TEMP_KEY ? { temp: true } : keyFolder(key);
}

/** The folder of a key of the list; undefined for the temporary folder's and for no key of a folder. */
function keyFolder(key: string): { folder: string; sub?: string } | undefined {
  if (key.startsWith('folder:')) return { folder: key.slice('folder:'.length) };
  const end = key.indexOf('\n');
  return key.startsWith('sub:') && end > 0 ? { folder: key.slice('sub:'.length, end), sub: key.slice(end + 1) } : undefined;
}

/** The heading a folder shows under, by the last part of the added folder's path, which is its name unless the owner gave it another. */
const headingOf = (t: { folder: string; sub?: string }) => (t.sub === undefined ? LOOSE : baseName(t.folder));

/** The rows of a name, those under the heading `group` first. */
function rowsNamed<T extends Row>(rows: readonly T[], name: string, group: string): T[] {
  const named = rows.filter((row) => row.key !== TEMP_KEY && sameName(row.name, name));
  return [...named.filter((row) => row.group === group), ...named.filter((row) => row.group !== group)];
}

/**
 * The row a remembered folder is proposed in: the one where its machine opens it, else the one of
 * its name (of its path's last part in a memory from before names were kept), on whatever machine.
 * `target` is that of the panel's memory, or the folder's key, which the extension's holds.
 */
export function rememberedFolder(rows: readonly LaunchFolder[], memory: { host: string; target: TaskTarget | string; name?: string }): LaunchFolder | undefined {
  const key = typeof memory.target === 'string' ? memory.target : targetKey(memory.target);
  if (key === TEMP_KEY) return rows.find((row) => row.key === TEMP_KEY);
  const own = rowWith(rows, memory.host, key);
  if (own) return own;
  const folder = keyFolder(key);
  return folder && rowsNamed(rows, memory.name ?? folder.sub ?? baseName(folder.folder), headingOf(folder))[0];
}

/** A machine whose folders the list does not offer, and why. */
export interface MissingFolders {
  host: string;
  name: string;
  /** `unread`: it is connected, but its folders could not be read, with `error` as the reason. */
  reason: 'offline' | 'unread';
  error?: string;
}

/** The machines whose folders are missing from the list, in the panel's order. */
export function missingFolders(hosts: readonly ExtHostTargets[]): MissingFolders[] {
  return hosts.flatMap((h): MissingFolders[] => {
    if (h.status !== 'ok') return [{ host: h.id, name: h.name, reason: 'offline' }];
    if (h.folders && h.foldersError === undefined) return [];
    return [{ host: h.id, name: h.name, reason: 'unread', ...(h.foldersError !== undefined && { error: h.foldersError }) }];
  });
}

const listed = (names: string[]) => new Intl.ListFormat('es').format(names);

/**
 * What a form says under its folder list, one line each: the folders it does not offer and why,
 * that there are none, or that no machine is connected. `where` names where folders are added,
 * which the extension says from outside twb.
 */
export function folderNotes(hosts: readonly ExtHostTargets[], where = 'Ajustes › Carpetas'): string[] {
  const connected = hosts.filter((h) => h.status === 'ok');
  if (!connected.length) return ['Ninguna máquina está conectada ahora mismo.'];
  const missing = missingFolders(hosts);
  const notes: string[] = [];
  const offline = missing.filter((m) => m.reason === 'offline').map((m) => m.name);
  if (offline.length) {
    notes.push(`No se listan las carpetas de ${listed(offline)} porque no ${offline.length === 1 ? 'está conectada' : 'están conectadas'}.`);
  }
  for (const m of missing) {
    if (m.reason === 'unread') notes.push(`No se han podido leer las carpetas de ${m.name}${m.error ? `: ${m.error}` : '.'}`);
  }
  const read = connected.filter((h) => !missing.some((m) => m.host === h.id));
  if (read.length && !launchFolders(read, false).length) {
    const none =
      read.length === connected.length ? 'Ninguna máquina conectada tiene' : `${listed(read.map((h) => h.name))} ${read.length === 1 ? 'no tiene' : 'no tienen'}`;
    notes.push(`${none} carpetas: añádelas en ${where}.`);
  }
  return notes;
}

/** What a launch form holds of where it goes: the row chosen ('' while none), its machine and whether the owner chose it. The target is that of the row on that machine (`placeOn`), never kept apart. */
export interface LaunchChoice {
  row: string;
  host: string;
  byHand: boolean;
}

export const NO_CHOICE: LaunchChoice = { row: '', host: '', byHand: false };

/** What a launch form starts from, once it has its list. */
export interface LaunchStart {
  /** The place of what is being edited, which the list was built with (`launchFolders`). */
  saved?: SavedPlace;
  /**
   * The folder to propose: the one the device remembers, or, with `keepMachine`, that of a text not
   * added yet, which keeps its machine too while a connected one has the folder. `target` is the
   * panel's, or the folder's key, which the extension's memory holds.
   */
  remembered?: { host: string; target: TaskTarget | string; name?: string; keepMachine?: boolean };
  /** With nothing remembered, or nowhere to be found, the first folder of the list. */
  first?: boolean;
}

/**
 * What a form shows when its list arrives: the folder and the machine of what is being edited, as
 * chosen by hand; else the remembered folder, else, with `first`, the first of the list (the
 * temporary one only when there is no other), on the machine `machineFor` gives; else nothing.
 */
export function startingChoice(rows: readonly LaunchFolder[], { saved, remembered, first }: LaunchStart, loadOf: LoadOf): LaunchChoice {
  if (saved) {
    const row = rowOf(rows, saved.host, saved.target);
    return row ? { row: row.key, host: saved.host, byHand: true } : NO_CHOICE;
  }
  const found = remembered && rememberedFolder(rows, remembered);
  const row = found ?? (first ? (rows.find((r) => r.key !== TEMP_KEY) ?? rows[0]) : undefined);
  if (!row) return NO_CHOICE;
  return { row: row.key, ...machineFor(row, remembered?.host ?? '', !!found && !!remembered?.keepMachine, loadOf) };
}

/** The choice once the owner picks the folder of `key`, on the machine `machineFor` gives. */
export function chooseFolder(rows: readonly LaunchFolder[], current: LaunchChoice, key: string, loadOf: LoadOf): LaunchChoice {
  const row = rows.find((r) => r.key === key);
  return row ? { row: row.key, ...machineFor(row, current.host, current.byHand, loadOf) } : current;
}

/** The key of a folder of a machine among the base branches a device remembers (`worktreeBases` of web/src/prefs.ts). */
export function worktreeBaseKey(host: string, { folder, sub }: { folder: string; sub?: string }): string {
  return `${host}\t${folder}\t${sub ?? ''}`;
}

/** The base branch remembered for a row: that of its folder on `host`, else that of another machine's. */
export function rememberedBase(bases: Readonly<Record<string, string>>, row: LaunchFolder | undefined, host: string): string | undefined {
  const places = [...(row?.places ?? [])].sort((a, b) => Number(b.host === host) - Number(a.host === host));
  for (const p of places) {
    const base = 'folder' in p.target ? bases[worktreeBaseKey(p.host, p.target)] : undefined;
    if (base) return base;
  }
  return undefined;
}
