// The one list of every machine's spaces that the hub keeps and the panel shows: the hub's order
// names each space by machine and name, and here it is read against what the machines report.

import { bySpaceOrder } from './list-order.js';
import type { HostInfo, SessionInfo, WindowInfo } from './types.js';

/** A space, named as the order names it: its machine's id and its name. */
export interface SpaceRef {
  host: string;
  name: string;
}

/**
 * The space an agent is in as `machine` reads now, `from` being where it was when it asked, at
 * `askedAt` (epoch ms): the one its window is in; with the window gone, the space of its old name,
 * unless that one is newer than the asking and so another space. Null when it cannot be told.
 */
export function spaceOfAgent(machine: HostInfo | undefined, from: { serverPid: number | null; window: string | null; space: string }, askedAt: number): SpaceRef | null {
  if (machine?.status !== 'ok') return null;
  const holding = from.serverPid !== null && from.serverPid === machine.serverPid ? machine.sessions.filter((s) => s.windows.some((w) => w.id === from.window)) : [];
  const session =
    holding.find((s) => s.name === from.space) ?? holding[0] ?? machine.sessions.find((s) => s.name === from.space && s.created * 1000 <= askedAt);
  return session ? { host: machine.id, name: session.name } : null;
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

/** A space, or one of its windows, as its number in the list names it: «4» or «4.3». */
export interface SpaceNumber {
  space: number;
  /** tmux's window index; missing when only the space is named. */
  window?: number;
}

/** The number `raw` writes, up to four digits and, after a point, up to four more; null for anything else. */
export function parseSpaceNumber(raw: string): SpaceNumber | null {
  const match = /^([0-9]{1,4})(?:\.([0-9]{1,4}))?$/.exec(raw);
  if (!match) return null;
  const [, space, window] = match;
  return window === undefined ? { space: Number(space) } : { space: Number(space), window: Number(window) };
}

/**
 * What a number names in the list: the window, the one of its space when only the space is named and
 * it has one; else no space of that number, no window of that index in it, or several windows with
 * none named. All but «no space» carry the space.
 */
export type AtNumber = { kind: 'no-space' } | ({ kind: 'found'; window: WindowInfo } & ListedSpace) | ({ kind: 'no-window' | 'several' } & ListedSpace);

/** What `n` names in `list` (listSpaces): nothing in a space of a machine out of reach, though it keeps its number. */
export function atNumber(list: readonly ListedSpace[], n: SpaceNumber): AtNumber {
  const listed = list.find((s) => s.num === n.space);
  // A machine in error keeps listing its spaces for a while, and none of them can be reached.
  if (listed?.host.status !== 'ok') return { kind: 'no-space' };
  const { windows } = listed.session;
  if (n.window === undefined && windows.length > 1) return { kind: 'several', ...listed };
  const window = n.window === undefined ? windows[0] : windows.find((w) => w.index === n.window);
  return window ? { kind: 'found', ...listed, window } : { kind: 'no-window', ...listed };
}

/** The number «2.3» of the window `window` of machine `host`, in the first space of `list` that holds it; null when none does. */
export function numberOfWindow(list: readonly ListedSpace[], host: string, window: string): string | null {
  for (const listed of list) {
    if (listed.host.id !== host) continue;
    const found = listed.session.windows.find((w) => w.id === window);
    if (found) return `${listed.num}.${found.index}`;
  }
  return null;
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

/**
 * `list` with `space` right below `parent`'s and the spaces already `placed` there for it, where a
 * space opened for an agent goes; added when the list does not hold it. Null when nothing would
 * change, or there is no `parent` to go below.
 */
export function placeAfter<T extends SpaceRef>(list: readonly T[], space: T, parent: SpaceRef, placed: readonly SpaceRef[]): T[] | null {
  const same = (a: SpaceRef) => (b: SpaceRef) => a.host === b.host && a.name === b.name;
  if (same(space)(parent)) return null;
  const moved = list.filter((e) => !same(space)(e));
  let at = moved.findIndex(same(parent));
  if (at < 0) return null;
  while (at + 1 < moved.length && placed.some(same(moved[at + 1]))) at++;
  moved.splice(at + 1, 0, list.find(same(space)) ?? space);
  return moved.length === list.length && moved.every((e, i) => e === list[i]) ? null : moved;
}
