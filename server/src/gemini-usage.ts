import { EventEmitter } from 'node:events';
import { parseGeminiToken, parseGeminiUsage } from '../../shared/gemini.js';
import { type GeminiAccounts } from './gemini-accounts.js';
import { AGY_PATH_SETUP } from './gemini-host.js';
import type { HostMonitor } from './host.js';
import type { UsageHistory } from './usage.js';

// The quota of each Gemini account, read with agy's own `/usage`: every 10 minutes and right after a login
// is added. agy needs the account's login, so the script puts the hub's copy of agy's token file (and the
// marker agy also needs) in a temporary home of a runner (GeminiAccounts.runners: a connected Linux machine
// with agy, the hub's own first), runs agy there and prints the answer and the token file as agy left it.
// `/usage` uses no quota. agy renews an expired access token itself and writes the document back, which the
// hub keeps so the next run starts with a valid one (it never refreshes a token: see GeminiStore).
//
// Events: 'reading' (the account's id), after a reading was stored.

/** How often an account's quota is read. */
const READ_EVERY = 10 * 60_000;
/** How often the reader looks for an account that is due. */
const CHECK_EVERY = 30_000;
/** How many refusals of a login in a row mark an account as needing a new login (see GeminiUsage.take). */
const REFUSALS_TO_MARK = 3;
/** agy's own limit on a run; the script's `timeout` keeps a hung agy (one with no `--no-server`) from holding the machine. */
const RUN_SECONDS = 60;

/**
 * Runs agy's `/usage` for a login: its base64 on stdin, one line. stdout: `RC <agy's exit status>`, `USAGE
 * <base64 of what agy printed>` and `TOKEN <base64 of the token file>` (what agy left in it); or `ERR <word>`.
 * The home is a `mktemp -d` that the trap removes whatever happens, and the machine's own agy login is
 * out of reach: no keyring (`DBUS_SESSION_BUS_ADDRESS` empty), `HOME` the temporary folder, `--no-server`.
 * The SSH variables are unset: over SSH, agy 1.6.1 keeps its login in a store other than the token file the
 * script writes, finds none and waits for an interactive sign-in until `timeout` kills it.
 */
const SCRIPT = `${AGY_PATH_SETUP}
umask 077
T=$(mktemp -d) || { echo "ERR temp"; exit 0; }
trap 'rm -rf "$T"' EXIT
trap 'exit 1' HUP INT TERM
read -r enc || { echo "ERR input"; exit 0; }
G="$T/.gemini"; TOK="$G/antigravity-cli/antigravity-oauth-token-unified"
mkdir -p "$G/antigravity-cli" && printf %s "$enc" | base64 -d > "$TOK" 2>/dev/null && [ -s "$TOK" ] || { echo "ERR input"; exit 0; }
: > "$G/antigravity-unified-session"
command -v agy >/dev/null 2>&1 || { echo "ERR agy"; exit 0; }
cd "$T" || exit 0
unset SSH_CONNECTION SSH_CLIENT SSH_TTY
HOME="$T" DBUS_SESSION_BUS_ADDRESS= timeout ${RUN_SECONDS} agy --no-server -p /usage --output-format json --print-timeout 20s > "$T/usage.json" 2>/dev/null </dev/null
echo "RC $?"
printf 'USAGE '; base64 < "$T/usage.json" | tr -d '\\n'; echo
printf 'TOKEN '; base64 < "$TOK" 2>/dev/null | tr -d '\\n'; echo
`;

const SCRIPT_ERRORS: Record<string, string> = {
  temp: 'no se pudo crear una carpeta temporal en la máquina',
  input: 'la máquina no ha recibido el login',
  agy: 'agy no está instalado en la máquina',
};

/** What a runner said of one run. */
interface Run {
  /** agy's exit status. */
  rc: number;
  /** What agy printed. */
  usage: string;
  /** The token file as agy left it. */
  token: string;
}

