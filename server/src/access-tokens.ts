import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AccessLevel, AccessToken } from '../../shared/types.js';

// The bearer tokens the owner makes in Settings › Tokens de acceso, sent as Authorization: Bearer by
// a client outside the panel (the browser extension, a mail client, a status widget). The hub keeps
// only each token's hash, with its name and permission, in a file of dataDir readable by its user
// alone; auth.ts says which routes a token opens. A read and write token also has a permit to dictate,
// worked out from that hash, for the dialog that has no session and never gets the token.

const FILE = 'access-tokens.json';
const MAX_TOKENS = 20;
const MAX_NAME = 60;
/** A use is written to the file only when the saved one is more than this older. */
const SAVE_EVERY_MS = 3_600_000;
const PREFIX = 'twbt_';
/** What a token's permit to dictate signs. */
const PERMIT_TEXT = 'twb-dictate';

/** The single tokens of earlier releases: their file, and the name and permission they get in the list. */
const OLD_TOKENS: { file: string; name: string; access: AccessLevel }[] = [
  { file: 'ext-token.json', name: 'Extensión de Chrome', access: 'write' },
  { file: 'status-token.json', name: 'Ruta de estado', access: 'read' },
];

const sha256 = (s: string) => createHash('sha256').update(s).digest();
const isHash = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);

interface Entry extends AccessToken {
  hash: Buffer;
}

export interface AccessTokenOptions {
  /** The clock, in epoch milliseconds; a test drives it. */
  now?: () => number;
}

export class AccessTokenStore {
  private readonly file: string;
  private readonly now: () => number;
  private entries: Entry[] = [];
  /** What the file holds as the last use of each token (by id), to write a use at most once an hour. */
  private readonly savedUse = new Map<string, number | undefined>();
  /** What to call when a token is revoked, by its id: what ends the connections opened with its permit. */
  private readonly revoked = new Map<string, Set<() => void>>();

  constructor(private readonly dataDir: string, opts: AccessTokenOptions = {}) {
    this.file = join(dataDir, FILE);
    this.now = opts.now ?? Date.now;
    this.load();
    this.migrate();
  }

  list(): AccessToken[] {
    return this.entries.map(publicEntry);
  }

  /** A new token, shown once: only its hash is kept. Throws an error whose message is for the owner. */
  make(name: string, access: AccessLevel): { token: string; entry: AccessToken } {
    const clean = typeof name === 'string' ? name.trim() : '';
    if (!clean) throw new Error('Falta el nombre del token');
    if ([...clean].length > MAX_NAME) throw new Error(`El nombre del token tiene como mucho ${MAX_NAME} caracteres`);
    if (access !== 'read' && access !== 'write') throw new Error('El permiso del token no es válido');
    const lower = clean.toLowerCase();
    if (this.entries.some((e) => e.name.toLowerCase() === lower)) throw new Error('Ya hay un token con ese nombre');
    if (this.entries.length >= MAX_TOKENS) throw new Error(`No puede haber más de ${MAX_TOKENS} tokens: revoca alguno`);

    const token = `${PREFIX}${randomBytes(32).toString('base64url')}`;
    const entry: Entry = { id: randomBytes(9).toString('base64url'), name: clean, access, createdAt: this.now(), hash: sha256(token) };
    this.entries.push(entry);
    this.save();
    return { token, entry: publicEntry(entry) };
  }

  /** Whether the token existed. */
  revoke(id: string): boolean {
    const i = this.entries.findIndex((e) => e.id === id);
    if (i < 0) return false;
    this.entries.splice(i, 1);
    this.save();
    const holders = this.revoked.get(id);
    this.revoked.delete(id);
    for (const end of holders ?? []) end();
    return true;
  }

  /**
   * The permit to dictate of a read and write token, or null: base64url, always the same for a token,
   * with no expiry and never stored. Neither the token nor its hash can be got from it.
   */
  dictationPermit(id: string): string | null {
    const entry = this.entries.find((e) => e.id === id);
    return entry?.access === 'write' ? permitOf(entry) : null;
  }

  /** The read and write token a permit to dictate is of, or null. */
  checkDictationPermit(permit: string): AccessToken | null {
    const presented = sha256(permit);
    // Against every one of them, as `check` does.
    let found: Entry | null = null;
    for (const e of this.entries) if (e.access === 'write' && timingSafeEqual(presented, sha256(permitOf(e))) && !found) found = e;
    return found ? publicEntry(found) : null;
  }

