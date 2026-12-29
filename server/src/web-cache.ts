// What a browser may keep of the panel the hub serves from web/dist. The shell names the
// hashed files of one build, so a kept copy of it brings that whole build back: Chrome reuses
// a page served with `no-cache` without asking the hub again when it restores it, as an
// installed app does with its own page, and only `no-store` forbids that.

/**
 * The files that name a build, at the top of web/dist: never stored. The panel's shell and the
 * page of the dialog that adds a task, which other programs show in a frame.
 */
const SHELL = new Set(['index.html', 'sw.js', 'manifest.webmanifest', 'launch-dialog.html']);

/**
 * The `Cache-Control` of a file of the panel, by its path relative to web/dist (either
 * separator): the shell is never stored, the hashed files under `assets/` are kept for a
 * year unchanged, and the rest (fonts, icons) is kept but checked with the hub before use.
 */
export function webCacheControl(path: string): string {
  const parts = path.split(/[\\/]/);
  if (parts.length === 1 && SHELL.has(parts[0])) return 'no-store';
  if (parts[0] === 'assets') return 'public, max-age=31536000, immutable';
  return 'no-cache';
}
