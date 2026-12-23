// The GitHub Copilot accounts the machines' Copilot CLI is logged in with, and each one's usage of the
// month (shared/copilot.ts). Every few minutes the hub asks each connected machine, through the
// machine's own login (the token never leaves it), and keeps one account per login, with the machines
// that use it. Past a threshold of the month (most of the included credits, all of them, most of the
// additional budget) a push says so, once per month and threshold: what a browser accepted is kept in
// dataDir/copilot-warned.json, so a restart of the hub does not repeat it.

import { EventEmitter } from 'node:events';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type CopilotUsage, copilotPlanName, creditsAsDollars } from '../../shared/copilot.js';
import type { CopilotAccount, CopilotAccountsInfo } from '../../shared/types.js';
import { EXTRA_PATH, TmuxError, tmuxVariable } from './exec.js';
import type { HostMonitor } from './host.js';
import type { PushService } from './push.js';

/** How often each machine is asked, and how often the hub looks for one that is due. */
const READ_EVERY = 10 * 60_000;
const CHECK_EVERY = 60_000;
/** How long the script may take on a machine (the request itself times out at 20 s). */
const RUN_MS = 40_000;

/**
 * The script the hub runs on a machine: the answer of https://api.github.com/copilot_internal/user (the
 * endpoint Copilot's own clients read, not a documented one), asked with the token Copilot CLI uses there,
 * which never leaves the machine: that of a variable of its tmux, else of the account its settings name,
 * else, when they name none, of gh's active one. When there is nothing to ask with, a line `{"twb": "<why>"}`.
 * `tmux` is TmuxExec.tmuxCommand: COPILOT_HOME and the token variables are the tmux server's, which the
 * SSH session does not inherit.
 */
