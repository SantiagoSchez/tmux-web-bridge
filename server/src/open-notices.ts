// The notices still open: what each push depends on and which browsers show it, so that it can be
// closed once resolved. Kept in dataDir/push-notices.json, so a restart loses none.

import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PaneState } from '../../shared/types.js';
import { PRIO } from '../../shared/window-details.js';

/** What a notice depends on: it is resolved once this no longer waits for the owner. */
export type NoticeAbout =
  | { kind: 'pane'; host: string; serverPid: number | null; pane: string; state: PaneState }
  | { kind: 'message' | 'launch'; id: number }
  | { kind: 'activity' };

const FILE = 'push-notices.json';

/** One push that closes once resolved, identified by its time. */
interface Notice {
  at: number;
  tag: string;
  about: NoticeAbout;
  /** The browsers that accepted it and may still show it. */
  devices: Set<string>;
  resolved: boolean;
  /** While its push is on its way, the browsers that already said it is gone; null once it ended. */
  goneMeanwhile: Set<string> | null;
}

/** A notice as the file keeps it. */
interface Saved {
  at: number;
  tag: string;
  about: NoticeAbout;
  devices: string[];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

function isAbout(about: unknown): about is NoticeAbout {
  if (!isObject(about)) return false;
  const { kind, host, serverPid, pane, state, id } = about;
  if (kind === 'pane') {
    return typeof host === 'string' && typeof pane === 'string' && (serverPid === null || Number.isFinite(serverPid)) && typeof state === 'string' && Object.hasOwn(PRIO, state);
  }
  if (kind === 'message' || kind === 'launch') return Number.isFinite(id);
  return kind === 'activity';
}

/** Whether an entry of the file has the shape of a notice. */
function isSaved(entry: unknown): entry is Saved {
  if (!isObject(entry)) return false;
  const { at, tag, about, devices } = entry;
  return Number.isFinite(at) && typeof tag === 'string' && isAbout(about) && Array.isArray(devices) && devices.every((d) => typeof d === 'string');
}

/**
 * The open notices, and the resolved ones still waiting for their closing push (in memory only).
 * Events: 'change', when a notice is opened or leaves the list.
 */
export class OpenNotices extends EventEmitter {
  private readonly file: string;
  private readonly notices = new Map<number, Notice>();
  /** The last time handed out. */
  private last = 0;

  constructor(
    dataDir: string,
    private readonly now: () => number = Date.now,
  ) {
    super();
    this.file = join(dataDir, FILE);
    this.load();
  }

  /** Records a notice of `tag` about to be pushed, and returns its time. */
  open(tag: string, about: NoticeAbout): number {
    const at = this.tick();
    this.notices.set(at, { at, tag, about, devices: new Set(), resolved: false, goneMeanwhile: new Set() });
    this.save();
    this.emit('change');
    return at;
  }

  /** The push service of `endpoint` accepted the notice of `at`, which takes the place of the older ones of its tag there. */
  accepted(at: number, endpoint: string): void {
    const notice = this.notices.get(at);
    if (!notice) return;
    for (const older of this.notices.values()) if (older.tag === notice.tag && older.at < at) this.leave(older, endpoint);
    if (notice.goneMeanwhile?.has(endpoint)) return;
    notice.devices.add(endpoint);
    this.save();
  }

  /** The push of the notice of `at` ended: with no browser showing it, it is dropped. */
  sent(at: number): void {
    const notice = this.notices.get(at);
    if (!notice) return;
    notice.goneMeanwhile = null;
    if (!notice.devices.size) this.forget(notice);
  }

  /** Resolves the open notices `resolved` names, and returns them: each is still to be closed. */
  settle(resolved: (about: NoticeAbout) => boolean): { tag: string; at: number }[] {
    const named = [...this.notices.values()].filter((n) => !n.resolved && resolved(n.about));
    for (const notice of named) {
      notice.resolved = true;
      if (!notice.devices.size && !notice.goneMeanwhile) this.notices.delete(notice.at);
    }
    if (named.length) {
      this.save();
      this.emit('change');
    }
    return named.map(({ tag, at }) => ({ tag, at }));
  }

