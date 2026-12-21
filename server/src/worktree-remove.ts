// The linked git worktrees a window works in, read on its machine when the panel asks to close
// it, and their deletion afterwards (see the change palette-worktrees-activity-graph-zoom,
// D7 and D10). Both are one shell script that prints tagged lines.

import { randomUUID } from 'node:crypto';
import { posix } from 'node:path';
import type { WindowWorktree } from '../../shared/types.js';
import { shPath, shQuote, tmuxFunction, type TmuxExec } from './exec.js';
import { type CommandHook, helpers, hookScript, ONELINE, readHooks } from './worktree-base.js';

/** The machine as these scripts need it: its TmuxExec. */
export type Machine = Pick<TmuxExec, 'shell' | 'tmuxCommand'>;

/** Milliseconds the reading may take. */
const READ_MS = 10_000;

/** Git's variables of one repository, which would point these scripts at another one. */
const CLEAN_GIT = 'unset $(git rev-parse --local-env-vars 2>/dev/null); ';

/**
 * The reason of the lock Claude Code puts on the worktrees it makes, and leaves there. Any other
 * form is a lock like any other one.
 */
const CLAUDE_LOCK = /^claude session .* \(pid \d+ start [^)]*\)$/;

/**
 * For each linked worktree among `folders` (once), a W line: its folder, its repository's main
 * folder, its branch, the files with changes, the untracked ones, the commits origin does not
 * have, whether it is locked and why; then the K and P lines of the WorktreeRemove hooks of that
 * repository (`hookScript`). A folder outside git, or in a main folder, prints nothing. It fails
 * when git cannot give a worktree's state: nothing to lose is not to be shown for it.
 */
export function readWorktreesScript(folders: string[], tmux: string): string {
  return (
    CLEAN_GIT +
    ONELINE +
    `${tmuxFunction('t', tmux)}; tab=$(printf '\\t'); nl='\n'; wts=''; ` +
    `for p in ${folders.map(shPath).join(' ')}; do ` +
    `wt=$(git -C "$p" rev-parse --show-toplevel 2>/dev/null) || continue; ` +
    `gd=$(git -C "$p" rev-parse --absolute-git-dir 2>/dev/null) || continue; ` +
    // Only a linked worktree's git dir points at the repository's common one.
    `[ -f "$gd/commondir" ] || continue; ` +
    `case "$wt" in *"$tab"*|*"$nl"*) continue ;; esac; ` +
    `case "$wts" in *"|$wt|"*) continue ;; esac; wts="$wts|$wt|"; ` +
    `main=$(git -C "$wt" worktree list --porcelain 2>/dev/null | sed -n '1s/^worktree //p'); [ -n "$main" ] || continue; ` +
    `st=$(git -C "$wt" --no-optional-locks status --porcelain --untracked-files=all --ignore-submodules=none) || ` +
    `{ printf 'No se puede leer el estado de %s\\n' "$wt" >&2; exit 1; }; ` +
    `all=$(printf %s "$st" | grep -c .); untracked=$(printf %s "$st" | grep -c '^??'); ` +
    `br=$(git -C "$wt" symbolic-ref -q HEAD); br=\${br#refs/heads/}; ` +
    // Without a branch, a commit a local branch holds is not lost either.
    `held=''; [ -n "$br" ] || held=--branches; ahead=0; ` +
    `if git -C "$wt" rev-parse -q --verify HEAD >/dev/null; then ahead=$(git -C "$wt" rev-list --count HEAD --not --remotes=origin $held) || exit 1; fi; ` +
    `lk=0; why=''; [ -f "$gd/locked" ] && { lk=1; why=$(oneline < "$gd/locked"); }; ` +
    `printf 'W\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\n' "$wt" "$main" "$br" "$((all - untracked))" "$untracked" "$ahead" "$lk" "$why"; ` +
    `top=$main; ` +
    hookScript('WorktreeRemove', true) +
    `done; true`
  );
}

/** A worktree as read on its machine: what the panel is told, and what its deletion needs. */
export interface LinkedWorktree {
  worktree: WindowWorktree;
  /** Its repository's main folder, from where it is deleted. */
  main: string;
  /** The machine's WorktreeRemove command hooks for that repository; none: git deletes it. */
  hooks: CommandHook[];
}

