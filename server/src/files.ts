import type { ChildProcess } from 'node:child_process';
import { posix } from 'node:path';
import { trashInfoPath } from '../../shared/files-edit.js';
import type { DirListing, FileList, GitChange, GitChanges, GitDiffMode, GitStat } from '../../shared/types.js';
import { shPath, shQuote as quote } from './exec.js';
import type { HostMonitor } from './host.js';

// Files of a machine for the panel's viewer: a path seen in a pane (relative to its
// folder), read over the same connection as tmux; and the repo of a pane, its changed
// files and their diff, since HEAD or since the branch left the one it started from.

const MAX_DIFF = 4 * 1024 * 1024;

/**
 * Where a path seen in a pane points: absolute and ~/ ones as they are, relative ones
 * from the pane's folder. A trailing :line(:col) is left out (the viewer gets it apart).
 */
export function resolvePath(raw: string, cwd: string): string {
  const p = raw.trim().replace(/:\d+(:\d+)?$/, '');
  if (!p || /[\0\n]/.test(p)) throw new Error('Ruta inválida');
  if (p.startsWith('/')) return posix.normalize(p);
  if (p === '~' || p.startsWith('~/')) return p;
  if (!cwd.startsWith('/')) throw new Error('No se sabe en qué carpeta está ese panel');
  return posix.resolve(cwd, p);
}

/** The folder of a pane of a window (the one asked for first, then the others), for relative paths. */
export function paneFolders(host: HostMonitor, window: string | undefined, pane: string | undefined): string[] {
  const out: string[] = [];
  const ctx = pane ? host.findPane(pane) : null;
  if (ctx?.pane.path) out.push(ctx.pane.path);
  const win = window ? host.snapshot.sessions.flatMap((s) => s.windows).find((w) => w.id === window) : ctx?.window;
  for (const p of win?.panes ?? []) if (p.path && !out.includes(p.path)) out.push(p.path);
  return out;
}

class FileError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** A path asked for as a file that is a folder: where it is (absolute), for the explorer. */
    readonly dir?: string,
  ) {
    super(message);
  }
}
export { FileError };

/** How many folders, and how many files, a listing holds at most. */
const DIR_MAX = 2000;

/**
 * A folder of the host for the file explorer: the first of `paths` that is a folder (a
 * relative path may be in any of the pane folders), with the folders and the files inside
 * and each file's size. Linear in the folder's size and bounded on the machine: each kind
 * is sorted and cut to DIR_MAX there, and only the files kept get a `stat`, in GNU's or
 * BSD's (macOS) own options, through `xargs`; `left` counts what the cut left out. A name
 * with a line break is left out. Inside a git work tree, `ignored` names the entries git
 * ignores, asked of `git check-ignore` in the same script (the project tree hides them).
 * `asked` is the path as the panel sent it, for the error.
 */
export async function listHostDir(host: HostMonitor, paths: string[], asked: string): Promise<DirListing> {
  const each = paths.map(shPath).join(' ');
  const out = await host.exec.shell(
    // A folder that is there but cannot be opened (no permission) is told apart from a missing one.
    `found=; denied=; for d in ${each}; do [ -d "$d" ] && { cd "$d" 2>/dev/null && { found=1; break; }; denied=1; }; done; ` +
      `[ -n "$found" ] || { if [ -n "$denied" ]; then echo DENIED; else echo NONE; fi; exit 0; }; pwd; printf '%s\\n' "$HOME"; ` +
      // Each kind's entries as ./name lines; the continuation of a name with a line break is dropped.
      `kind() { find -L . -mindepth 1 -maxdepth 1 -type "$1" 2>/dev/null | grep '^\\./'; }; ` +
      `first() { kind "$1" | LC_ALL=C sort -f | head -n ${DIR_MAX}; }; ` +
      `nd=$(kind d | wc -l); nf=$(kind f | wc -l); ds=$(first d); fs=$(first f); ` +
      `[ -z "$ds" ] || printf '%s\\n' "$ds" | awk '{ print "D\\t" substr($0, 3) }'; ` +
      `if stat -c %s / >/dev/null 2>&1; then o=-c; f='%s %n'; else o=-f; f='%z %N'; fi; ` +
      `[ -z "$fs" ] || printf '%s\\n' "$fs" | tr '\\n' '\\0' | xargs -0 stat -L "$o" "$f" -- 2>/dev/null | awk '{ print "F\\t" $0 }'; ` +
      `echo "N $nd $nf"; ` +
      // Inside a git work tree (no git: rev-parse fails), the names git ignores. Each name goes
      // bare: git reads the disk to match a pattern for folders only (node_modules/), and a
      // trailing / on a link to a folder makes check-ignore stop and answer nothing.
      `if [ "$(git rev-parse --is-inside-work-tree 2>/dev/null)" = true ]; then echo G; ` +
      `printf '%s\\n' "$ds" "$fs" | grep '^\\./' | cut -c3- | tr '\\n' '\\0' | git check-ignore -z --stdin 2>/dev/null | tr '\\0' '\\n' | awk '{ print "I\\t" $0 }'; fi; true`,
    15_000,
  );
  const lines = out.split('\n');
  if (lines[0] === 'NONE') throw new FileError(`No existe la carpeta ${asked} en ${host.name}`, 404);
  if (lines[0] === 'DENIED') throw new FileError(`No tienes permiso para abrir la carpeta ${asked} en ${host.name}`, 403);
  const [abs, home] = lines;
  const tilde = (a: string) => (home && home !== '/' && a === home ? '~' : home && home !== '/' && a.startsWith(`${home}/`) ? `~${a.slice(home.length)}` : a);
  const byName = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' });
  const dirs = lines
    .filter((l) => l.startsWith('D\t'))
    .map((l) => l.slice(2))
    .sort(byName);
  const files = lines
    .flatMap((l) => {
      const m = /^F\t(\d+) \.\/(.+)$/.exec(l);
      return m ? [{ name: m[2], size: Number(m[1]) }] : [];
    })
    .sort((a, b) => byName(a.name, b.name));
  const counts = /^N\s+(\d+)\s+(\d+)\s*$/m.exec(out);
  const left = counts ? Math.max(0, Number(counts[1]) - DIR_MAX) + Math.max(0, Number(counts[2]) - DIR_MAX) : 0;
  const parent = abs === '/' ? null : tilde(abs.replace(/\/[^/]*$/, '') || '/');
  const ignored = lines.includes('G')
    ? lines
        .filter((l) => l.startsWith('I\t'))
        .map((l) => l.slice(2))
        .sort(byName)
    : null;
  return { path: tilde(abs), parent, dirs, files, ...(left ? { left } : {}), ...(ignored ? { ignored } : {}) };
}