  /** Whether what the notice of `at` depends on still waits for the owner. */
  isOpen(at: number): boolean {
    return this.notices.get(at)?.resolved === false;
  }

  /** Whether `endpoint` may still show the notice of `at`. */
  has(at: number, endpoint: string): boolean {
    return this.notices.get(at)?.devices.has(endpoint) ?? false;
  }

  /** `endpoint` was told to close the notice of `at`. */
  closed(at: number, endpoint: string): void {
    const notice = this.notices.get(at);
    if (notice) this.leave(notice, endpoint);
  }

  /** `endpoint` no longer shows the notice of `tag` of `at`, nor an older one. */
  gone(endpoint: string, tag: string, at: number): void {
    for (const notice of this.notices.values()) {
      if (notice.tag !== tag || notice.at > at) continue;
      notice.goneMeanwhile?.add(endpoint);
      this.leave(notice, endpoint);
    }
  }

  /** `endpoint` is no longer subscribed. */
  remove(endpoint: string): void {
    for (const notice of this.notices.values()) this.leave(notice, endpoint);
  }

  /** The panes of `host` with an open notice of `state` for that tmux server: an unknown pid on either side counts as the same one. */
  panes(host: string, serverPid: number | undefined, state: PaneState): string[] {
    const found = new Set<string>();
    for (const { about, resolved } of this.notices.values()) {
      if (resolved || about.kind !== 'pane' || about.host !== host || about.state !== state) continue;
      if (about.serverPid === null || serverPid === undefined || about.serverPid === serverPid) found.add(about.pane);
    }
    return [...found];
  }

  /** The open notices, by their time, and the time of this list: newer than all of them. */
  list(): { open: number[]; at: number } {
    const open = [...this.notices.values()].filter((n) => !n.resolved).map((n) => n.at);
    return { open, at: this.tick() };
  }

  private tick(): number {
    this.last = Math.max(this.now(), this.last + 1);
    return this.last;
  }

  /** Takes `endpoint` out of the notice, and drops one no browser shows and none is about to. */
  private leave(notice: Notice, endpoint: string): void {
    if (!notice.devices.delete(endpoint)) return;
    if (!notice.devices.size && !notice.goneMeanwhile) this.forget(notice);
    else this.save();
  }

  private forget(notice: Notice): void {
    this.notices.delete(notice.at);
    this.save();
    if (!notice.resolved) this.emit('change');
  }

  private load(): void {
    const saved = this.read();
    const entries = saved.filter(isSaved);
    if (entries.length < saved.length) console.warn(`[push] ${FILE}: entradas sin forma de aviso, descartadas: ${saved.length - entries.length}`);
    for (const { at, tag, about, devices } of entries) {
      // One without browsers was on its way when the hub stopped: some may show it, so it stays.
      this.notices.set(at, { at, tag, about, devices: new Set(devices), resolved: false, goneMeanwhile: null });
      this.last = Math.max(this.last, at);
    }
  }

  /** The file's entries, as yet unchecked: none when it is missing or cannot be read. */
  private read(): unknown[] {
    if (!existsSync(this.file)) return [];
    try {
      const saved: unknown = JSON.parse(readFileSync(this.file, 'utf8'));
      if (Array.isArray(saved)) return saved;
    } catch {
      // Told below, as a file that holds no list.
    }
    console.warn(`[push] ${FILE} ilegible: no hay avisos abiertos`);
    return [];
  }

  /** The open ones only. A disk that cannot be written never stops a push. */
  private save(): void {
    const open = [...this.notices.values()].filter((n) => !n.resolved);
    const data: Saved[] = open.map(({ at, tag, about, devices }) => ({ at, tag, about, devices: [...devices] }));
    try {
      const tmp = `${this.file}.tmp`;
      writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
      renameSync(tmp, this.file);
    } catch (err) {
      console.warn(`[push] no se pudo guardar ${FILE}: ${(err as Error).message}`);
    }
  }
}
