import { signal } from '@preact/signals';
import { climbTree } from '../../shared/file-tree';
import { childPath } from '../../shared/folders';
import type { DirListing } from '../../shared/types';
import { api } from './api';
import { qs } from './components/Files';
import type { FileOrigin } from './windowTabs';

// What the project tree of «Archivos» keeps while the panel stays open: for each folder it
// showed, the folders unfolded, what each folder read held, and the scroll position; for each
// project (machine and pane folder), the folder above it that its tree shows, if the owner went
// up with «..». Kept in memory only, so going back to a project shows it as it was left without
// reading it again; folder contents go stale, so nothing of it is stored on the device.

/** One folder of a project: read (its listing), being read for the first time, or its error. */
export type FolderRead = { listing: DirListing } | { loading: true } | { error: string };

export interface ProjectTreeState {
  /** The folders unfolded, relative to the project folder. */
  unfolded: string[];
  /** Each folder read, by its path relative to the project folder ('' is the project folder). */
  folders: Record<string, FolderRead>;
  /** The tree's scroll position, in px. */
  scroll: number;
}

/** Every folder a tree showed since the panel opened, keyed by `projectKey`. */
export const projectTrees = signal<Record<string, ProjectTreeState>>({});

/**
 * The folder each project's tree shows when the owner went up from the pane's folder, keyed
 * by machine and pane folder (`paneKey`), as the hub wrote it (`~/projects`, `/home`). A
 * project missing here shows its pane's folder.
 */
export const treeTops = signal<Record<string, string>>({});

/** Where a project tree comes from: the window and pane it follows, their folder, and the folder it shows. */
export interface TreeProject {
  origin: Required<FileOrigin>;
  /** The folder the tree shows: the pane's folder, or one above it. */
  root: string;
  /** The pane's folder, absolute. */
  project: string;
}

/** The key of the folder a tree shows, which holds what it unfolded, read and scrolled. */
export const projectKey = (p: TreeProject) => `${p.origin.host}:${p.root}`;

const paneKey = (host: string, paneFolder: string) => `${host}:${paneFolder}`;

/** The folder a project's tree shows: the one above its pane's folder it went up to, else the pane's folder. */
export function shownFolder(host: string, paneFolder: string): string {
  return treeTops.value[paneKey(host, paneFolder)] ?? paneFolder;
}

/** The tree shows a folder above its pane's folder. */
export const isAbove = (p: TreeProject) => p.root !== p.project;

/**
 * Where a tree that just went up scrolls to: the row of the folder it came from, by the key of
 * the new tree. Taken once, by the tree that mounts with that key.
 */
let reveal: { key: string; rel: string } | null = null;

export function takeReveal(p: TreeProject): string | null {
  if (reveal?.key !== projectKey(p)) return null;
  const rel = reveal.rel;
  reveal = null;
  return rel;
}

/**
 * «..»: the tree shows `parent`, the folder above the one it shows. The tree it leaves goes
 * into the new one under `name`, its name in `parent`, unfolded with what it unfolded and
 * read (climbTree); with no name (a home folder whose real name the machine never gave), the
 * new tree starts as any tree does.
 */
export function climbProject(p: TreeProject, parent: string, name: string | null): void {
  const up: TreeProject = { ...p, root: parent };
  if (name) {
    const key = projectKey(up);
    projectTrees.value = { ...projectTrees.value, [key]: climbTree(treeOf(p), name, projectTrees.value[key]) };
    reveal = { key, rel: name };
  }
  treeTops.value = { ...treeTops.value, [paneKey(p.origin.host, p.project)]: parent };
}

/** «Volver a la carpeta del proyecto»: the tree shows its pane's folder again, as it was left. */
export function backToProject(p: TreeProject): void {
  const tops = { ...treeTops.value };
  delete tops[paneKey(p.origin.host, p.project)];
  treeTops.value = tops;
}

const EMPTY: ProjectTreeState = { unfolded: [], folders: {}, scroll: 0 };

/** The kept state of a project, or an empty one. */
export function treeOf(p: TreeProject): ProjectTreeState {
  return projectTrees.value[projectKey(p)] ?? EMPTY;
}

function update(p: TreeProject, change: (s: ProjectTreeState) => ProjectTreeState): void {
  const key = projectKey(p);
  projectTrees.value = { ...projectTrees.value, [key]: change(projectTrees.value[key] ?? EMPTY) };
}

/**
 * The path of a file or folder of the project: under the project folder as the hub wrote it
 * once read (`~/shop`, so errors and the viewer's title read short), else as the pane gave it.
 */
export function absolutePath(p: TreeProject, rel: string): string {
  const top = treeOf(p).folders[''];
  const base = rel && top && 'listing' in top ? top.listing.path : p.root;
  return rel ? childPath(base, rel) : base;
}

/** Reads one folder of the project: its listing, or the hub's error with its HTTP status. */
async function list(p: TreeProject, rel: string): Promise<{ listing: DirListing } | { error: string; status?: number }> {
  try {
    const { host, window, pane } = p.origin;
    return { listing: await api<DirListing>(`/api/dir?${qs({ host, window, pane, path: absolutePath(p, rel) })}`) };
  } catch (err) {
    return { error: (err as Error).message, status: (err as { status?: number }).status };
  }
}

/**
 * Reads a folder the first time it shows, and again after an error: «Cargando…» until its
 * contents or its error arrive.
 */
export async function readFolder(p: TreeProject, rel: string): Promise<void> {
  const known = treeOf(p).folders[rel];
  if (known && !('error' in known)) return;
  update(p, (s) => ({ ...s, folders: { ...s.folders, [rel]: { loading: true } } }));
  const read = await list(p, rel);
  update(p, (s) => ({ ...s, folders: { ...s.folders, [rel]: 'listing' in read ? read : { error: read.error } } }));
}

/** Unfolds a folder, reading it if it never was, or folds it. */
export function toggleFolder(p: TreeProject, rel: string): void {
  const open = treeOf(p).unfolded.includes(rel);
  update(p, (s) => ({ ...s, unfolded: open ? s.unfolded.filter((u) => u !== rel) : [...s.unfolded, rel] }));
  if (!open) void readFolder(p, rel);
}

/**
 * «Volver a mirar»: reads again the project folder and every folder unfolded, at once,
 * showing what each held until its new contents arrive. A folder the hub no longer finds
 * (404) drops out of the tree. What the folded folders held is forgotten, so each is read
 * again when it next unfolds.
 */
export async function rereadProject(p: TreeProject): Promise<void> {
  const rels = ['', ...treeOf(p).unfolded];
  const reads = await Promise.all(rels.map(async (rel) => [rel, await list(p, rel)] as const));
  update(p, (s) => {
    const folders: Record<string, FolderRead> = {};
    const gone = new Set<string>();
    for (const [rel, read] of reads) {
      if ('listing' in read) folders[rel] = read;
      else if (read.status === 404 && rel) gone.add(rel);
      else folders[rel] = { error: read.error };
    }
    // A folder unfolded while the reads were on their way keeps what it read meanwhile.
    for (const rel of s.unfolded) if (!(rel in folders) && !gone.has(rel) && s.folders[rel]) folders[rel] = s.folders[rel];
    return { ...s, folders, unfolded: s.unfolded.filter((u) => !gone.has(u)) };
  });
}

/** Keeps the tree's scroll position, to show the project where it was left. */
export function keepScroll(p: TreeProject, scroll: number): void {
  const key = projectKey(p);
  const s = projectTrees.value[key];
  // Mutated in place: a scroll is no reason to draw the tree again.
  if (s) s.scroll = scroll;
}
