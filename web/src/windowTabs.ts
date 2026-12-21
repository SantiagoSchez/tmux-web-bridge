import { effect, signal } from '@preact/signals';
import type { GitChange, GitChanges, GitDiffMode } from '../../shared/types';
import { backTarget, dropFrom, linkFrom, withoutTabs, type TabFrom } from '../../shared/window-tabs';
import { drawerOpen, hosts, scratchpadsOpen } from './state';

// The tabs of each window (components/WindowTabs.tsx): its own, the terminal, and the files,
// diffs, changed files and explorer opened from it. Apart from the components: the back button
// (backButton.ts) counts and closes the tab shown, and must not import them.

/** Where it was opened from: the window whose panes' folders relative paths start at. */
export interface FileOrigin {
  host: string;
  window?: string;
  pane?: string;
}

export type FileScreen =
  /** `abs`: its whole path, once the hub said it. `at`: bumped each time it is opened again, to scroll to `line` once more. */
  | { kind: 'file'; path: string; line?: number; abs?: string; at?: number; edit?: boolean }
  /** The explorer, starting at `path` (relative ones from the origin's panes); `at` bumped when a folder link moves it. */
  | { kind: 'dir'; path: string; at?: number }
  /**
   * `mode`: the comparison it starts with (until then the hub picks one); what it shows then lives in the tab.
   * `base`: the branch «Ramas» of the search chose («Toda la rama»; '': the one the current branch started
   * from); `at` bumped each time one comes, for the open tab to take it.
   */
  | { kind: 'changes'; mode?: GitDiffMode; base?: string; at?: number }
  | { kind: 'diff'; changes: GitChanges; file: GitChange }
  /** The tab «Cambios», one per window: `name` the change to expand and show, again each time `at` changes. */
  | { kind: 'change'; name: string; at?: number };

export interface Tab {
  id: string;
  origin: FileOrigin;
  screen: FileScreen;
  /** Where it was opened from, where the back button takes it (none: the terminal). */
  from?: TabFrom;
}

/** A window's tabs, in the order they were opened, and the one shown (null: the window's own, its terminal). */
export interface TabsOfWindow {
  tabs: Tab[];
  shown: string | null;
}

/** The tabs of each window, by `tabKey`; in memory only: a reload leaves each window with its own tab. */
export const windowTabs = signal<Record<string, TabsOfWindow>>({});

/** The key of the window open (router.ts keeps it), or null on any other page. */
export const openWindowKey = signal<string | null>(null);

export const tabKey = (host: string, window: string) => `${host}:${window}`;

/** The tab shown in the window open, when it is not the window's own. */
export function shownTab(): { key: string; tab: Tab } | null {
  const key = openWindowKey.value;
  const w = key ? windowTabs.value[key] : undefined;
  const tab = w?.shown ? w.tabs.find((t) => t.id === w.shown) : undefined;
  return key && tab ? { key, tab } : null;
}

/** The files of a tab that has changes not saved, by `<key>#<id>` (FileView keeps it). */
export const editedTabs = signal<Set<string>>(new Set());

const isAbsolute = (p: string) => p.startsWith('/') || p === '~' || p.startsWith('~/');

/** Whether a tab already holds what is opened: the same file, diff or change's graph, or the window's one «Ficheros cambiados» or explorer. */
function holds(t: Tab, origin: FileOrigin, screen: FileScreen): boolean {
  const s = t.screen;
  if (s.kind !== screen.kind) return false;
  if (s.kind === 'changes' || s.kind === 'dir' || s.kind === 'change') return true;
  if (s.kind === 'file' && screen.kind === 'file') {
    // A relative path is the same file only from the same pane's folder.
    const asked = s.path === screen.path && (isAbsolute(screen.path) || t.origin.pane === origin.pane);
    return asked || s.abs === screen.path;
  }
  if (s.kind === 'diff' && screen.kind === 'diff') {
    return s.changes.root === screen.changes.root && s.file.path === screen.file.path && s.changes.mode === screen.changes.mode && s.changes.base?.commit === screen.changes.base?.commit;
  }
  return false;
}

