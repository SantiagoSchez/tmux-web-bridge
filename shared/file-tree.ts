import type { DirListing, GitChange } from './types.js';

// The trees of the panel's files: which rows a folder of the right column's project tree
// shows (the listing of `/api/dir`, without what git ignores and the hidden entries unless
// asked), and how the changed files of «Ficheros cambiados» nest under their folders.

/** A row of a folder of the project tree. */
export interface ListingRow {
  name: string;
  dir: boolean;
  /** Bytes, for a file. */
  size?: number;
  /** Its name starts with `.`. */
  hidden: boolean;
  /** The project's git repository ignores it. */
  ignored: boolean;
}

/**
 * The rows of one folder of the project tree: its folders, then its files, in the listing's
 * order. Without `showHidden` the entries git ignores and those whose name starts with `.`
 * are left out; with it they stay, marked, so the panel dims them. The names in `keep` (the
 * folder on the way down to the project folder, in a tree above it) stay either way, marked.
 */
export function listingRows(listing: Pick<DirListing, 'dirs' | 'files' | 'ignored'>, showHidden: boolean, keep: readonly string[] = []): ListingRow[] {
  const ignored = new Set(listing.ignored ?? []);
  const row = (name: string, dir: boolean, size?: number): ListingRow => ({ name, dir, ...(dir ? {} : { size }), hidden: name.startsWith('.'), ignored: ignored.has(name) });
  const rows = [...listing.dirs.map((d) => row(d, true)), ...listing.files.map((f) => row(f.name, false, f.size))];
  return showHidden ? rows : rows.filter((r) => (!r.hidden && !r.ignored) || keep.includes(r.name));
}

/** One folder of the project tree: read (its listing, and when, in ms), being read, or its error. */
export type FolderRead = { listing: DirListing; at: number } | { loading: true } | { error: string };

/**
 * What the project tree keeps of one folder it shows: the folders unfolded, when the owner last
 * unfolded or folded each one (ms; absent, none), and what each folder read held, all by their
 * path relative to it ('' is the folder itself), and its scroll position in px.
 */
export interface TreeView {
  unfolded: string[];
  toggled?: Record<string, number>;
  folders: Record<string, FolderRead>;
  /**
   * When «Volver a mirar» last read a folder again, forgetting what the folded folders inside
   * it held (ms), by that folder's path ('' when it read the folder shown).
   */
  forgot?: Record<string, number>;
  scroll: number;
}

type Carried = Pick<TreeView, 'unfolded' | 'folders' | 'toggled' | 'forgot'>;

/** Whether a listing read of `rel` is older than a «Volver a mirar» of it or of a folder above it, which forgot it. */
function forgotten(read: FolderRead, rel: string, forgot: Record<string, number>): boolean {
  if (!('listing' in read)) return false;
  return Object.entries(forgot).some(([at, time]) => (at === '' || rel === at || rel.startsWith(`${at}/`)) && read.at < time);
}

/** Two maps of times merged, the later time of each path winning. */
function latest(a: Record<string, number> | undefined, b: Record<string, number>): Record<string, number> {
  const merged = { ...a };
  for (const [rel, at] of Object.entries(b)) if (!(rel in merged) || at > merged[rel]) merged[rel] = at;
  return merged;
}

/**
 * The folders unfolded when a tree moves into another one kept before, both by paths of the
 * target: of a folder the owner unfolded or folded in either, what the later of the two did;
 * of one neither touched, unfolded when either has it unfolded. The kept ones come first.
 */
function mergeUnfolded(carried: string[], carriedAt: Record<string, number>, kept: TreeView | undefined): Pick<TreeView, 'unfolded' | 'toggled'> {
  const keptAt = kept?.toggled ?? {};
  const keptOpen = kept?.unfolded ?? [];
  const toggled = { ...keptAt };
  for (const [rel, at] of Object.entries(carriedAt)) if (!(rel in toggled) || at > toggled[rel]) toggled[rel] = at;
  const shows = (rel: string) => {
    const c = carriedAt[rel];
    const k = keptAt[rel];
    if (c === undefined && k === undefined) return true;
    return (c ?? -Infinity) > (k ?? -Infinity) ? carried.includes(rel) : keptOpen.includes(rel);
  };
  return { unfolded: [...new Set([...keptOpen, ...carried])].filter(shows), toggled };
}