/** How many files the search's list holds at most, and how many bytes their names. */
const LIST_MAX = 20_000;
const LIST_BYTES = 16 * 1024 * 1024;

/**
 * Runs a script on the host, its stdout as bytes (up to `max`, and a little more). `over`: it
 * printed more than `max`; `timedOut`: it was stopped for taking longer than `timeoutMs`.
 */
function runBytes(host: HostMonitor, script: string, max: number, timeoutMs = 30_000): Promise<{ code: number | null; out: Buffer; err: string; over: boolean; timedOut: boolean }> {
  return new Promise((resolve, reject) => {
    const child = host.exec.spawnShell(script);
    const chunks: Buffer[] = [];
    let size = 0;
    let err = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    child.stdout?.on('data', (b: Buffer) => {
      size += b.length;
      if (size > max + 64 * 1024) child.kill('SIGKILL');
      else chunks.push(b);
    });
    child.stderr?.on('data', (b: Buffer) => (err += b.toString()).length > 4000 && (err = err.slice(-4000)));
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, out: Buffer.concat(chunks), err: err.trim(), over: size > max, timedOut });
    });
  });
}

/**
 * Every file under a pane's folder, for the search's «Ficheros»: in a repository, its tracked
 * and new files from its top folder, without the ignored ones; elsewhere, the folder's files
 * without hidden entries nor node_modules. One script, cut on the machine at `files` names
 * (20 000) and by the hub at `bytes`; either sets `truncated`. 404 gone, 403 closed to its
 * user, 502 when the machine fails or takes more than `ms`.
 */
