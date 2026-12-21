// The folders a launch form offers for a machine, and what it remembers of the choice. Pure:
// the panel's launch fields (web/src/components/LaunchFields.tsx) and its task form feed it
// what /api/targets answers and what the device kept (`taskLaunch` of web/src/prefs.ts).

import type { ExtHostTargets, TaskTarget } from './types.js';

/** A place of a machine where a task can open: an added folder, one inside an added folder with subfolders, or the temporary folder. */
export interface FolderChoice {
  key: string;
  label: string;
  /** The heading it shows under; the temporary folder has none. */
  group?: string;
  target: TaskTarget;
}

/** The key of the temporary folder among the choices. No folder's key looks like it: those are «path\nsub». */
export const TEMP_KEY = 'temp';

/** The key of a target among the choices. */
export function targetKey(t: TaskTarget): string {
  return 'temp' in t ? TEMP_KEY : `${t.folder}\n${t.sub ?? ''}`;
}

/**
 * The choices of a machine: the folders it has (those gone are left out), and, with `temp`, «Carpeta
 * temporal» first, which needs no folder and so is offered on any connected machine.
 */
export function folderChoices(h: ExtHostTargets | undefined, temp: boolean): FolderChoice[] {
  const out: FolderChoice[] = [];
  if (temp && h?.status === 'ok') out.push({ key: TEMP_KEY, label: 'Carpeta temporal', target: { temp: true } });
  for (const f of h?.folders ?? []) {
    if (f.missing) continue;
    if (f.subfolders) for (const c of f.children) out.push({ key: `${f.path}\n${c}`, label: c, group: `${f.name} (carpetas)`, target: { folder: f.path, sub: c } });
    else out.push({ key: `${f.path}\n`, label: f.name, group: 'Carpetas', target: { folder: f.path } });
  }
  return out;
}

/** What the task form remembers per board, repository or email account: the machine, where it went and the last base branch of a worktree. */
export interface TaskLaunchMemory {
  host: string;
  target: TaskTarget;
  base?: string;
}

/**
 * A remembered choice as read back from the device's storage, which may hold one written before the
 * temporary folder existed (a folder) or garbage; undefined when it is no choice.
 */
export function storedTaskLaunch(raw: unknown): TaskLaunchMemory | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { host, target, base } = raw as { host?: unknown; target?: unknown; base?: unknown };
  if (typeof host !== 'string' || typeof target !== 'object' || target === null) return undefined;
  const t = target as { temp?: unknown; folder?: unknown; sub?: unknown };
  const memory = (to: TaskTarget): TaskLaunchMemory => ({ host, target: to, ...(typeof base === 'string' ? { base } : {}) });
  if (t.temp === true) return memory({ temp: true });
  if (typeof t.folder !== 'string') return undefined;
  return memory({ folder: t.folder, ...(typeof t.sub === 'string' ? { sub: t.sub } : {}) });
}
