import { isPalette } from '../../shared/mascot-palettes.js';
import type { HostInfo, SessionInfo } from '../../shared/types.js';

// A space's mascot palette is kept by its name (settings.ts), so a rename the hub sees must carry
// it over to the new one: the owner renames a space from the panel or with tmux's own key, and in
// both the session keeps its `id` and `created` while its name changes.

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

/**
 * What the hub remembers to find the renames of every machine: its last connected snapshot,
 * kept across a disconnection, so a space renamed while the machine was out of reach is found
 * when it comes back.
 */
export class SpaceRenames {
  private readonly last = new Map<string, readonly SessionInfo[]>();

  /**
   * The renames a machine's new snapshot shows since its last connected one. A snapshot that is
   * not connected gives none and does not replace the last connected one; the first one a
   * machine gives has nothing to compare with.
   */
  see(info: HostInfo): { from: string; to: string }[] {
    if (info.status !== 'ok') return [];
    const before = this.last.get(info.id);
    this.last.set(info.id, info.sessions);
    return before ? renamedSpaces(before, info.sessions) : [];
  }

  /**
   * The names of the spaces in the last connected snapshot of every machine but `id`, also of
   * one that is disconnected now.
   */
  elsewhere(id: string): Set<string> {
    return new Set([...this.last].flatMap(([other, sessions]) => (other === id ? [] : sessions.map((s) => s.name))));
  }

  /** A machine left the hub: its last snapshot goes, so one added again with the same id starts with none. */
  forget(id: string): void {
    this.last.delete(id);
  }
}

/**
 * The choice a `spacePalette` message of the panel makes: the space's name and the palette, or
 * null when the name is not a string of 1 to 256 characters or the palette is not a number from
 * 1 to 20.
 */
export function spacePaletteChoice(msg: { session?: unknown; palette?: unknown }): { session: string; palette: number } | null {
  const { session, palette } = msg;
  if (typeof session !== 'string' || session === '' || session.length > 256) return null;
  if (!isPalette(palette)) return null;
  return { session, palette };
}
