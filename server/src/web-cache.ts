// What a browser may keep of the panel the hub serves from web/dist. The shell names the
// hashed files of one build, so a kept copy of it brings that whole build back: Chrome reuses
// a page served with `no-cache` without asking the hub again when it restores it, as an
// installed app does with its own page, and only `no-store` forbids that. The dialog the
// other programs show (launch-dialog.html) also carries the policy that keeps it off the
// hub: with no request allowed, it can only talk to who frames it.

/** The page of the dialog that adds a task, which programs outside the panel show in a frame. */
const DIALOG = 'launch-dialog.html';

/** The files that name a build, at the top of web/dist: never stored. */
const SHELL = new Set(['index.html', 'sw.js', 'manifest.webmanifest', DIALOG]);

// No `frame-ancestors`: any client may show the dialog, and alone it has nothing to show.
const DIALOG_POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'";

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

/** The headers the hub sends with a file of web/dist, by its path relative to it. */
export function webHeaders(path: string): Record<string, string> {
  const headers: Record<string, string> = { 'Cache-Control': webCacheControl(path) };
  if (path === DIALOG) headers['Content-Security-Policy'] = DIALOG_POLICY;
  return headers;
}
