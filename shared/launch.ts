// What the hub, the panel and the browser extension share about launching a Claude on any
// work item (a Trello card, a GitHub issue): the space and the key of a folder a task goes in,
// and the comment left on the item. The extension bundles this file; the rest import it.

import type { ExtLaunchResult } from './types.js';

/**
 * The space twb opens for a folder: tmux rejects '.' and ':' in session names, and from tmux 3.8
 * control characters too. The folder's spaces are kept, or `end  ` would be taken for the open
 * space of its sibling `end`.
 */
export function spaceName(name: string): string {
  return name.replace(/[.:\p{Cc}]/gu, '-');
}

/** A folder's key in the folder list: its path, or the folder with subfolders and the one inside it. */
export function folderKey(t: { folder: string; sub?: string }): string {
  return t.sub ? `sub:${t.folder}\n${t.sub}` : `folder:${t.folder}`;
}

/** The comment left on the Trello card a task runs on (an issue gets `issueCommentText`). */
export function commentText(r: Pick<ExtLaunchResult, 'hostName' | 'space' | 'windowName'>): string {
  return `🤖 Lanzada en ${r.hostName} › ${r.space} · ventana «${r.windowName}»`;
}