export class GeminiUsage extends EventEmitter {
  /** When each account was last tried (ms), read or not: a failure waits its 10 minutes too. */
  private readonly tried = new Map<string, number>();
  /**
   * How many answers in a row of each account looked like a refused login. agy says «authentication failed or
   * timed out» both when Google refuses the refresh token and when renewing an expired access token does not
   * finish in time, so one answer proves nothing. In memory: a restart starts the count again, except for an
   * account already marked, which counts as a full streak.
   */
  private readonly refusals = new Map<string, number>();
  private running: Promise<void> | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly accounts: GeminiAccounts,
    private readonly history: UsageHistory,
    private readonly now: () => number = Date.now,
  ) {
    super();
    // A login added from the dialog: its quota is read at once, whatever the 10 minutes say, and what was
    // counted of the account's old login says nothing of the new one.
    accounts.on('added', (id: string) => {
      this.refusals.delete(id);
      void this.read(id).catch(() => {});
    });
  }

  /** Looks every 30 seconds for the accounts that are due (every 10 minutes each, and the first time as soon as a runner is there). */
  start(): void {
    this.stop();
    this.timer = setInterval(() => void this.readDue().catch(() => {}), CHECK_EVERY);
    this.timer.unref();
    void this.readDue().catch(() => {});
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /**
   * Reads, one at a time, each account not tried for 10 minutes, those marked as needing a new login too: a
   * reading is what clears the mark. Runs once at a time: a call during a pass joins it.
   */
  readDue(): Promise<void> {
    if (this.running) return this.running;
    const job = (async () => {
      for (const acc of [...this.accounts.store.accounts]) {
        if (this.now() - (this.tried.get(acc.id) ?? 0) < READ_EVERY) continue;
        await this.read(acc.id).catch((err) => console.warn(`[gemini] ${acc.alias}: no se pudo leer su cuota: ${(err as Error).message}`));
      }
    })().finally(() => {
      this.running = null;
    });
    this.running = job;
    return job;
  }

  /**
   * Reads one account's quota now, on the first runner that answers. Stores the buckets (and puts them in the
   * usage history), or says why it could not and keeps the last reading with its time; the third refusal of
   * the login in a row marks the account as needing a new login. Throws for an account the hub does not keep.
   */
  async read(id: string): Promise<void> {
    const store = this.accounts.store;
    const acc = store.get(id);
    if (!acc) throw new Error('Cuenta desconocida');
    const sent = acc.token;
    const failures: string[] = [];
    for (const host of this.accounts.runners()) {
      // Tried once a runner is asked; with none there yet (the hub just started), the next pass tries again.
      this.tried.set(id, this.now());
      let run: Run;
      try {
        run = await this.run(host, sent);
      } catch (err) {
        failures.push(`${host.name}: ${(err as Error).message}`);
        continue;
      }
      this.take(id, sent, run);
      return;
    }
    this.fail(id, failures.length ? `No se pudo leer la cuota (${failures.join('; ')})` : 'No hay ninguna máquina Linux conectada con agy para leer la cuota');
  }

  /** Runs the script on a machine. Throws when the machine did not give an answer of agy's. */
  private async run(host: HostMonitor, token: string): Promise<Run> {
    const out = await host.exec.shell(SCRIPT, (RUN_SECONDS + 30) * 1000, Buffer.from(`${Buffer.from(token).toString('base64')}\n`));
    const err = /^ERR (\w+)/m.exec(out);
    if (err) throw new Error(SCRIPT_ERRORS[err[1]] ?? err[0]);
    const line = (key: string) => new RegExp(`^${key} ?(.*)$`, 'm').exec(out)?.[1];
    const rc = line('RC');
    if (rc === undefined) throw new Error('la máquina no ha contestado como se esperaba');
    const text = (key: string) => Buffer.from((line(key) ?? '').trim(), 'base64').toString('utf8');
    return { rc: Number(rc), usage: text('USAGE'), token: text('TOKEN') };
  }

  /** Takes in what a runner read for account `id`, whose login `sent` it was given. */
  private take(id: string, sent: string, run: Run): void {
    const store = this.accounts.store;
    const acc = store.get(id);
    // Removed while agy ran: nothing of it is kept.
    if (!acc) {
      this.refusals.delete(id);
      return;
    }
    // The document agy wrote back, unless the owner added a new login meanwhile (it would take the new one's place).
    const back = parseGeminiToken(run.token);
    if (back.ok && back.email === acc.email && acc.token === sent) store.updateToken(id, run.token);

    const result = parseGeminiUsage(run.usage);
    if (result.kind !== 'auth') this.refusals.delete(id);
    if (result.kind === 'ok') {
      const at = Math.floor(this.now() / 1000);
      store.setReading(id, result.buckets, at);
      this.history.addGemini(id, result.buckets, at);
      this.accounts.changed();
      this.emit('reading', id);
    } else if (result.kind === 'auth') {
      // A streak that reached the mark outlives it when something else cleared the mark (a new login, a machine's renewed copy): count again.
      // With no streak in memory (the hub restarted), an account already marked counts as a full one: the mark is saved, the streak is not.
      const counted = this.refusals.get(id) ?? (acc.needsLogin ? REFUSALS_TO_MARK : 0);
      const refusals = (counted >= REFUSALS_TO_MARK && !acc.needsLogin ? 0 : counted) + 1;
      this.refusals.set(id, refusals);
      if (refusals < REFUSALS_TO_MARK) {
        this.fail(id, `agy no pudo renovar la sesión (${refusals} de ${REFUSALS_TO_MARK})`);
      } else if (!acc.needsLogin || acc.usageError !== result.message) {
        store.markNeedsLogin(id, result.message);
        this.accounts.changed();
      }
    } else {
      const message = run.usage.trim() ? result.message : `agy terminó con ${run.rc} sin contestar`;
      this.fail(id, message);
    }
  }

  /** The last reading stays with its time; says why there is none newer, and tells the panel only when that changed. */
  private fail(id: string, message: string): void {
    const store = this.accounts.store;
    if (store.get(id)?.usageError === message) return;
    store.setUsageError(id, message);
    this.accounts.changed();
  }
}
