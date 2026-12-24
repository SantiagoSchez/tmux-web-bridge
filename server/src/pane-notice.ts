// What a pane's notice depends on, and when it is resolved (see open-notices.ts).

import type { HostInfo, PaneState } from '../../shared/types.js';
import type { PaneNotice } from './push.js';

/** What a pane's notice can be about. */
export type AlertState = 'question' | 'attention' | 'done';

/**
 * The state the notice of `alert` waits on, from the reading of its pane taken as it is sent. It is
 * the alert's own, except for a finished turn whose pane already shows 🤖 in a good reading: tmux
 * had it in front, so it never gets the ✅ to wait on.
 */
export function noticeState(alert: AlertState, paneState: PaneState | null, status: HostInfo['status']): PaneState {
  return alert === 'done' && status === 'ok' && paneState === 'idle' ? 'idle' : alert;
}

/** A question and a permission request turn into each other while they wait for the same answer. */
const asks = (state: PaneState | null): boolean => state === 'question' || state === 'attention';

/**
 * Whether a pane no longer waits for the owner: its machine left the panel (`host` undefined), the pane
 * is gone, or it shows another state than the notice's, unless both ask something. A machine without a
 * good reading resolves nothing: the hub does not know what it shows.
 */
export function paneResolved({ pane, state }: PaneNotice, host: HostInfo | undefined): boolean {
  if (!host) return true;
  if (host.status !== 'ok') return false;
  const found = host.sessions.flatMap((s) => s.windows.flatMap((w) => w.panes)).find((p) => p.id === pane);
  if (!found) return true;
  return found.state !== state && !(asks(found.state) && asks(state));
}
