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
 * the same or unknown, nor when this tab already reloaded for that build (`reloadedFor`) and
 * still runs another, as a browser that hands back the old copy again would leave it.
 */
export function reloadFor(own: string[], served: string[], reloadedFor: string | null): string | null {
  if (!otherBuild(own, served)) return null;
  const key = buildKey(served);
  return key === reloadedFor ? null : key;
}

/** What holds a reload: the first connection since the page loaded, the page in the background, unsaved file tabs. */
export interface ReloadState {
  first: boolean;
  hidden: boolean;
  edited: boolean;
}

/**
 * When the panel reloads onto another build: once no file tab holds unsaved changes, at
 * once on the first connection since the page loaded (nothing done there yet) or with the
 * page in the background, and otherwise the next time the page goes to the background.
 */
export function reloadWhen({ first, hidden, edited }: ReloadState): 'now' | 'when-hidden' | 'when-saved' {
  if (edited) return 'when-saved';
  return first || hidden ? 'now' : 'when-hidden';
}
