import { randomBytes } from 'node:crypto';
import type { PanePreview, PreviewsResponse } from '../../shared/types.js';
import type { HostMonitor } from './host.js';
import type { TallWindows } from './tall-window.js';

/** A capture younger than this is served as is: the grid polls every 2 s, maybe from several browsers. */
const FRESH_MS = 1500;

interface Entry extends PanePreview {
  rev: number;
}

/** The one pane a browser asks the screen of. */
export interface PaneKey {
  host: string;
  pane: string;
}

/** The `pane=<machine>:<pane>` of GET /api/previews, or null when it is not written so. */
export function paneKey(value: unknown): PaneKey | null {
  const m = typeof value === 'string' ? /^([^:]+):(%\d+)$/.exec(value) : null;
  return m ? { host: m[1], pane: m[2] } : null;
}

/**
 * Screens of the panes, taken on demand while some browser shows them: every one for the
 * windows grid, or a single one for the detail of a task. One tmux command per host captures
 * all the panes asked for; each pane keeps the revision of its last change, so a browser only
 * downloads what changed since its previous poll.
 */
export class PreviewCache {
  /** Starts at the clock so revisions keep growing across hub restarts. */
  private rev = Date.now();
  private readonly entries = new Map<string, Map<string, Entry>>();
  /** The panes asked for one at a time, by "host:%pane": apart from the grid's, with a freshness of their own. */
  private readonly watched = new Map<string, Entry>();
  private readonly takenAt = new Map<string, number>();
  private readonly inflight = new Map<string, Promise<void>>();
  /** Line that precedes each pane's capture; random, so no screen can fake it. */
  private readonly mark = `twb-preview-${randomBytes(6).toString('hex')}`;

  constructor(
    private readonly hosts: Map<string, HostMonitor>,
    private readonly windows: TallWindows,
  ) {}

  /** The screens that changed after `since`: of every pane, or of the one of `only`, which is not alive when it is gone. */
  async get(since: number, only?: PaneKey): Promise<PreviewsResponse> {
    if (only) return this.one(since, only);
    await Promise.all([...this.hosts.values()].map((h) => this.refresh(h)));
    const panes: Record<string, PanePreview> = {};
    const alive: string[] = [];
    for (const [hostId, map] of this.entries) {
      for (const [paneId, { rev, ...preview }] of map) {
        const key = `${hostId}:${paneId}`;
        alive.push(key);
        if (rev > since) panes[key] = preview;
      }
    }
    return { rev: this.rev, panes, alive };
  }

  private async one(since: number, { host: hostId, pane }: PaneKey): Promise<PreviewsResponse> {
    const key = `${hostId}:${pane}`;
    const host = this.hosts.get(hostId);
    if (host?.snapshot.status !== 'ok' || !host.findPane(pane)) {
      this.watched.delete(key);
      return { rev: this.rev, panes: {}, alive: [] };
    }
    await this.fresh(key, async () => {
      const screen = (await this.screens(host, [pane])).get(pane);
      if (screen) this.watched.set(key, this.entry(screen, this.watched.get(key)));
    });
    const found = this.watched.get(key);
    if (!found) return { rev: this.rev, panes: {}, alive: [] };
    const { rev, ...preview } = found;
    return { rev: this.rev, panes: rev > since ? { [key]: preview } : {}, alive: [key] };
  }

  private refresh(host: HostMonitor): Promise<void> {
    if (host.snapshot.status !== 'ok') {
      this.entries.delete(host.id);
      return Promise.resolve();
    }
    return this.fresh(host.id, () => this.capture(host));
  }

  /** Runs `capture` unless one of the same key is recent or under way: several browsers share it. */
  private fresh(key: string, capture: () => Promise<void>): Promise<void> {
    if (Date.now() - (this.takenAt.get(key) ?? 0) < FRESH_MS) return Promise.resolve();
    let p = this.inflight.get(key);
    if (!p) {
      // A failed capture (a pane closed meanwhile) keeps the previous screens until the next one.
      p = capture()
        .catch(() => {})
        .finally(() => {
          this.takenAt.set(key, Date.now());
          this.inflight.delete(key);
        });
      this.inflight.set(key, p);
    }
    return p;
  }

  private async capture(host: HostMonitor): Promise<void> {
    // What tmux shows of each window: all its panes, or only the zoomed one.
    const targets = new Set<string>();
    for (const s of host.snapshot.sessions) {
      for (const w of s.windows) for (const p of w.zoomed ? w.panes.filter((x) => x.active) : w.panes) targets.add(p.id);
    }
    const screens = await this.screens(host, [...targets]);
    const prev = this.entries.get(host.id);
    const entries = new Map<string, Entry>();
    for (const id of targets) {
      const screen = screens.get(id);
      const old = prev?.get(id);
      // One left out, its window tall just now, keeps the screen it had.
      const entry = screen ? this.entry(screen, old) : old;
      if (entry) entries.set(id, entry);
    }
    this.entries.set(host.id, entries);
  }

  /** A screen with the revision of its last change: a new one when it differs from the one before. */
  private entry(preview: PanePreview, old: Entry | undefined): Entry {
    const same = old && (Object.keys(preview) as (keyof PanePreview)[]).every((k) => old[k] === preview[k]);
    return { ...preview, rev: same ? old.rev : ++this.rev };
  }

  /**
   * The screens of these panes, from one tmux command. A pane whose window is tall to read its question
   * is left out: what it shows is not its own screen.
   */
  private async screens(host: HostMonitor, targets: string[]): Promise<Map<string, PanePreview>> {
    const own = (id: string) => !this.windows.holds(host.id, id);
    const args: string[] = [];
    for (const id of targets.filter(own)) {
      if (args.length) args.push(';');
      args.push(
        'display-message', '-p', '-t', id, `${this.mark} #{pane_id} #{pane_left} #{pane_top} #{pane_width} #{pane_height} #{window_width} #{window_height}`,
        ';', 'capture-pane', '-p', '-e', '-t', id,
      );
    }
    const out = args.length ? await host.exec.run(args) : '';

    const screens = new Map<string, PanePreview>();
    let cur: { id: string; n: number[]; lines: string[] } | null = null;
    const flush = () => {
      if (!cur) return;
      const lines = cur.lines;
      while (lines.length && !lines[lines.length - 1]) lines.pop();
      const [left, top, width, height, cols, rows] = cur.n;
      screens.set(cur.id, { left, top, width, height, cols, rows, text: lines.join('\n') });
    };
    for (const line of out.split('\n')) {
      if (line.startsWith(`${this.mark} `)) {
        flush();
        const [, id, ...n] = line.split(' ');
        cur = { id, n: n.map(Number), lines: [] };
      } else cur?.lines.push(line);
    }
    flush();
    // Made tall while the capture was on the way.
    for (const id of screens.keys()) if (!own(id)) screens.delete(id);
    return screens;
  }
}