export function copilotUsageScript(tmux: string): string {
  return [
    `PATH="$PATH:${EXTRA_PATH}"; export PATH`,
    ...tmuxVariable('F', 'COPILOT_HOME', tmux),
    ...tmuxVariable('V1', 'COPILOT_GITHUB_TOKEN', tmux),
    ...tmuxVariable('V2', 'GH_TOKEN', tmux),
    ...tmuxVariable('V3', 'GITHUB_TOKEN', tmux),
    // A classic token is never used, as Copilot CLI ignores it. Nor a value with a character no token has:
    // it goes between quotes in curl's config, where a quote or a new line would add options.
    `usable() { case "$1" in ''|ghp_*|*[!A-Za-z0-9_.-]*) return 1 ;; esac; }`,
    'var=""',
    'for v in "$V1" "$V2" "$V3"; do if usable "$v"; then var=$v; break; fi; done',
    'dir="${F:-$HOME/.copilot}"; cfg="$dir/config.json"',
    // With a token variable nobody may ever have logged in: Copilot CLI is there as install.sh tells it.
    'if [ ! -f "$cfg" ]; then',
    `  { [ -n "$var" ] && { command -v copilot >/dev/null 2>&1 || [ -x "$HOME/.local/bin/copilot" ] || [ -d "$dir" ]; }; } || { echo '{"twb":"no-copilot"}'; exit 0; }`,
    'fi',
    `command -v jq >/dev/null 2>&1 && command -v curl >/dev/null 2>&1 || { echo '{"twb":"no-tools"}'; exit 0; }`,
    `none() { echo '{"twb":"no-login"}'; exit 0; }`,
    // config.json opens with `//` comment lines, which jq does not take.
    `conf() { grep -v '^[[:space:]]*//' "$cfg" | jq -r "$@" 2>/dev/null; }`,
    'TD=""',
    'release() { [ -z "$TD" ] || rm -rf "$TD"; TD=""; }',
    'trap release EXIT',
    "trap 'release; exit 1' INT TERM HUP",
    // A single-quoted word for a command the tmux server runs; tmux expands formats there, so every # is doubled.
    `q() { printf "'%s'" "$(printf %s "$1" | sed -e "s/'/'\\\\\\\\''/g" -e 's/#/##/g')"; }`,
    // Leaves in `tok` gh's token (of `--user <login>`, or of its active account), asked without the
    // token variables, or gh answers with them.
    'ghtoken() {',
    '  GH=$(command -v gh) || return 1',
    '  tok=$(env -u GH_TOKEN -u GITHUB_TOKEN "$GH" auth token --hostname github.com "$@" 2>/dev/null) && [ -n "$tok" ] && return 0',
    // gh keeps its token where only the machine's session may read it (the Mac's Keychain, a desktop's
    // keyring): ask it again in the tmux server. A status other than 0 would show in a pane.
    '  TD=$(mktemp -d) || { TD=""; return 1; }',
    '  ask="env -u GH_TOKEN -u GITHUB_TOKEN $(q "$GH") auth token --hostname github.com"',
    '  for a in "$@"; do ask="$ask $(q "$a")"; done',
    '  t run-shell "$ask > $(q "$TD/token") 2>/dev/null; true" >/dev/null',
    '  tok=$(cat "$TD/token" 2>/dev/null)',
    '  release',
    '  [ -n "$tok" ]',
    '}',
    'login=""',
    'if [ -n "$var" ]; then',
    '  tok=$var',
    'else',
    // Settings that cannot be parsed may name any account: gh's is not asked for them.
    `  host=$(conf '.lastLoggedInUser.host // "https://github.com"') || none`,
    '  [ "$host" = https://github.com ] || none',
    `  login=$(conf '.lastLoggedInUser.login // ""') || none`,
    '  if [ -n "$login" ]; then',
    `    tok=$(conf --arg l "$login" '.authTokens["https://github.com:" + $l].token // ""')`,
    '    usable "$tok" || ghtoken --user "$login" || none',
    '  else',
    '    ghtoken || none',
    '  fi',
    'fi',
    'usable "$tok" || none',
    // Said before asking, so that a request that fails still says whose it was. A token variable names none.
    `[ -z "$login" ] || printf 'twb-login %s\\n' "$login"`,
    // The token goes in curl's config through stdin, never in its command line (visible in ps).
    // Nothing the machine's ~/.curlrc asks to print may hold the token: `--no-verbose` undoes `verbose`
    // and the traces, `--libcurl /dev/null` the request written as C source.
    // A failed `curl` must not fail the script, or the hub loses what it printed: its reason goes in a line
    // of its own, only its error line.
    'exec 3>&1',
    'why=$(curl -sS --no-verbose --libcurl /dev/null -m 20 -K - https://api.github.com/copilot_internal/user 2>&1 >&3 <<EOF',
    'header = "Authorization: token $tok"',
    'header = "Accept: application/json"',
    'EOF',
    ') || {',
    `  why=$(printf '%s\\n' "$why" | sed -n '/^curl: ([0-9][0-9]*) /h;\${x;p;}')`,
    `  printf '\\ntwb-unreachable %s\\n' "\${why:-curl falló sin decir por qué}"`,
    '}',
  ].join('\n');
}

export type CopilotUsageResult =
  | { kind: 'ok'; login: string; usage: CopilotUsage }
  /** The machine has no Copilot CLI, or no one logged in to it: not an error, nothing to show. */
  | { kind: 'none' }
  | { kind: 'error'; message: string; asked?: string }
  | { kind: 'unreachable'; reason: string; asked?: string };

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** A GitHub login (an enterprise one carries `_`). */
const LOGIN = /^[A-Za-z0-9_-]{1,100}$/;

/** Text of GitHub's or `curl`'s as the panel, the pushes and the log may show it: no control characters, at most `max`. */
const bounded = (text: string, max = 200): string => [...text.replace(/\p{Cc}+/gu, ' ').trim()].slice(0, max).join('');

