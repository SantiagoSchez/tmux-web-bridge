import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TokenInfo } from '../../shared/types.js';

// A bearer token made and revoked in Settings, sent as Authorization: Bearer by a client
// outside the panel. The hub keeps only its hash, in a file of dataDir readable by its user
// alone. Two of them: the browser extension's (Settings › Extensión, /api/ext/*) and the
// read-only status token (Settings › Ruta de estado, /api/status); auth.ts says which governs a route.

const sha256 = (s: string) => createHash('sha256').update(s).digest();

export interface BearerTokenOptions {
  /** Its file in dataDir. */
  file: string;
  /** What every token of it starts with, so the owner tells the tokens apart. */
  prefix: string;
  /** The area tag of its log lines. */
  tag: string;
}

export class BearerTokenStore {
  private readonly file: string;
  private readonly prefix: string;
  private hash: Buffer | null = null;
  private createdAt = 0;

  constructor(dataDir: string, opts: BearerTokenOptions) {
    this.file = join(dataDir, opts.file);
    this.prefix = opts.prefix;
    if (!existsSync(this.file)) return;
    try {
      const data = JSON.parse(readFileSync(this.file, 'utf8')) as { hash?: string; createdAt?: number };
      if (typeof data.hash === 'string' && /^[0-9a-f]{64}$/.test(data.hash)) {
        this.hash = Buffer.from(data.hash, 'hex');
        this.createdAt = Number(data.createdAt) || 0;
      }
    } catch {
      console.warn(`[${opts.tag}] ${opts.file} ilegible: no hay token`);
    }
  }

  get info(): TokenInfo {
    return this.hash ? { active: true, createdAt: this.createdAt } : { active: false };
  }

  /** A new token, replacing the one there was. Shown once: only its hash is kept. */
  generate(): string {
    const token = `${this.prefix}${randomBytes(32).toString('base64url')}`;
    this.hash = sha256(token);
    this.createdAt = Date.now();
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify({ hash: this.hash.toString('hex'), createdAt: this.createdAt }), { mode: 0o600 });
    renameSync(tmp, this.file);
    return token;
  }

  revoke(): void {
    this.hash = null;
    this.createdAt = 0;
    rmSync(this.file, { force: true });
  }

  /** Whether an Authorization header carries the token. */
  check(authorization: string | undefined): boolean {
    if (!this.hash) return false;
    const m = /^Bearer\s+(\S+)$/i.exec(authorization ?? '');
    return !!m && timingSafeEqual(sha256(m[1]), this.hash);
  }
}
