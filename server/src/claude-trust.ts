import { createHash } from 'node:crypto';
import type { AgentId } from '../../shared/agents.js';
import type { HostInfo } from '../../shared/types.js';
import { shQuote as quote, tmuxFunction } from './exec.js';
import { HASH_FN } from './files.js';
import type { HostMonitor } from './host.js';

// Claude Code asks whether to trust a folder the first time it runs there, and keeps the answer in its
// account file as projects["<path>"].hasTrustDialogAccepted. A folder inside a trusted one starts without
// asking, so the hub trusts twb's own folder of temporary folders (temp.ts) once per machine and every
// temporary folder under it starts clean.
//
// The account file is large and a running Claude Code rewrites it often, so the hub never writes it blind:
// it reads it, then sends the new content to a script that swaps it in only while the file still hashes to
// what was read (a check and a change in one script, as saveHostFile does), and reads again when it does not.
// Which file: <CLAUDE_CONFIG_DIR>/.claude.json with the variable in the machine's tmux server (the panes
// inherit it, the SSH session does not), else ~/.claude.json.

/** How many times the hub reads the file again after another writer got in first. */
const TRIES = 3;

/** How long the write script waits for the account file's lock: 100 tries, a tenth of a second apart. */
const LOCK_TRIES = 100;

/** The script's start: `t` is the machine's tmux, CONF the account file of the panes' Claude Code. */
function prelude(tmux: string): string {
  return [
    tmuxFunction('t', tmux),
    'F=$(t show-environment -g CLAUDE_CONFIG_DIR)',
    'case "$F" in CLAUDE_CONFIG_DIR=?*) F=${F#CLAUDE_CONFIG_DIR=} ;; *) F="" ;; esac',
    'if [ -n "$F" ]; then CONF="$F/.claude.json"; else CONF="$HOME/.claude.json"; fi',
  ].join('\n');
}

/** Prints `FILE<TAB><path><TAB><state>` and, when the file is there, its content right after that line. */
function readScript(tmux: string): string {
  return [
    prelude(tmux),
    'if [ -f "$CONF" ] && [ -r "$CONF" ]; then s=ok',
    'elif [ -e "$CONF" ]; then s=unreadable',
    'elif [ -d "${CONF%/*}" ]; then s=missing',
    'else s=nodir; fi',
    'printf "FILE\\t%s\\t%s\\n" "$CONF" "$s"',
    '[ "$s" = ok ] && cat "$CONF"',
    'exit 0',
  ].join('\n');
}

/**
 * Puts stdin in place of the account file `file` only while it hashes to `want` ('' for a file that
 * is not there): it writes a file of its own next to it, takes the file's lock, checks the hash again
 * and swaps it in. The file keeps its mode; a link (dotfiles) keeps pointing at its target, which is
 * written in place; a new file is made with `ln`, which fails on a name that exists. Prints OK, CHANGED,
 * BUSY (the lock stayed held for `lockTries` tenths of a second) or FAILED.
 *
 * The lock is `<file>.lock`, the folder the account switch of host-creds.ts makes with `mkdir` (`$CONF.lock`,
 * with CONF the very path this script's prelude and the read script's report agree on, a link included)
 * and holds from its read of the file to its whole rewrite: a write landing between them would pass the
 * hash check and then be lost. As there, a lock older than a minute was left behind and is taken over.
 */
function writeScript(tmux: string, file: string, want: string, lockTries: number): string {
  return [
    'umask 077',
    HASH_FN,
    prelude(tmux),
    `f=${quote(file)}; want=${quote(want)}`,
    '[ "$CONF" = "$f" ] || { echo CHANGED; exit 0; }',
    'cur() { if [ -e "$f" ]; then h < "$f"; fi; }',
    'n="$f.twb.$$"; L=""',
    'trap \'rm -f "$n"; [ -z "$L" ] || rmdir "$L" 2>/dev/null\' EXIT',
    'trap \'exit 1\' INT TERM HUP',
    'cat > "$n" || { echo FAILED; exit 0; }',
    'k=0',
    'until mkdir "$f.lock" 2>/dev/null; do',
    '  if [ -n "$(find "$f.lock" -maxdepth 0 -mmin +1 2>/dev/null)" ]; then rmdir "$f.lock" 2>/dev/null; continue; fi',
    `  k=$((k+1)); if [ $k -ge ${lockTries} ]; then echo BUSY; exit 0; fi`,
    '  sleep 0.1',
    'done',
    'L="$f.lock"',
    '[ "$(cur)" = "$want" ] || { echo CHANGED; exit 0; }',
    'if [ -e "$f" ]; then m=$(stat -L -c %a "$f" 2>/dev/null || stat -L -f %Lp "$f" 2>/dev/null); [ -n "$m" ] && chmod "$m" "$n"; fi',
    '[ "$(cur)" = "$want" ] || { echo CHANGED; exit 0; }',
    'if [ -z "$want" ]; then ln "$n" "$f" 2>/dev/null && echo OK || echo CHANGED; exit 0; fi',
    'if [ -L "$f" ]; then cat "$n" > "$f" || { echo FAILED; exit 0; }; else mv -f "$n" "$f" || { echo FAILED; exit 0; }; fi',
    'echo OK',
  ].join('\n');
}

/** What the read script found: the account file's path, its state and its text. */
interface Account {
  file: string;
  state: 'ok' | 'missing' | 'unreadable' | 'nodir';
  text: string;
}

