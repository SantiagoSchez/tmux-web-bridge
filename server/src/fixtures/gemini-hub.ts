// A made-up hub for the tests of adding a Gemini account and reading its quota: machines whose scripts run
// for real with /bin/sh in a fake HOME, and a fake `agy` on their PATH (a shell script, never the real
// agy of this machine). Nothing here touches this machine's own agy login.

import { EventEmitter } from 'node:events';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GeminiAccountsInfo, HostStatus } from '../../../shared/types.js';
import { GeminiAccounts } from '../gemini-accounts.js';
import { GeminiStore } from '../gemini-store.js';
import type { HostMonitor } from '../host.js';
import { fakeExec, fakeMac, putLogin, stub, tokenDoc } from './gemini-machine.js';

const here = dirname(fileURLToPath(import.meta.url));

export function withDir(fn: (dir: string) => void | Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-gemini-hub-'));
    try {
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

/** What a fake agy does on `-p /usage`. */
export type UsageMode = 'ok' | 'auth' | 'garbage' | 'rewrite';

/**
 * A fake agy 1.6.1 in `bin`, keeping its notes in `state`:
 * - `login --no-browser` prints a sign-in link (a new one on every run: `?n=<run>`), notes its HOME and DBUS (login-home,
 *   login-dbus), reads a code and, on `good-code`, writes `login-token` (a file of `state`) under $HOME and the marker; any other code is refused
 *   with agy's message on stderr and exit 1.
 * - `-p /usage` needs `--no-server` (without it, it hangs as the real one does: here it exits 2), prints the
 *   agy-usage.json fixture, an authentication error or garbage as `state/usage-mode` says, and `rewrite` also
 *   renews the access token in $HOME's token file as agy does. It leaves in `state` what it found: usage-args,
 *   usage-home, usage-dbus, usage-ssh (SSH_CONNECTION, SSH_CLIENT and SSH_TTY, each in brackets), usage-pwd, usage-token (the token file), usage-marker (its mode).
 */
export function fakeAgy(bin: string, state: string): { setMode(mode: UsageMode): void; setLoginToken(document: string): void; note(name: string): string | null; runs(): number } {
  mkdirSync(state, { recursive: true });
  copyFileSync(join(here, 'agy-usage.json'), join(state, 'usage.json'));
  const tok = '$HOME/.gemini/antigravity-cli/antigravity-oauth-token-unified';
  stub(
    bin,
    'agy',
    `S=${JSON.stringify(state)}
case "$1" in
login)
  n=$(( $(cat "$S/runs" 2>/dev/null || echo 0) + 1 )); echo $n > "$S/runs"
  echo "$HOME" > "$S/login-home"; echo "[$DBUS_SESSION_BUS_ADDRESS]" > "$S/login-dbus"
  echo "Open this URL in a browser to sign in with Google:"; echo
  echo "  https://accounts.example.test/auth?n=$n"; echo
  printf 'Paste the authorization code (or full callback URL) and press Enter: '
  IFS= read -r code
  if [ "$code" = good-code ]; then
    mkdir -p "$HOME/.gemini/antigravity-cli" && cp "$S/login-token" "${tok}" && : > "$HOME/.gemini/antigravity-unified-session" && chmod 600 "${tok}" "$HOME/.gemini/antigravity-unified-session"
    exit 0
  fi
  echo 'Error: token exchange failed: oauth2: "invalid_grant" "Malformed auth code."' >&2
  exit 1;;
esac
case " $* " in *" --no-server "*) ;; *) echo "agy: would hang without --no-server" >&2; exit 2;; esac
echo "$*" > "$S/usage-args"; echo "$HOME" > "$S/usage-home"; echo "[$DBUS_SESSION_BUS_ADDRESS]" > "$S/usage-dbus"; echo "[$SSH_CONNECTION][$SSH_CLIENT][$SSH_TTY]" > "$S/usage-ssh"; pwd > "$S/usage-pwd"
cp "${tok}" "$S/usage-token" 2>/dev/null; stat -c %a "$HOME/.gemini/antigravity-unified-session" > "$S/usage-marker" 2>/dev/null
case "$(cat "$S/usage-mode" 2>/dev/null)" in
  auth) echo '{"conversation_id":"","status":"ERROR","response":"","error":"authentication failed or timed out","finished_reason":"error"}'; exit 1;;
  garbage) echo "segmentation fault"; exit 139;;
  rewrite) sed 's/fake-access/renewed-access/' "${tok}" > "${tok}.new" && mv "${tok}.new" "${tok}";;
esac
cat "$S/usage.json"`,
  );
  const note = (name: string) => {
    try {
      return readFileSync(join(state, name), 'utf8');
    } catch {
      return null;
    }
  };
  return {
    setMode: (mode) => writeFileSync(join(state, 'usage-mode'), mode),
    setLoginToken: (document) => writeFileSync(join(state, 'login-token'), document),
    note,
    runs: () => Number(note('runs') ?? 0),
  };
}

export interface FakeMachine {
  id: string;
  /** The machine's HOME. */
  home: string;
  monitor: HostMonitor;
  agy: ReturnType<typeof fakeAgy>;
  setStatus(status: HostStatus): void;
  /** What is left in the machine's temporary folder (TMPDIR). */
  leftovers(): string[];
}

/**
 * A machine `id` whose scripts run for real in `dir/<id>`: `os` Linux (the default) or a fake Mac, with a fake
 * agy unless `agy: false`, signed in with `login` if given, the hub's own machine when `local`.
 */
export function machine(dir: string, id: string, opts: { login?: string; os?: 'Linux' | 'Darwin'; agy?: boolean; local?: boolean } = {}): FakeMachine {
  const { login, os = 'Linux', agy: hasAgy = true, local = false } = opts;
  let home: string;
  let exec;
  let bin: string;
  if (os === 'Darwin') {
    const mac = fakeMac(join(dir, id), 'ssh');
    ({ home, bin, exec } = mac);
  } else {
    home = join(dir, id);
    bin = join(dir, `${id}-bin`);
    mkdirSync(home, { recursive: true });
    exec = fakeExec(home, bin);
  }
  mkdirSync(join(home, 'tmp'), { recursive: true });
  const agy = fakeAgy(bin, join(dir, `${id}-agy`));
  if (!hasAgy) rmSync(join(bin, 'agy'));
  if (login) putLogin(home, login);
  const events = new EventEmitter();
  const monitor = Object.assign(events, { id, name: `${id} name`, exec, hostConfig: { local }, snapshot: { id, name: id, status: 'ok' as HostStatus, sessions: [] } }) as unknown as HostMonitor;
  return {
    id,
    home,
    monitor,
    agy,
    setStatus(status) {
      (monitor.snapshot as { status: HostStatus }).status = status;
      events.emit('change');
    },
    leftovers: () => readdirSync(join(home, 'tmp')),
  };
}

/** The timers GeminiAccounts uses for a login's 15 minutes, which the test fires by hand. */
export function fakeTimers() {
  const pending = new Map<number, { fn: () => unknown; ms: number }>();
  let next = 1;
  return {
    setTimeout: (fn: () => unknown, ms: number) => {
      pending.set(next, { fn, ms });
      return next++ as unknown as NodeJS.Timeout;
    },
    clearTimeout: (id: NodeJS.Timeout) => void pending.delete(id as unknown as number),
    /** The delays of the timers still waiting. */
    waiting: () => [...pending.values()].map((t) => t.ms),
    /** Fires every timer waiting and resolves with what they returned. */
    fire: () => Promise.all([...pending.entries()].map(([id, t]) => (pending.delete(id), t.fn()))),
  };
}

/** A hub over `machines`, which the test inspects before it asks for runners. */
export async function hub(dir: string, ...machines: FakeMachine[]) {
  mkdirSync(join(dir, 'data'), { recursive: true });
  const store = new GeminiStore(join(dir, 'data'));
  const hosts = new Map(machines.map((m) => [m.id, m.monitor]));
  const clock = { now: 1_800_000_000_000 };
  const timers = fakeTimers();
  const accounts = new GeminiAccounts(store, hosts, () => clock.now, timers);
  const changes: GeminiAccountsInfo[] = [];
  accounts.on('change', (info: GeminiAccountsInfo) => changes.push(info));
  await Promise.all(machines.map((m) => accounts.inspect(m.id, true)));
  return { store, accounts, hosts, changes, clock, timers };
}

export { tokenDoc };