export async function listProjectFiles(host: HostMonitor, cwd: string, limits: { files?: number; bytes?: number; ms?: number } = {}): Promise<FileList> {
  const max = limits.files ?? LIST_MAX;
  const bytes = limits.bytes ?? LIST_BYTES;
  const script =
    // The first line says whether the folder opens, told apart as listHostDir does.
    `d=${shPath(cwd)}; [ -d "$d" ] || { echo NONE; exit 0; }; cd "$d" 2>/dev/null || { echo DENIED; exit 0; }; echo OK; ` +
    `top=$(git rev-parse --show-toplevel 2>/dev/null); [ -z "$top" ] || cd "$top" || exit 1; ` +
    // The index still names what was deleted or renamed without `git add`: those names go first,
    // closed by a line that is only «/», which no name is.
    `{ bad=''; [ -z "$top" ] || git ls-files -z --deleted || bad=1; ` +
    `printf '\\0/\\0%s\\0' "$(pwd)"; [ -z "$bad" ] || printf '\\0'; ` +
    `if [ -n "$top" ]; then git ls-files -z --cached --others --exclude-standard || printf '\\0'; ` +
    `else find . -mindepth 1 \\( -name '.*' -o -name node_modules \\) -prune -o -type f -print0; fi; } | ` +
    // One name a line to cut them here (stock macOS has no head -z): a name's own line breaks travel
    // as \001, a byte no name has in practice. awk takes the deleted ones out before the cut, so they
    // use none of it. The folder, the names and one more, which tells.
    `LC_ALL=C tr '\\n\\0' '\\001\\n' | ` +
    `LC_ALL=C awk '!on { if ($0 == "/") on = 1; else if ($0 != "") gone[$0] = 1; next } !($0 in gone)' | head -n ${max + 2}`;
  const { code, out, err, over, timedOut } = await runBytes(host, script, bytes, limits.ms ?? 15_000);
  const failed = (why: string) => new FileError(`No se pudieron listar los ficheros en ${host.name}: ${why}`, 502);
  if (timedOut) throw failed('la máquina no ha contestado a tiempo');
  if (code !== 0 && !over) throw failed(err.split('\n').slice(-3).join(' ') || 'el listado ha fallado');
  // Every line ends with its line break: what follows the last one is a name cut by the size.
  const [status, root, ...names] = out
    .subarray(0, bytes)
    .toString('utf8')
    .split('\n')
    .slice(0, -1)
    .map((l) => l.replace(/\x01/g, '\n'));
  if (status === 'NONE') throw new FileError(`No existe la carpeta ${cwd} en ${host.name}`, 404);
  if (status === 'DENIED') throw new FileError(`No tienes permiso para abrir la carpeta ${cwd} en ${host.name}`, 403);
  // An empty name, which no file has: a git ls-files failed (its exit code is lost in the pipe).
  if (names.includes('')) throw failed(err.split('\n').slice(-3).join(' ') || 'git ha fallado');
  // A file in conflict is listed once per version. find names its paths from «.»; git never does.
  // What ends in / is a repository of its own inside this one, which git names as a folder.
  const files = [...new Set(names.map((n) => n.replace(/^\.\//, '')))].filter((f) => !f.endsWith('/'));
  return { root, files: files.slice(0, max), truncated: over || names.length > max };
}

/**
 * A relative path the folders of the panes do not have, looked for in their repos:
 * Claude often names a file alone («Contestado: plan.md») that is deeper in the repo.
 * The tracked and untracked (not ignored) files whose path ends with it; when there
 * are several, the one changed last. Null when it is not a relative path to look for.
 */
export function findInReposScript(raw: string, folders: string[]): string | null {
  const p = raw.trim().replace(/:\d+(:\d+)?$/, '');
  if (!p || p.startsWith('/') || p.startsWith('~') || /[\0\n*?[\]\\]/.test(p)) return null;
  const parts = p.split('/');
  if (parts.some((s) => s === '..' || s === '.' || s === '') || !folders.length) return null;
  const spec = quote(`:(top,glob)**/${p}`);
  return (
    `{ for d in ${folders.map(shPath).join(' ')}; do r=$(cd "$d" 2>/dev/null && git rev-parse --show-toplevel 2>/dev/null) || continue; ` +
    `git -C "$r" ls-files -co --exclude-standard -z -- ${spec} 2>/dev/null | tr '\\0' '\\n' | while IFS= read -r f; do printf '%s/%s\\n' "$r" "$f"; done; done; } | head -n 200 | ` +
    `{ best=''; while IFS= read -r f; do [ -f "$f" ] || continue; if [ -z "$best" ] || [ "$f" -nt "$best" ]; then best=$f; fi; done; ` +
    `if [ -n "$best" ]; then printf '%s\\t%s\\n' "$(wc -c < "$best" | tr -d ' ')" "$best"; else echo MISSING; fi; }`
  );
}

/**
 * Which of `paths` is a file there (a relative path may be seen in any pane of the
 * window): the first one, as an absolute path, and its size. `orElse`: a script to
 * find it when none is (findInReposScript), printing the same. 404 when none is; 409
 * with the folder's absolute path (`dir`) when the first one there is a folder.
 */
export async function statHostFile(host: HostMonitor, paths: string[], orElse?: string | null): Promise<{ path: string; size: number }> {
  const each = paths.map(shPath).join(' ');
  const script =
    `for f in ${each}; do if [ -f "$f" ]; then printf '%s\t%s\n' "$(wc -c < "$f" | tr -d ' ')" "$f"; exit 0; ` +
    `elif [ -d "$f" ]; then printf 'DIR\t%s\n' "$(cd "$f" && pwd)"; exit 0; ` +
    `elif [ -e "$f" ]; then echo NOTFILE; exit 0; fi; done; ${orElse ?? 'echo MISSING'}`;
  const out = (await host.exec.shell(script, 15_000)).replace(/\n$/, '');
  if (out === 'MISSING') throw new FileError(`No existe en ${host.name}`, 404);
  if (out === 'NOTFILE') throw new FileError('No es un fichero', 400);
  if (out.startsWith('DIR\t')) throw new FileError('Es una carpeta', 409, out.slice(4));
  const tab = out.indexOf('\t');
  const size = Number(out.slice(0, tab));
  if (tab < 0 || !Number.isFinite(size)) throw new FileError(out || 'No se pudo leer', 500);
  return { size, path: out.slice(tab + 1) };
}

/** The variables of a graphical session that a command started over SSH lacks, as systemd's user manager keeps them. */
const SESSION_VARS = 'DISPLAY=*|WAYLAND_DISPLAY=*|XAUTHORITY=*|DBUS_SESSION_BUS_ADDRESS=*|XDG_RUNTIME_DIR=*|XDG_CURRENT_DESKTOP=*';

/**
 * Shows a file or a folder (an absolute path, as statHostFile gives it) in the file
 * manager of its machine, «Abrir carpeta»: on macOS Finder with it selected (`open -R`), on
 * Linux the folder that holds it (`xdg-open`) in the graphical session, whose environment an
 * SSH command reads from systemd. `open`: a folder opened itself, its contents shown (`open`,
 * `xdg-open` of the folder), as the explorer's tab asks; the script checks it is a folder, and
 * on macOS shows a folder whose name has an extension as above, since `open` would launch a
 * package's application (Foo.app, Shop.xcodeproj). xdg-open starts
 * detached: some file managers stay attached to the command that started them. Only shell
 * builtins besides those tools. 409 when the machine has no graphical session or no xdg-open.
 */
export async function revealHostFile(host: HostMonitor, path: string, opts: { open?: boolean } = {}): Promise<void> {
  // o=1: the folder itself is opened. Only a folder, and on macOS no package.
  const inside = opts.open ? `o=0; [ -d "$p" ] && o=1; ` : 'o=0; ';
  const script =
    `p=${quote(path)}; ${inside}` +
    `if [ "$(uname)" = Darwin ]; then case "\${p##*/}" in .*) ;; *.*) o=0 ;; esac; ` +
    `if [ $o = 1 ]; then out=$(open "$p" 2>&1); else out=$(open -R "$p" 2>&1); fi && echo OK || printf '%s\n' "\${out:-open falló}"; exit 0; fi; ` +
    `if [ -z "$DISPLAY$WAYLAND_DISPLAY" ] && command -v systemctl >/dev/null 2>&1; then ` +
    `vars=$(systemctl --user show-environment 2>/dev/null); set -f; nl=$(printf '\n_'); IFS=\${nl%_}; ` +
    `for v in $vars; do case "$v" in ${SESSION_VARS}) export "$v" ;; esac; done; unset IFS; set +f; fi; ` +
    `[ -n "$DISPLAY$WAYLAND_DISPLAY" ] || { echo NOGUI; exit 0; }; ` +
    `command -v xdg-open >/dev/null 2>&1 || { echo NOTOOL; exit 0; }; ` +
    `if [ $o = 1 ]; then d=$p; else d=\${p%/*}; [ -n "$d" ] || d=/; fi; ` +
    `if command -v setsid >/dev/null 2>&1; then setsid xdg-open "$d" </dev/null >/dev/null 2>&1 & ` +
    `elif command -v nohup >/dev/null 2>&1; then nohup xdg-open "$d" </dev/null >/dev/null 2>&1 & ` +
    `else xdg-open "$d" </dev/null >/dev/null 2>&1 & fi; echo OK`;
  const out = (await host.exec.shell(script, 15_000)).trim();
  if (out === 'OK') return;
  if (out === 'NOGUI') throw new FileError(`${host.name} no tiene una sesión gráfica donde abrir la carpeta`, 409);
  if (out === 'NOTOOL') throw new FileError(`${host.name} no tiene xdg-open`, 409);
  throw new FileError(out || 'No se pudo abrir la carpeta', 500);
}

/**
 * The bytes of a file of the host (an absolute path, as statHostFile gives it), as they
 * come: any size, never whole in memory. `piece`: only those bytes of it.
 */
export function streamHostFile(host: HostMonitor, path: string, piece?: FilePiece): ChildProcess {
  if (!piece) return host.exec.spawnShell(`exec cat -- ${quote(path)}`);
  const head = `head -c ${Math.floor(piece.length)}`;
  if (piece.start <= 0) return host.exec.spawnShell(`exec ${head} -- ${quote(path)}`);
  return host.exec.spawnShell(`tail -c +${Math.floor(piece.start) + 1} -- ${quote(path)} | ${head}`);
}

// ---------------------------------------------------------------- changing a file (file-editing)

/** A shell function `h` printing the SHA-256 of its stdin: `sha256sum` (Linux), else `shasum -a 256` (macOS). */
export const HASH_FN = `h() { if command -v sha256sum >/dev/null 2>&1; then sha256sum; else shasum -a 256; fi | cut -d' ' -f1; }; `;

/** The version of a file the tab reads (an absolute path, as statHostFile gives it): the SHA-256 of its bytes. */
export async function hashHostFile(host: HostMonitor, path: string): Promise<string> {
  const out = (await host.exec.shell(`${HASH_FN}h < ${quote(path)}`, 15_000)).trim();
  if (!/^[0-9a-f]{64}$/.test(out)) throw new FileError(out || 'No se pudo leer el fichero', 500);
  return out;
}

/**
 * Writes `text` over a file of the host (an absolute path, as statHostFile gives it), the
 * text on the script's stdin. With a `version`, only while the file's SHA-256 is still that
 * one (409 otherwise: changed since the tab read it); null writes anyway («Sobrescribir»).
 * `cat >` writes in place: the file keeps its mode, its owner, its hard links, and a link
 * keeps pointing where it did. The new version back. 404 missing, 400 not a file, 403 not writable.
 */
export async function saveHostFile(host: HostMonitor, path: string, text: string, version: string | null): Promise<string> {
  const script =
    `${HASH_FN}f=${quote(path)}; want=${quote(version ?? '')}; ` +
    `[ -e "$f" ] || { echo MISSING; exit 0; }; [ -f "$f" ] || { echo NOTFILE; exit 0; }; ` +
    `[ -r "$f" ] && [ -w "$f" ] || { echo NOPERM; exit 0; }; ` +
    `if [ -n "$want" ] && [ "$(h < "$f")" != "$want" ]; then echo CHANGED; exit 0; fi; ` +
    `err=$(cat 2>&1 > "$f") || { printf 'FAILED\\t%s\\n' "$err"; exit 0; }; printf 'V\\t%s\\n' "$(h < "$f")"`;
  const out = (await host.exec.shell(script, 30_000, Buffer.from(text, 'utf8'))).trim();
  if (out.startsWith('V\t')) return out.slice(2);
  if (out === 'MISSING') throw new FileError(`Ya no existe en ${host.name}`, 404);
  if (out === 'NOTFILE') throw new FileError('No es un fichero', 400);
  if (out === 'NOPERM') throw new FileError(`No tienes permiso para escribir ${path} en ${host.name}`, 403);
  if (out === 'CHANGED') throw new FileError(`Ha cambiado en ${host.name} desde que lo abriste`, 409);
  throw new FileError(out.replace(/^FAILED\t/, '') || 'No se pudo guardar', 500);
}

/**
 * Creates an empty file `name` (checked with newFileName) in the folder `dir` of the host
 * (absolute or ~/…), with the folders its name gives. `set -C` makes the creation fail on a
 * name that exists, which is never touched (409). Its absolute path back; 404 when `dir`
 * is no folder, 403 when the user cannot write there.
 */
export async function createHostFile(host: HostMonitor, dir: string, name: string): Promise<string> {
  const script =
    `cd ${shPath(dir)} 2>/dev/null || { echo NODIR; exit 0; }; n=${quote(name)}; ` +
    `case "$n" in */*) mkdir -p -- "\${n%/*}" 2>/dev/null || { echo NOPERM; exit 0; } ;; esac; ` +
    `if ( set -C; : > "$n" ) 2>/dev/null; then printf 'P\\t%s/%s\\n' "$(pwd)" "$n"; ` +
    `elif [ -e "$n" ] || [ -L "$n" ]; then echo EXISTS; else echo NOPERM; fi`;
  const out = (await host.exec.shell(script, 15_000)).replace(/\n$/, '');
  if (out.startsWith('P\t')) return out.slice(2);
  if (out === 'NODIR') throw new FileError(`No existe la carpeta ${dir} en ${host.name}`, 404);
  if (out === 'EXISTS') throw new FileError(`Ya existe ${name}`, 409);
  if (out === 'NOPERM') throw new FileError(`No tienes permiso para crear ${name} en ${dir}`, 403);
  throw new FileError(out || 'No se pudo crear el fichero', 500);
}

/**
 * Moves a file of the host (an absolute path, as statHostFile gives it) to its machine's
 * trash: `~/.Trash` on macOS; on Linux `gio trash` when it works, else the freedesktop
 * layout by hand (`$XDG_DATA_HOME/Trash`, `~/.local/share/Trash` by default): the file in
 * `files/` and its `.trashinfo` (where it was, when) in `info/`. A name the trash holds
 * gets « 2», « 3»… before its extension. Never a folder (400). Where it went back, or
 * null when gio put it there.
 */
export async function trashHostFile(host: HostMonitor, path: string): Promise<string | null> {
  const script =
    `f=${quote(path)}; info=${quote(trashInfoPath(path))}; ` +
    `[ -e "$f" ] || [ -L "$f" ] || { echo MISSING; exit 0; }; [ -d "$f" ] && { echo FOLDER; exit 0; }; ` +
    `n=\${f##*/}; case "$n" in ?*.*) b=\${n%.*}; x=.\${n##*.} ;; *) b=$n; x= ;; esac; ` +
    // The first name not in the trash: the file's own, else «b 2.x», «b 3.x»…
    `free() { m=$n; i=2; while [ -e "$1/$m" ] || [ -L "$1/$m" ] || { [ -n "$2" ] && [ -e "$2/$m.trashinfo" ]; }; do m="$b $i$x"; i=$((i + 1)); done; }; ` +
    `if [ "$(uname)" = Darwin ]; then t=$HOME/.Trash; mkdir -p "$t" && free "$t" "" && mv -- "$f" "$t/$m" && printf 'T\\t%s\\n' "$t/$m" || echo FAILED; exit 0; fi; ` +
    `if command -v gio >/dev/null 2>&1 && gio trash -- "$f" 2>/dev/null; then echo GIO; exit 0; fi; ` +
    `t=\${XDG_DATA_HOME:-$HOME/.local/share}/Trash; mkdir -p "$t/files" "$t/info" || { echo FAILED; exit 0; }; free "$t/files" "$t/info"; ` +
    `printf '[Trash Info]\\nPath=%s\\nDeletionDate=%s\\n' "$info" "$(date +%Y-%m-%dT%H:%M:%S)" > "$t/info/$m.trashinfo" || { echo FAILED; exit 0; }; ` +
    `if mv -- "$f" "$t/files/$m"; then printf 'T\\t%s\\n' "$t/files/$m"; else rm -f "$t/info/$m.trashinfo"; echo FAILED; fi`;
  const out = (await host.exec.shell(script, 60_000)).replace(/\n$/, '');
  if (out.startsWith('T\t')) return out.slice(2);
  if (out === 'GIO') return null;
  if (out === 'MISSING') throw new FileError(`Ya no existe en ${host.name}`, 404);
  if (out === 'FOLDER') throw new FileError('Solo se pueden mover ficheros a la papelera, no carpetas', 400);
  throw new FileError(`No se pudo mover a la papelera de ${host.name}`, 500);
}

/** A piece of a file: `length` bytes from the byte `start`. */
export interface FilePiece {
  start: number;
  length: number;
}

/**
 * The piece of a file of `size` bytes an HTTP Range header asks for (players ask for
 * a video in pieces, and to seek in it). Null with no header or one this does not
 * serve (several pieces, another unit): the whole file then.
 */
export function parseRange(header: string | undefined, size: number): FilePiece | 'unsatisfiable' | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '');
  if (!m || (!m[1] && !m[2])) return null;
  // «-N»: its last N bytes.
  if (!m[1]) {
    const n = Math.min(Number(m[2]), size);
    return n > 0 ? { start: size - n, length: n } : 'unsatisfiable';
  }
  const start = Number(m[1]);
  const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size || end < start) return 'unsatisfiable';
  return { start, length: end - start + 1 };
}

// ---------------------------------------------------------------- git

/**
 * The branch the current one was created from, in $start: what git noted when it created
 * it, the oldest entry of its reflog («branch: Created from origin/develop»). A remote
 * branch of origin stays one; a local branch is origin's when origin has it. Empty when
 * there is no note or it names HEAD, a commit, the branch's own copy on origin (the hub
 * reusing a remote branch) or a branch the machine no longer has.
 */
const START_SCRIPT =
  `b=$(git symbolic-ref --short -q HEAD); start=''; ` +
  `if [ -n "$b" ]; then n=$(git reflog show --format=%gs "refs/heads/$b" -- 2>/dev/null | tail -n 1 | sed -n 's/^branch: Created from //p'); ` +
  `case $n in refs/remotes/origin/*) n=origin/\${n#refs/remotes/origin/} ;; refs/heads/*) n=\${n#refs/heads/} ;; esac; ` +
  `case $n in ''|HEAD|"$b"|"origin/$b") ;; ` +
  `origin/*) git show-ref --verify -q "refs/remotes/$n" && start=$n ;; ` +
  `*) if git show-ref --verify -q "refs/remotes/origin/$n"; then start=origin/$n; elif git show-ref --verify -q "refs/heads/$n"; then start=$n; fi ;; esac; fi`;

/**
 * Sets $d to the branch the current one is compared with (the branch it was created from, else
 * the repo's main branch: origin's HEAD, else main or master) and $dbase to the commit where they
 * part; both empty when there is none. Shared with the changes archived on a branch (change-graph.ts).
 */
export const BRANCH_BASE_SCRIPT =
  `${START_SCRIPT}; d=''; dbase=''; ` +
  `for r in "$start" "$(git symbolic-ref -q --short refs/remotes/origin/HEAD 2>/dev/null)" origin/main origin/master main master; do ` +
  `[ -n "$r" ] || continue; if git rev-parse -q --verify "$r^{commit}" >/dev/null 2>&1; then dbase=$(git merge-base HEAD "$r" 2>/dev/null) && { d=$r; break; }; fi; done; `;

/**
 * What the whole branch is compared with, printed as D<tab>ref: the branch the current one
 * was created from, else the repo's main branch (origin's HEAD, else main or master); and
 * the ref compared with and the commit where they part, as M<tab>ref<tab>commit, in $base.
 * With `asked`, a branch of origin (a valid branch name, see branchNameProblem), the ref
 * compared with is origin's copy of it; the script prints GONE and stops when the machine
 * does not have it, and NOBASE when it shares no commit with HEAD (an orphan gh-pages).
 */
function baseScript(asked?: string): string {
  const compared = asked
    ? `a=${quote(asked)}; git show-ref --verify -q "refs/remotes/origin/$a" || { echo GONE; exit 0; }; ` +
      `base=$(git merge-base HEAD "refs/remotes/origin/$a" 2>/dev/null) || { echo NOBASE; exit 0; }; printf 'M\\t%s\\t%s\\n' "origin/$a" "$base"`
    : `base=$dbase; [ -n "$base" ] && printf 'M\\t%s\\t%s\\n' "$d" "$base"; true`;
  return `${BRANCH_BASE_SCRIPT}[ -n "$d" ] && printf 'D\\t%s\\n' "$d"; ${compared}`;
}

/** The branches of origin the machine knows, one O<tab>name line each, without origin's HEAD. */
const ORIGIN_BRANCHES_SCRIPT =
  `git for-each-ref --format='%(refname:lstrip=3)' refs/remotes/origin | while IFS= read -r o; do [ "$o" = HEAD ] || printf 'O\\t%s\\n' "$o"; done`;

/**
 * After baseScript: what the mode «auto» means, printed as X<tab>mode. The whole branch
 * on any branch but the one it would be compared with (a worktree, a feature branch, a
 * detached HEAD); what has no commit yet on that one, or when there is none to compare with.
 */
const MODE_SCRIPT = `mode=head; if [ -n "$dbase" ] && [ "$b" != "\${d#origin/}" ]; then mode=branch; fi; printf 'X\\t%s\\n' "$mode"`;

/** NUL-separated porcelain v1: XY path (and, renamed, the old path next). */
function parseStatus(z: string): GitChange[] {
  const parts = z.split('\0');
  const out: GitChange[] = [];
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i];
    if (entry.length < 4) continue;
    const xy = entry.slice(0, 2);
    const path = entry.slice(3);
    if (xy[0] === 'R' || xy[0] === 'C') {
      out.push({ path, status: 'R', from: parts[++i] });
      continue;
    }
    const s = xy === '??' ? '?' : xy.includes('D') ? 'D' : xy.includes('A') ? 'A' : xy.includes('U') ? 'U' : 'M';
    out.push({ path, status: s });
  }
  return out;
}

