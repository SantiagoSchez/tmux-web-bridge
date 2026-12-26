import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bySpaceOrder } from '../../shared/list-order.js';
import { moveSpaceBefore, type SpaceRef } from '../../shared/space-order.js';
import type { HostInfo, SessionInfo } from '../../shared/types.js';

// The panel's one list of the spaces of every machine, in the order the owner set by hand. The hub
// keeps it, since no tmux holds every machine's spaces, and no machine's tmux is told of it.

/** What a move of or before a space the order no longer has answers. */
export const SPACE_LIST_CHANGED = 'La lista de espacios ha cambiado: vuelve a intentarlo';

interface Entry extends SpaceRef {
  /** `id` and `created` tell the session apart from one of a later tmux server, and survive a rename. */
  id: string;
  created: number;
  /** Its tmux ended or started again and it has not come back: it keeps its place, and no device knows of it. */
  away?: true;
}

const isEntry = (v: unknown): v is Entry => {
  const e = v as Partial<Entry> | null;
  return typeof e?.host === 'string' && typeof e.name === 'string' && typeof e.id === 'string' && typeof e.created === 'number';
};

/**
 * The move a `moveSpace` message of the panel asks for, or null when a machine is not one of the
 * hub's, a name is not a string of 1 to 256 characters or `before` is neither a space nor null.
 */
export function spaceMove(
  msg: { host?: unknown; session?: unknown; before?: unknown },
  knownHost: (id: string) => boolean,
): { space: SpaceRef; before: SpaceRef | null } | null {
  const ref = (host: unknown, name: unknown): SpaceRef | null =>
    typeof host === 'string' && knownHost(host) && typeof name === 'string' && name !== '' && name.length <= 256 ? { host, name } : null;
  const space = ref(msg.host, msg.session);
  if (!space) return null;
  if (msg.before === null) return { space, before: null };
  const to = typeof msg.before === 'object' ? (msg.before as { host?: unknown; name?: unknown }) : null;
  const before = to && ref(to.host, to.name);
  return before ? { space, before } : null;
}

/** The order of every machine's spaces, kept in `dataDir/space-order.json`. */
export class SpaceOrder {
  private readonly path: string;
  private entries: Entry[] = [];
  /** Machines a space of which has entered the order: their later ones go last. */
  private seen = new Set<string>();

  constructor(
    dataDir: string,
    /** The machines' ids in the panel's order, which places a machine's first spaces. */
    private readonly hostOrder: () => string[],
  ) {
    this.path = join(dataDir, 'space-order.json');
    try {
      const saved = existsSync(this.path) ? (JSON.parse(readFileSync(this.path, 'utf8')) as { entries?: unknown; seen?: unknown }) : {};
      if (Array.isArray(saved.entries)) this.entries = saved.entries.filter(isEntry);
      if (Array.isArray(saved.seen)) this.seen = new Set(saved.seen.map(String));
    } catch {
      /* unreadable: the machines' readings fill it again */
    }
  }

  /** The spaces the devices are told of, in order. */
  get list(): SpaceRef[] {
    return this.entries.filter((e) => !e.away).map(({ host, name }) => ({ host, name }));
  }

  /**
   * Brings a machine's spaces up to date from a reading of it; one that is not connected says
   * nothing about them. True when `list` changed.
   */
  see(info: HostInfo): boolean {
    if (info.status !== 'ok') return false;
    const list = JSON.stringify(this.list);
    const state = this.state();
    const sessions = [...info.sessions].sort(bySpaceOrder);
    const same = (e: Entry, s: SessionInfo) => e.id === s.id && e.created === s.created;

    // None of the sessions it had: its tmux ended or is another one, which may restore them by name.
    const open = this.entries.filter((e) => e.host === info.id && !e.away);
    if (open.length && !open.some((e) => sessions.some((s) => same(e, s)))) {
      const names = new Set(sessions.map((s) => s.name));
      this.entries = this.entries.filter((e) => e.host !== info.id || !e.away || names.has(e.name));
      for (const e of this.entries) if (e.host === info.id) e.away = true;
    }

    // Every match by session first, so a new space never takes the entry of a renamed one by name.
    const mine = this.entries.filter((e) => e.host === info.id);
    const taken = new Map<Entry, SessionInfo>();
    const fresh: SessionInfo[] = [];
    const unmatched = sessions.filter((s) => {
      const entry = mine.find((e) => same(e, s));
      if (entry) taken.set(entry, s);
      return !entry;
    });
    for (const s of unmatched) {
      const entry = mine.find((e) => !taken.has(e) && e.name === s.name);
      if (entry) taken.set(entry, s);
      else fresh.push(s);
    }
    for (const [entry, s] of taken) {
      Object.assign(entry, { name: s.name, id: s.id, created: s.created });
      delete entry.away;
    }

    // Gone from a tmux that is still the same: closed. An away one whose name another space has now goes too.
    const names = new Set(sessions.map((s) => s.name));
    this.entries = this.entries.filter((e) => e.host !== info.id || taken.has(e) || (e.away === true && !names.has(e.name)));

    this.insert(info.id, fresh.map((s) => ({ host: info.id, name: s.name, id: s.id, created: s.created })));
    if (this.state() !== state) this.save();
    return JSON.stringify(this.list) !== list;
  }

  /**
   * Moves a space ahead of another (null: last). True when `list` changed; throws when either is
   * not in it.
   */
  move(space: SpaceRef, before: SpaceRef | null): boolean {
    const list = this.list;
    const known = (ref: SpaceRef) => list.some((e) => e.host === ref.host && e.name === ref.name);
    if (!known(space) || (before && !known(before))) throw new Error(SPACE_LIST_CHANGED);
    // Judged on what the devices see: passing only an away space moves nothing for them.
    if (!moveSpaceBefore(list, space, before)) return false;
    this.entries = moveSpaceBefore(this.entries, space, before) ?? this.entries;
    this.save();
    return true;
  }

  /** A machine left the hub: its spaces go, and one added again with the same id is a new one. */
  forget(id: string): void {
    this.entries = this.entries.filter((e) => e.host !== id);
    this.seen.delete(id);
    this.save();
  }

  /**
   * A space goes last, except a machine's first ones: ahead of those of the machines listed after it.
   * A reading with none does not count as the first: a machine just restarted connects before its
   * spaces are restored.
   */
  private insert(host: string, entries: Entry[]): void {
    if (!entries.length) return;
    let at = -1;
    if (!this.seen.has(host)) {
      const order = this.hostOrder();
      const rank = order.indexOf(host);
      at = this.entries.findIndex((e) => order.indexOf(e.host) > rank);
      this.seen.add(host);
    }
    this.entries.splice(at < 0 ? this.entries.length : at, 0, ...entries);
  }

  private state(): string {
    return JSON.stringify({ entries: this.entries, seen: [...this.seen] }, null, 2);
  }

  /** A failed write stays in memory: `see` runs in a machine's listener, where an error would end the hub. */
  private save(): void {
    const tmp = `${this.path}.tmp`;
    try {
      writeFileSync(tmp, this.state());
      renameSync(tmp, this.path);
    } catch (err) {
      console.warn(`[space-order] no se pudo guardar ${this.path}: ${(err as Error).message}`);
    }
  }
}