/** What readWorktreesScript printed. */
export function parseWorktrees(out: string): LinkedWorktree[] {
  const blocks: { cols: string[]; hooks: string[] }[] = [];
  for (const line of out.split('\n')) {
    if (line.startsWith('W\t')) blocks.push({ cols: line.split('\t').slice(1), hooks: [] });
    else blocks.at(-1)?.hooks.push(line);
  }
  return blocks.map((b) => {
    const [path = '', main = '', branch = '', dirty, untracked, ahead, locked, ...why] = b.cols;
    const { hooks, declared, unreadable } = readHooks(b.hooks.join('\n'), 'WorktreeRemove');
    const worktree: WindowWorktree = {
      path,
      name: posix.basename(path),
      ...(branch ? { branch } : {}),
      dirty: Number(dirty),
      untracked: Number(untracked),
      ahead: Number(ahead),
      hook: hooks.length > 0,
    };
    if (locked === '1' && !CLAUDE_LOCK.test(why.join(' ').trim())) worktree.blocked = { why: 'locked' };
    // A hook the hub cannot run, or cannot read, may be what saves the work: git does not stand in for it.
    else if (!hooks.length && (declared || unreadable)) worktree.blocked = { why: 'hook' };
    return { worktree, main, hooks };
  });
}

/** The linked worktrees the folders of a window's panes work in. */
export async function readWorktrees(exec: Machine, folders: string[]): Promise<LinkedWorktree[]> {
  if (!folders.length) return [];
  return parseWorktrees(await exec.shell(readWorktreesScript(folders, exec.tmuxCommand), READ_MS));
}

/** Seconds the lock of a Claude Code session is waited on: its process is closing with the window. */
const LOCK_WAIT_SECONDS = 10;
/** Seconds a hook past its limit gets to end before it is killed outright. */
const HOOK_KILL_SECONDS = 1;
/** Seconds a deletion may take, over what its hooks may. */
const REMOVE_SECONDS = 60;
/** The most a child process may be given: Node's longest timer. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/** Characters of an error that are told. */
const REASON_CHARS = 300;

/** A worktree to delete, from how it was read (`LinkedWorktree`) just before its window closed. */
export interface RemovalTarget {
  /** The worktree's folder. */
  path: string;
  /** Its repository's main folder. */
  main: string;
  /** The dialog warned of changes: delete them too. */
  force: boolean;
  /** The machine's WorktreeRemove hooks; none: git deletes it. */
  hooks: CommandHook[];
  /** The agent session of the window's pane, which the hooks get as `session_id`. */
  session?: string;
}

/** `branchKept`: whether git's deletion left the branch; missing without one, or when a hook deleted it. */
export type RemovalResult = { removed: true; branchKept?: boolean } | { removed: false; reason: string };

/**
 * `hooked <seconds> <command…>`: `bounded` for a hook. The command keeps its input (`$tmp.in`), its
 * errors go to `$tmp`, and `$tmp.to` tells a timeout from an exit code. Past the limit, it and its
 * direct children are stopped, and killed when they ignore that.
 */
const HOOKED =
  `hooked() { s=$1; shift; rm -f "$tmp.to"; "$@" >/dev/null 2>"$tmp" <"$tmp.in" & p=$!; ` +
  // The watchdog takes its own `sleep` with it when the command ends first.
  `( trap 'kill "$z" 2>/dev/null; exit' TERM; sleep "$s" & z=$!; wait "$z"; : > "$tmp.to"; ` +
  `c=$(pgrep -P "$p" 2>/dev/null); kill $p $c 2>/dev/null; sleep ${HOOK_KILL_SECONDS}; kill -9 $p $c 2>/dev/null ) >/dev/null 2>&1 </dev/null & k=$!; ` +
  `wait "$p"; r=$?; if [ -f "$tmp.to" ]; then wait "$k"; else kill "$k" 2>/dev/null; fi; return $r; }; `;

/**
 * Every hook, in order, from the main folder, as Claude Code runs them: `sh -c`, with
 * CLAUDE_PROJECT_DIR (and CLAUDE_PLUGIN_ROOT for a plugin's) and the JSON on its input. A hook runs
 * programs of the owner that the hub's SSH session does not find, so their PATH comes first: that of
 * the tmux server, which the owner's windows start with. What counts is whether the folder is gone;
 * if not, the first hook that failed says why. Needs `helpers`, `w`, `main` and `$tmp.in`.
 */
function runHooks(hooks: CommandHook[]): string {
  const run = hooks.map((h) => {
    const root = h.root ? ` CLAUDE_PLUGIN_ROOT=${shQuote(h.root)}` : '';
    return (
      `hooked ${h.timeout} env PATH="$hp" CLAUDE_PROJECT_DIR="$main"${root} sh -c ${shQuote(h.command)}; r=$?; ` +
      `if [ -z "$failed" ]; then if [ -f "$tmp.to" ]; then failed=timeout; s=${h.timeout}; elif [ "$r" -ne 0 ]; then failed=$r; fi; ` +
      // More bytes than the characters told, so none of them is cut.
      `[ -z "$failed" ] || why=$(oneline < "$tmp" | head -c ${REASON_CHARS * 4}); fi; `
    );
  });
  return (
    `hp=$PATH; tp=$(t show-environment -g PATH); case "$tp" in PATH=?*) hp="\${tp#PATH=}:$PATH" ;; esac; ` +
    `failed=''; s=''; why=''; ` +
    run.join('') +
    `[ -e "$w" ] || { printf 'O\t\n'; exit 0; }; ` +
    `printf 'H\t%s\t%s\t%s\n' "$failed" "$s" "$why"`
  );
}

