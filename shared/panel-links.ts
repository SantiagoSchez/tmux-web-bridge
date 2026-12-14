// The panel's own links, built the same way by the panel (router.ts parses them) and by the
// hub, which hands them to clients outside it (the status route).

/** The hash route of a window, or of one of its panes: #/h/<host>/w/<window>[/p/<pane>], tmux ids without @ and %. */
export function windowHref(host: string, window: string, pane?: string | null): string {
  return `#/h/${encodeURIComponent(host)}/w/${window.slice(1)}${pane ? `/p/${pane.slice(1)}` : ''}`;
}
