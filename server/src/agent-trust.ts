import { createHash } from 'node:crypto';
import type { AgentId } from '../../shared/agents.js';
import type { HostInfo } from '../../shared/types.js';
import { shQuote as quote, tmuxFunction } from './exec.js';
import { HASH_FN } from './files.js';
import type { HostMonitor } from './host.js';

// Claude Code and Copilot CLI ask whether to trust a folder the first time they run there, and each keeps the
// answer in a file of its own: Claude Code in its account file, as projects["<path>"].hasTrustDialogAccepted;
// Copilot CLI in the config.json of its folder, as a path of the list trustedFolders. A folder inside a trusted
// one starts without asking, so the hub trusts twb's own folder of temporary folders (temp.ts) once per machine
// and every temporary folder under it starts clean.
//
// A running agent rewrites its file (Claude Code's is large and changes often), so the hub never writes it blind:
// it reads it, then sends the new content to a script that swaps it in only while the file still hashes to
// what was read (a check and a change in one script, as saveHostFile does), and reads again when it does not.
// Which file: the one in the folder the machine's tmux server names, with CLAUDE_CONFIG_DIR or COPILOT_HOME (the
// panes inherit it, the SSH session does not), else ~/.claude.json or ~/.copilot/config.json.

/** How many times the hub reads the file again after another writer got in first. */
const TRIES = 3;

/** How long the write script waits for the file's lock: 100 tries, a tenth of a second apart. */
const LOCK_TRIES = 100;

/** What tells one agent's trust file from another's: where it is, what the messages call it and how it is changed. */
interface TrustFile {
  /** The variable of the tmux server that moves the agent's folder, and the file's name in that folder. */
  variable: string;
  name: string;
  /** The file without the variable, as the script writes it. */
  fallback: string;
  agent: string;
  /** What the messages call the file, and who may be holding its lock. */
  kind: string;
  holder: string;
  /** The text of the file with `dir` trusted, or null when it already is; a file it cannot change safely throws. */
  trusted(text: string, dir: string): string | null;
}

/** The script's start: `t` is the machine's tmux, CONF the file of the panes' agent. */
function prelude(tmux: string, { variable, name, fallback }: TrustFile): string {
  return [
    tmuxFunction('t', tmux),
    `F=$(t show-environment -g ${variable})`,
    `case "$F" in ${variable}=?*) F=\${F#${variable}=} ;; *) F="" ;; esac`,
    `if [ -n "$F" ]; then CONF="$F/${name}"; else CONF="${fallback}"; fi`,
  ].join('\n');
}

