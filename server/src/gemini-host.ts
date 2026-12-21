import { parseGeminiToken } from '../../shared/gemini.js';
import { EXTRA_PATH, type TmuxExec, tmuxFunction } from './exec.js';

// Reading and writing the login of a machine's Antigravity CLI (agy) over the same SSH the hub uses
// for tmux. Only POSIX sh and tools every Mac and Linux has: no host-kit needed. The hub never talks
// to Google: it keeps agy's token file and puts it back where agy reads it (see GeminiStore).
//
// Where agy (1.6.1) keeps its login:
// - the token file, ~/.gemini/antigravity-cli/antigravity-oauth-token-unified (mode 600, JSON), and
//   the empty marker ~/.gemini/antigravity-unified-session it also needs. On Linux without a keyring
//   (a headless machine) this is where it lives.
// - on macOS, the Keychain: a generic password, service `gemini`, account `antigravity`, whose value
//   is the token document in base64 behind `go-keyring-base64:` (the Go library agy uses). When agy
//   cannot reach the Keychain it uses the file. The item's name and format come from another
//   project's report and are checked on a real Mac before the merge.
//
// The login Keychain answers only inside the Mac's graphical session, and the hub's SSH session is
// outside it, but a tmux server started from a Terminal is inside. So, as host-creds.ts does for Claude
// Code, the script asks the Keychain from SSH first, then through the machine's tmux server (`tmux
// run-shell`, secrets through files in a private `mktemp -d` folder, never on a command line), and uses
// the file only when neither answers with a login. A write goes to that one store only. A running agy
// keeps its token in memory and never adopts a login written under it: restarting it is the switch's job.
//
// A failure is an `ERR <word>` line and exit 0, because `TmuxExec.shell` drops the output of a script that
// exits with an error.

/**
 * The shell that puts where agy installs itself (~/.local/bin) and where a bare SSH session misses
 * (Homebrew, snap) on the PATH, for a script that runs agy on a machine.
 */
export const AGY_PATH_SETUP = `PATH="$PATH:$HOME/.local/bin:${EXTRA_PATH}"; export PATH`;

