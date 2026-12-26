import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { HostInfo } from '../../shared/types.js';

// The machines whose «sin conexión» notice the owner closed, kept by the hub for every device until
// the machine connects again. A panel that is closed meanwhile learns nothing of it, and
// `offlineSince` starts again with the hub, so only the hub can tell one absence from the next.

/** The closed notices, by machine id, kept in `dataDir/offline-notices.json`. */
export class ClosedNotices {
  private readonly path: string;
  private ids = new Set<string>();

  constructor(dataDir: string) {
    this.path = join(dataDir, 'offline-notices.json');
    try {
      const saved = existsSync(this.path) ? (JSON.parse(readFileSync(this.path, 'utf8')) as { closed?: unknown }) : {};
      if (Array.isArray(saved.closed)) this.ids = new Set(saved.closed.filter((id): id is string => typeof id === 'string'));
    } catch {
      /* unreadable: no notice is closed */
    }
  }

  /** Whether the machine's notice is closed. */
  has(id: string): boolean {
    return this.ids.has(id);
  }

  /** Closes the notice of a machine out of reach; one that connected meanwhile has none. True when it changed. */
  close(info: HostInfo): boolean {
    if (info.status !== 'error' || this.ids.has(info.id)) return false;
    this.ids.add(info.id);
    this.save();
    return true;
  }

  /** A reading of a machine: one that connected shows its notice again the next time. True when it changed. */
  see(info: HostInfo): boolean {
    return info.status === 'ok' && this.drop(info.id);
  }

  /** A machine left the hub: one added again with the same id is a new one. */
  forget(id: string): void {
    this.drop(id);
  }

  private drop(id: string): boolean {
    if (!this.ids.delete(id)) return false;
    this.save();
    return true;
  }

  /** A failed write stays in memory: `see` runs in a machine's listener, where an error would end the hub. */
  private save(): void {
    const tmp = `${this.path}.tmp`;
    try {
      writeFileSync(tmp, JSON.stringify({ closed: [...this.ids] }, null, 2));
      renameSync(tmp, this.path);
    } catch (err) {
      console.warn(`[offline-notices] no se pudo guardar ${this.path}: ${(err as Error).message}`);
    }
  }
}
