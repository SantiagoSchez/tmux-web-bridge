// Which build of the panel a page runs, and when the panel reloads itself onto the one the
// hub serves. A build is the set of hashed files its shell names (Vite puts a content hash
// in each name), so any change to the panel's code or styles makes another build, and a
// page that names none (the development server, an error page) says nothing about it.

/** The hashed files under `/assets/` that a shell names in its `src` and `href` attributes. */
export function builtFiles(html: string): string[] {
  const files = new Set<string>();
  for (const m of html.matchAll(/\b(?:src|href)\s*=\s*["']?(\/assets\/[^"'\s>]+)/gi)) files.add(m[1]);
  return [...files];
}

/** The key a build is remembered by: its files, sorted. */
export function buildKey(files: string[]): string {
  return [...files].sort().join(' ');
}

/** Whether the hub serves another build than the page's own; never when the hub's page names no built file. */
export function otherBuild(own: string[], served: string[]): boolean {
  return served.length > 0 && buildKey(own) !== buildKey(served);
}

/**
 * The key of the served build the panel should reload for, or null: none when the build is
 * the same or unknown, nor when it is the build this tab last reloaded for (`reloadedFor`)
 * and the tab still runs another, as a browser that hands back the old copy again would
 * leave it. Any other build, an earlier one the hub went back to included, gets its reload.
 */
export function reloadFor(own: string[], served: string[], reloadedFor: string | null): string | null {
  if (!otherBuild(own, served)) return null;
  const key = buildKey(served);
  return key === reloadedFor ? null : key;
}

/** What decides a reload: the first connection since the page loaded, the page in the background, and whether the owner has something a reload would lose. */
export interface ReloadState {
  first: boolean;
  hidden: boolean;
  /** A file tab with unsaved changes, an open dialog or panel, or the focus in a text field other than the composer and the terminal. */
  unsaved: boolean;
}

/**
 * When the panel reloads onto another build: once the owner has nothing a reload would
 * lose, at once on the first connection since the page loaded (nothing done there yet) or
 * with the page in the background, and otherwise the next time the page goes to the background.
 */
export function reloadWhen({ first, hidden, unsaved }: ReloadState): 'now' | 'when-hidden' | 'when-saved' {
  if (unsaved) return 'when-saved';
  return first || hidden ? 'now' : 'when-hidden';
}
