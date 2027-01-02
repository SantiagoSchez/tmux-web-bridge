import type { ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { markedAgentOf } from '../../shared/agents.js';
import { parseGeminiToken } from '../../shared/gemini.js';
import type { ActivityAccount, GeminiAccount, GeminiAccountsInfo, PaneInfo } from '../../shared/types.js';
import { runTitleScript } from './actions.js';
import { AGY_PATH_SETUP, inspectGeminiHost, stopAgyServer, writeGeminiLogin } from './gemini-host.js';
import { GeminiStore, type PendingSwitch } from './gemini-store.js';
import type { HostMonitor } from './host.js';

// Antigravity's Google accounts of every machine: which account each machine's agy is signed in
// with, and the owner's actions on them (add, rename, remove). The hub never talks to Google: a
// machine's login is read and written through its own script (gemini-host.ts), and the quota (see
// gemini-usage.ts) and the sign-in go through the machine's agy. See GeminiStore for the logins.
//
// Adding an account runs `agy login --no-browser` on a runner, a connected Linux machine with agy (never a
// Mac: its agy keeps the login in the Keychain, which does not follow HOME, so a temporary home would not
// keep the machine's own login out of it), in a temporary home that its script removes. One long-lived
// script per attempt (TmuxExec.spawnShell): it prints the link, takes the code on stdin and prints the token
// file it gave. Real agy exits on a refused code, and a new run gives another link, so a refusal ends the
// attempt and the hub starts another on the same machine, with the new link.
//
// Switching a machine's account (`switch`) writes the account's login on the machine at once, so an agy started
// by hand already uses it, and keeps the switch as pending in the store (it survives the hub). The hub never
// restarts an agy on its own, since a restart cuts a prompt the owner is typing: the owner does it with
// `restartAgy` («Reiniciar agy»), or the switch ends by itself when the machine has no agy pane left. While it
// is pending `checkPending` (run on every change of the machine's tree and after each look at its login) writes
// the login again when the machine reads on another account (an agy still running on the old one renews its
// access token about hourly and writes that login back; with no agy pane the switch is complete once the
// machine is on the account or has just been written), and, once no agy pane is working or waiting for the
// owner, says once, through 'restartable', that the machine's agy can be restarted. The hub never switches an
// account by itself: `switch` is reached only from the owner's operation.
//
// Seams for the next groups: `store` (readings, tokens, pending switches), `machines()` and `runners()`
// (which machines have agy), `changed()` (tell the panel after a change made through the store), `inspect`
// (a machine whose panes report another account than the one it is shown on) and `checkPending` (the poll).
//
// Events: 'change' (GeminiAccountsInfo), when what the panel shows changed; 'added' (the account's id), when
// a login was kept (the dialog's, or a machine's new login of an account that needed one), which the quota
// reader answers with a reading at once; 'restartable' (RestartableSwitch), when a machine's pending switch
// can be restarted, which index.ts turns into an «Actividad» entry and a push.

/** How often each connected machine's login is looked at (a `agy login` by hand there, a renewed token). */
const INSPECT_EVERY = 5 * 60_000;
/** The least time between two looks at one machine, unless the caller forces one. */
const INSPECT_MIN = 60_000;

/** An abandoned login ends after this long. */
const LOGIN_MAX = 15 * 60_000;
/** After a login's script was asked to end, how long it has before it is killed. */
const KILL_GRACE = 5000;
/** agy's own limit on the login, a little over the hub's, so no agy outlives a hub that died. */
const LOGIN_BACKSTOP_SECONDS = 16 * 60;

/**
 * The script of one attempt of agy's login, run on a runner. stdout: `URL <link>` once agy printed it, then
 * `TOKEN <base64 of the token file>` and `DONE` when the code was good; `REFUSED <message>` when agy gave
 * the link but refused the code; `ERR <message>` when it failed before. agy runs in a temporary home with no
 * keyring, so the machine's own login is never touched; the trap removes the home whatever happens, and when
 * the hub closes stdin agy gives up and the script ends.
 */
const LOGIN_SCRIPT = `${AGY_PATH_SETUP}
umask 077
T=$(mktemp -d) || { echo "ERR no se pudo crear una carpeta temporal en la máquina"; exit 0; }
trap 'rm -rf "$T"' EXIT
trap 'exit 1' HUP INT TERM
cd "$T" || exit 0
command -v agy >/dev/null 2>&1 || { echo "ERR agy no está instalado en la máquina"; exit 0; }
{ HOME="$T" DBUS_SESSION_BUS_ADDRESS= timeout ${LOGIN_BACKSTOP_SECONDS} agy login --no-browser 2>"$T/err"; echo $? > "$T/rc"; } | while IFS= read -r line; do
  case "$line" in
    *https://*) u="https://\${line#*https://}"; u=$(printf %s "$u" | tr -d ' \\r'); : > "$T/url"; echo "URL $u";;
  esac
done
rc=$(cat "$T/rc" 2>/dev/null); [ -n "$rc" ] || rc=1
F="$T/.gemini/antigravity-cli/antigravity-oauth-token-unified"
if [ "$rc" = 0 ] && [ -s "$F" ]; then
  printf 'TOKEN '; base64 < "$F" | tr -d '\\n'; echo
  echo DONE
else
  msg=$(grep -v '^[[:space:]]*$' "$T/err" 2>/dev/null | tail -n 1 | tr -d '\\r' | cut -c1-300)
  [ -n "$msg" ] || msg="agy terminó sin dar el login (código $rc)"
  if [ -e "$T/url" ]; then echo "REFUSED $msg"; else echo "ERR $msg"; fi
fi
`;

/** The pane states in which an agy is working or waiting for the owner: a restart would cut the turn or the question. */
const WORKING = new Set<string>(['busy', 'question', 'attention']);

/** The timers a login uses, injectable so a test does not wait 15 minutes. */
export interface LoginTimers {
  setTimeout(fn: () => unknown, ms: number): NodeJS.Timeout;
  clearTimeout(timer: NodeJS.Timeout): void;
}

/** The login the dialog has open, and the script that runs it. */
interface OpenLogin {
  host: string;
  child: ChildProcess | null;
  url?: string;
  error?: string;
  timer: NodeJS.Timeout;
  /** Ended on purpose (cancelled, abandoned, replaced): what its script says after that is nobody's news. */
  ended: boolean;
  /** The code last sent to agy, which an error text never repeats. */
  code?: string;
  /** Answers the pending `loginFinish` once agy accepted the code, or refused it. */
  settle?: (account: { id: string; alias: string; email: string } | null) => void;
}

/** What the login script said when it ended. */
type Verdict = { kind: 'done' } | { kind: 'refused' | 'failed'; message: string };

/** A machine's pending switch that can be restarted: `account` is what «Actividad» says, `waited` that a working agy pane held it back (the push says it too). */
export interface RestartableSwitch {
  host: string;
  waited: boolean;
  account: ActivityAccount;
}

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
  /** The agy panes (ids) that are working or waiting for an answer on each machine with a pending switch. */
  private readonly waiting = new Map<string, string[]>();
  /** The machines whose agy is being restarted by the owner's «Reiniciar agy»: one restart at a time. */
  private readonly restarting = new Set<string>();
  /** The machines whose login is being written again for a pending switch, and when it was last (ms). */
  private readonly rewriting = new Set<string>();
  private readonly rewrote = new Map<string, number>();
  /** The logins the hub has written on each machine: a reading of one that began before the last says what is gone. */
  private readonly written = new Map<string, number>();
  /** The switches that are writing each machine's login and reading it back: until then the store is behind. */
  private readonly switching = new Map<string, number>();
  /** The look at a machine's pending switch that is running, and whether another was asked for meanwhile. */
  private readonly checks = new Map<string, { again: boolean; done: Promise<void> }>();
  private timer: NodeJS.Timeout | null = null;
  private login: OpenLogin | null = null;

  constructor(
    readonly store: GeminiStore,
    private readonly hosts: Map<string, HostMonitor>,
    private readonly now: () => number = Date.now,
    private readonly timers: LoginTimers = { setTimeout, clearTimeout },
  ) {
    super();
  }

  /** What the panel shows: the accounts (never with their logins), who can add one and read the quota, and the open login. */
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
    const info: GeminiAccountsInfo = { accounts, machines: this.agyMachines(), runners: this.runners().map((h) => ({ id: h.id, name: h.name })) };
    if (this.login) info.login = { host: this.login.host, ...(this.login.url ? { url: this.login.url } : {}), ...(this.login.error ? { error: this.login.error } : {}) };
    return info;
  }

  /** Every machine the hub found agy on (installed there, or seen signed in), as the panel lists them. */
  private agyMachines(): GeminiAccountsInfo['machines'] {
    return [...this.hosts.entries()].flatMap(([id, host]) => {
      const email = this.store.hostEmail(id);
      if (!email && !this.machineState.get(id)?.agy) return [];
      const kept = email ? this.store.accounts.find((a) => a.email === email) : undefined;
      return [{ id, name: host.name, ...(kept ? { account: kept.id } : email ? { email } : {}) }];
    });
  }

  /**
   * The machines that can run agy's login and `/usage` for the hub: connected Linux machines whose agy was
   * found, the hub's own machine first and the others in the panel's order. Never a Mac (see the top).
   */
  runners(): HostMonitor[] {
    const ok = [...this.hosts.values()].filter((h) => {
      const m = this.machineState.get(h.id);
      return h.snapshot.status === 'ok' && m?.os === 'Linux' && m.agy;
    });
    return [...ok.filter((h) => h.hostConfig.local), ...ok.filter((h) => !h.hostConfig.local)];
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

  /** Tells the panel what changed: for what is done through the store (a reading, a switch). */
  changed(): void {
    this.emit('change', this.info());
  }

  /**
   * Watches a machine the hub has just added (at boot, or added or edited in Ajustes › Máquinas): it is
   * looked at once it answers, and again every so often (`inspectDue`).
   */
  watch(host: HostMonitor): void {
    let was = host.snapshot.status;
    if (was === 'ok') {
      void this.inspect(host.id, true);
      void this.checkPending(host.id);
    }
    host.on('change', () => {
      const status = host.snapshot.status;
      const cameUp = status === 'ok' && was !== 'ok';
      const moved = status !== was;
      was = status;
      if (cameUp) void this.inspect(host.id, true);
      // The runners are the connected machines: the dialog follows them.
      else if (moved) this.changed();
      // A pending switch looks at the machine's agy panes again whenever its tree changed.
      void this.checkPending(host.id);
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
   * not again within a minute of the last time unless `force`. Its login is ignored when the hub wrote
   * another one there while it was read: whoever writes a login reads it again.
   */
  inspect(hostId: string, force = false): Promise<void> {
    const running = this.inspecting.get(hostId);
    if (running) return running;
    const host = this.hosts.get(hostId);
    if (!host || (!force && this.now() - (this.inspected.get(hostId) ?? 0) < INSPECT_MIN)) return Promise.resolve();
    this.inspected.set(hostId, this.now());
    const written = this.written.get(hostId);
    const stale = () => this.written.get(hostId) !== written;
    const job = (async () => {
      try {
        const snap = await inspectGeminiHost(host.exec);
        const before = this.machineState.get(hostId);
        this.machineState.set(hostId, { os: snap.os, agy: snap.agy });
        let changed = before?.os !== snap.os || before.agy !== snap.agy;
        if (snap.unreadable) console.warn(`[gemini] ${hostId}: ${snap.unreadable}`);
        const stuck = this.store.accounts.filter((a) => a.needsLogin).map((a) => a.id);
        if (!stale() && this.store.observe(hostId, snap.login)) changed = true;
        if (changed) this.changed();
        // A login of an account that needed one: it works again (see GeminiStore.observe), so its quota is read now.
        for (const id of stuck) if (this.store.get(id)?.needsLogin === false) this.emit('added', id);
      } catch (err) {
        console.warn(`[gemini] ${hostId}: no se pudo leer su login de agy: ${(err as Error).message}`);
      } finally {
        this.inspecting.delete(hostId);
        // What the machine reads now may be the old account again (see `checkPending`).
        if (this.store.pending(hostId) && !this.rewriting.has(hostId)) void this.checkPending(hostId);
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

  /**
   * Starts agy's login on runner `hostId`, ending the one that is open (only one at a time). Resolves once agy
   * gave its link (in `info().login.url`) or failed (`info().login.error`); it throws for a machine that is
   * not a runner. The login ends by itself after 15 minutes.
   */
  async loginStart(hostId: string): Promise<void> {
    const host = this.runners().find((h) => h.id === hostId);
    if (!host) throw new Error('Para añadir una cuenta hace falta una máquina Linux conectada con agy');
    void this.closeLogin();
    const login: OpenLogin = { host: hostId, child: null, ended: false, timer: undefined as unknown as NodeJS.Timeout };
    login.timer = this.timers.setTimeout(() => this.closeLogin(login), LOGIN_MAX);
    this.login = login;
    this.changed();
    await this.attempt(login, host);
  }

  /**
   * Gives agy the code the sign-in page showed. Resolves with the account when agy accepted it (kept, and its
   * quota read at once); with null when agy refused it, `info().login` then holding agy's error and the link
   * of a new attempt, since agy gives up on a refused code. Throws when no login is open or ready for a code.
   */
  loginFinish(code: string): Promise<{ id: string; alias: string; email: string } | null> {
    const login = this.login;
    if (!login) return Promise.reject(new Error('No hay ningún inicio de sesión de agy abierto: empieza otro'));
    const text = code.trim();
    if (!text) return Promise.reject(new Error('Pega el código que muestra la página de Google'));
    if (/[\r\n]/.test(text) || text.length > 4096) return Promise.reject(new Error('Ese código no es válido: pega solo el código'));
    if (login.settle) return Promise.reject(new Error('Ya se está comprobando un código'));
    if (!login.child?.stdin?.writable || !login.url) return Promise.reject(new Error('El inicio de sesión no está esperando un código: ciérralo y empieza otro'));
    return new Promise((resolve) => {
      login.settle = resolve;
      login.code = text;
      login.child!.stdin!.write(`${text}\n`);
    });
  }

  /** Closes the open login, if any: agy's script ends and removes its temporary home before this resolves. */
  loginCancel(): Promise<void> {
    return this.closeLogin();
  }

  private closeLogin(only?: OpenLogin): Promise<void> {
    const login = this.login;
    if (!login || (only && only !== login)) return Promise.resolve();
    this.login = null;
    login.ended = true;
    this.timers.clearTimeout(login.timer);
    login.settle?.(null);
    login.settle = undefined;
    this.changed();
    const child = login.child;
    if (!child) return Promise.resolve();
    return new Promise((resolve) => {
      // Closing stdin makes agy give up and the script end, which removes the home; the kill is for a script that does not.
      const kill = setTimeout(() => child.kill('SIGKILL'), KILL_GRACE);
      child.once('close', () => {
        clearTimeout(kill);
        resolve();
      });
      child.stdin?.end();
    });
  }

  /** One run of the login script on `host`; resolves once it printed agy's link, or ended. */
  private attempt(login: OpenLogin, host: HostMonitor): Promise<void> {
    return new Promise((resolveStep) => {
      let child: ChildProcess;
      try {
        child = host.exec.spawnShell(LOGIN_SCRIPT);
      } catch (err) {
        login.url = undefined;
        login.error = `No se pudo iniciar el login de agy: ${(err as Error).message}`;
        this.changed();
        return resolveStep();
      }
      login.child = child;
      login.url = undefined;
      let buffer = '';
      let token: string | undefined;
      let verdict: Verdict | undefined;
      let finished = false;
      const onLine = (line: string) => {
        if (line.startsWith('URL ')) {
          login.url = line.slice(4).trim();
          this.changed();
          resolveStep();
        } else if (line.startsWith('TOKEN ')) token = line.slice(6).trim();
        else if (line === 'DONE') verdict = { kind: 'done' };
        else if (line.startsWith('REFUSED ')) verdict = { kind: 'refused', message: line.slice(8) };
        else if (line.startsWith('ERR ')) verdict = { kind: 'failed', message: line.slice(4) };
      };
      child.stdout!.setEncoding('utf8');
      child.stdout!.on('data', (chunk: string) => {
        buffer += chunk;
        for (let i = buffer.indexOf('\n'); i >= 0; i = buffer.indexOf('\n')) {
          onLine(buffer.slice(0, i).replace(/\r$/, ''));
          buffer = buffer.slice(i + 1);
        }
      });
      child.stderr?.resume();
      const finish = () => {
        if (finished) return;
        finished = true;
        if (login.child === child) login.child = null;
        void this.attemptEnded(login, host, verdict, token).then(resolveStep);
      };
      child.on('error', (err) => {
        verdict ??= { kind: 'failed', message: `No se pudo iniciar el login de agy: ${err.message}` };
        finish();
      });
      child.on('close', finish);
    });
  }

  private async attemptEnded(login: OpenLogin, host: HostMonitor, verdict: Verdict | undefined, token: string | undefined): Promise<void> {
    if (login.ended || this.login !== login) return;
    let failure = verdict && verdict.kind !== 'done' ? verdict : undefined;
    if (verdict?.kind === 'done') {
      const document = Buffer.from(token ?? '', 'base64').toString('utf8');
      if (parseGeminiToken(document).ok) {
        this.login = null;
        this.timers.clearTimeout(login.timer);
        const account = this.addLogin(document);
        login.settle?.(account);
        login.settle = undefined;
        this.emit('added', account.id);
        return;
      }
      failure = { kind: 'failed', message: 'agy no ha dejado un login válido' };
    }
    const message = failure?.message ?? 'agy terminó sin dar el login';
    // agy's error never carries the code, but never trust that: the code is not shown nor logged.
    login.error = login.code ? message.split(login.code).join('…') : message;
    login.url = undefined;
    this.changed();
    // agy gave up on a refused code, and a code goes with the link of its own run: a new run, a new link.
    if (failure?.kind === 'refused') await this.attempt(login, host);
    login.settle?.(null);
    login.settle = undefined;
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

  /**
   * Switches machine `hostId` to Gemini account `id`, as the owner asked. The account's login is written on the
   * machine at once (whatever login it had), the machine is shown on the account, and the switch is kept as
   * pending until the owner restarts the machine's agy (`restartAgy`) or the machine has no agy pane (`checkPending`,
   * which this runs now). A switch while another is pending writes the new login and retargets it, keeping the
   * account the machine's agy really runs on; a switch to the account the machine is on, with none pending, does
   * nothing. Throws, with nothing changed, for an unknown account or machine, an account that needs a login, a
   * machine that is not connected or a login that could not be written.
   */
  async switch(id: string, hostId: string): Promise<void> {
    const acc = this.store.get(id);
    if (!acc) throw new Error('Cuenta desconocida');
    const host = this.hosts.get(hostId);
    if (!host) throw new Error('Máquina desconocida');
    if (acc.needsLogin) throw new Error(`La cuenta ${acc.alias} necesita iniciar sesión otra vez`);
    if (host.snapshot.status !== 'ok') throw new Error(`La máquina ${host.name} no está conectada`);
    const before = this.store.pending(hostId);
    if (this.store.hostEmail(hostId) === acc.email && !before) return;
    this.switching.set(hostId, (this.switching.get(hostId) ?? 0) + 1);
    try {
      try {
        await this.writeLogin(host, acc.token);
      } catch (err) {
        throw new Error(`No se pudo cambiar ${hostId} a ${acc.alias}: ${(err as Error).message}`);
      }
      // The agy that runs is on the account the machine had before the first of the switches still pending.
      this.store.setPending(hostId, acc.email, this.now(), before ? (before.from ?? null) : this.store.hostEmail(hostId));
      console.log(`[gemini] ${hostId} pasa a ${acc.alias}`);
      // Read again what the machine holds: it is on the account now, even if its agy is not restarted yet.
      await this.reread(hostId);
    } finally {
      const others = this.switching.get(hostId)! - 1;
      if (others) this.switching.set(hostId, others);
      else this.switching.delete(hostId);
    }
    this.changed();
    await this.checkPending(hostId);
  }

  /**
   * Writes a login on a machine, and counts it even when it fails, since part of it may be there (see
   * `inspect`). Whoever wrote one reads the machine again; after a write that failed nobody else will, so
   * it is read from here, without holding back the error.
   */
  private async writeLogin(host: HostMonitor, token: string): Promise<void> {
    let done = false;
    try {
      await writeGeminiLogin(host.exec, token);
      done = true;
    } finally {
      this.written.set(host.id, (this.written.get(host.id) ?? 0) + 1);
      if (!done) void this.reread(host.id);
    }
  }

  /** Reads a machine again, after the reading that may be running, which may have begun before what asks for this one. */
  private async reread(hostId: string): Promise<void> {
    await this.inspecting.get(hostId);
    await this.inspect(hostId, true);
  }

  /**
   * Looks at the machine's pending switch, if any: the login is written again when the machine reads on another
   * account; with no agy pane left the switch is complete; with one working or waiting for an answer it only
   * tells the panel which; and with none working, the first time, it says through 'restartable' that the machine's
   * agy can be restarted. It restarts nothing. Run on every change of the machine's tree, which a pane ending its
   * turn is, and after each look at the machine's login. Calls that come while one runs make it look once more.
   * A machine that is not connected is left alone: its tree is not what its panes are doing.
   */
  checkPending(hostId: string): Promise<void> {
    const running = this.checks.get(hostId);
    if (running) {
      running.again = true;
      return running.done;
    }
    const check = { again: false, done: Promise.resolve() };
    check.done = (async () => {
      try {
        do {
          check.again = false;
          await this.carryOn(hostId);
        } while (check.again);
      } finally {
        this.checks.delete(hostId);
      }
    })();
    this.checks.set(hostId, check);
    return check.done;
  }

  private async carryOn(hostId: string): Promise<void> {
    const host = this.hosts.get(hostId);
    const pending = this.store.pending(hostId);
    const held = () => this.restarting.has(hostId) || this.switching.has(hostId);
    if (!pending || !host || host.snapshot.status !== 'ok' || held()) return;
    const wrote = this.store.hostEmail(hostId) !== pending.email && (await this.rewriteLogin(host, pending));
    // The owner may have switched again, or restarted, while the login was written.
    const current = this.store.pending(hostId);
    if (!current || current.since !== pending.since || current.email !== pending.email || held()) return;

    const panes = agyPanes(host);
    const working = panes.filter((p) => p.state && WORKING.has(p.state)).map((p) => p.id);
    if (!panes.length) {
      // With no agy left to write another over it, a login just written is there, though it cannot be read.
      // One held back (see `rewriteLogin`) leaves the switch pending for the next look.
      const done = wrote || this.store.hostEmail(hostId) === pending.email;
      if (done) this.store.setPending(hostId, null);
      this.setWaiting(hostId, []);
      if (!done) return;
      this.changed();
      console.log(`[gemini] ${hostId}: sin agentes de agy, el cambio a ${pending.email} está hecho`);
      return;
    }
    this.setWaiting(hostId, working);
    if (working.length) {
      this.store.markPending(hostId, 'waited');
      return;
    }
    if (current.ready) return;
    this.store.markPending(hostId, 'ready');
    const to = this.aliasOf(current.email);
    console.log(`[gemini] ${hostId}: su agy puede reiniciarse con ${to}`);
    this.emit('restartable', { host: hostId, waited: !!this.store.pending(hostId)?.waited, account: { agent: 'agy', restart: true, from: this.aliasOf(current.from), to } } satisfies RestartableSwitch);
  }

  /** The alias of the kept account of `email`; the email of one the hub does not keep; nothing for none. */
  private aliasOf(email: string | null | undefined): string {
    return email ? (this.store.accounts.find((a) => a.email === email)?.alias ?? email) : '';
  }

  /**
   * Writes the pending switch's login on the machine again, because the machine reads on another account: the agy
   * still running on the old one renewed its access token and wrote that login back. At most once a minute per
   * machine, so a machine that keeps reading otherwise is not written on every poll. Says whether it wrote it.
   */
  private async rewriteLogin(host: HostMonitor, pending: PendingSwitch): Promise<boolean> {
    const acc = this.store.accounts.find((a) => a.email === pending.email);
    if (!acc || this.now() - (this.rewrote.get(host.id) ?? -Infinity) < INSPECT_MIN) return false;
    this.rewrote.set(host.id, this.now());
    this.rewriting.add(host.id);
    try {
      await this.writeLogin(host, acc.token);
      console.log(`[gemini] ${host.id}: el login de ${acc.alias} se ha escrito otra vez: la máquina leía otra cuenta`);
      await this.reread(host.id);
      return true;
    } catch (err) {
      console.warn(`[gemini] ${host.id}: no se pudo escribir otra vez el login de ${acc.alias}: ${(err as Error).message}`);
      return false;
    } finally {
      this.rewriting.delete(host.id);
    }
  }

  /**
   * The owner's «Reiniciar agy» on machine `hostId`: the pending switch's login is written again, the machine's
   * shared agy server is stopped and each agy pane restarts in its folder on its conversation, in auto mode, as
   * «Recargar agente» does (panes of other agents are left alone), whatever the panes are doing: the panel asks
   * the owner first. The switch is then no longer pending, unless the owner switched again meanwhile: that switch
   * stays pending. One restart per machine at a time. Throws, with nothing restarted, for an unknown machine, one
   * with no pending switch (an entry of «Actividad» already restarted), one that is not connected, or one that
   * could not be reached; a pane that fails to restart is logged and the others go on.
   */
  async restartAgy(hostId: string): Promise<void> {
    const host = this.hosts.get(hostId);
    if (!host) throw new Error('Máquina desconocida');
    const pending = this.store.pending(hostId);
    const acc = pending && this.store.accounts.find((a) => a.email === pending.email);
    if (!pending || !acc) throw new Error(`${host.name} no tiene ningún cambio pendiente`);
    if (this.restarting.has(hostId)) throw new Error(`Ya se está reiniciando el agy de ${host.name}`);
    if (host.snapshot.status !== 'ok') throw new Error(`La máquina ${host.name} no está conectada`);
    this.restarting.add(hostId);
    try {
      try {
        await this.writeLogin(host, acc.token);
      } catch (err) {
        throw new Error(`No se pudo reiniciar el agy de ${host.name}: ${(err as Error).message}`);
      }
      await this.reread(hostId);
      await this.restart(host, agyPanes(host));
      // Cleared only if no other switch took its place while it ran: that one is still pending.
      const now = this.store.pending(hostId);
      if (now && now.email === pending.email && now.since === pending.since) {
        this.store.setPending(hostId, null);
        this.setWaiting(hostId, []);
        console.log(`[gemini] ${hostId}: agy reiniciado con ${pending.email}`);
      }
      this.changed();
    } finally {
      this.restarting.delete(hostId);
    }
    // A switch made meanwhile has its own look at the machine, which the restart held back.
    await this.checkPending(hostId);
  }

  /**
   * Restarts a machine's agy: stops its shared server, then has the kit restart each of `panes` in its folder on
   * its conversation, in auto mode, as «Recargar agente» does. Throws when the machine could not be reached to
   * stop the server, with nothing restarted; a pane that fails to restart is logged and the others go on.
   */
  private async restart(host: HostMonitor, panes: PaneInfo[]): Promise<void> {
    try {
      await stopAgyServer(host.exec);
    } catch (err) {
      console.warn(`[gemini] ${host.id}: no se pudo reiniciar agy: ${(err as Error).message}`);
      throw new Error(`No se pudo reiniciar el agy de ${host.name}: ${(err as Error).message}`);
    }
    for (const pane of panes) {
      try {
        await runTitleScript(host, 'reload', pane.id, 'auto');
      } catch (err) {
        console.warn(`[gemini] ${host.id}: no se pudo reiniciar ${pane.id}: ${(err as Error).message}`);
      }
    }
  }

  /** The agy panes (ids) of a machine with a pending switch that are working or waiting for an answer, as the panel shows them. */
  setWaiting(hostId: string, panes: string[]): void {
    if ((this.waiting.get(hostId) ?? []).join() === panes.join()) return;
    this.waiting.set(hostId, panes);
    this.changed();
  }
}

/** The panes of a machine's tree that run agy, in the tree's order (the kit's mark counts, as for «Recargar agente»). */
function agyPanes(host: HostMonitor): PaneInfo[] {
  const seen = new Set<string>();
  return host.snapshot.sessions
    .flatMap((s) => s.windows.flatMap((w) => w.panes))
    .filter((p) => !p.dead && markedAgentOf(p)?.id === 'agy' && !seen.has(p.id) && !!seen.add(p.id));
}
