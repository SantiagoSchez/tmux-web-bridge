import { ALL_ACCOUNTS, folderKey } from './keys.js';
import type { PluginAccount, PluginStatus } from './poll.js';

// What the property inspector's pickers offer, from the hub's latest answer. Pure: the actions
// answer the pickers' datasource requests with these lists.

export interface Choice {
  label: string;
  value: string;
}

/** The list, with the saved value kept at its end when the hub no longer has it. */
function withSaved(items: Choice[], saved: string | undefined, known: boolean): Choice[] {
  if (!saved || items.some((c) => c.value === saved)) return items;
  return [...items, { label: known ? `${saved} (no está)` : saved, value: saved }];
}

export function machineChoices(status: PluginStatus | undefined, saved: string | undefined): Choice[] {
  const items = (status?.machines ?? []).map((m) => ({ label: m.name, value: m.id }));
  return withSaved(items, saved, status !== undefined);
}

/** The space names of the chosen machine, or of every machine, each once and sorted. */
export function spaceChoices(status: PluginStatus | undefined, host: string | undefined, saved: string | undefined): Choice[] {
  const names = new Set((status?.machines ?? []).filter((m) => !host || m.id === host).flatMap((m) => m.panes.map((p) => p.space)));
  const items = [...names].sort((a, b) => a.localeCompare(b)).map((n) => ({ label: n, value: n }));
  return withSaved(items, saved, status !== undefined);
}

export function accountChoices(status: PluginStatus | undefined, saved: string | undefined, label: (a: PluginAccount) => string = (a) => a.alias): Choice[] {
  const items = (status?.accounts ?? []).map((a) => ({ label: label(a), value: a.id }));
  return withSaved(items, saved, status !== undefined);
}

/**
 * The limits key's accounts: «Todas» first, which is never a gone account, and each Gemini
 * account's alias marked. An account that names no agent (an older hub) is Claude Code's.
 */
export function limitsAccountChoices(status: PluginStatus | undefined, saved: string | undefined): Choice[] {
  const named = (a: PluginAccount) => (a.agent === 'agy' ? `${a.alias} (Gemini)` : a.alias);
  return [{ label: 'Todas', value: ALL_ACCOUNTS }, ...accountChoices(status, saved === ALL_ACCOUNTS ? undefined : saved, named)];
}

/** The folders of «Nuevo espacio» of the chosen machine, a folder with subfolders marked so. */
export function folderChoices(status: PluginStatus | undefined, host: string | undefined, saved: string | undefined): Choice[] {
  const machine = status?.machines.find((m) => m.id === host);
  const items = (machine?.folders ?? []).map((f) => ({ label: f.subfolders ? `${f.name} (subcarpetas)` : f.name, value: folderKey(f) }));
  return withSaved(items, saved, status !== undefined);
}
