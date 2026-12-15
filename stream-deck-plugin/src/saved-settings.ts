import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { posix, win32 } from 'node:path';
import type { GlobalSettings } from './hub.js';

// A copy of the plugin's global settings in a file of the owner's own folder: the Stream Deck app
// deletes a plugin's global settings when it is uninstalled, and a reinstall would ask for the hub
// and the token again. Only what the owner types is kept, readable only by the owner.

/** The global settings the file keeps, each only when set. */
// A type, not an interface: the SDK's setGlobalSettings takes it as a JSON object.
export type SavedSettings = {
  hubUrl?: string;
  token?: string;
  openIn?: string;
};

const FIELDS = ['hubUrl', 'token', 'openIn'] as const;

/** The file, in the platform's per-user application data folder. */
export function settingsFile(platform: NodeJS.Platform, env: Readonly<Record<string, string | undefined>>, home: string): string {
  if (platform === 'win32') return win32.join(env.APPDATA || win32.join(home, 'AppData', 'Roaming'), 'twb', 'stream-deck.json');
  if (platform === 'darwin') return posix.join(home, 'Library', 'Application Support', 'twb', 'stream-deck.json');
  return posix.join(env.XDG_CONFIG_HOME || posix.join(home, '.config'), 'twb', 'stream-deck.json');
}

/** The fields of the global settings the file keeps: the non-empty strings among them. */
function toSaved(s: GlobalSettings | SavedSettings): SavedSettings {
  const out: SavedSettings = {};
  for (const k of FIELDS) {
    const v: unknown = s[k];
    if (typeof v === 'string' && v !== '') out[k] = v;
  }
  return out;
}

/** The file's settings, or null when it is missing, unreadable or not a settings object. */
export function readSaved(file: string): SavedSettings | null {
  try {
    const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
    return typeof data === 'object' && data !== null && !Array.isArray(data) ? toSaved(data as SavedSettings) : null;
  } catch {
    return null;
  }
}

/**
 * Writes the settings to the file when they differ from what it holds: whether it wrote. The file
 * is replaced whole, through a temporary file, with mode 0600 in a folder of mode 0700. Throws
 * when it cannot write.
 */
export function keepSaved(file: string, s: GlobalSettings | SavedSettings): boolean {
  const next = JSON.stringify(toSaved(s));
  const current = readSaved(file);
  if (current !== null && JSON.stringify(current) === next) return false;
  const dir = file.slice(0, Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\')));
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, next, { mode: 0o600 });
  chmodSync(tmp, 0o600);
  renameSync(tmp, file);
  return true;
}

/**
 * The settings the plugin starts with: the file's when its global settings have neither a hub nor
 * a token and the file has one (a reinstall), which the plugin then restores into its global
 * settings; its global settings otherwise, the owner's latest edit.
 */
export function startSettings(global: GlobalSettings, saved: SavedSettings | null): { settings: SavedSettings; restore: true } | { settings: GlobalSettings; restore: false } {
  const set = (s: GlobalSettings | SavedSettings) => Boolean(toSaved(s).hubUrl || toSaved(s).token);
  if (!set(global) && saved && set(saved)) return { settings: saved, restore: true };
  return { settings: global, restore: false };
}