/** Prints `FILE<TAB><path><TAB><state>` and, when the file is there, its content right after that line. */
function readScript(tmux: string, trust: TrustFile): string {
  return [
    prelude(tmux, trust),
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
 * Puts stdin in place of the agent's file `file` only while it hashes to `want` ('' for a file that
 * is not there): it writes a file of its own next to it, takes the file's lock, checks the hash again
 * and swaps it in. The file keeps its mode; a link (dotfiles) keeps pointing at its target, which is
 * written in place; a new file is made with `ln`, which fails on a name that exists. Prints OK, CHANGED,
 * BUSY (the lock stayed held for `lockTries` tenths of a second) or FAILED.
 *
 * The lock is `<file>.lock`, for Claude Code the folder the account switch of host-creds.ts makes with `mkdir` (`$CONF.lock`,
 * with CONF the very path this script's prelude and the read script's report agree on, a link included)
 * and holds from its read of the file to its whole rewrite: a write landing between them would pass the
 * hash check and then be lost. As there, a lock older than a minute was left behind and is taken over.
 */
function writeScript(tmux: string, trust: TrustFile, file: string, want: string, lockTries: number): string {
  return [
    'umask 077',
    HASH_FN,
    prelude(tmux, trust),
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

/** What the read script found: the file's path, its state and its text. */
interface FileRead {
  file: string;
  state: 'ok' | 'missing' | 'unreadable' | 'nodir';
  text: string;
}

function parseRead(out: string): FileRead {
  const end = out.indexOf('\n');
  const [tag, file, state] = (end < 0 ? out : out.slice(0, end)).split('\t');
  if (tag !== 'FILE' || !file || !['ok', 'missing', 'unreadable', 'nodir'].includes(state)) throw new Error('respuesta inesperada');
  return { file, state: state as FileRead['state'], text: end < 0 ? '' : out.slice(end + 1) };
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** `text` parsed as a JSON object ({} when it says nothing); anything else throws. */
function jsonObject(text: string): Record<string, unknown> {
  let doc: unknown = {};
  if (text.trim()) {
    try {
      doc = JSON.parse(text);
    } catch {
      throw new Error('no es JSON');
    }
  }
  if (!isObject(doc)) throw new Error('no es un objeto JSON');
  return doc;
}

/**
 * The text of Claude Code's account file with `dir` trusted, or null when it already is. Everything else of
 * the file is kept as parsed (two-space indent, as Claude Code writes it); a text that is no JSON object, or
 * whose `projects` is no object, throws: it is never rewritten.
 */
function claudeTrusted(text: string, dir: string): string | null {
  const doc = jsonObject(text);
  if (doc.projects !== undefined && !isObject(doc.projects)) throw new Error('su lista de proyectos no es un objeto');
  const projects = (doc.projects ?? {}) as Record<string, unknown>;
  const entry = projects[dir];
  if (entry !== undefined && !isObject(entry)) throw new Error(`la entrada de ${dir} no es un objeto`);
  if (entry?.hasTrustDialogAccepted === true) return null;
  doc.projects = { ...projects, [dir]: { ...entry, hasTrustDialogAccepted: true } };
  return JSON.stringify(doc, null, 2) + (text.endsWith('\n') ? '\n' : '');
}

/** The lines that open Copilot CLI's config.json before its JSON: blank ones and `//` comments. */
const LEADING_COMMENTS = /^(?:[^\S\n]*(?:\/\/[^\n]*)?\n)*/;

/**
 * The text of Copilot CLI's config.json with `dir` among its trustedFolders, or null when it, or a folder
 * above it, already is (Copilot CLI trusts what is inside a trusted folder). The leading comment lines are
 * kept as they are and the rest as parsed, two-space indent; a comment further down, or a `trustedFolders`
 * that is no list, throws: the file is never rewritten.
 */
function copilotTrusted(text: string, dir: string): string | null {
  const head = LEADING_COMMENTS.exec(text)![0];
  const doc = jsonObject(text.slice(head.length));
  if (doc.trustedFolders !== undefined && !Array.isArray(doc.trustedFolders)) throw new Error('su «trustedFolders» no es una lista');
  const folders: unknown[] = doc.trustedFolders ?? [];
  const covers = (f: unknown) => typeof f === 'string' && f.startsWith('/') && `${dir}/`.startsWith(f.replace(/\/*$/, '/'));
  if (folders.some(covers)) return null;
  doc.trustedFolders = [...folders, dir];
  return head + JSON.stringify(doc, null, 2) + (text.endsWith('\n') ? '\n' : '');
}

/** The agents that keep their trusted folders in a file; Antigravity trusts on its launch line. */
const TRUST_FILES: Partial<Record<AgentId, TrustFile>> = {
  claude: {
    variable: 'CLAUDE_CONFIG_DIR',
    name: '.claude.json',
    fallback: '$HOME/.claude.json',
    agent: 'Claude Code',
    kind: 'fichero de cuentas',
    holder: 'un cambio de cuenta',
    trusted: claudeTrusted,
  },
  copilot: {
    variable: 'COPILOT_HOME',
    name: 'config.json',
    fallback: '$HOME/.copilot/config.json',
    agent: 'Copilot CLI',
    kind: 'fichero de ajustes',
    holder: 'otra escritura',
    trusted: copilotTrusted,
  },
};

/**
 * The trust of one agent of one machine: `ensure(dir)` records `dir` as trusted in the agent's file
 * once per connection (the hub forgets what it did when the machine drops, since an account switch or a
 * new login may have replaced the file). Concurrent calls for a folder share one run.
 */
export class AgentTrust {
  private readonly done = new Set<string>();
  private readonly pending = new Map<string, Promise<void>>();
  private readonly file: TrustFile;

  constructor(
    private readonly host: HostMonitor,
    private readonly lockTries = LOCK_TRIES,
    agent: AgentId = 'claude',
  ) {
    const file = TRUST_FILES[agent];
    if (!file) throw new Error(`El agente ${agent} no guarda sus carpetas de confianza en un fichero`);
    this.file = file;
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
    const { agent, kind, holder } = this.file;
    const name = `${kind} de ${agent}`;
    for (let attempt = 0; attempt < TRIES; attempt++) {
      let read: FileRead;
      try {
        read = parseRead(await this.host.exec.shell(readScript(tmux, this.file), 15_000));
      } catch (err) {
        throw new Error(`No se pudo leer el ${name} en ${this.host.name}: ${(err as Error).message}`);
      }
      if (read.state === 'unreadable') throw new Error(`No se puede leer el ${name} en ${this.host.name} (${read.file})`);
      if (read.state === 'nodir') throw new Error(`No existe la carpeta de ${agent} en ${this.host.name} (${read.file})`);
      let next: string | null;
      try {
        next = this.file.trusted(read.text, dir);
      } catch (err) {
        throw new Error(`El ${name} en ${this.host.name} (${read.file}) ${(err as Error).message}: se deja como está`);
      }
      if (next === null) return;
      const want = read.state === 'ok' ? createHash('sha256').update(read.text, 'utf8').digest('hex') : '';
      const out = (await this.host.exec.shell(writeScript(tmux, this.file, read.file, want, this.lockTries), 15_000, Buffer.from(next, 'utf8'))).trim();
      if (out === 'OK') return;
      if (out === 'BUSY') throw new Error(`El ${name} en ${this.host.name} (${read.file}) está ocupado (${holder}): se deja para otro lanzamiento`);
      if (out !== 'CHANGED') throw new Error(`No se pudo escribir el ${name} en ${this.host.name} (${read.file})`);
    }
    throw new Error(`El ${name} en ${this.host.name} sigue cambiando: se deja para otro lanzamiento`);
  }
}

const trusts = new WeakMap<HostMonitor, Map<AgentId, AgentTrust>>();

/** The trust of an agent of a machine, made the first time it is asked for and gone with the machine's monitor. */
function trustOf(host: HostMonitor, agent: AgentId): AgentTrust {
  let ofHost = trusts.get(host);
  if (!ofHost) trusts.set(host, (ofHost = new Map()));
  let trust = ofHost.get(agent);
  if (!trust) ofHost.set(agent, (trust = new AgentTrust(host, LOCK_TRIES, agent)));
  return trust;
}

/**
 * Before a launch types its line into a temporary folder: records `parent` (twb's folder of temporary
 * folders, as `makeTempDir` answers it) as trusted in the file of `agent` on the machine, for Claude Code
 * and Copilot CLI. Antigravity does nothing here (it trusts on its launch line). It never throws: a
 * failure is logged and the launch goes on, with the agent asking as it would have.
 */
export async function trustTempFolder(host: HostMonitor, parent: string, agent: AgentId): Promise<void> {
  if (!TRUST_FILES[agent]) return;
  try {
    await trustOf(host, agent).ensure(parent);
  } catch (err) {
    console.warn(`[temporal] ${(err as Error).message}`);
  }
}
