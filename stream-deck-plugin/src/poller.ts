import type { HubStatus } from '../../shared/types.js';
import { nextPoll, startPoll, type Poll, type PollEvent, type PollView } from './poll.js';

// The one loop that asks the hub for its status, for every key of the plugin: once a second,
// one request at a time, and only while at least one key is on screen.

export const POLL_MS = 1_000;
/** A request that has not answered by then counts as failed. */
export const REQUEST_TIMEOUT_MS = 4_000;

/** The clock and the timer the poller runs on: the real ones in the plugin, by hand in its tests. */
export interface PollerClock {
  now(): number;
  /** Calls `fn` every POLL_MS until the returned function is called. */
  every(fn: () => void): () => void;
}

export const realClock: PollerClock = {
  now: () => Date.now(),
  every(fn) {
    const id = setInterval(fn, POLL_MS);
    return () => clearInterval(id);
  },
};

/** The answer looks like a HubStatus: an older hub, or another server at that address, does not. */
function isStatus(x: unknown): x is HubStatus {
  if (typeof x !== 'object' || x === null) return false;
  const machines: unknown = Reflect.get(x, 'machines');
  const tasks: unknown = Reflect.get(x, 'tasks');
  return Array.isArray(machines) && typeof tasks === 'object' && tasks !== null;
}

export class Poller {
  private address = '';
  private token = '';
  private poll: Poll;
  private readonly visible = new Set<string>();
  private stop: (() => void) | null = null;
  private inFlight: Promise<void> | null = null;
  /** Bumped by configure(): an answer to an older address or token is dropped. */
  private generation = 0;

  constructor(
    private readonly onChange: (view: PollView) => void,
    private readonly clock: PollerClock = realClock,
    private readonly timeoutMs = REQUEST_TIMEOUT_MS,
  ) {
    this.poll = startPoll(false, clock.now());
  }

  get view(): PollView {
    return this.poll.view;
  }

  /** The hub's address, without a trailing slash; empty when it is not set. */
  get hubUrl(): string {
    return this.address;
  }

  /** The hub's address and the status token (the plugin's global settings): the keys start over, and ask at once. */
  configure(hubUrl: string | undefined, token: string | undefined): void {
    this.address = (hubUrl ?? '').trim().replace(/\/+$/, '');
    this.token = (token ?? '').trim();
    this.generation++;
    this.set(startPoll(this.configured, this.clock.now()));
    if (this.visible.size > 0) this.tick();
  }

  /** A key of the plugin came on screen (its context id). */
  show(key: string): void {
    this.visible.add(key);
    if (this.stop) return;
    this.stop = this.clock.every(() => this.tick());
    this.tick();
  }

  /** A key of the plugin left the screen. */
  hide(key: string): void {
    this.visible.delete(key);
    if (this.visible.size > 0 || !this.stop) return;
    this.stop();
    this.stop = null;
  }

  /** Resolves once no request is in flight (for the tests). */
  async idle(): Promise<void> {
    while (this.inFlight) await this.inFlight;
  }

  private get configured(): boolean {
    return this.address !== '' && this.token !== '';
  }

  private set(next: Poll): void {
    const changed = next.view !== this.poll.view;
    this.poll = next;
    if (changed) this.onChange(next.view);
  }

  private tick(): void {
    if (!this.configured || this.inFlight) return;
    const generation = this.generation;
    this.inFlight = this.ask().then((ev) => {
      this.inFlight = null;
      if (generation === this.generation) this.set(nextPoll(this.poll, ev, this.clock.now()));
    });
  }

  private async ask(): Promise<PollEvent> {
    try {
      const res = await fetch(`${this.address}/api/status`, {
        headers: { Authorization: `Bearer ${this.token}` },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (res.status === 401) return { t: 'unauthorized' };
      if (!res.ok) return { t: 'failed' };
      const body: unknown = await res.json();
      return isStatus(body) ? { t: 'answer', status: body } : { t: 'failed' };
    } catch {
      return { t: 'failed' };
    }
  }
}
