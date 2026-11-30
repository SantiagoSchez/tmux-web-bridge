import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AccountsInfo, AccountUsage, ClaudeAccount } from '../../shared/types.js';
import type { OAuthCred } from './claude-oauth.js';

/**
 * One Claude Code login of an account. Its refresh token works once, so a login lives
 * in exactly one place: on a machine (`host`), whose Claude Code refreshes it and is
 * the only one that may, or with the hub (`host` null, "spare"), which may refresh it
 * and hand it to any machine. The same account on two machines takes two logins.
 */
export interface StoredLogin {
  id: string;
  cred: OAuthCred;
  host: string | null;
  /** Its refresh token was refused: kept only so it is not handed out again. */
  dead?: boolean;
  /** When `cred` was last known to be current (epoch ms). */
  at: number;
  /**
   * Anthropic's profile said this login is of the account it is filed under. A machine
   * files its login under the account its ~/.claude.json names, which may not be the
   * login's: a new token from a machine is unconfirmed until the hub asks.
   */
  confirmed?: boolean;
  /**
   * A machine's login filed off the account its ~/.claude.json names: that account. While
   * the file still names it, a new token from the machine is this login renewed, not a
   * /login by hand.
   */
  configAccount?: string;
}

export interface StoredAccount {
  id: string;
  alias: string;
  email: string;
  orgName?: string;
  plan?: string;
  /** What Claude Code keeps under `oauthAccount` in `.claude.json` for it: written there on a switch. */
  oauthAccount: Record<string, unknown>;
  logins: StoredLogin[];
  usage?: AccountUsage;
  usageError?: string;
  /** When its profile (plan, organization) was last read (epoch ms). */
  profileAt?: number;
}

interface StoreFile {
  accounts: StoredAccount[];
  hosts: Record<string, string | null>;
  /**
   * Machines that must leave an account the owner removed (machine id → what they leave),
   * until the hub switches them or logs them out. Their login of it is never adopted
   * meanwhile, or the account would come back. A file from before it has none.
   */
  leaving: Record<string, Leaving>;
  /**
   * The emails of the accounts the owner removed (email → removal time, epoch seconds):
   * the statusline readings published under them before then are not shown. Forgotten
   * when the account comes back, or after REMOVED_FOR. A file from before it has none.
   */
  removedEmails: Record<string, number>;
}

/**
 * How long a removed account's email is kept, in seconds: a week, the longest a machine's
 * statusline keeps the reading of an account it no longer uses (host-kit/statusline.sh).
 */
const REMOVED_FOR = 7 * 24 * 3600;

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** The removed account a machine must leave. */
interface Leaving {
  account: string;
  /** The account the machine's ~/.claude.json named instead, when its login was of `account` (configAccount). */
  named?: string;
}

/** What a machine's Claude Code is logged in with, read from its Keychain or its files. */
export interface HostLogin {
  oauthAccount: Record<string, unknown> | null;
  cred: OAuthCred | null;
}

/** The account a switch needs has no login the hub could hand over. */
export class NeedsLoginError extends Error {
  readonly code = 'needsLogin';
}

export function accountId(oauthAccount: Record<string, unknown> | null | undefined): string | null {
  const a = oauthAccount?.accountUuid;
  const o = oauthAccount?.organizationUuid;
  return typeof a === 'string' && a && typeof o === 'string' && o ? `${a}:${o}` : null;
}

/** A host login that the hub can keep: an account it can tell and a refresh token. */
function usable(l: HostLogin): l is { oauthAccount: Record<string, unknown>; cred: OAuthCred } {
  return !!accountId(l.oauthAccount) && typeof l.cred?.refreshToken === 'string' && !!l.cred.refreshToken && typeof l.cred.accessToken === 'string';
}

/**
 * The Claude accounts and their logins, kept in dataDir (accounts.json, readable only
 * by the hub's user: it holds every login's tokens).
 */
export class AccountStore {
  private readonly file: string;
  private data: StoreFile = { accounts: [], hosts: {}, leaving: {}, removedEmails: {} };

