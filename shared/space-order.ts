// The one list of every machine's spaces that the hub keeps and the panel shows: the hub's order
// names each space by machine and name, and here it is read against what the machines report.

import { bySpaceOrder } from './list-order.js';
import type { HostInfo, SessionInfo } from './types.js';

/** A space, named as the order names it: its machine's id and its name. */
export interface SpaceRef {
  host: string;
  name: string;
}

/** A space the panel shows, with its number in the list (not the one its machine's tmux gives it). */
export interface ListedSpace {
  host: HostInfo;
  session: SessionInfo;
  num: number;
}

/**
 * The spaces to show, in `order` and numbered down the whole list. A space of a machine out of reach
 * takes a number without being listed, one a connected machine no longer has is skipped, and one the
 * order does not name yet goes last.
 */
export function listSpaces(order: readonly SpaceRef[], hosts: readonly HostInfo[]): ListedSpace[] {
  const byId = new Map(hosts.map((h) => [h.id, h]));
  const listed: ListedSpace[] = [];
  const named = new Set<SessionInfo>();
  let num = 0;
  for (const entry of order) {
    const host = byId.get(entry.host);
    if (!host) continue;
    const session = host.sessions.find((s) => s.name === entry.name);
    if (session) {
      named.add(session);
      listed.push({ host, session, num: ++num });
    } else if (host.status !== 'ok') num++;
  }
  for (const host of hosts)
    for (const session of [...host.sessions].sort(bySpaceOrder)) if (!named.has(session)) listed.push({ host, session, num: ++num });
  return listed;
}

/** How many spaces of a machine out of reach take a number without showing. */
export function hiddenSpaces(order: readonly SpaceRef[], host: HostInfo): number {
  if (host.status === 'ok') return 0;
  const shown = new Set(host.sessions.map((s) => s.name));
  return order.filter((e) => e.host === host.id && !shown.has(e.name)).length;
}

/**
 * `list` with `space` just ahead of `before` (null: last), for the hub and for the panel before the hub
 * answers. Null when nothing would move: its own place, or either space not in the list.
 */
export function moveSpaceBefore<T extends SpaceRef>(list: readonly T[], space: SpaceRef, before: SpaceRef | null): T[] | null {
  const at = (ref: SpaceRef) => list.findIndex((e) => e.host === ref.host && e.name === ref.name);
  const from = at(space);
  const to = before ? at(before) : list.length;
  // Its own place: before itself, or before the one already after it.
  if (from < 0 || to < 0 || to === from || to === from + 1) return null;
  const moved = list.filter((_, i) => i !== from);
  moved.splice(to > from ? to - 1 : to, 0, list[from]);
  return moved;
}