/** The usage in what the script printed, or why there is none. */
export function parseCopilotUsage(text: string): CopilotUsageResult {
  // Before GitHub's answer the script says the login it asked for, and after it, why `curl` failed.
  const login = /^twb-login (.+)$/m.exec(text)?.[1];
  const asked = login && LOGIN.test(login) ? { asked: login } : {};
  const reason = /^twb-unreachable (.*)$/m.exec(text)?.[1];
  if (reason !== undefined) return { kind: 'unreachable', reason: bounded(reason), ...asked };
  const failed = (message: string): CopilotUsageResult => ({ kind: 'error', message, ...asked });
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text.replace(/^twb-login .*$/m, '').trim()) as Record<string, unknown>;
  } catch {
    return failed('La respuesta de GitHub no se pudo leer');
  }
  if (!data || typeof data !== 'object') return failed('La respuesta de GitHub no se pudo leer');
  if (typeof data.twb === 'string') return { kind: 'none' };
  if (typeof data.message === 'string' && !data.login) return failed(`GitHub: ${bounded(data.message)}`);
  const answered = typeof data.login === 'string' && LOGIN.test(data.login) ? data.login : '';
  const snapshots = data.quota_snapshots as Record<string, Record<string, unknown>> | undefined;
  const premium = snapshots?.premium_interactions;
  if (!answered || !premium) return failed('GitHub no dio el uso de Copilot');
  const entitlement = num(premium.entitlement);
  const remaining = num(premium.remaining) ?? num(premium.quota_remaining);
  const used = num(premium.credits_used) ?? (entitlement !== null && remaining !== null ? entitlement - remaining : null);
  // A missing number taken for 0 would show a month barely started, and forget what was warned.
  if (premium.unlimited !== true && (entitlement === null || used === null)) return failed('GitHub no dio el uso de Copilot');
  const reset = typeof data.quota_reset_date_utc === 'string' ? data.quota_reset_date_utc : typeof data.quota_reset_date === 'string' ? `${data.quota_reset_date}T00:00:00Z` : '';
  const resetsAt = reset ? Math.floor(Date.parse(reset) / 1000) || 0 : 0;
  return {
    kind: 'ok',
    login: answered,
    usage: {
      plan: typeof data.copilot_plan === 'string' ? bounded(data.copilot_plan, 40) : undefined,
      entitlement: entitlement ?? 0,
      used: Math.max(0, used ?? 0),
      budget: premium.overage_permitted === false ? 0 : Math.max(0, num(premium.overage_entitlement) ?? 0),
      unlimited: premium.unlimited === true,
      resetsAt,
    },
  };
}

/** The thresholds a warning is sent at, once per month each: most of the included credits, all of them, most of the budget. */
export type CopilotWarning = 'included90' | 'included100' | 'extra90';

/** The warnings a usage has reached, in order. */
export function copilotWarnings(u: CopilotUsage): CopilotWarning[] {
  if (u.unlimited || u.entitlement <= 0) return [];
  const out: CopilotWarning[] = [];
  if (u.used >= u.entitlement * 0.9) out.push('included90');
  if (u.used >= u.entitlement) out.push('included100');
  if (u.budget > 0 && u.used - u.entitlement >= u.budget * 0.9) out.push('extra90');
  return out;
}

/** The push of a warning: its title and body. */
export function copilotWarningNotice(login: string, w: CopilotWarning, u: CopilotUsage): { title: string; body: string } {
  const plan = copilotPlanName(u.plan);
  const who = plan ? `Copilot ${plan} (${login})` : `Copilot (${login})`;
  const extra = Math.max(0, u.used - u.entitlement);
  switch (w) {
    case 'included90':
      return { title: `⚠️ ${who}: 90 % del mes`, body: `Has usado ${u.used.toLocaleString('es-ES')} de ${u.entitlement.toLocaleString('es-ES')} créditos incluidos.` };
    case 'included100':
      return {
        title: `⚠️ ${who}: créditos del mes agotados`,
        body: u.budget > 0 ? `Lo que sigue se paga aparte: ${creditsAsDollars(extra)} de ${creditsAsDollars(u.budget)} de presupuesto.` : 'No hay presupuesto para uso adicional: Copilot parará hasta que se reinicie.',
      };
    case 'extra90':
      return { title: `🛑 ${who}: 90 % del presupuesto extra`, body: `Llevas ${creditsAsDollars(extra)} de ${creditsAsDollars(u.budget)}. Al llegar al tope, Copilot parará hasta que se reinicie el mes.` };
  }
}

