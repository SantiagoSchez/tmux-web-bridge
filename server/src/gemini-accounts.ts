import { EventEmitter } from 'node:events';
import type { GeminiAccount, GeminiAccountsInfo } from '../../shared/types.js';
import { inspectGeminiHost } from './gemini-host.js';
import { GeminiStore } from './gemini-store.js';
import type { HostMonitor } from './host.js';

// Antigravity's Google accounts of every machine: which account each machine's agy is signed in
// with, and the owner's actions on them (add, rename, remove). The hub never talks to Google: a
// machine's login is read and written through its own script (gemini-host.ts), and the quota and the
// sign-in go through the machine's agy (the next groups of the change). See GeminiStore for the logins.
//
// Seams for those groups: `addLogin` (a login agy gave), `store` (readings, tokens, pending switches),
// `machines()` (which machines have agy, to pick the runners), `setWaiting` (the panes a pending switch
// waits for) and `inspect` (a machine whose panes report another account than the one it is shown on).
//
// Events: 'change' (GeminiAccountsInfo), when what the panel shows changed.

/** How often each connected machine's login is looked at (a `agy login` by hand there, a renewed token). */
const INSPECT_EVERY = 5 * 60_000;
/** The least time between two looks at one machine, unless the caller forces one. */
const INSPECT_MIN = 60_000;

/** What the hub knows of a machine's agy besides its login. */
export interface GeminiMachine {
  id: string;
  /** `uname -s`: Linux, Darwin. */
  os: string;
  /** Where `agy` is on the machine; null when it is not installed. */
  agy: string | null;
}

export class GeminiAccounts extends EventEmitter {
  private readonly inspected = new Map<string, number>();
  private readonly inspecting = new Map<string, Promise<void>>();
  private readonly machineState = new Map<string, { os: string; agy: string | null }>();
  /** The agy panes (ids) each machine's pending switch waits for. */
  private readonly waiting = new Map<string, string[]>();
  private timer: NodeJS.Timeout | null = null;

  constructor(
    readonly store: GeminiStore,
    private readonly hosts: Map<string, HostMonitor>,
    private readonly now: () => number = Date.now,
  ) {
    super();
  }

  /** What the panel shows: the accounts (never with their logins), and who can run agy for the hub (filled by the next groups). */
  info(): GeminiAccountsInfo {
    const panel = [...this.hosts.keys()];
    const accounts: GeminiAccount[] = this.store.accounts.map((a) => ({
      id: a.id,
      alias: a.alias,
      email: a.email,
      plan: a.plan,
      buckets: a.buckets,
      readAt: a.readAt,
      usageError: a.usageError,
      activeOn: panel.filter((h) => this.store.hostEmail(h) === a.email),
      pending: panel.filter((h) => this.store.pending(h)?.email === a.email).map((host) => ({ host, waiting: this.waiting.get(host) ?? [] })),
      needsLogin: a.needsLogin,
    }));
    return { accounts, runners: [] };
  }

  /** The machines the hub has looked at, in the panel's order. */
  machines(): GeminiMachine[] {
    return [...this.hosts.keys()].flatMap((id) => {
      const state = this.machineState.get(id);
      return state ? [{ id, ...state }] : [];
    });
  }

  machine(hostId: string): GeminiMachine | undefined {
    const state = this.machineState.get(hostId);
    return state && { id: hostId, ...state };
  }

  /** The emails of the accounts the owner removed that have not come back (see GeminiStore.removedEmails). */
  removedEmails(): Set<string> {
    return this.store.removedEmails();
  }

  private changed(): void {
    this.emit('change', this.info());
  }

  /**
   * Watches a machine the hub has just added (at boot, or added or edited in Ajustes › Máquinas): it is
   * looked at once it answers, and again every so often (`inspectDue`).
   */
  watch(host: HostMonitor): void {
    let was = host.snapshot.status;
    if (was === 'ok') void this.inspect(host.id, true);
    host.on('change', () => {
      const status = host.snapshot.status;
      const cameUp = status === 'ok' && was !== 'ok';
      was = status;
      if (cameUp) void this.inspect(host.id, true);
    });
  }

  /** Looks again at every connected machine not looked at for 5 minutes. */
  inspectDue(): Promise<unknown> {
    const due = [...this.hosts.values()].filter((h) => h.snapshot.status === 'ok' && this.now() - (this.inspected.get(h.id) ?? 0) >= INSPECT_EVERY);
    return Promise.all(due.map((h) => this.inspect(h.id)));
  }

  start(): void {
    this.timer = setInterval(() => void this.inspectDue(), 30_000);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** A machine the hub no longer has: it is on no account. */
  forget(hostId: string): void {
    this.inspected.delete(hostId);
    this.machineState.delete(hostId);
    this.waiting.delete(hostId);
    this.store.forgetHost(hostId);
    this.changed();
  }

  /**
   * Reads what a machine's agy is signed in with and takes it in. Never twice at once for a machine, and
   * not again within a minute of the last time unless `force`.
   */
  inspect(hostId: string, force = false): Promise<void> {
    const running = this.inspecting.get(hostId);
    if (running) return running;
    const host = this.hosts.get(hostId);
    if (!host || (!force && this.now() - (this.inspected.get(hostId) ?? 0) < INSPECT_MIN)) return Promise.resolve();
    this.inspected.set(hostId, this.now());
    const job = (async () => {
      try {
        const snap = await inspectGeminiHost(host.exec);
        const before = this.machineState.get(hostId);
        this.machineState.set(hostId, { os: snap.os, agy: snap.agy });
        let changed = before?.os !== snap.os || before.agy !== snap.agy;
        if (snap.unreadable) console.warn(`[gemini] ${hostId}: ${snap.unreadable}`);
        if (this.store.observe(hostId, snap.login)) changed = true;
        if (changed) this.changed();
      } catch (err) {
        console.warn(`[gemini] ${hostId}: no se pudo leer su login de agy: ${(err as Error).message}`);
      } finally {
        this.inspecting.delete(hostId);
      }
    })();
    this.inspecting.set(hostId, job);
    return job;
  }

  /**
   * A login agy gave (the dialog's), as agy's token document: the account is kept, or its login replaced
   * and its need of a new one cleared. A removed account comes back.
   */
  addLogin(document: string, alias?: string): { id: string; alias: string; email: string } {
    const acc = this.store.addLogin(document, alias);
    this.changed();
    console.log(`[gemini] login nuevo de ${acc.alias}`);
    return { id: acc.id, alias: acc.alias, email: acc.email };
  }

  rename(id: string, alias: string): void {
    this.store.rename(id, alias);
    this.changed();
  }

  /** Forgets an account and its login at once; the machines on it keep their agy signed in. */
  remove(id: string): void {
    const acc = this.store.get(id);
    if (!acc) throw new Error('Cuenta desconocida');
    this.store.remove(id);
    this.changed();
    console.log(`[gemini] quitada ${acc.alias}`);
  }

  /** The agy panes (ids) a machine's pending switch waits for, as the panel shows them. */
  setWaiting(hostId: string, panes: string[]): void {
    if ((this.waiting.get(hostId) ?? []).join() === panes.join()) return;
    this.waiting.set(hostId, panes);
    this.changed();
  }
}
