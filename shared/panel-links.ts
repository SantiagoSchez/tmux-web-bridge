// The panel's own links, built the same way by the panel (router.ts parses them) and by the
// hub, which hands them to clients outside it (the status route).

/** The hash route of a window, or of one of its panes: #/h/<host>/w/<window>[/p/<pane>], tmux ids without @ and %. */
export function windowHref(host: string, window: string, pane?: string | null): string {
  return `#/h/${encodeURIComponent(host)}/w/${window.slice(1)}${pane ? `/p/${pane.slice(1)}` : ''}`;
}

/** A machine's folder of «Nuevo espacio», and a subfolder of it, as a folder link names them. */
export interface FolderLink {
  host: string;
  folder: string;
  sub?: string;
}

/**
 * The link that opens a folder's space on a machine (web/src/openFolder.ts), as a shortcut key
 * opens it: #/h/<host>/open?folder=<path>[&sub=<name>], each part URL-encoded.
 */
export function folderHref(host: string, folder: string, sub?: string): string {
  return `#/h/${encodeURIComponent(host)}/open?folder=${encodeURIComponent(folder)}${sub ? `&sub=${encodeURIComponent(sub)}` : ''}`;
}

/** The machine, folder and subfolder of a folder link, or null for any other hash. */
export function parseFolderHref(hash: string): FolderLink | null {
  const m = /^#\/h\/([^/?]+)\/open\?(.*)$/.exec(hash);
  if (!m) return null;
  const q = new URLSearchParams(m[2]);
  const folder = q.get('folder');
  if (!folder) return null;
  const sub = q.get('sub');
  return { host: decodeURIComponent(m[1]), folder, ...(sub && { sub }) };
}

/** The protocol the installed panel app registers (web/public/manifest.webmanifest), and its handler's parameter. */
export const PANEL_PROTOCOL = 'web+twb:';
export const PROTOCOL_PARAM = 'open';

/** A panel link (`#/…`) as a `web+twb:` link, which the operating system hands to the installed app. */
export function protocolLink(link: string): string {
  return `${PANEL_PROTOCOL}//panel/${link}`;
}

/**
 * Where the panel goes for a link opened from outside it (the installed app's launch,
 * web/src/launch.ts): its hash, or nowhere for another origin's address and for one with no
 * hash, the app's own address opened from its icon, which keeps the window where it was. A
 * launch through the `web+twb` protocol arrives as the panel's address with the protocol link in
 * PROTOCOL_PARAM, and goes to that link's hash.
 */
export function launchHash(url: string, origin: string): string | null {
  const u = parse(url);
  if (!u || u.origin !== origin) return null;
  const opened = u.searchParams.get(PROTOCOL_PARAM);
  if (opened !== null) {
    const link = parse(opened);
    return link?.protocol === PANEL_PROTOCOL ? link.hash || null : null;
  }
  return u.hash || null;
}

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** The hash route that opens the panel on «Actividad»: where the push of a Gemini limit warning leads. */
export const ACTIVITY_HREF = '#/activity';