/** NUL-separated --name-status: status, path (and, renamed, both paths). */
function parseNameStatus(z: string): GitChange[] {
  const parts = z.split('\0').filter((p) => p !== '');
  const out: GitChange[] = [];
  for (let i = 0; i < parts.length; i++) {
    const s = parts[i];
    if (s[0] === 'R' || s[0] === 'C') {
      const from = parts[++i];
      out.push({ path: parts[++i], status: 'R', from });
    } else out.push({ path: parts[++i], status: (['A', 'D', 'M', 'U'].includes(s[0]) ? s[0] : 'M') as GitChange['status'] });
  }
  return out;
}

/**
 * The changed files of the repo a pane is in: since HEAD (with untracked ones), or since the
 * branch left the one it started from, or `base`, a branch of origin (branch mode only).
 */
export async function gitChanges(host: HostMonitor, cwd: string, asked: GitDiffMode | 'auto', base?: string): Promise<GitChanges> {
  const head =
    `cd ${shPath(cwd)} 2>/dev/null || { echo NODIR; exit 0; }; root=$(git rev-parse --show-toplevel 2>/dev/null) || { echo NOREPO; exit 0; }; cd "$root"; ` +
    `printf 'R\\t%s\\n' "$root"; printf 'B\\t%s\\n' "$(git symbolic-ref --short -q HEAD || git rev-parse --short HEAD)"; ` +
    `${baseScript(asked === 'branch' ? base : undefined)}; ${ORIGIN_BRANCHES_SCRIPT}; ` +
    (asked === 'auto' ? `${MODE_SCRIPT}; ` : `mode=${asked}; `) +
    `printf 'F\\n'; `;
  const files =
    `if [ "$mode" = head ]; then git status --porcelain=v1 -z --untracked-files=all; ` +
    `else [ -n "$base" ] && git diff --no-color --name-status -z "$base"; printf '\\036'; git ls-files --others --exclude-standard -z; fi`;
  const { out } = await runBytes(host, head + files, MAX_DIFF, 20_000);
  const text = out.toString('utf8');
  if (text.startsWith('NODIR')) throw new FileError('Esa carpeta ya no está', 404);
  if (text.startsWith('NOREPO')) throw new FileError('Ese panel no está en un repo de git', 404);
  // A line of its own: a branch name can end in F too. The labels are only looked for
  // before it, where no file name goes; a script stopped by one has no F line.
  const cut = text.indexOf('\nF\n');
  const header = (cut < 0 ? text : text.slice(0, cut)).split('\n');
  if (header.includes('GONE')) throw new FileError(`La rama ${base} ya no está en origin`, 404);
  if (header.includes('NOBASE')) throw new FileError(`La rama ${base} no tiene historia en común con esta`, 409);
  const body = text.slice(cut + 3);
  const res: GitChanges = { root: '', branch: '', mode: asked === 'auto' ? 'head' : asked, branches: [], files: [] };
  for (const line of header) {
    const [k, a, b] = line.split('\t');
    if (k === 'X') res.mode = a === 'branch' ? 'branch' : 'head';
    else if (k === 'R') res.root = a;
    else if (k === 'B') res.branch = a;
    else if (k === 'M') res.base = { ref: a, commit: b };
    else if (k === 'D') res.defaultBase = a;
    else if (k === 'O') res.branches.push(a);
  }
  if (res.mode === 'head') res.files = parseStatus(body);
  else {
    if (!res.base) throw new FileError('No encuentro con qué rama comparar: ni la de la que salió ni la principal (origin/HEAD, main o master)', 404);
    const [tracked, untracked = ''] = body.split('\x1e');
    const seen = new Set<string>();
    res.files = parseNameStatus(tracked);
    for (const f of res.files) seen.add(f.path);
    for (const p of untracked.split('\0')) if (p && !seen.has(p)) res.files.push({ path: p, status: '?' });
  }
  res.files.sort((a, b) => a.path.localeCompare(b.path));
  return res;
}