/**
 * The entries of `times` whose path `move` keeps, under their new path, the later time when two
 * land on one path; '' only when `withTop` (a «Volver a mirar» of the top folder counts, a fold
 * of it does not).
 */
function moveTimes(times: Record<string, number> | undefined, move: (rel: string) => string | null, withTop = false): Record<string, number> {
  const moved: Record<string, number> = {};
  for (const [rel, at] of Object.entries(times ?? {})) {
    const to = move(rel);
    if (to === null || (to === '' && !withTop)) continue;
    if (!(to in moved) || at > moved[to]) moved[to] = at;
  }
  return moved;
}

/**
 * The tree of the folder above, after «..» from its folder `name`: `name` unfolded, holding
 * what the child's tree unfolded and read, each path moved under `name/`, so nothing known
 * is read again, merged with what a parent shown before kept (mergeUnfolded; `name` counts as
 * unfolded at `now`), and of a folder read in both the newer read (the child is not always
 * newer: entering `blog/src` from the folder above and going up twice passes through an older
 * `blog`), with the parent's scroll. The times of «Volver a mirar» of both trees are merged
 * (the child's under `name`), and a read of either tree they forget goes. A read still on its
 * way is left behind: its answer goes to the child's tree, so the tree above reads that folder
 * again. The parent's own listing goes when it lacks
 * `name` (made since), so the tree reads it again.
 */
export function climbTree(child: Carried, name: string, parent: TreeView | undefined, now: number): TreeView {
  const under = (rel: string) => (rel ? `${name}/${rel}` : name);
  const stale = (rel: string, read: FolderRead) => rel === '' && 'listing' in read && !read.listing.dirs.includes(name);
  const forgot = latest(parent?.forgot, moveTimes(child.forgot, under, true));
  const folders: Record<string, FolderRead> = {};
  for (const [rel, read] of Object.entries(parent?.folders ?? {})) if (!stale(rel, read) && !forgotten(read, rel, forgot)) folders[rel] = read;
  for (const [rel, read] of Object.entries(child.folders)) {
    const to = under(rel);
    if (!('loading' in read) && !forgotten(read, to, forgot) && newer(read, folders[to])) folders[to] = read;
  }
  const times = { ...moveTimes(child.toggled, under), [name]: now };
  return { ...mergeUnfolded([name, ...child.unfolded.map(under)], times, parent), folders, forgot, scroll: parent?.scroll ?? 0 };
}

/**
 * The tree of a folder entered from the tree that showed it, `rel` being its path there (one
 * name, or a deeper path): when that tree read it, what it unfolded and read inside it, each
 * path moved from under `rel/` to the top, so nothing known is read again, merged with what
 * was kept of the folder entered when it was shown before (mergeUnfolded), and of a folder read
 * in both the newer read (neither tree is newer by itself), with its scroll. The times of
 * «Volver a mirar» of both trees are merged (the tree's inside `rel` moved to the top, and
 * those of `rel` and the folders above it onto ''), and a read of either tree they forget goes.
 * A read still on its way is left behind, as when going up. When the folder was never read, or
 * failed, what was kept of it that those times do not forget, or nothing, and the tree reads it.
 */
export function enterTree(tree: Carried, rel: string, kept: TreeView | undefined): TreeView {
  const inside = (r: string) => (r === rel ? '' : r.startsWith(`${rel}/`) ? r.slice(rel.length + 1) : null);
  const onTop = (r: string) => inside(r) ?? (r === '' || rel.startsWith(`${r}/`) ? '' : null);
  const forgot = latest(kept?.forgot, moveTimes(tree.forgot, onTop, true));
  const own = tree.folders[rel];
  if (!own || !('listing' in own)) {
    const base = kept ?? { unfolded: [], toggled: {}, folders: {}, scroll: 0 };
    const remembered = Object.fromEntries(Object.entries(base.folders).filter(([r, read]) => !forgotten(read, r, forgot)));
    return { ...base, folders: remembered, forgot };
  }
  const folders: Record<string, FolderRead> = {};
  for (const [r, read] of Object.entries(kept?.folders ?? {})) if (!('loading' in read) && !forgotten(read, r, forgot)) folders[r] = read;
  for (const [r, read] of Object.entries(tree.folders)) {
    const at = inside(r);
    if (at !== null && !('loading' in read) && !forgotten(read, at, forgot) && newer(read, folders[at])) folders[at] = read;
  }
  const carried = tree.unfolded.map(inside).filter((r): r is string => !!r);
  return { ...mergeUnfolded(carried, moveTimes(tree.toggled, inside), kept), folders, forgot, scroll: kept?.scroll ?? 0 };
}

