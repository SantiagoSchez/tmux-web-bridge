import { signal } from '@preact/signals';
import { childPath } from '../../shared/folders';
import type { DirListing } from '../../shared/types';
import { api } from './api';
import { qs } from './components/Files';
import type { FileOrigin } from './windowTabs';

// What the project tree of «Archivos» keeps of each project while the panel stays open: the
// folders unfolded, what each folder read held, and the scroll position. Kept in memory only,
// keyed by machine and project folder, so going back to a project shows it as it was left
// without reading it again; folder contents go stale, so nothing of it is stored on the device.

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

/** Every project shown since the panel opened, keyed by `projectKey`. */
export const projectTrees = signal<Record<string, ProjectTreeState>>({});

/** Where a project tree comes from: the window and pane it follows, and their folder. */
export interface TreeProject {
  origin: Required<FileOrigin>;
  /** The pane's folder, absolute. */
  root: string;
}

export const projectKey = (p: TreeProject) => `${p.origin.host}:${p.root}`;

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