/** git's deletion of `$w` from the main folder, and of its branch `$br` when origin has every commit. */
const GIT_REMOVE =
  `set --; [ -z "$force" ] || set -- --force; ` +
  `git worktree remove "$@" "$w" 2>"$tmp" || fail git "$(oneline < "$tmp")"; ` +
  `kept=''; if [ -n "$br" ] && git show-ref --verify --quiet "refs/heads/$br"; then kept=1; ` +
  // Without origin every commit is missing from it, so the branch stays.
  `if git remote get-url origin >/dev/null 2>&1 && [ "$(git rev-list --count "refs/heads/$br" --not --remotes=origin)" = 0 ]; then ` +
  `git branch -D -- "$br" >/dev/null 2>&1 && kept=0; fi; fi; ` +
  `printf 'O\\t%s\\n' "$kept"`;

/**
 * The deletion (D10), in order: the changes, without `force`; the lock, waiting for the Claude Code
 * session that holds it to end, then the changes again, since it may have written while closing;
 * then the machine's hooks or, without any, `git worktree remove` and, when origin has every commit
 * of the branch, `git branch -D`. It prints one line: O and whether git's deletion kept the branch
 * (1, 0, or empty), E and why, or H for hooks that left the folder: the exit code or `timeout` of the
 * first one that failed (empty if none did), its limit and the start of its errors.
 * With hooks, their JSON input is the script's (`hookInput`).
 */
export function removeWorktreeScript(target: RemovalTarget, tmux: string, lockWaitSeconds = LOCK_WAIT_SECONDS): string {
  const hooked = target.hooks.length > 0;
  return (
    CLEAN_GIT +
    ONELINE +
    `w=${shQuote(target.path)}; main=${shQuote(target.main)}; force=${target.force ? 1 : "''"}; ` +
    `fail() { printf 'E\\t%s\\t%s\\n' "$1" "$2"; exit 0; }; ` +
    `cd "$main" 2>/dev/null && common=$(git rev-parse --git-common-dir 2>/dev/null) && common=$(cd "$common" && pwd -P) || fail main ''; ` +
    // A hook may fetch: it gets what the hub's fetches get, the SSH agent with keys included.
    (hooked ? helpers(tmux) + HOOKED : `tmp=$(mktemp) || exit 1; `) +
    `trap 'rm -f "$tmp" "$tmp".*' EXIT; ` +
    (hooked ? `cat > "$tmp.in"; ` : '') +
    // What is at that path now: the worktree it was, nothing, or something that is not to be touched.
    `gd=''; if [ -e "$w" ]; then ` +
    `top=$(git -C "$w" rev-parse --show-toplevel 2>/dev/null); gd=$(git -C "$w" rev-parse --absolute-git-dir 2>/dev/null); ` +
    `[ "$top" = "$w" ] && [ -f "$gd/commondir" ] && [ "$(cd "$gd" && cd "$(cat commondir)" && pwd -P)" = "$common" ] || fail other ''; ` +
    `br=$(git -C "$w" symbolic-ref -q HEAD); ` +
    `else ` +
    // Its folder deleted meanwhile (Claude Code removes its own clean worktrees): git may still know it.
    `git worktree list --porcelain | grep -qxF "worktree $w" || { printf 'O\\t\\n'; exit 0; }; ` +
    `br=$(git worktree list --porcelain | W="worktree $w" awk '$0 == ENVIRON["W"] { on = 1; next } /^$/ { on = 0 } on && /^branch / { print substr($0, 8) }'); ` +
    `for d in "$common"/worktrees/*; do [ "$(cat "$d/gitdir" 2>/dev/null)" = "$w/.git" ] && gd=$d; done; ` +
    `fi; br=\${br#refs/heads/}; ` +
    `clean() { [ -n "$force" ] || [ ! -e "$w" ] && return 0; ` +
    `st=$(git -C "$w" --no-optional-locks status --porcelain --untracked-files=all --ignore-submodules=none 2>"$tmp") || fail git "$(oneline < "$tmp")"; ` +
    `[ -z "$st" ] && return 0; all=$(printf %s "$st" | grep -c .); untracked=$(printf %s "$st" | grep -c '^??'); ` +
    `printf 'E\\tchanges\\t%s\\t%s\\n' "$((all - untracked))" "$untracked"; exit 0; }; ` +
    `clean; ` +
    `if [ -n "$gd" ] && [ -f "$gd/locked" ]; then ` +
    `why=$(oneline < "$gd/locked"); ` +
    `pid=$(printf %s "$why" | sed -n 's/^claude session .* (pid \\([0-9][0-9]*\\) start [^)]*) *$/\\1/p'); ` +
    `start=$(printf %s "$why" | sed -n 's/^claude session .* (pid [0-9][0-9]* start \\([^)]*\\)) *$/\\1/p'); ` +
    `[ -n "$pid" ] || fail locked ''; ` +
    // Alive while the pid answers and, where /proc says when it started, it is the same process.
    `alive() { kill -0 "$pid" 2>/dev/null || return 1; [ -d /proc/self ] || return 0; ` +
    `[ "$(sed 's/.*) //' "/proc/$pid/stat" 2>/dev/null | cut -d' ' -f20)" = "$start" ]; }; ` +
    `n=${Math.ceil(lockWaitSeconds * 10)}; waited=''; ` +
    `while alive; do [ "$n" -gt 0 ] || fail alive ''; n=$((n - 1)); waited=1; sleep 0.1; done; ` +
    `[ -z "$waited" ] || clean; ` +
    `git worktree unlock "$w" 2>"$tmp" || fail git "$(oneline < "$tmp")"; ` +
    `fi; ` +
    (hooked ? runHooks(target.hooks) : GIT_REMOVE)
  );
}

