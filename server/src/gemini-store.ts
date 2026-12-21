import { chmodSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { geminiEmail, parseGeminiToken } from '../../shared/gemini.js';
import type { GeminiBuckets } from '../../shared/types.js';

// Antigravity's Google accounts and their logins (gemini-accounts.json in the hub's data dir), apart
// from Claude Code's accounts.json. An account is known by its Google email and holds agy's whole
// token document, as agy wrote it: Google does not rotate the refresh token, so one login serves
// every machine switched to the account and the hub never refreshes it (agy renews an expired access
// token itself, and the hub keeps the document agy writes back). Nothing here talks to a machine.

/** One Antigravity account: its login (`token`, agy's token file as text) and what the hub read of it. */
export interface StoredGeminiAccount {
  /** `agy:<email>`. */
  id: string;
  alias: string;
  /** Lower case. */
  email: string;
  /** The plan agy's statusline reported (Google AI Pro…), the freshest entry's. */
  plan?: string;
  /** When that reading was taken (epoch seconds): an older reading never replaces the plan. */
  planAt?: number;
  /** agy's token file, exactly as agy wrote it. */
  token: string;
  /** The last reading of its quota, with the time it was taken (epoch seconds). */
  buckets?: GeminiBuckets;
  readAt?: number;
  /** Why the last reading failed, or why the login stopped working (see `needsLogin`). */
  usageError?: string;
  /** The login stopped working: it has to be added again. */
  needsLogin: boolean;
}

/** A machine's agy as the hub last saw it. */
interface GeminiHostState {
  /** The email of the login agy has there, `null` when it is not signed in. It may be one of an account the hub does not keep. */
  email: string | null;
  pending?: PendingSwitch;
}

/**
 * A switch of a machine to `email` that waits for the owner's «Reiniciar agy» (or for the machine to have no agy
 * pane), since when (epoch ms). `from` is the email the machine's agy was running on (null: none); `waited`, that a
 * working pane held the switch back; `ready`, that «Actividad» already said the agy can be restarted.
 */
export interface PendingSwitch {
  email: string;
  since: number;
  from?: string | null;
  waited?: boolean;
  ready?: boolean;
}

interface StoreFile {
  accounts: StoredGeminiAccount[];
  hosts: Record<string, GeminiHostState>;
  /**
   * The emails of the accounts the owner removed. A machine's login of one is never adopted, until
   * a login of that email is added again from the panel.
   */
  removedEmails: string[];
}

/** An account's key: apart from a Claude account of the same address. */
export function geminiAccountId(email: string): string {
  return `agy:${geminiEmail(email)}`;
}

/** A machine's login of an account: its email and agy's token document. */
export interface GeminiHostLogin {
  email: string;
  document: string;
}

/** The refresh token of a token document and when its access token expires (ms), or null where they are missing. */
function tokenParts(document: string): { refresh: string; expires: number } | null {
  try {
    const token = (JSON.parse(document) as { token?: { refresh_token?: unknown; expiry?: unknown } }).token;
    if (typeof token?.refresh_token !== 'string') return null;
    const expires = typeof token.expiry === 'string' ? Date.parse(token.expiry) : NaN;
    return { refresh: token.refresh_token, expires: Number.isFinite(expires) ? expires : 0 };
  } catch {
    return null;
  }
}

/**
 * The Gemini accounts and their logins, in `gemini-accounts.json`, readable only by the hub's user.
 * Every change is saved at once, through a temporary file.
 */
export class GeminiStore {
  private readonly file: string;
  private data: StoreFile = { accounts: [], hosts: {}, removedEmails: [] };

  constructor(dataDir: string) {
    this.file = join(dataDir, 'gemini-accounts.json');
    try {
      if (existsSync(this.file)) this.data = { accounts: [], hosts: {}, removedEmails: [], ...JSON.parse(readFileSync(this.file, 'utf8')) };
    } catch (err) {
      // Never start over silently: that would drop every login. Better to stop the hub.
      throw new Error(`No se puede leer ${this.file}: ${(err as Error).message}`);
    }
  }

  get accounts(): readonly StoredGeminiAccount[] {
    return this.data.accounts;
  }

  get(id: string): StoredGeminiAccount | undefined {
    return this.data.accounts.find((a) => a.id === id);
  }

  /** The email of the login agy has on a machine, as last seen; null when it is not signed in or the hub never saw it. */
  hostEmail(host: string): string | null {
    return this.data.hosts[host]?.email ?? null;
  }

  /** The machines whose agy is signed in with account `id`'s email, as last seen. */
  machinesOn(id: string): string[] {
    const email = this.get(id)?.email;
    return email ? Object.entries(this.data.hosts).filter(([, h]) => h.email === email).map(([host]) => host) : [];
  }

  /** The switch of a machine that waits for the owner's restart of its agy, if any. */
  pending(host: string): PendingSwitch | null {
    return this.data.hosts[host]?.pending ?? null;
  }

  /** The emails of the accounts the owner removed that have not come back. */
  removedEmails(): Set<string> {
    return new Set(this.data.removedEmails);
  }

  private save(): void {
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data, null, 1), { mode: 0o600 });
    chmodSync(tmp, 0o600);
    renameSync(tmp, this.file);
  }

  private uniqueAlias(email: string): string {
    const base = email.split('@')[0] || 'cuenta';
    const taken = new Set(this.data.accounts.map((a) => a.alias));
    if (!taken.has(base)) return base;
    for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  }

  /** The account of `email`, new when the hub did not keep it (and no longer among the removed ones). Not saved. */
  private ensure(email: string, alias?: string): StoredGeminiAccount {
    const id = geminiAccountId(email);
    let acc = this.get(id);
    if (!acc) {
      const mail = geminiEmail(email);
      acc = { id, alias: alias?.trim().slice(0, 40) || this.uniqueAlias(mail), email: mail, token: '', needsLogin: false };
      this.data.accounts.push(acc);
      this.data.removedEmails = this.data.removedEmails.filter((e) => e !== mail);
    }
    return acc;
  }

  /**
   * What a machine's agy is signed in with (`null`: not signed in). The machine is shown on that email;
   * an email the hub does not keep brings its account in, unless the owner removed it. For a kept
   * account, a copy of the login the machine renewed (the same refresh token, a later expiry) is kept and
   * clears `needsLogin`: the machine's agy renewed it, so the login works. A login with another refresh
   * token (the owner signed in again there) replaces the login and clears `needsLogin` too, but only when
   * it expires later than the hub's copy, marked account or not: two machines can keep two logins of one
   * account, and an older one changes nothing (not the login, `needsLogin` or `usageError`), so two logins
   * that agy can renew neither do not take turns and clear the mark. Returns whether anything changed.
   */
  observe(host: string, login: GeminiHostLogin | null): boolean {
    let changed = false;
    const email = login ? geminiEmail(login.email) : null;
    const state = this.data.hosts[host];
    // A machine seen with no login, when there is nothing else, is not worth a file: it is read again at boot.
    const blank = !state && email === null;
    if (!state || state.email !== email) {
      this.data.hosts[host] = { ...state, email };
      changed = true;
    }
    if (login && email && !this.data.removedEmails.includes(email)) {
      const known = this.get(geminiAccountId(email));
      if (!known) {
        this.ensure(email).token = login.document;
        changed = true;
      } else if (known.token !== login.document) {
        const mine = tokenParts(known.token);
        const seen = tokenParts(login.document);
        // Another refresh token is another login of the account (two machines can keep two). It replaces the
        // hub's copy only when it expires later, or when the hub's copy is unparsable: marked or not, an older
        // login never replaces it, or two dead logins would take turns and clear the mark every other look.
        if (!mine || (seen && seen.refresh !== mine.refresh && seen.expires > mine.expires)) {
          known.token = login.document;
          known.needsLogin = false;
          known.usageError = undefined;
          changed = true;
        } else if (seen && seen.expires > mine.expires) {
          known.token = login.document;
          if (known.needsLogin) {
            known.needsLogin = false;
            known.usageError = undefined;
          }
          changed = true;
        }
      }
    }
    if (changed && !blank) this.save();
    return changed;
  }

  /**
   * A new login of an account (agy's token file as text), from the panel's dialog: the account is kept
   * if it was not, it is no longer a removed one, its login is replaced and it no longer needs one.
   * Its alias is kept; `alias` names a new account.
   */
  addLogin(document: string, alias?: string): StoredGeminiAccount {
    const parsed = parseGeminiToken(document);
    if (!parsed.ok) throw new Error('El documento no es un login de agy');
    const acc = this.ensure(parsed.email, alias);
    acc.token = document;
    acc.needsLogin = false;
    acc.usageError = undefined;
    this.save();
    return acc;
  }

  rename(id: string, alias: string): void {
    const acc = this.get(id);
    const name = alias.trim().slice(0, 40);
    if (!acc) throw new Error('Cuenta desconocida');
    if (!name) throw new Error('Escribe un nombre');
    if (this.data.accounts.some((a) => a !== acc && a.alias === name)) throw new Error(`Ya hay una cuenta llamada ${name}`);
    acc.alias = name;
    this.save();
  }

  /**
   * Forgets an account and its login. Its email goes among the removed ones; the machines on it keep
   * their email (their agy stays signed in) and the switches that were going to it are dropped.
   */
  remove(id: string): void {
    const acc = this.get(id);
    if (!acc) return;
    this.data.accounts = this.data.accounts.filter((a) => a !== acc);
    if (!this.data.removedEmails.includes(acc.email)) this.data.removedEmails.push(acc.email);
    for (const state of Object.values(this.data.hosts)) if (state.pending?.email === acc.email) delete state.pending;
    this.save();
  }

  /** The machine's switch that waits for the owner's restart of its agy: to `email` since `since`, from `from` (see PendingSwitch), or none with null. */
  setPending(host: string, email: string | null, since = Date.now(), from?: string | null): void {
    const state = this.data.hosts[host] ?? (this.data.hosts[host] = { email: null });
    if (email) state.pending = { email: geminiEmail(email), since, ...(from !== undefined && { from }) };
    else delete state.pending;
    this.save();
  }

  /** Notes on the machine's pending switch that it waited for a working pane (`waited`) or that «Actividad» was told (`ready`). */
  markPending(host: string, key: 'waited' | 'ready'): void {
    const pending = this.data.hosts[host]?.pending;
    if (!pending || pending[key]) return;
    pending[key] = true;
    this.save();
  }

  /** A machine the hub no longer has: no email, no pending switch. */
  forgetHost(host: string): void {
    if (!(host in this.data.hosts)) return;
    delete this.data.hosts[host];
    this.save();
  }

  /**
   * The plan agy's statusline reported in a reading taken at `at` (epoch seconds). Kept only when that reading is
   * not older than the one the current plan came from. True when the plan changed.
   */
  setPlan(id: string, plan: string, at: number): boolean {
    const acc = this.get(id);
    if (!acc || (acc.planAt !== undefined && at < acc.planAt)) return false;
    acc.planAt = at;
    if (acc.plan === plan) return false;
    acc.plan = plan;
    this.save();
    return true;
  }

  /** A reading of the quota: its buckets and when it was taken (epoch seconds). It proves the login works. */
  setReading(id: string, buckets: GeminiBuckets, readAt: number): void {
    const acc = this.get(id);
    if (!acc) return;
    acc.buckets = buckets;
    acc.readAt = readAt;
    acc.usageError = undefined;
    acc.needsLogin = false;
    this.save();
  }

  /** A reading that failed: the last one stays with its time. */
  setUsageError(id: string, error: string): void {
    const acc = this.get(id);
    if (!acc) return;
    acc.usageError = error;
    this.save();
  }

  /** agy refused the login: it has to be added again. */
  markNeedsLogin(id: string, error: string): void {
    const acc = this.get(id);
    if (!acc) return;
    acc.needsLogin = true;
    acc.usageError = error;
    this.save();
  }

  /** The token document agy wrote back after a run (its access token renewed). */
  updateToken(id: string, document: string): void {
    const acc = this.get(id);
    if (!acc || acc.token === document) return;
    acc.token = document;
    this.save();
  }
}