export interface CopilotUsageDeps {
  /** The machines, in the panel's order: the same monitor for as long as the hub has that machine. */
  hosts(): HostMonitor[];
  push: Pick<PushService, 'send' | 'quiet'>;
  dataDir: string;
  now?: () => number;
}

/** A machine's last reading: when, the login it uses (none: it has no Copilot) and why it failed, if it did. */
interface MachineReading {
  at: number;
  login?: string;
  error?: string;
}

/** Why the script did not run to its end, in words: with nothing on stderr, the error's message holds the script. */
function whyNotRun(err: unknown): string {
  const failed = err instanceof TmuxError ? err : null;
  if (failed?.code === 'timeout') return 'no contestó a tiempo';
  // The machine's words, which do not go through the parser: bounded as what it reads.
  return failed?.stderr.trim() ? bounded(failed.message) : 'la orden falló sin decir por qué';
}

/** What was warned of one login's month: its reset and the thresholds a browser accepted. */
interface Warned {
  resetsAt: number;
  sent: CopilotWarning[];
}

const isWarned = (v: unknown): v is Warned => !!v && typeof (v as Warned).resetsAt === 'number' && Array.isArray((v as Warned).sent);

/** The records of copilot-warned.json by login; none for a file that is missing, broken or of another shape. */
function readWarned(file: string): Map<string, Warned> {
  try {
    const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
    const entries = data && typeof data === 'object' && !Array.isArray(data) ? Object.entries(data) : [];
    if (entries.every((e): e is [string, Warned] => isWarned(e[1]))) return new Map(entries);
  } catch {
    // Missing or not JSON.
  }
  return new Map();
}

/** GitHub logins ignore case, and Copilot CLI's settings may not write one as GitHub answers it. */
const sameLogin = (a: string | undefined, b: string): boolean => a?.toLowerCase() === b.toLowerCase();

export class CopilotUsageWatch extends EventEmitter {
  /** The last usage read of each login. */
  private readonly accounts = new Map<string, Pick<CopilotAccount, 'id' | 'login' | 'usage' | 'readAt'>>();
  private readonly asked = new Map<string, MachineReading>();
  private readonly warned: Map<string, Warned>;
  /** What the last `change` said, serialized; a hub that read nothing has nothing to say. */
  private said = JSON.stringify({ accounts: [] } satisfies CopilotAccountsInfo);
  private timer: NodeJS.Timeout | null = null;
  private firstRead: NodeJS.Timeout | null = null;
  private running = false;
  private readonly now: () => number;

