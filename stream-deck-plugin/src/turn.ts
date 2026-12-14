import type { StatusPane } from '../../shared/types.js';

// The turn of a Claude key's long press: each one opens the pane after the one the key opened
// last, in the order of urgency, and the first one again after the last.

/** A pane across machines: tmux ids repeat between machines. */
export interface PaneKey {
  host: string;
  pane: string;
}

export const paneKey = (p: StatusPane): PaneKey => ({ host: p.host, pane: p.pane });

/** The pane to open next; the most urgent when the key opened none, or the one it opened no longer waits. */
export function nextInTurn(panes: StatusPane[], last: PaneKey | null): StatusPane | undefined {
  const i = last ? panes.findIndex((p) => p.host === last.host && p.pane === last.pane) : -1;
  return i < 0 ? panes[0] : panes[(i + 1) % panes.length];
}