  /** Calls `end` if the token `id` is revoked; returns what stops waiting for it. */
  onRevoke(id: string, end: () => void): () => void {
    const holders = this.revoked.get(id) ?? new Set<() => void>();
    this.revoked.set(id, holders);
    holders.add(end);
    return () => {
      holders.delete(end);
    };
  }

  /** The token an Authorization header carries, or null. Counts as a use of it. */
  check(authorization: string | undefined): AccessToken | null {
    const m = /^Bearer\s+(\S+)$/i.exec(authorization ?? '');
    if (!m) return null;
    const presented = sha256(m[1]);
    // Every hash is compared, so the time does not tell which token matched.
    let found: Entry | null = null;
    for (const e of this.entries) if (timingSafeEqual(presented, e.hash) && !found) found = e;
    if (!found) return null;
    const now = this.now();
    found.lastUsedAt = now;
    const savedUse = this.savedUse.get(found.id);
    if (savedUse === undefined || now - savedUse > SAVE_EVERY_MS) this.save();
    return publicEntry(found);
  }

  /**
   * Reads the file. One that exists and cannot be read as the list is moved aside as
   * `access-tokens.json.corrupt-<time>`, with a warning, and the list starts empty, so the next
   * save never overwrites it. Throws when it cannot be moved, which stops the hub rather than lose it.
   */
  private load(): void {
    if (!existsSync(this.file)) return;
    try {
      const data = JSON.parse(readFileSync(this.file, 'utf8')) as { tokens?: unknown };
      if (!Array.isArray(data.tokens)) throw new Error('sin lista');
      for (const raw of data.tokens as Record<string, unknown>[]) {
        if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string' || !raw.name.trim()) continue;
        if ((raw.access !== 'read' && raw.access !== 'write') || !isHash(raw.hash)) continue;
        const entry: Entry = {
          id: raw.id,
          name: raw.name,
          access: raw.access,
          createdAt: Number(raw.createdAt) || 0,
          hash: Buffer.from(raw.hash, 'hex'),
        };
        const lastUsedAt = Number(raw.lastUsedAt);
        if (lastUsedAt > 0) entry.lastUsedAt = lastUsedAt;
        this.entries.push(entry);
        this.savedUse.set(entry.id, entry.lastUsedAt);
      }
    } catch {
      this.entries = [];
      this.savedUse.clear();
      const aside = `${this.file}.corrupt-${this.now()}`;
      renameSync(this.file, aside);
      console.warn(`[tokens] ${FILE} ilegible: apartado en ${aside}, no hay tokens`);
    }
  }

  /** Moves the single tokens of earlier releases into the list and removes their files. */
  private migrate(): void {
    const moved: string[] = [];
    let changed = false;
    for (const old of OLD_TOKENS) {
      const path = join(this.dataDir, old.file);
      if (!existsSync(path)) continue;
      try {
        const data = JSON.parse(readFileSync(path, 'utf8')) as { hash?: unknown; createdAt?: unknown };
        if (!isHash(data.hash)) throw new Error('sin hash');
        const hash = Buffer.from(data.hash, 'hex');
        // A crash after the list was written and before the file went leaves the hash already listed.
        if (!this.entries.some((e) => e.hash.equals(hash))) {
          this.entries.push({ id: randomBytes(9).toString('base64url'), name: old.name, access: old.access, createdAt: Number(data.createdAt) || 0, hash });
          changed = true;
        }
        moved.push(path);
      } catch {
        console.warn(`[tokens] ${old.file} ilegible: no se mueve a la lista`);
      }
    }
    if (changed) this.save();
    for (const path of moved) rmSync(path, { force: true });
  }

  private save(): void {
    const tmp = `${this.file}.tmp`;
    const tokens = this.entries.map((e) => ({ ...publicEntry(e), hash: e.hash.toString('hex') }));
    writeFileSync(tmp, JSON.stringify({ tokens }), { mode: 0o600 });
    renameSync(tmp, this.file);
    for (const e of this.entries) this.savedUse.set(e.id, e.lastUsedAt);
  }
}

function permitOf(e: Entry): string {
  return createHmac('sha256', e.hash).update(PERMIT_TEXT).digest('base64url');
}

function publicEntry(e: Entry): AccessToken {
  const out: AccessToken = { id: e.id, name: e.name, access: e.access, createdAt: e.createdAt };
  if (e.lastUsedAt !== undefined) out.lastUsedAt = e.lastUsedAt;
  return out;
}