/** What a hook gets on its input, as Claude Code gives it. */
const hookInput = (target: RemovalTarget) =>
  JSON.stringify({ session_id: target.session ?? randomUUID(), cwd: target.main, hook_event_name: 'WorktreeRemove', worktree_path: target.path });

const cut = (text: string) => [...text.trim()].slice(0, REASON_CHARS).join('');

/** Why the hooks left the folder. */
function hookReason([code = '', seconds = '', ...error]: string[]): string {
  if (!code) return 'El hook no ha borrado la carpeta';
  const what = code === 'timeout' ? `El hook no ha acabado: tiempo agotado (${seconds} s)` : `El hook ha acabado con código ${code}`;
  const why = cut(error.join(' '));
  return why ? `${what}: ${why}` : what;
}

/** What removeWorktreeScript printed, the reason of a failure in Spanish for «Actividad». */
export function parseRemoval(out: string): RemovalResult {
  const [tag, kind = '', ...rest] = out.split('\n').find((l) => /^[OEH]\t/.test(l))?.split('\t') ?? [];
  if (tag === 'O') return kind ? { removed: true, branchKept: kind === '1' } : { removed: true };
  const failed = (reason: string): RemovalResult => ({ removed: false, reason });
  if (tag === 'H') return failed(hookReason([kind, ...rest]));
  switch (tag === 'E' ? kind : '') {
    case 'changes':
      return failed(`Tiene cambios sin guardar (${rest[0]} con cambios, ${rest[1]} sin seguimiento)`);
    case 'alive':
      return failed('Lo usa otra sesión de Claude Code');
    case 'locked':
      return failed('El worktree está bloqueado');
    case 'other':
      return failed('La carpeta no es un worktree de ese repositorio');
    case 'main':
      return failed('No se encuentra la carpeta principal del repositorio');
    case 'git':
      return failed(cut(rest.join(' ')) || 'git ha fallado');
  }
  return failed('El borrado no ha respondido');
}

/**
 * Deletes a worktree. It never rejects: a machine that fails or does not answer is a failure with
 * its reason. `lockWaitSeconds`: how long a Claude Code session's lock is waited on.
 */
export async function removeWorktree(exec: Machine, target: RemovalTarget, options: { lockWaitSeconds?: number } = {}): Promise<RemovalResult> {
  const timeoutMs = Math.min(MAX_TIMER_MS, (target.hooks.reduce((sum, h) => sum + h.timeout, 0) + REMOVE_SECONDS) * 1000);
  try {
    const script = removeWorktreeScript(target, exec.tmuxCommand, options.lockWaitSeconds);
    const input = target.hooks.length ? Buffer.from(`${hookInput(target)}\n`) : undefined;
    return parseRemoval(await exec.shell(script, timeoutMs, input));
  } catch (err) {
    const { code, message } = err as Error & { code?: unknown };
    return { removed: false, reason: code === 'timeout' ? 'Tiempo agotado' : cut(message) };
  }
}