function parseRead(out: string): Account {
  const end = out.indexOf('\n');
  const [tag, file, state] = (end < 0 ? out : out.slice(0, end)).split('\t');
  if (tag !== 'FILE' || !file || !['ok', 'missing', 'unreadable', 'nodir'].includes(state)) throw new Error('respuesta inesperada');
  return { file, state: state as Account['state'], text: end < 0 ? '' : out.slice(end + 1) };
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * The text of the account file with `dir` trusted, or null when it already is. Everything else of the
 * file is kept as parsed (two-space indent, as Claude Code writes it); a text that is no JSON object, or
 * whose `projects` is no object, throws: it is never rewritten.
 */
function trusted(text: string, dir: string): string | null {
  let doc: unknown = {};
  if (text.trim()) {
    try {
      doc = JSON.parse(text);
    } catch {
      throw new Error('no es JSON');
    }
  }
  if (!isObject(doc)) throw new Error('no es un objeto JSON');
  if (doc.projects !== undefined && !isObject(doc.projects)) throw new Error('su lista de proyectos no es un objeto');
  const projects = (doc.projects ?? {}) as Record<string, unknown>;
  const entry = projects[dir];
  if (entry !== undefined && !isObject(entry)) throw new Error(`la entrada de ${dir} no es un objeto`);
  if (entry?.hasTrustDialogAccepted === true) return null;
  doc.projects = { ...projects, [dir]: { ...entry, hasTrustDialogAccepted: true } };
  return JSON.stringify(doc, null, 2) + (text.endsWith('\n') ? '\n' : '');
}

/**
 * The trust of one machine's Claude Code: `ensure(dir)` records `dir` as trusted in its account file
 * once per connection (the hub forgets what it did when the machine drops, since an account switch or a
 * new login may have replaced the file). Concurrent calls for a folder share one run.
 */
export class ClaudeTrust {
  private readonly done = new Set<string>();
  private readonly pending = new Map<string, Promise<void>>();

  constructor(
    private readonly host: HostMonitor,
    private readonly lockTries = LOCK_TRIES,
  ) {
    host.on('change', (info: HostInfo) => {
      if (info.status !== 'ok') this.done.clear();
    });
  }

  /** Resolves once `dir` is trusted; rejects, with why, when it could not be (nothing is written then). */
  ensure(dir: string): Promise<void> {
    if (this.done.has(dir)) return Promise.resolve();
    let run = this.pending.get(dir);
    if (!run) {
      run = this.trust(dir)
        .then(() => void this.done.add(dir))
        .finally(() => this.pending.delete(dir));
      this.pending.set(dir, run);
    }
    return run;
  }

  private async trust(dir: string): Promise<void> {
    const tmux = this.host.exec.tmuxCommand;
    for (let attempt = 0; attempt < TRIES; attempt++) {
      let account: Account;
      try {
        account = parseRead(await this.host.exec.shell(readScript(tmux), 15_000));
      } catch (err) {
        throw new Error(`No se pudo leer el fichero de cuentas de Claude Code en ${this.host.name}: ${(err as Error).message}`);
      }
      if (account.state === 'unreadable') throw new Error(`No se puede leer el fichero de cuentas de Claude Code en ${this.host.name} (${account.file})`);
      if (account.state === 'nodir') throw new Error(`No existe la carpeta de Claude Code en ${this.host.name} (${account.file})`);
      let next: string | null;
      try {
        next = trusted(account.text, dir);
      } catch (err) {
        throw new Error(`El fichero de cuentas de Claude Code en ${this.host.name} (${account.file}) ${(err as Error).message}: se deja como está`);
      }
      if (next === null) return;
      const want = account.state === 'ok' ? createHash('sha256').update(account.text, 'utf8').digest('hex') : '';
      const out = (await this.host.exec.shell(writeScript(tmux, account.file, want, this.lockTries), 15_000, Buffer.from(next, 'utf8'))).trim();
      if (out === 'OK') return;
      if (out === 'BUSY') throw new Error(`El fichero de cuentas de Claude Code en ${this.host.name} (${account.file}) está ocupado (un cambio de cuenta): se deja para otro lanzamiento`);
      if (out !== 'CHANGED') throw new Error(`No se pudo escribir el fichero de cuentas de Claude Code en ${this.host.name} (${account.file})`);
    }
    throw new Error(`El fichero de cuentas de Claude Code en ${this.host.name} sigue cambiando: se deja para otro lanzamiento`);
  }
}

const trusts = new WeakMap<HostMonitor, ClaudeTrust>();

/** The trust of a machine, made the first time it is asked for and gone with the machine's monitor. */
function trustOf(host: HostMonitor): ClaudeTrust {
  let trust = trusts.get(host);
  if (!trust) trusts.set(host, (trust = new ClaudeTrust(host)));
  return trust;
}

/**
 * Before a launch types its line into a temporary folder: when `agent` is Claude Code, records `parent`
 * (twb's folder of temporary folders, as `makeTempDir` answers it) as trusted in the machine's account
 * file. Any other agent does nothing here (Antigravity trusts on its launch line). It never throws: a
 * failure is logged and the launch goes on, with Claude Code asking as it would have.
 */
export async function trustTempFolder(host: HostMonitor, parent: string, agent: AgentId): Promise<void> {
  if (agent !== 'claude') return;
  try {
    await trustOf(host).ensure(parent);
  } catch (err) {
    console.warn(`[temporal] ${(err as Error).message}`);
  }
}
