import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AccessLevel, AccessToken } from '../../shared/types.js';

// Password login for when the panel is published by a reverse proxy instead of
// `tailscale serve`, so there is no Tailscale identity to trust.

const N = 2 ** 15;
const R = 8;
const P = 1;
const KEYLEN = 32;
const MAXMEM = 64 * 1024 * 1024;

function scryptAsync(password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEYLEN, { N: n, r, p, maxmem: MAXMEM }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** "scrypt$N$r$p$salt$hash" (base64url), what goes in config.yaml as auth.passwordHash. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, N, R, P);
  return ['scrypt', N, R, P, salt.toString('base64url'), key.toString('base64url')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [kind, n, r, p, salt, hash] = stored.split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const want = Buffer.from(hash, 'base64url');
  const got = await scryptAsync(password, Buffer.from(salt, 'base64url'), Number(n), Number(r), Number(p));
  return got.length === want.length && timingSafeEqual(got, want);
}

export function isPasswordHash(v: string): boolean {
  return /^scrypt\$\d+\$\d+\$\d+\$[\w-]+\$[\w-]+$/.test(v);
}

// ---------------------------------------------------------------- sessions

export const COOKIE = 'twb_session';

interface Session {
  createdAt: number;
  lastSeen: number;
  ip?: string;
  userAgent?: string;
}

const sha = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Logged-in browsers. The cookie holds a random token; only its hash is kept on
 * disk, so the file is useless to log in with. A session ends after `days`
 * without use, on logout, or when every session is closed from the app.
 */
export class SessionStore {
  private readonly file: string;
  private readonly sessions = new Map<string, Session>();
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(
    dataDir: string,
    private readonly days: number,
  ) {
    this.file = join(dataDir, 'sessions.json');
    if (existsSync(this.file)) {
      try {
        for (const [k, v] of Object.entries(JSON.parse(readFileSync(this.file, 'utf8')) as Record<string, Session>)) this.sessions.set(k, v);
      } catch {
        /* corrupt file: everyone logs in again */
      }
    }
  }

  get maxAgeSeconds(): number {
    return this.days * 86400;
  }

  create(meta: { ip?: string; userAgent?: string }): string {
    const token = randomBytes(32).toString('base64url');
    this.sessions.set(sha(token), { createdAt: Date.now(), lastSeen: Date.now(), ...meta });
    this.save();
    return token;
  }

  /** Session id (the token's hash) if the token is valid; refreshes its idle timer. */
  check(token: string | undefined): string | null {
    if (!token) return null;
    const id = sha(token);
    const s = this.sessions.get(id);
    if (!s) return null;
    if (Date.now() - s.lastSeen > this.maxAgeSeconds * 1000) {
      this.sessions.delete(id);
      this.save();
      return null;
    }
    if (Date.now() - s.lastSeen > 60_000) {
      s.lastSeen = Date.now();
      this.save();
    }
    return id;
  }

  /** Whether the session `id` exists and has not passed its idle limit; does not refresh it. */
  alive(id: string): boolean {
    const s = this.sessions.get(id);
    return !!s && Date.now() - s.lastSeen <= this.maxAgeSeconds * 1000;
  }

  revoke(id: string): void {
    if (this.sessions.delete(id)) this.save();
  }

  /** Every session but `keep`; returns the ids closed. */
  revokeOthers(keep: string): string[] {
    const ids = [...this.sessions.keys()].filter((id) => id !== keep);
    for (const id of ids) this.sessions.delete(id);
    if (ids.length) this.save();
    return ids;
  }

  revokeAll(): string[] {
    const ids = [...this.sessions.keys()];
    this.sessions.clear();
    this.save();
    return ids;
  }

  private save(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      const now = Date.now();
      for (const [k, s] of this.sessions) if (now - s.lastSeen > this.maxAgeSeconds * 1000) this.sessions.delete(k);
      const tmp = `${this.file}.tmp`;
      writeFileSync(tmp, JSON.stringify(Object.fromEntries(this.sessions), null, 1), { mode: 0o600 });
      renameSync(tmp, this.file);
    }, 1000);
  }
}

/** The status route, opened only by an access token (Settings › Tokens de acceso). */
export const STATUS_ROUTE = '/api/status';
/** The routes of the agents' kit (twb-agent.sh): only a machine's agent token opens them. The owner's decisions live elsewhere (/api/agent-messages/…). */
export const AGENTS_ROUTE = '/api/agents';
/** The dictation of the shared launch dialog, which has no session: only a permit to dictate (access-tokens.ts) and the hub's own origin open it. */
export const DICTATE_ROUTE = '/ws/ext/dictate';
/** The websocket subprotocol of that route; the permit travels as another one beside it, so it is in no address or log. */
export const DICTATE_PROTOCOL = 'twb-dictate';

/** The permit a `Sec-WebSocket-Protocol` header offers beside `twb-dictate`, or null. */
export function presentedPermit(header: string | undefined): string | null {
  const offered = (header ?? '').split(',').map((p) => p.trim());
  if (offered.length !== 2) return null;
  const mark = offered.indexOf(DICTATE_PROTOCOL);
  const other = offered[1 - mark];
  return mark >= 0 && other && other !== DICTATE_PROTOCOL ? other : null;
}

/**
 * Which credential of its own alone opens a request, decided on its matched route (`matched`), or on
 * its raw URL when no route matched: `'dictation'` for `/ws/ext/dictate` (a permit to dictate and the
 * hub's origin, never the session or the identity), `'access'` for `/api/status` and `/api/ext/*` (an access
 * token of Settings › Tokens de acceso: the status route, the browser extension, a mail client),
 * `'agent'` for `/api/agents` and `/api/agents/*` (a machine's twb-agent.sh). Null for every
 * other route, which then needs the session or the identity: a bearer token or a permit there opens
 * nothing.
 */
