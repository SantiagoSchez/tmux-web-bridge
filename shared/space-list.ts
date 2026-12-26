// What the panel's one list of spaces and the «Máquinas» block under it say, which machine its
// «Programar mensaje» starts on, and what moving a space of the list asks the hub.

import { agoText } from './ago.js';
import type { SpaceRef } from './space-order.js';
import type { HostInfo } from './types.js';

/** What the line under a machine's name says while it shows no load. */
export function machineStatusText(host: Pick<HostInfo, 'status' | 'offlineSince'>, now: number): string {
  if (host.status === 'ok') return 'conectada';
  if (host.status === 'connecting') return 'conectando…';
  const since = host.offlineSince;
  return since === undefined || now - since < 60_000 ? 'sin conexión' : `sin conexión ${agoText(since, now)}`;
}

/** The notice above the spaces for a machine out of reach, after its name; `hidden` of its spaces left the list. */
export function offlineNoticeText(hidden: number): string {
  if (hidden === 0) return 'sin conexión';
  return `sin conexión: ${hidden === 1 ? 'su espacio no se ve' : `sus ${hidden} espacios no se ven`}`;
}

/**
 * Whether the list tells that a machine is out of reach: once its spaces left it (the hub holds them
 * for a minute, so a short drop shows none), unless the owner closed that notice.
 */
export function showsOfflineNotice(host: Pick<HostInfo, 'status' | 'sessions' | 'offlineNoticeClosed'>): boolean {
  return host.status === 'error' && host.sessions.length === 0 && !host.offlineNoticeClosed;
}

/** What the folded «Máquinas» says of its machines. */
export function connectedSummary(hosts: readonly Pick<HostInfo, 'status'>[]): string {
  const connected = hosts.filter((h) => h.status === 'ok').length;
  return connected === hosts.length ? `${connected} conectadas` : `${connected} de ${hosts.length} conectadas`;
}

/**
 * The machine «Programar mensaje» of the list's head starts on: that of the open window (`open`),
 * connected or not; with none open, or its machine gone, the first connected one, else the first.
 */
export function schedulingMachine<T extends Pick<HostInfo, 'id' | 'status'>>(hosts: readonly T[], open: string | null): T | undefined {
  return hosts.find((h) => h.id === open) ?? hosts.find((h) => h.status === 'ok') ?? hosts[0];
}

/**
 * The move of `space` to `index` of the listed spaces (their count: the end), as the hub takes it: the
 * space it goes ahead of, null for last. Null when it would stay where it is, so nothing is sent.
 */
export function spaceMoveTo(listed: readonly SpaceRef[], space: SpaceRef, index: number): { before: SpaceRef | null } | null {
  const from = listed.findIndex((e) => e.host === space.host && e.name === space.name);
  if (from < 0 || index < 0 || index > listed.length || index === from || index === from + 1) return null;
  const to = listed[index];
  return { before: to ? { host: to.host, name: to.name } : null };
}