let seq = 0;
const nextId = () => `t${++seq}`;

function update(key: string, change: (w: TabsOfWindow) => TabsOfWindow): void {
  const w = windowTabs.value[key] ?? { tabs: [], shown: null };
  windowTabs.value = { ...windowTabs.value, [key]: change(w) };
}

/**
 * Shows what is opened in its window: in the tab that already holds it (a file scrolled to
 * its new line, the explorer moved to its new folder, «Ficheros cambiados» moved to the branch
 * it comes with), or in a new one after the others.
 * `opener`: where it is opened from, for the back button; by default the tab the window shows
 * (null: the terminal). Nothing without a window (the folder pickers have none).
 */
export function openTab(origin: FileOrigin, screen: FileScreen, opener?: TabFrom | null): void {
  if (!origin.window) return;
  update(tabKey(origin.host, origin.window), (w) => {
    const from = opener === undefined ? (w.shown ? { tab: w.shown } : undefined) : (opener ?? undefined);
    const had = w.tabs.find((t) => holds(t, origin, screen));
    if (!had) {
      const tab: Tab = { id: nextId(), origin, screen: screen.kind === 'file' || screen.kind === 'dir' || screen.kind === 'change' ? { ...screen, at: ++seq } : screen, from };
      return { tabs: [...w.tabs, tab], shown: tab.id };
    }
    const s = had.screen;
    // A branch chosen in the search: it is one of the repository of the pane the search was opened on.
    const branch = screen.kind === 'changes' && screen.base !== undefined;
    const moved: FileScreen =
      s.kind === 'file' && screen.kind === 'file'
        ? { ...s, line: screen.line, at: ++seq, edit: s.edit || screen.edit }
        : (s.kind === 'dir' && screen.kind === 'dir') || (s.kind === 'change' && screen.kind === 'change') || branch
          ? { ...screen, at: ++seq }
          : s;
    // The explorer moved by a link from another pane starts at that pane's folder; «Cambios» lists that pane's worktree,
    // and «Ficheros cambiados» that pane's repository when a branch of it comes.
    const tab: Tab = { ...had, origin: s.kind === 'dir' || s.kind === 'change' || branch ? origin : had.origin, screen: moved, from: linkFrom(w.tabs, had.id, from) };
    return { tabs: w.tabs.map((t) => (t === had ? tab : t)), shown: had.id };
  });
}

/** Shows a tab of a window, or its own with null. */
export function showTab(key: string, id: string | null): void {
  const w = windowTabs.value[key];
  if (w && w.shown !== id && (id === null || w.tabs.some((t) => t.id === id))) update(key, (v) => ({ ...v, shown: id }));
}

/** Closes a tab; when it was the one shown, the one to its left shows, the window's own when there is none. */
export function closeTab(key: string, id: string): void {
  const w = windowTabs.value[key];
  const i = w?.tabs.findIndex((t) => t.id === id) ?? -1;
  if (!w || i < 0) return;
  windowTabs.value = { ...windowTabs.value, [key]: withoutTabs(w.tabs, w.shown, (t) => t.id === id) };
  dropEdited(key, id);
}

/** Closes the tab «Cambios» of every window (OpenSpec turned off), each as closing it by hand does (withoutTabs). */
export function closeChangeTabs(): void {
  const all = windowTabs.peek();
  const keys = Object.keys(all).filter((k) => all[k].tabs.some((t) => t.screen.kind === 'change'));
  if (!keys.length) return;
  const next = { ...all };
  for (const key of keys) {
    const w = all[key];
    next[key] = withoutTabs(w.tabs, w.shown, (t) => t.screen.kind === 'change');
    for (const t of w.tabs) if (t.screen.kind === 'change') dropEdited(key, t.id);
  }
  windowTabs.value = next;
}

