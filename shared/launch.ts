// What the hub, the panel and the browser extension share about launching a Claude on any
// work item (a Trello card, a GitHub issue): the folders a task can go in on a machine, and the
// comment left on the item. The extension bundles this file; the rest import it.

import type { ExtHostTargets, ExtLaunchResult } from './types.js';

/**
 * The space twb opens for a folder: tmux rejects '.' and ':' in session names, and from tmux 3.8
 * control characters too. The folder's spaces are kept, or `end  ` would be taken for the open
 * space of its sibling `end`.
 */
export function spaceName(name: string): string {
  return name.replace(/[.:\p{Cc}]/gu, '-');
}

/** One folder of the destination's folder list. */
export interface Destination {
  /** Stable across restarts (a folder by its path), for remembering it. */
  key: string;
  label: string;
  target: { folder: string; sub?: string };
}

export interface DestinationGroup {
  label: string;
  items: Destination[];
}

/**
 * The folders of «Nuevo espacio» a task can go in: each with subfolders as a group of its
 * own, the loose ones together. With `tagOpen`, those whose space is open say so.
 */
export function folderGroups(host: ExtHostTargets, tagOpen = true): DestinationGroup[] {
  const open = new Set(host.spaces.map((s) => s.name));
  const tag = (name: string) => (tagOpen && open.has(spaceName(name)) ? ' · abierto' : '');
  const groups: DestinationGroup[] = [];
  const loose: Destination[] = [];
  for (const f of host.folders ?? []) {
    if (f.missing) continue;
    if (f.subfolders) {
      if (!f.children.length) continue;
      groups.push({
        label: `${f.name} (carpetas)`,
        items: f.children.map((c) => ({ key: `sub:${f.path}\n${c}`, label: `${c}${tag(c)}`, target: { folder: f.path, sub: c } })),
      });
    } else {
      loose.push({ key: `folder:${f.path}`, label: `${f.name}${tag(f.name)}`, target: { folder: f.path } });
    }
  }
  if (loose.length) groups.push({ label: 'Carpetas', items: loose });
  return groups;
}

/** A folder's key in the folder list: its path, or the folder with subfolders and the one inside it. */
export function folderKey(t: { folder: string; sub?: string }): string {
  return t.sub ? `sub:${t.folder}\n${t.sub}` : `folder:${t.folder}`;
}

/** The folder a task goes in, from its key in the list; undefined when the machine no longer has it. */
export function folderTarget(host: ExtHostTargets, key: string): { folder: string; sub?: string } | undefined {
  return key ? folderGroups(host).flatMap((g) => g.items).find((d) => d.key === key)?.target : undefined;
}

/** The comment left on the Trello card a task runs on (an issue gets `issueCommentText`). */
export function commentText(r: Pick<ExtLaunchResult, 'hostName' | 'space' | 'windowName'>): string {
  return `🤖 Lanzada en ${r.hostName} › ${r.space} · ventana «${r.windowName}»`;
}