const SCRIPT = String.raw`
umask 077
H="$HOME"; U=antigravity; SVC=gemini; OS=$(uname -s)
G="$H/.gemini"; TOK="$G/antigravity-cli/antigravity-oauth-token-unified"; MARK="$G/antigravity-unified-session"
TD=""
release() { [ -n "$TD" ] && rm -rf "$TD"; TD=""; }
trap release EXIT
trap 'release; exit 1' INT TERM HUP
# Replaces a file with what comes on stdin, written aside and moved over it; through a symlink
# (dotfiles) it writes the target.
put() {
  cat > "$1.twb" && chmod 600 "$1.twb" || return 1
  if [ -L "$1" ]; then cat "$1.twb" > "$1" && rm -f "$1.twb"; else mv -f "$1.twb" "$1"; fi
}
if printf '' | base64 -d >/dev/null 2>&1; then D=-d; else D=-D; fi
# A single-quoted word for a command the tmux server runs; tmux expands formats there
# (#{…}, #H), so every # is doubled.
q() { printf "'%s'" "$(printf %s "$1" | sed -e "s/'/'\\\\''/g" -e 's/#/##/g')"; }
# The private folder the Keychain's answers go through when it is reached through tmux.
kcdir() { [ -n "$TD" ] || TD=$(mktemp -d 2>/dev/null) || TD=""; [ -n "$TD" ]; }
# Runs a command in the machine's tmux server (the graphical session, whose Keychain
# answers): true if it ran and exited 0.
kctmux() {
  rm -f "$TD/rc"
  t run-shell "$1; echo \$? > $(q "$TD/rc")" || return 1
  [ "$(cat "$TD/rc" 2>/dev/null)" = 0 ]
}
b64() { base64 | tr -d '\n'; }
echo "OS $OS"
echo "AGY $(command -v agy 2>/dev/null)"
# The Keychain if it answers this session, else through the tmux server, else the file.
STORE=file; VIA=""; K=""
if [ "$OS" = Darwin ]; then
  if K=$(security find-generic-password -s "$SVC" -a "$U" -w 2>/dev/null) && [ -n "$K" ]; then STORE=keychain; VIA=ssh
  elif kcdir && kctmux "security find-generic-password -s $(q "$SVC") -a $(q "$U") -w > $(q "$TD/out") 2>/dev/null" && K=$(cat "$TD/out") && [ -n "$K" ]; then STORE=keychain; VIA=tmux
  fi
  [ -n "$TD" ] && rm -f "$TD/out"
fi
echo "STORE $STORE $VIA"
if [ "$MODE" = inspect ]; then
  printf 'TOKEN '
  if [ $STORE = keychain ]; then
    # Decoded in a pipe, not in a $(…), which would drop the document's last newline.
    case "$K" in
      go-keyring-base64:*) printf %s "$K" | sed 's/^go-keyring-base64://' | base64 $D | b64 ;;
      *) printf %s "$K" | b64 ;;
    esac
  else
    cat "$TOK" 2>/dev/null | b64
  fi
  echo
  exit 0
fi
# write: the login's base64 on stdin, one line. The store first (if it is refused, nothing has changed).
read -r enc || { echo "ERR input"; exit 0; }
if [ $STORE = keychain ]; then
  V="go-keyring-base64:$enc"
  line="add-generic-password -U -a \"$U\" -s \"$SVC\" -w \"$V\""
  # security -i reads lines of at most 4032 bytes; a longer login goes as an argument.
  # Through tmux, both go by files in the private folder, never on run-shell's command line.
  if [ "$(printf %s "$line" | wc -c)" -le 4032 ]; then
    if [ "$VIA" = tmux ]; then printf '%s\n' "$line" > "$TD/cmd" && kctmux "security -i < $(q "$TD/cmd") > /dev/null 2>&1"; else printf '%s\n' "$line" | security -i >/dev/null 2>&1; fi
  elif [ "$VIA" = tmux ]; then
    printf %s "$V" > "$TD/val" && kctmux "security add-generic-password -U -a $(q "$U") -s $(q "$SVC") -w \"\$(cat $(q "$TD/val"))\" > /dev/null 2>&1"
  else
    security add-generic-password -U -a "$U" -s "$SVC" -w "$V" >/dev/null 2>&1
  fi || { echo "ERR keychain"; exit 0; }
else
  mkdir -p "$G/antigravity-cli" && printf %s "$enc" | base64 $D | put "$TOK" || { echo "ERR file"; exit 0; }
fi
[ -e "$MARK" ] || { mkdir -p "$G" && printf '' | put "$MARK"; } || { echo "ERR file"; exit 0; }
echo WROTE
`;

/** What the script says about a machine's agy before the hub does anything. */
export interface GeminiHostSnapshot {
  /** `uname -s`: Linux, Darwin. */
  os: string;
  /** Where `agy` is (on the PATH, ~/.local/bin, Homebrew…); null when it is not installed. */
  agy: string | null;
  /** Where agy's login is kept: the Keychain (a Mac that lets the hub in) or the file. */
  store: 'keychain' | 'file';
  /** How the Keychain answered: the hub's own session, or the machine's tmux server (the graphical session). */
  via: 'ssh' | 'tmux' | null;
  /** agy's login: its email and its token document as agy wrote it; null when it is not signed in (or the login cannot be read: see `unreadable`). */
  login: { email: string; document: string } | null;
  /** Said when something is stored as the login but agy would not read it; never what it holds. */
  unreadable?: string;
}

const SCRIPT_ERRORS: Record<string, string> = {
  input: 'la máquina no ha recibido el login',
  keychain: 'no se pudo escribir en el Llavero del Mac',
  file: 'no se pudo escribir el fichero de login de agy',
};