/**
 * How much the repo a pane is in has changed since HEAD, for the window's ± button:
 * lines added and removed (an untracked text file counts as all added) and
 * files touched. null when the pane is not in a repo.
 */
export async function gitStat(host: HostMonitor, cwd: string): Promise<GitStat | null> {
  // Portable to macOS (no head -z, no xargs -r). Untracked text files count all their lines; binary ones (grep -I), none.
  const script =
    `cd ${shPath(cwd)} 2>/dev/null || exit 0; root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0; cd "$root"; echo REPO; ` +
    `${baseScript()}; ${MODE_SCRIPT}; if [ "$mode" = branch ]; then git diff --numstat "$base" 2>/dev/null; else git diff --numstat HEAD 2>/dev/null; fi; ` +
    `printf 'U\\t%s\\t' "$(git ls-files --others --exclude-standard | wc -l | tr -d ' ')"; ` +
    `git ls-files --others --exclude-standard -z | xargs -0 grep -Ihc '' 2>/dev/null | awk '{ s += $1 } END { print s + 0 }'`;
  const out = await host.exec.shell(script, 15_000);
  const lines = out.split('\n');
  if (lines[0] !== 'REPO') return null;
  const stat: GitStat = { mode: 'head', added: 0, removed: 0, files: 0 };
  for (const l of lines.slice(1)) {
    const [a, d, rest] = l.split('\t');
    if (a === 'X') stat.mode = d === 'branch' ? 'branch' : 'head';
    else if (a === 'M') stat.base = d;
    else if (a === 'U') {
      stat.files += Number(d) || 0;
      stat.added += Number(rest) || 0;
    } else if (rest !== undefined) {
      stat.files++;
      stat.added += Number(a) || 0;
      stat.removed += Number(d) || 0;
    }
  }
  return stat;
}