/**
 * The back button on a tab: closes it, or only leaves it when its file has changes not saved,
 * and shows where it was opened from: that tab while open, else the terminal, opening the
 * drawer it came from on the phone.
 */
export function leaveTab(key: string, id: string): void {
  const w = windowTabs.value[key];
  if (!w?.tabs.some((t) => t.id === id)) return;
  const { to } = backTarget(w.tabs, id);
  const back = to && 'tab' in to ? to.tab : null;
  if (editedTabs.value.has(`${key}#${id}`)) showTab(key, back);
  else {
    windowTabs.value = { ...windowTabs.value, [key]: { tabs: w.tabs.filter((t) => t.id !== id), shown: back } };
    dropEdited(key, id);
  }
  if (to && 'drawer' in to) (to.drawer === 'pads' ? scratchpadsOpen : drawerOpen).value = true;
}

/**
 * A page change (router.ts) forgets where every tab was opened from: a page entry starts the back
 * button's count again, so landing on a window pushes one history entry for the tab shown, never
 * its chain in one tap, which Chrome on Android would skip on back. Reads the tabs with `peek`, so
 * the router's effect does not run again on every change of a tab.
 */
export function forgetOpeners(): void {
  const all = windowTabs.peek();
  const keys = Object.keys(all).filter((k) => all[k].tabs.some((t) => t.from));
  if (keys.length) windowTabs.value = { ...all, ...Object.fromEntries(keys.map((k) => [k, { ...all[k], tabs: dropFrom(all[k].tabs) }])) };
}

/** How many presses of the back button the tab shown holds: itself and the chain of where it was opened from (backTarget). */
export function shownTabSteps(): number {
  const shown = shownTab();
  return shown ? backTarget(windowTabs.value[shown.key].tabs, shown.tab.id).steps : 0;
}

/**
 * A file's tab learns the file's whole path. When an earlier tab of the window already holds
 * that file (asked for by another path), this one goes and that one shows, at this one's line.
 */
export function resolveFileTab(key: string, id: string, abs: string): void {
  const w = windowTabs.value[key];
  const mine = w?.tabs.find((t) => t.id === id);
  if (!w || mine?.screen.kind !== 'file' || mine.screen.abs === abs) return;
  const twin = w.tabs.find((t) => t.id !== id && t.screen.kind === 'file' && t.screen.abs === abs);
  if (!twin || twin.screen.kind !== 'file') {
    const screen = { ...mine.screen, abs };
    update(key, (v) => ({ ...v, tabs: v.tabs.map((t) => (t.id === id ? { ...t, screen } : t)) }));
    return;
  }
  const line = mine.screen.line;
  const tabs = w.tabs.filter((t) => t.id !== id).map((t) => (t === twin && twin.screen.kind === 'file' ? { ...twin, screen: { ...twin.screen, line, at: ++seq } } : t));
  windowTabs.value = { ...windowTabs.value, [key]: { tabs, shown: w.shown === id ? twin.id : w.shown } };
}

/** A file's tab whose path turned out to be a folder: it becomes the window's explorer, there. */
export function fileTabIsFolder(key: string, id: string, dir: string): void {
  const w = windowTabs.value[key];
  const mine = w?.tabs.find((t) => t.id === id);
  if (!w || !mine) return;
  const explorer = w.tabs.find((t) => t.screen.kind === 'dir');
  if (!explorer) {
    update(key, (v) => ({ ...v, tabs: v.tabs.map((t) => (t.id === id ? { ...t, screen: { kind: 'dir', path: dir, at: ++seq } } : t)) }));
    return;
  }
  closeTab(key, id);
  openTab(mine.origin, { kind: 'dir', path: dir }, mine.from ?? null);
  // Moved, the explorer shows only if the file's tab was the one shown.
  if (w.shown !== id) showTab(key, w.shown);
}