export function bearerScope(matched: string | undefined, rawUrl: string): 'access' | 'agent' | 'dictation' | null {
  const route = matched ?? rawUrl.split('?')[0];
  if (route === DICTATE_ROUTE) return 'dictation';
  if (route === STATUS_ROUTE) return 'access';
  if (route === AGENTS_ROUTE || route.startsWith(`${AGENTS_ROUTE}/`)) return 'agent';
  // A path of /api/ext/ with no route of its own: unmatched, or caught by the static files' wildcard.
  if ((matched && matched !== '/*' ? matched : rawUrl).startsWith('/api/ext/')) return 'access';
  return null;
}

/**
 * The `GET` routes of `/api/ext/` that change state, on the hub or on a machine, so need a write
 * although their method is a read: `/api/ext/branches` runs `git fetch --prune origin` on the
 * machine. A new `/api/ext/*` route that answers `GET` and changes state goes here.
 */
const WRITING_GETS: ReadonlySet<string> = new Set(['/api/ext/branches']);

/**
 * The permission a request needs from an access token: a read for GET and HEAD, a write for any
 * other method and for the GETs of `WRITING_GETS`. `route` is the matched route, or the raw path
 * when none matched (as `bearerScope` reads it).
 */
export function accessNeeded(method: string, route: string): AccessLevel {
  const m = method.toUpperCase();
  if (m !== 'GET' && m !== 'HEAD') return 'write';
  return WRITING_GETS.has(route) ? 'write' : 'read';
}

/** What the hub answers a request of an `'access'` scope (bearerScope), from the token it carries (`AccessTokenStore.check`), its method and its route (`accessNeeded`). */
export type AccessVerdict = { ok: true } | { ok: false; status: 401 | 403; body: { error: string; code?: 'read-only' } };

export function accessVerdict(entry: AccessToken | null, method: string, route: string): AccessVerdict {
  if (!entry) return { ok: false, status: 401, body: { error: 'Token inválido o revocado' } };
  if (entry.access === 'read' && accessNeeded(method, route) === 'write') {
    return { ok: false, status: 403, body: { error: 'Este token es de solo lectura', code: 'read-only' } };
  }
  return { ok: true };
}

/**
 * Whether a request comes from another site's page, another subdomain of the hub's, or an
 * opaque origin (a rendered page's sandbox): `Origin: null`, or `Sec-Fetch-Site` `cross-site`
 * or `same-site` from an origin not in `allowed`. The panel's own requests are same-origin,
 * the address bar's are `none`.
 */
export function fromAnotherSite(headers: { origin?: string; 'sec-fetch-site'?: string | string[] }, allowed: string[]): boolean {
  if (headers.origin === 'null') return true;
  const site = headers['sec-fetch-site'];
  if (site !== 'cross-site' && site !== 'same-site') return false;
  return !(headers.origin && allowed.includes(headers.origin));
}

export function readCookie(req: FastifyRequest, name = COOKIE): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

export function setSessionCookie(req: FastifyRequest, reply: FastifyReply, token: string, maxAge: number): void {
  const secure = req.protocol === 'https' ? '; Secure' : '';
  reply.header('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.header('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

// ---------------------------------------------------------------- brute force

/**
 * Failed logins: 5 per IP and 20 overall every 15 minutes. The overall cap
 * covers attempts spread over many addresses.
 */
export class LoginLimiter {
  private readonly perIp = new Map<string, number[]>();
  private all: number[] = [];
  private static readonly WINDOW = 15 * 60_000;

  private recent(list: number[]): number[] {
    const since = Date.now() - LoginLimiter.WINDOW;
    return list.filter((t) => t > since);
  }

  /** Seconds to wait before trying again, or 0. */
  blocked(ip: string): number {
    this.all = this.recent(this.all);
    const mine = this.recent(this.perIp.get(ip) ?? []);
    this.perIp.set(ip, mine);
    const wait = (list: number[]) => Math.ceil((list[0] + LoginLimiter.WINDOW - Date.now()) / 1000);
    if (mine.length >= 5) return wait(mine);
    if (this.all.length >= 20) return wait(this.all);
    return 0;
  }

  fail(ip: string): void {
    const now = Date.now();
    this.all.push(now);
    this.perIp.set(ip, [...(this.perIp.get(ip) ?? []), now]);
  }

  succeed(ip: string): void {
    this.perIp.delete(ip);
  }
}

// ---------------------------------------------------------------- CLI

/** `node server/dist/index.js hash-password`: asks for a password and prints its hash. */
export async function hashPasswordCli(): Promise<void> {
  let muted = false;
  const out = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stderr.write(chunk);
      cb();
    },
  });
  const rl = createInterface({ input: process.stdin, output: out, terminal: process.stdin.isTTY });
  const ask = (q: string) =>
    new Promise<string>((resolve) => {
      process.stderr.write(q);
      muted = true;
      rl.question('', (a) => {
        muted = false;
        process.stderr.write('\n');
        resolve(a);
      });
    });
  const pw = await ask('Contraseña: ');
  const again = process.stdin.isTTY ? await ask('Repítela: ') : pw;
  rl.close();
  if (pw !== again) throw new Error('No coinciden');
  if (pw.length < 12) throw new Error('Usa al menos 12 caracteres');
  process.stdout.write(`${await hashPassword(pw)}\n`);
}