/** The diff of one file of the repo at `root` (a path inside it): since HEAD or since the branch's base commit. */
export async function gitDiff(host: HostMonitor, root: string, file: string, mode: GitDiffMode, base?: string): Promise<string> {
  if (!file || file.startsWith('/') || file.split('/').includes('..') || /[\0\n]/.test(file)) throw new FileError('Fichero inválido', 400);
  if (mode === 'branch' && !/^[0-9a-f]{7,64}$/.test(base ?? '')) throw new FileError('Falta el commit desde el que comparar la rama', 400);
  const from = mode === 'head' ? 'HEAD' : base!;
  // A file git does not know yet is all new: against /dev/null.
  const script =
    `cd ${shPath(root)} || exit 3; ` +
    `if git ls-files --error-unmatch -- ${quote(file)} >/dev/null 2>&1 || git cat-file -e ${from}:${quote(file)} 2>/dev/null; ` +
    `then git diff --no-color --no-ext-diff ${from} -- ${quote(file)}; ` +
    `else git diff --no-color --no-ext-diff --no-index -- /dev/null ${quote(file)}; fi; true`;
  const { code, out } = await runBytes(host, script, MAX_DIFF, 20_000);
  if (code === 3) throw new FileError('Ese repo ya no está', 404);
  return out.toString('utf8');
}