/** A read takes the place of another unless that one is a listing read later: an error never hides a later listing either. */
function newer(read: FolderRead, than: FolderRead | undefined): boolean {
  if (!than || !('listing' in than)) return true;
  return 'listing' in read && read.at > than.at;
}

// The way from the folder a project tree shows to its pane's folder, as a relative path:
// `shop/src` (the pane's folder is below), `..` (above), `../blog` (beside), '' (it is the
// pane's folder), null (unknown: a climb that could not name the folder it left).

/** The way after «..» from the folder `name`: one `..` less, or `name` in front. */
export function pathUp(toPane: string | null, name: string): string | null {
  if (toPane === null) return null;
  if (toPane === '..') return '';
  if (toPane.startsWith('../')) return toPane.slice(3);
  return toPane ? `${name}/${toPane}` : name;
}

/** The way after entering the folder `rel` (one name, or a deeper path), one name at a time: that name off the front, or `..` in front. */
export function pathInto(toPane: string | null, rel: string): string | null {
  let way = toPane;
  for (const name of rel.split('/')) {
    if (way === null) return null;
    if (way === name) way = '';
    else if (way.startsWith(`${name}/`)) way = way.slice(name.length + 1);
    else way = way ? `../${way}` : '..';
  }
  return way;
}

/**
 * The names a folder of the tree (`rel`, relative to the folder shown) keeps whether hidden
 * or ignored: the next folder of the way down to the pane's folder under it, if any. A way
 * that starts by going up has nothing to keep.
 */
export function keptNames(toPane: string | null, rel: string): string[] {
  if (!toPane || toPane === '..' || toPane.startsWith('../')) return [];
  const prefix = rel ? `${rel}/` : '';
  if (!toPane.startsWith(prefix)) return [];
  const next = toPane.slice(prefix.length).split('/')[0];
  return next ? [next] : [];
}

/** A folder of the tree of changed files. */
export interface ChangesFolder {
  kind: 'dir';
  /** What its row reads: its name, joined with the folders it alone holds (`web/src/components`). */
  name: string;
  /** Its whole path from the repository's root, which names it while folded. */
  path: string;
  /** Changed files under it, at any depth. */
  count: number;
  children: ChangesNode[];
}

/** A changed file of the tree, with its change (status, former path). */
export interface ChangesFile {
  kind: 'file';
  name: string;
  change: GitChange;
}

export type ChangesNode = ChangesFolder | ChangesFile;

const byName = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' });

/**
 * The changed files as a tree of folders: folders before files, each group in name order
 * ignoring case, as the explorer's listing sorts. A folder whose only content is one folder
 * is joined to it in one row, and each folder counts the files under it.
 */
export function changesTree(files: GitChange[]): ChangesNode[] {
  interface Draft {
    dirs: Map<string, Draft>;
    files: ChangesFile[];
  }
  const root: Draft = { dirs: new Map(), files: [] };
  for (const change of files) {
    const parts = change.path.split('/');
    const name = parts.pop()!;
    let at = root;
    for (const p of parts) {
      let next = at.dirs.get(p);
      if (!next) at.dirs.set(p, (next = { dirs: new Map(), files: [] }));
      at = next;
    }
    at.files.push({ kind: 'file', name, change });
  }
  const build = (d: Draft, base: string): ChangesNode[] => {
    const folders = [...d.dirs].map(([name, inner]): ChangesFolder => {
      let label = name;
      let path = base ? `${base}/${name}` : name;
      // Join the chain of folders that hold nothing but one folder.
      while (!inner.files.length && inner.dirs.size === 1) {
        const [[next, deeper]] = inner.dirs;
        label += `/${next}`;
        path += `/${next}`;
        inner = deeper;
      }
      const children = build(inner, path);
      const count = children.reduce((n, c) => n + (c.kind === 'dir' ? c.count : 1), 0);
      return { kind: 'dir', name: label, path, count, children };
    });
    folders.sort((a, b) => byName(a.name, b.name));
    return [...folders, ...[...d.files].sort((a, b) => byName(a.name, b.name))];
  };
  return build(root, '');
}
