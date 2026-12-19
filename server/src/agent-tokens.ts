import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The agent token of each machine: what its kit's twb-agent.sh sends to /api/agents/*, so the
// hub knows which machine speaks from the token alone, never from what the request says. The
// hub makes a new one each time it installs or updates a machine's kit, writes it there, and
// keeps only its hash, in dataDir/agent-tokens.json, readable by its user alone.

const FILE = 'agent-tokens.json';
const PREFIX = 'twba_';
const sha256 = (s: string) => createHash('sha256').update(s).digest();

export class AgentTokenStore {
  private readonly file: string;
  private readonly hashes = new Map<string, Buffer>();

  constructor(dataDir: string) {
    this.file = join(dataDir, FILE);
    if (!existsSync(this.file)) return;
    try {
      const data = JSON.parse(readFileSync(this.file, 'utf8')) as { hosts?: Record<string, { hash?: unknown }> };
      for (const [host, entry] of Object.entries(data.hosts ?? {}))
        if (typeof entry?.hash === 'string' && /^[0-9a-f]{64}$/.test(entry.hash)) this.hashes.set(host, Buffer.from(entry.hash, 'hex'));
    } catch {
      console.warn(`[agentes] ${FILE} ilegible: ninguna máquina tiene token`);
    }
  }

  /** A new token, not yet any machine's: the hub sets it once the machine holds it. */
  static make(): string {
    return `${PREFIX}${randomBytes(32).toString('base64url')}`;
  }

  /** Makes `token` the machine's, replacing the one it had. */
  set(host: string, token: string): void {
    this.hashes.set(host, sha256(token));
    this.save();
  }

  /** The machine stops having a token: its kit can no longer send. */
  revoke(host: string): void {
    if (this.hashes.delete(host)) this.save();
  }

  /** Whether the machine holds a token, so its agents can reply. */
  has(host: string): boolean {
    return this.hashes.has(host);
  }

  /** The machine whose token an Authorization header carries, or null. Every hash is compared, in constant time. */
  hostOf(authorization: string | undefined): string | null {
    const m = /^Bearer\s+(\S+)$/i.exec(authorization ?? '');
    if (!m) return null;
    const got = sha256(m[1]);
    let found: string | null = null;
    for (const [host, hash] of this.hashes) if (timingSafeEqual(got, hash)) found = host;
    return found;
  }

  private save(): void {
    const hosts = Object.fromEntries([...this.hashes].map(([host, hash]) => [host, { hash: hash.toString('hex') }]));
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify({ hosts }), { mode: 0o600 });
    renameSync(tmp, this.file);
  }
}