  constructor(dataDir: string) {
    this.file = join(dataDir, 'accounts.json');
    try {
      if (existsSync(this.file)) this.data = { accounts: [], hosts: {}, leaving: {}, removedEmails: {}, ...JSON.parse(readFileSync(this.file, 'utf8')) };
    } catch (err) {
      // Never start over silently: that would drop every login. Better to stop the hub.
      throw new Error(`No se puede leer ${this.file}: ${(err as Error).message}`);
    }
  }

  get accounts(): readonly StoredAccount[] {
    return this.data.accounts;
  }

  get(id: string): StoredAccount | undefined {
    return this.data.accounts.find((a) => a.id === id);
  }

  /** The account a machine is logged in with, as last seen. */
  hostAccount(host: string): string | null {
    return this.data.hosts[host] ?? null;
  }

  /** The removed account a machine must still leave, if any. */
  leavingAccount(host: string): string | null {
    return this.data.leaving[host]?.account ?? null;
  }

  /** Whether `seen` is a machine's login of the removed account it must leave: never adopted. */
  private isLeaving(host: string, seen: HostLogin): boolean {
    const leave = this.data.leaving[host];
    const named = accountId(seen.oauthAccount);
    return !!leave && !!named && (named === leave.account || named === leave.named);
  }

  /** The emails of the accounts removed less than REMOVED_FOR before `now` (epoch seconds), with their removal time. */
  removedEmails(now: number): Map<string, number> {
    return new Map(Object.entries(this.data.removedEmails).filter(([, at]) => now - at < REMOVED_FOR));
  }

