// The GitHub Copilot accounts the machines' Copilot CLI is logged in with, and each one's usage of the
// month (shared/copilot.ts). Every few minutes the hub asks each connected machine, through the
// machine's own login (the token never leaves it), and keeps one account per login, with the machines
// that use it. Past a threshold of the month (most of the included credits, all of them, most of the
// additional budget) a push says so, once per month and threshold: the thresholds already warned are
// kept in dataDir/copilot-warned.json, so a restart of the hub does not repeat them.

import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COPILOT_USAGE_SCRIPT, type CopilotWarning, copilotWarningNotice, copilotWarnings, parseCopilotUsage } from '../../shared/copilot.js';
import type { CopilotAccount, CopilotAccountsInfo, PushPayload } from '../../shared/types.js';
import type { HostMonitor } from './host.js';

/** How often each machine is asked, and how often the hub looks for one that is due. */
const READ_EVERY = 10 * 60_000;
const CHECK_EVERY = 60_000;
/** How long the script may take on a machine (the request itself times out at 20 s). */
const RUN_MS = 40_000;

export interface CopilotUsageDeps {
  /** The machines, in the panel's order. */
  hosts(): HostMonitor[];
  push: { send(payload: PushPayload): Promise<number> };
  dataDir: string;
  now?: () => number;
}

export class CopilotUsageWatch extends EventEmitter {
  private readonly accounts = new Map<string, CopilotAccount>();
  /** The last time each machine was asked, and the login it answered with (none: it has no Copilot). */
  private readonly asked = new Map<string, { at: number; login?: string }>();
  private warned: Record<string, number> = {};
  private timer: NodeJS.Timeout | null = null;
  private firstRead: NodeJS.Timeout | null = null;
  private running = false;
  private readonly now: () => number;

  constructor(private readonly deps: CopilotUsageDeps) {
    super();
    this.now = deps.now ?? Date.now;
    const file = this.warnedFile;
    if (existsSync(file)) {
      try {
        this.warned = JSON.parse(readFileSync(file, 'utf8')) as Record<string, number>;
      } catch {
        this.warned = {};
      }
    }
  }

  private get warnedFile(): string {
    return join(this.deps.dataDir, 'copilot-warned.json');
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => void this.readDue(), CHECK_EVERY);
    this.timer.unref();
    // The machines connect in the first seconds after the hub starts.
    this.firstRead = setTimeout(() => void this.readDue(), 15_000);
    this.firstRead.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    if (this.firstRead) clearTimeout(this.firstRead);
    this.timer = null;
    this.firstRead = null;
  }

  info(): CopilotAccountsInfo {
    const order = this.deps.hosts().map((h) => h.id);
    const accounts = [...this.accounts.values()]
      .map((a) => ({ ...a, activeOn: order.filter((id) => this.asked.get(id)?.login === a.login) }))
      .filter((a) => a.activeOn.length > 0)
      .sort((a, b) => a.login.localeCompare(b.login));
    return { accounts };
  }

  /** Asks the connected machines that are due, one at a time; a pass already running is not doubled. */
  async readDue(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      let changed = false;
      for (const host of this.deps.hosts()) {
        if (host.snapshot.status !== 'ok') continue;
        const last = this.asked.get(host.id);
        if (last && this.now() - last.at < READ_EVERY) continue;
        changed = (await this.read(host)) || changed;
      }
      if (changed) {
        this.emit('change', this.info());
        await this.warn();
      }
    } finally {
      this.running = false;
    }
  }

  /** Asks one machine; true when what the hub knows changed. */
  private async read(host: HostMonitor): Promise<boolean> {
    const at = this.now();
    let out: string;
    try {
      out = await host.exec.shell(COPILOT_USAGE_SCRIPT, RUN_MS);
    } catch (err) {
      const login = this.asked.get(host.id)?.login;
      this.asked.set(host.id, { at, login });
      const acc = login ? this.accounts.get(login) : undefined;
      if (!acc) return false;
      acc.usageError = `No se pudo leer en ${host.name}: ${(err as Error).message.split('\n')[0]}`;
      return true;
    }
    const result = parseCopilotUsage(out);
    if (result.kind === 'none') {
      const had = this.asked.get(host.id)?.login;
      this.asked.set(host.id, { at });
      return had !== undefined;
    }
    if (result.kind === 'error') {
      const login = this.asked.get(host.id)?.login;
      this.asked.set(host.id, { at, login });
      const acc = login ? this.accounts.get(login) : undefined;
      if (!acc) return false;
      acc.usageError = result.message;
      return true;
    }
    this.asked.set(host.id, { at, login: result.login });
    this.accounts.set(result.login, { id: `copilot:${result.login}`, login: result.login, usage: result.usage, readAt: at, activeOn: [] });
    return true;
  }

  /** A push for each threshold an account reached that was not warned yet this month. */
  private async warn(): Promise<void> {
    let save = false;
    for (const acc of this.accounts.values()) {
      if (!acc.usage) continue;
      for (const w of copilotWarnings(acc.usage)) {
        const key = `${acc.login}|${w}|${acc.usage.resetsAt}`;
        if (this.warned[key]) continue;
        this.warned[key] = this.now();
        save = true;
        await this.send(acc, w);
      }
    }
    if (!save) return;
    // The warnings of months already gone are of no use.
    const nowS = this.now() / 1000;
    for (const key of Object.keys(this.warned)) {
      const reset = Number(key.split('|')[2]);
      if (reset && reset < nowS) delete this.warned[key];
    }
    try {
      writeFileSync(this.warnedFile, JSON.stringify(this.warned), { mode: 0o600 });
    } catch (err) {
      console.warn(`[copilot] no se pudo guardar ${this.warnedFile}: ${(err as Error).message}`);
    }
  }

  private async send(acc: CopilotAccount, w: CopilotWarning): Promise<void> {
    const notice = copilotWarningNotice(acc.login, w, acc.usage!);
    console.log(`[copilot] ${notice.title}`);
    await this.deps.push.send({ ...notice, tag: `copilot:${acc.login}:${w}`, url: '/' }).catch(() => 0);
  }
}