/** The script for one verb, with `t` running the machine's tmux (to reach its Keychain). */
function script(exec: TmuxExec, mode: 'inspect' | 'write'): string {
  return `MODE=${mode}\n${tmuxFunction('t', exec.tmuxCommand)}\n${AGY_PATH_SETUP}\n${SCRIPT}`;
}

/** Parses the script's lines. Exported for the tests. */
export function parseGeminiSnapshot(out: string): GeminiHostSnapshot {
  const err = /^ERR (\w+)/m.exec(out);
  if (err) throw new Error(SCRIPT_ERRORS[err[1]] ?? err[0]);
  const line = (key: string) => new RegExp(`^${key} ?(.*)$`, 'm').exec(out)?.[1] ?? null;
  const os = line('OS');
  if (!os) throw new Error('la máquina no ha contestado como se esperaba');
  const [storeWord, viaWord] = (line('STORE') ?? '').split(' ');
  const store = storeWord === 'keychain' ? 'keychain' : 'file';
  const via = store === 'keychain' ? (viaWord === 'tmux' ? 'tmux' : 'ssh') : null;
  const snap: GeminiHostSnapshot = { os, agy: line('AGY')?.trim() || null, store, via, login: null };
  const text = Buffer.from((line('TOKEN') ?? '').trim(), 'base64').toString('utf8');
  if (text.trim()) {
    const token = parseGeminiToken(text);
    if (token.ok) snap.login = { email: token.email, document: token.document };
    else snap.unreadable = 'el login de agy de la máquina no se puede leer';
  }
  return snap;
}

/** What agy is signed in with on a machine, and whether agy is there. Read only. */
export async function inspectGeminiHost(exec: TmuxExec): Promise<GeminiHostSnapshot> {
  return parseGeminiSnapshot(await exec.shell(script(exec, 'inspect'), 30_000));
}

/**
 * Puts a login (agy's token document, as `GeminiStore` keeps it) where the machine's agy reads it: the
 * token file, or the Keychain item when the Keychain answers, and the marker file agy needs. Replaces
 * the machine's login whatever it was; a running agy keeps the old one until it restarts. Resolves with
 * where it went. The document travels on stdin, never in the script or a command line.
 */
export async function writeGeminiLogin(exec: TmuxExec, document: string): Promise<{ store: 'keychain' | 'file'; via: 'ssh' | 'tmux' | null }> {
  if (!parseGeminiToken(document).ok) throw new Error('El documento no es un login de agy');
  const out = await exec.shell(script(exec, 'write'), 30_000, Buffer.from(`${Buffer.from(document).toString('base64')}\n`));
  const err = /^ERR (\w+)/m.exec(out);
  if (err) throw new Error(SCRIPT_ERRORS[err[1]] ?? err[0]);
  if (!/^WROTE$/m.test(out)) throw new Error('la máquina no ha confirmado que escribió el login');
  const { store, via } = parseGeminiSnapshot(out);
  return { store, via };
}

/** How long `agy server stop` has: it asks the server to end, and there may be none. */
const SERVER_STOP_SECONDS = 20;

const STOP_SCRIPT = `${AGY_PATH_SETUP}
if command -v timeout >/dev/null 2>&1; then timeout ${SERVER_STOP_SECONDS} agy server stop >/dev/null 2>&1; else agy server stop >/dev/null 2>&1; fi
true
`;

/**
 * Stops the machine's shared agy server, which holds the login it started with, so the next agy starts one with
 * the login now on the machine. Whatever agy says, the script succeeds: with no server running `agy server stop`
 * fails, and so does a machine with no agy, and that is the state wanted. It rejects only when the machine cannot
 * be reached. Needs no `timeout` on the machine (a Mac has none unless coreutils is installed): the SSH call has its own.
 */
export async function stopAgyServer(exec: TmuxExec): Promise<void> {
  await exec.shell(STOP_SCRIPT, (SERVER_STOP_SECONDS + 10) * 1000);
}