  save(): void {
    const now = nowSeconds();
    for (const [email, at] of Object.entries(this.data.removedEmails)) if (now - at >= REMOVED_FOR) delete this.data.removedEmails[email];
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

  private ensure(id: string, oauthAccount: Record<string, unknown>, alias?: string): StoredAccount {
    let acc = this.get(id);
    const email = String(oauthAccount.emailAddress ?? '');
    if (!acc) {
      acc = { id, alias: alias?.trim() || this.uniqueAlias(email), email, oauthAccount: { ...oauthAccount }, logins: [] };
      this.data.accounts.push(acc);
      // A removed account back (from the panel or a new /login): no machine must leave it any more.
      for (const [host, leave] of Object.entries(this.data.leaving)) if (leave.account === id) delete this.data.leaving[host];
      delete this.data.removedEmails[email];
    } else {
      // What Claude Code wrote there is fresher than ours (it reads the profile itself).
      acc.oauthAccount = { ...acc.oauthAccount, ...oauthAccount };
      if (email) acc.email = email;
    }
    if (typeof oauthAccount.organizationName === 'string' && oauthAccount.organizationName) acc.orgName = oauthAccount.organizationName;
    return acc;
  }

  private findLogin(id: string): { acc: StoredAccount; login: StoredLogin } | undefined {
    for (const acc of this.data.accounts) {
      const login = acc.logins.find((l) => l.id === id);
      if (login) return { acc, login };
    }
    return undefined;
  }

  /**
   * The account a machine's login goes under: the one a confirmed copy of it already
   * sits in; else, when the machine's login was moved off the account its ~/.claude.json
   * still names, that login's (the machine renewed it); else the one the file names (to
   * be confirmed).
   */
  private owner(host: string, seen: { oauthAccount: Record<string, unknown>; cred: OAuthCred }): StoredAccount {
    const known = this.data.accounts.find((a) => a.logins.some((l) => l.confirmed && l.cred.refreshToken === seen.cred.refreshToken));
    if (known) return known;
    const named = accountId(seen.oauthAccount)!;
    const current = this.hostLogin(host);
    if (current && current.login.configAccount === named) return current.acc;
    return this.ensure(named, seen.oauthAccount);
  }

  /** Takes in a newer credential of a login; one with another refresh token from a machine is unconfirmed again. */
  private renew(login: StoredLogin, cred: OAuthCred): void {
    if (JSON.stringify(login.cred) === JSON.stringify(cred)) return;
    if (login.cred.refreshToken !== cred.refreshToken) login.confirmed = false;
    login.cred = cred;
    login.at = Date.now();
  }

  /**
   * What a machine turned out to be logged in with (read from its Keychain or its
   * files). Its login is the machine's from now on: the hub keeps the copy current,
   * never refreshes it. A login the hub did not know of (a /login by hand, or one from
   * before the hub kept accounts) is adopted under the account its ~/.claude.json
   * names, unconfirmed until Anthropic's profile says whose it is. Logins the hub
   * thought were on that machine and are not there any more come back as spare. A
   * machine that must leave a removed account and is still on it shows no account, and
   * its login is not adopted; seen on anything else, it has nothing left to leave.
   * Returns whether anything changed.
   */
  observe(host: string, seen: HostLogin): boolean {
    const before = JSON.stringify(this.data);
    if (this.isLeaving(host, seen)) this.releaseHost(host);
    else this.adopt(host, seen);
    if (JSON.stringify(this.data) === before) return false;
    this.save();
    return true;
  }

  /** The machine has no account the hub keeps: the logins the hub thought were on it come back as spare. */
  private releaseHost(host: string): void {
    for (const a of this.data.accounts) {
      for (const l of a.logins) {
        if (l.host !== host) continue;
        l.host = null;
        delete l.configAccount;
      }
    }
    this.data.hosts[host] = null;
  }

  /** observe() of a login that is not of a removed account the machine must leave. */
  private adopt(host: string, seen: HostLogin): void {
    delete this.data.leaving[host];
    const acc = usable(seen) ? this.owner(host, seen) : null;
    const id = acc?.id ?? null;
    for (const a of this.data.accounts) {
      for (const l of a.logins) {
        if (l.host !== host || a.id === id) continue;
        l.host = null;
        delete l.configAccount;
      }
    }
    if (acc && usable(seen)) {
      let login =
        acc.logins.find((l) => l.host === host) ??
        // The same login, back from the hub (a switch whose answer got lost).
        acc.logins.find((l) => l.cred.refreshToken === seen.cred.refreshToken);
      if (!login) {
        login = { id: randomBytes(6).toString('hex'), cred: seen.cred, host, at: Date.now() };
        acc.logins.push(login);
      }
      this.renew(login, seen.cred);
      login.host = host;
      login.dead = false;
      const named = accountId(seen.oauthAccount)!;
      if (acc.id === named) delete login.configAccount;
      else login.configAccount = named;
      // Any other copy of the same login is stale (or, spare, would be handed out twice).
      const live = login;
      for (const a of this.data.accounts) a.logins = a.logins.filter((l) => l === live || l.cred.refreshToken !== seen.cred.refreshToken);
    }
    this.data.hosts[host] = id;
  }

  /**
   * The login to hand to a machine for an account: a spare one, the freshest first.
   * Throws NeedsLoginError when there is none (every login is on some machine, or dead).
   */
  spareLogin(accountId: string): StoredLogin {
    const acc = this.get(accountId);
    if (!acc) throw new Error('Cuenta desconocida');
    const spare = acc.logins.filter((l) => l.host === null && !l.dead).sort((a, b) => b.at - a.at)[0];
    if (!spare) throw new NeedsLoginError(`Hace falta iniciar sesión otra vez con ${acc.alias}`);
    return spare;
  }

  /**
   * What a machine had, read under Claude Code's locks (so current) before the hub wrote
   * over it: back to the hub as spare, unless it is of a removed account the machine had
   * to leave, which is dropped.
   */
  private takeBack(host: string, outgoing: HostLogin): void {
    if (this.isLeaving(host, outgoing)) return;
    if (usable(outgoing)) {
      const acc = this.owner(host, outgoing);
      const login = acc.logins.find((l) => l.host === host) ?? acc.logins.find((l) => l.cred.refreshToken === outgoing.cred.refreshToken);
      if (login) {
        this.renew(login, outgoing.cred);
        login.host = null;
        login.dead = false;
        login.at = Date.now();
        delete login.configAccount;
      } else acc.logins.push({ id: randomBytes(6).toString('hex'), cred: outgoing.cred, host: null, at: Date.now() });
    }
  }

  /** A switch went through: what the machine had goes back (takeBack), and `loginId` is the machine's now. */
  commitSwitch(host: string, outgoing: HostLogin, loginId: string, cred: OAuthCred): void {
    this.takeBack(host, outgoing);
    delete this.data.leaving[host];
    for (const acc of this.data.accounts) for (const l of acc.logins) if (l.host === host) l.host = null;
    const found = this.findLogin(loginId);
    if (!found) throw new Error('El login ya no existe');
    // The switch writes its account into the machine's ~/.claude.json.
    delete found.login.configAccount;
    found.login.host = host;
    found.login.cred = cred;
    found.login.at = Date.now();
    this.data.hosts[host] = found.acc.id;
    this.save();
  }

  /**
   * A pending machine's login turned out (Anthropic's profile) to be of `owner`, not of the
   * removed account its files made it look like: adopted there, confirmed, and nothing is
   * pending for the machine any more.
   */
  keepLogin(host: string, seen: HostLogin, owner: Record<string, unknown>): void {
    if (!usable(seen) || !accountId(owner)) return;
    delete this.data.leaving[host];
    this.adopt(host, { oauthAccount: owner, cred: seen.cred });
    const mine = this.hostLogin(host);
    if (mine) {
      mine.login.confirmed = true;
      const named = accountId(seen.oauthAccount);
      if (named && named !== mine.acc.id) mine.login.configAccount = named;
    }
    this.save();
  }

  /** A logout went through: what the machine had goes back (takeBack), and the machine has no account now. */
  commitLogout(host: string, outgoing: HostLogin): void {
    this.takeBack(host, outgoing);
    delete this.data.leaving[host];
    this.releaseHost(host);
    this.save();
  }

  /** A login made from the panel: a spare one of its account (created if new). */
  addLogin(oauthAccount: Record<string, unknown>, cred: OAuthCred, info: { alias?: string; plan?: string; orgName?: string }): StoredAccount {
    const id = accountId(oauthAccount);
    if (!id) throw new Error('El login no dice de qué cuenta es');
    const acc = this.ensure(id, oauthAccount, info.alias);
    if (info.plan) acc.plan = info.plan;
    if (info.orgName) acc.orgName = info.orgName;
    acc.profileAt = Date.now();
    // Its profile was read with its own token: it is this account's.
    acc.logins.push({ id: randomBytes(6).toString('hex'), cred, host: null, at: Date.now(), confirmed: true });
    this.save();
    return acc;
  }

  /** The account the hub keeps a login with this refresh token under, if any. */
  tokenAccount(refreshToken: string): string | undefined {
    return this.data.accounts.find((a) => a.logins.some((l) => l.cred.refreshToken === refreshToken))?.id;
  }

  /** The account a login sits in now (another round may have moved it), or undefined once gone. */
  loginAccount(loginId: string): StoredAccount | undefined {
    return this.findLogin(loginId)?.acc;
  }

  /** The login a machine is using, with its account. */
  hostLogin(host: string): { acc: StoredAccount; login: StoredLogin } | undefined {
    for (const acc of this.data.accounts) {
      const login = acc.logins.find((l) => l.host === host);
      if (login) return { acc, login };
    }
    return undefined;
  }

  /** Anthropic's profile says the login is of the account it is filed under. */
  confirm(loginId: string): void {
    const found = this.findLogin(loginId);
    if (!found || found.login.confirmed) return;
    found.login.confirmed = true;
    this.save();
  }

  /**
   * Anthropic's profile says the login is of another account (`oauthAccount`, from the
   * profile): it moves there, confirmed, and that account is created when the hub does
   * not know it. A machine using it is on that account from now on.
   */
  moveLogin(loginId: string, oauthAccount: Record<string, unknown>): { from: StoredAccount; to: StoredAccount } {
    const id = accountId(oauthAccount);
    const found = this.findLogin(loginId);
    if (!id || !found) throw new Error('El login ya no existe');
    const to = this.ensure(id, oauthAccount);
    if (found.acc !== to) {
      found.acc.logins = found.acc.logins.filter((l) => l !== found.login);
      to.logins.push(found.login);
    }
    found.login.confirmed = true;
    if (found.login.host) {
      this.data.hosts[found.login.host] = to.id;
      // Its machine's ~/.claude.json still names the account it was filed under.
      const named = found.login.configAccount ?? found.acc.id;
      if (named === to.id) delete found.login.configAccount;
      else found.login.configAccount = named;
    }
    this.save();
    return { from: found.acc, to };
  }

  /** A spare login the hub refreshed: the old refresh token no longer works, so this one must be kept. */
  updateCred(loginId: string, cred: OAuthCred): void {
    const found = this.findLogin(loginId);
    if (!found) return;
    found.login.cred = cred;
    found.login.at = Date.now();
    this.save();
  }

  markDead(loginId: string): void {
    const found = this.findLogin(loginId);
    if (!found || found.login.dead) return;
    found.login.dead = true;
    this.save();
  }

  setProfile(id: string, p: { plan?: string; orgName?: string; oauthAccount?: Record<string, unknown> }): void {
    const acc = this.get(id);
    if (!acc) return;
    if (p.plan) acc.plan = p.plan;
    if (p.orgName) acc.orgName = p.orgName;
    if (p.oauthAccount) acc.oauthAccount = { ...acc.oauthAccount, ...p.oauthAccount };
    acc.profileAt = Date.now();
    this.save();
  }

  setUsage(id: string, usage: AccountUsage | null, error?: string): void {
    const acc = this.get(id);
    if (!acc) return;
    if (usage) acc.usage = usage;
    acc.usageError = error;
    this.save();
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
   * The machines on an account: those last seen on it and those holding one of its logins.
   * Several sources, since a machine's own record and its login may disagree for a while.
   */
  machinesOn(id: string): string[] {
    const acc = this.get(id);
    const fromHosts = Object.entries(this.data.hosts).filter(([, a]) => a === id).map(([h]) => h);
    const fromLogins = (acc?.logins ?? []).filter((l) => l.host).map((l) => l.host!);
    return [...new Set([...fromHosts, ...fromLogins])];
  }

  /**
   * Forgets an account and every login of it. Each machine on it that is still in the
   * panel (`panel`) must leave it (see `leaving`), and is returned; one no longer in the
   * panel is only left with no account. Its email is kept with the removal time (see
   * `removedEmails`).
   */
  remove(id: string, panel: string[]): string[] {
    const acc = this.get(id);
    if (!acc) return [];
    const on = this.machinesOn(id);
    this.data.accounts = this.data.accounts.filter((a) => a !== acc);
    for (const host of on) {
      this.data.hosts[host] = null;
      if (!panel.includes(host)) continue;
      const named = acc.logins.find((l) => l.host === host)?.configAccount;
      this.data.leaving[host] = named ? { account: id, named } : { account: id };
    }
    if (acc.email) this.data.removedEmails[acc.email] = nowSeconds();
    this.save();
    return on.filter((h) => panel.includes(h));
  }

  /** What the panel shows (no tokens). */
  info(switching: string[]): AccountsInfo {
    const list: ClaudeAccount[] = this.data.accounts.map((a) => {
      const live = a.logins.filter((l) => !l.dead);
      return {
        id: a.id,
        alias: a.alias,
        email: a.email,
        org: a.orgName,
        plan: a.plan,
        usage: a.usage,
        usageError: a.usageError,
        activeOn: Object.entries(this.data.hosts)
          .filter(([, acc]) => acc === a.id)
          .map(([h]) => h),
        // Filled by the hub from the statusline readings (limits-check.ts).
        mislabelledOn: [],
        spare: live.filter((l) => l.host === null).length,
        needsLogin: live.length === 0,
      };
    });
    return { list, hosts: { ...this.data.hosts }, switching };
  }
}