  constructor(private readonly deps: CopilotUsageDeps) {
    super();
    this.now = deps.now ?? Date.now;
    this.warned = readWarned(this.warnedFile);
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

  /**
   * The accounts in use on the hub's machines. An account says why it failed only while all of its connected
   * machines do, or all of them when none is: one that is off is not asked, and keeps its last reading.
   */
  info(): CopilotAccountsInfo {
    const hosts = this.deps.hosts();
    const order = hosts.map((h) => h.id);
    const connected = new Set(hosts.filter((h) => h.snapshot.status === 'ok').map((h) => h.id));
    const accounts = [...this.accounts.values()]
      .map((a): CopilotAccount => {
        const activeOn = order.filter((id) => sameLogin(this.asked.get(id)?.login, a.login));
        const on = activeOn.filter((id) => connected.has(id));
        const errors = (on.length ? on : activeOn).map((id) => this.asked.get(id)?.error);
        return { ...a, activeOn, usageError: errors.every(Boolean) ? errors[0] : undefined };
      })
      .filter((a) => a.activeOn.length > 0)
      .sort((a, b) => a.login.localeCompare(b.login));
    return { accounts };
  }

  /** Emits `change` with what is known now: every one goes through here, which remembers what was said. */
  private tell(info = this.info()): void {
    this.said = JSON.stringify(info);
    this.emit('change', info);
  }

  /**
   * Looks again after a machine changed, since which ones are connected decides whose failures count
   * (see info). Silent unless that differs from what was last said: a machine changes with every pane.
   */
  recheck(): void {
    const info = this.info();
    if (JSON.stringify(info) !== this.said) this.tell(info);
  }

  /** Drops what is known of a machine the owner removed, and tells the panel. */
  forget(id: string): void {
    if (!this.asked.delete(id)) return;
    this.prune();
    this.tell();
  }

  /** Drops the accounts no machine is on, so that one of them comes back only with a good reading. */
  private prune(): void {
    const used = [...this.asked.values()].map((m) => m.login);
    for (const login of this.accounts.keys()) if (!used.some((u) => sameLogin(u, login))) this.accounts.delete(login);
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
        this.tell();
        await this.warn();
      }
    } finally {
      this.running = false;
    }
  }

  /** Asks one machine; true when what the hub knows changed. */
  private async read(host: HostMonitor): Promise<boolean> {
    const at = this.now();
    const was = this.asked.get(host.id)?.login;
    let result: CopilotUsageResult;
    try {
      result = parseCopilotUsage(await host.exec.shell(copilotUsageScript(host.exec.tmuxCommand), RUN_MS));
    } catch (err) {
      result = { kind: 'unreachable', reason: whyNotRun(err) };
    }
    // Removed or changed while it answered: what it said is of a machine the hub no longer has.
    if (!this.deps.hosts().includes(host)) return false;
    let login: string | undefined;
    if (result.kind === 'ok') {
      login = result.login;
      this.asked.set(host.id, { at, login });
      this.accounts.set(login, { id: `copilot:${login}`, login, usage: result.usage, readAt: at });
    } else if (result.kind === 'none') {
      this.asked.set(host.id, { at });
    } else {
      // The account it asked for is the machine's now, read or not. With none named, it stays on the one it had.
      login = result.asked ?? was;
      const error = result.kind === 'error' ? result.message : `No se pudo leer en ${host.name}: ${result.reason}`;
      this.asked.set(host.id, { at, login, error });
    }
    this.prune();
    return was !== undefined || login !== undefined;
  }

  /**
   * For each account in use whose month goes on: forgets the thresholds it no longer reaches (all of them with
   * another reset) and sends the push of the furthest one it reaches and was not sent. What it reaches is
   * recorded only once a browser accepted the push; while pushes are held back none is tried.
   */
  private async warn(): Promise<void> {
    const before = this.serialized();
    const past = (resetsAt: number) => resetsAt > 0 && resetsAt * 1000 <= this.now();
    for (const [login, w] of this.warned) if (past(w.resetsAt)) this.warned.delete(login);
    for (const { login, usage } of this.info().accounts) {
      if (!usage || past(usage.resetsAt)) continue;
      const reached = copilotWarnings(usage);
      const kept = this.warned.get(login);
      const sent = kept?.resetsAt === usage.resetsAt ? kept.sent.filter((w) => reached.includes(w)) : [];
      const furthest = reached.at(-1);
      const accepted = furthest && !sent.includes(furthest) && !this.deps.push.quiet() && (await this.send(login, furthest, usage));
      const record = accepted ? reached : sent;
      if (record.length) this.warned.set(login, { resetsAt: usage.resetsAt, sent: record });
      else this.warned.delete(login);
    }
    const after = this.serialized();
    if (after === before) return;
    try {
      writeFileSync(this.warnedFile, after, { mode: 0o600 });
    } catch (err) {
      console.warn(`[copilot] no se pudo guardar ${this.warnedFile}: ${(err as Error).message}`);
    }
  }

  private serialized(): string {
    return JSON.stringify(Object.fromEntries(this.warned));
  }

  /** True once a browser accepted the push. */
  private async send(login: string, w: CopilotWarning, usage: CopilotUsage): Promise<boolean> {
    const notice = copilotWarningNotice(login, w, usage);
    const accepted = await this.deps.push.send({ ...notice, tag: `copilot:${login}:${w}`, url: '/' }).catch(() => 0);
    if (accepted > 0) console.log(`[copilot] ${notice.title}`);
    return accepted > 0;
  }
}
