import type { SessionInfo } from '../../shared/types.js';

// A space's mascot palette is kept by machine and space name (settings.ts), so a rename the hub
// sees must carry the entry over: the owner renames a space from the panel or with tmux's own key,
// and in both the session keeps its `id` and `created` while its name changes.

/**
 * The spaces of a machine that were renamed between two of its snapshots: those with the same
 * `id` and `created` (the pair that tells a session apart from one of a later tmux server) and
 * another name. A new space, a removed one and one of another tmux server are not renames.
 */
export function renamedSpaces(before: readonly SessionInfo[], after: readonly SessionInfo[]): { from: string; to: string }[] {
  const names = new Map(before.map((s) => [`${s.id}\t${s.created}`, s.name]));
  const renamed: { from: string; to: string }[] = [];
  for (const s of after) {
    const from = names.get(`${s.id}\t${s.created}`);
    if (from !== undefined && from !== s.name) renamed.push({ from, to: s.name });
  }
  return renamed;
}
