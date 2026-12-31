// What a pane's notice depends on, whether «Pendientes» lists its pane, and when it is resolved (see open-notices.ts).

import type { HostInfo, PaneInfo, PaneState } from '../../shared/types.js';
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

/** The notice's pane in a reading of its machine. A pane id names a pane only on the tmux server that gave it: on another one, the pane is gone. */
function paneOf(host: HostInfo, { pane, serverPid }: PaneNotice): PaneInfo | undefined {
  if (serverPid != null && host.serverPid != null && serverPid !== host.serverPid) return undefined;
  return host.sessions.flatMap((s) => s.windows.flatMap((w) => w.panes)).find((p) => p.id === pane);
}

/**
 * Whether «Pendientes» lists the pane a notice is about, by the current reading of its machine: none of a
 * machine without a good reading, whose panes the hub keeps a while, nor a finished turn that waits on 🤖.
 */
export function paneListed(about: PaneNotice, host: HostInfo | undefined): boolean {
  return host?.status === 'ok' && about.state !== 'idle';
}

/**
 * Whether a pane no longer waits for the owner: its machine left the panel (`host` undefined), the pane
 * is gone, or it shows another state than the notice's, unless both ask something. A machine without a
 * good reading resolves nothing: the hub does not know what it shows. A permission whose menu is still
 * up reads 💬 here whatever the kit marked since (host-permission.ts).
 */
export function paneResolved(about: PaneNotice, host: HostInfo | undefined): boolean {
  if (!host) return true;
  if (host.status !== 'ok') return false;
  const found = paneOf(host, about);
  if (!found) return true;
  return found.state !== about.state && !(asks(found.state) && asks(about.state));
}
