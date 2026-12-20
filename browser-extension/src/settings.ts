import { agentMemory, placeMemory } from './logic';
import type { Memory, PlaceMemory, Settings } from './types';

const DEFAULTS: Settings = { hubUrl: '', hubToken: '' };

export async function loadSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.local.get('settings');
  const saved = (settings ?? {}) as Partial<Settings>;
  return { hubUrl: saved.hubUrl ?? DEFAULTS.hubUrl, hubToken: saved.hubToken ?? DEFAULTS.hubToken };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ settings });
}

export async function loadMemory(): Promise<Memory> {
  const { memory } = await chrome.storage.local.get('memory');
  const m = (memory ?? {}) as { places?: Record<string, unknown>; skipPermissions?: unknown; worktree?: unknown; agents?: unknown };
  const places: Record<string, PlaceMemory> = {};
  for (const [place, raw] of Object.entries(m.places ?? {})) {
    const p = placeMemory(raw);
    if (p) places[place] = p;
  }
  return { places, skipPermissions: m.skipPermissions === true, worktree: m.worktree === true, agents: agentMemory(m.agents) };
}

export async function saveMemory(memory: Memory): Promise<void> {
  await chrome.storage.local.set({ memory });
}

/** The match pattern of the panel's origin, for chrome.permissions. */
export function hubPattern(hubUrl: string): string {
  return `${new URL(hubUrl).origin}/*`;
}