/** The explorer's tab moved to another folder: its name follows it, and it does not move again. */
export function setExplorerPath(key: string, id: string, path: string): void {
  const w = windowTabs.value[key];
  const mine = w?.tabs.find((t) => t.id === id);
  if (mine?.screen.kind !== 'dir' || mine.screen.path === path) return;
  const screen: FileScreen = { ...mine.screen, path };
  update(key, (v) => ({ ...v, tabs: v.tabs.map((t) => (t.id === id ? { ...t, screen } : t)) }));
}

export function setEdited(key: string, id: string, edited: boolean): void {
  const k = `${key}#${id}`;
  if (editedTabs.value.has(k) === edited) return;
  const next = new Set(editedTabs.value);
  if (edited) next.add(k);
  else next.delete(k);
  editedTabs.value = next;
}

function dropEdited(key: string, id: string): void {
  setEdited(key, id, false);
}

// The tabs of a window the hubs no longer list close with it; a machine not connected keeps them.
effect(() => {
  const list = hosts.value;
  const all = windowTabs.peek();
  const gone = Object.keys(all).filter((key) => {
    const i = key.lastIndexOf(':');
    const host = list.find((h) => h.id === key.slice(0, i));
    if (!host) return true;
    if (host.status !== 'ok') return false;
    const window = key.slice(i + 1);
    return !host.sessions.some((s) => s.windows.some((w) => w.id === window));
  });
  if (!gone.length) return;
  const kept = { ...all };
  for (const key of gone) {
    for (const t of all[key].tabs) dropEdited(key, t.id);
    delete kept[key];
  }
  windowTabs.value = kept;
});

/**
 * A layer shown over part of what holds it, closed by the back button before its owner: an
 * explorer's open preview, or the details panel of a change's graph (ChangeGraph.tsx).
 */
export interface PreviewLayer {
  /** What holds it: a tab (`<key>#<id>`), the dialog value of a picker in a dialog, or the sheet value of one in a sheet. */
  owner: unknown;
  close: () => void;
}

/**
 * The open preview layers (Explorer.tsx, ChangeGraph.tsx). Each is a layer of the back button,
 * which closes it before the tab, dialog or sheet that owns it.
 */
export const previewLayers = signal<PreviewLayer[]>([]);

/**
 * Closes a preview layer, out of the list at once: the back button closes layers until it
 * counts as many as there are entries, and its component drops its own only on its next render.
 */
export function closePreviewLayer(p: PreviewLayer): void {
  previewLayers.value = previewLayers.value.filter((o) => o !== p);
  p.close();
}

/**
 * The last folders of a machine whose files changed from the panel («Nuevo fichero», «Borrar»):
 * the project tree and the explorers showing one of them read it again.
 */
export const folderTouched = signal<{ host: string; dirs: string[]; at: number } | null>(null);

export function touchFolders(host: string, dirs: string[]): void {
  folderTouched.value = { host, dirs, at: Date.now() };
}

/** The folder a path is in. */
export const folderOf = (path: string) => path.replace(/\/+$/, '').replace(/\/[^/]*$/, '') || '/';

/**
 * Whether two paths of a machine name the same folder, one possibly under `~` and the other
 * absolute, as the hub writes each: `~/shop/src` and `/home/me/shop/src`.
 */
export function sameFolder(a: string, b: string): boolean {
  const clean = (p: string) => p.replace(/\/+$/, '') || '/';
  const [x, y] = [clean(a), clean(b)];
  if (x === y) return true;
  const tail = (home: string, abs: string) => home.startsWith('~/') && !abs.startsWith('~') && abs.endsWith(home.slice(1));
  return tail(x, y) || tail(y, x);
}

// Leaving the panel with a file changed and not saved asks first.
addEventListener('beforeunload', (e) => {
  if (editedTabs.value.size) e.preventDefault();
});
