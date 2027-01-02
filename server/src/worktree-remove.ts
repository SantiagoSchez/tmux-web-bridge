// The linked git worktrees a window works in, read on its machine when the panel asks to close
// it, and their deletion afterwards (see the change palette-worktrees-activity-graph-zoom,
// D7, D9, D10 and D11). Reading and deleting are each one shell script that prints tagged lines.

import { createHash, randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { ACTIVITY_HREF } from '../../shared/panel-links.js';
import type { ActionOp, ActivityWorktree, SessionInfo, WindowInfo, WindowWorktree, WorktreeRemoval } from '../../shared/types.js';
import { windowNoun } from '../../shared/vocabulary.js';
import type { ActivityLog } from './activity.js';
import { shPath, shQuote, tmuxFunction, type TmuxExec } from './exec.js';
import type { HostMonitor } from './host.js';
import type { PushService } from './push.js';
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
 * have, whether it is locked, its age and why it is locked; then the K and P lines of the
 * WorktreeRemove hooks of that repository (`hookScript`). A folder outside git, or in a main
 * folder, prints nothing. It fails when git cannot give a worktree's state: nothing to lose is
 * not to be shown for it.
 *
 * The age is the seconds from when git made the worktree (the date of its `commondir` file) to
 * the start of the reading, by the machine's own clock, so that what git then takes does not
 * count; empty when it cannot tell.
 *
 * With a worktree found, an R line per folder of `others` that can be entered: its position and
 * its real path, since git gives real paths and a pane may have got there through a symlink.
 */
export function readWorktreesScript(folders: string[], tmux: string, others: string[] = []): string {
  // In the same reading: a builtin per folder, with no other command on the machine.
  const resolve = others.length
    ? `if [ -n "$wts" ]; then i=0; for p in ${others.map(shPath).join(' ')}; do ` +
      `r=$(cd "$p" 2>/dev/null && pwd -P) && printf 'R\\t%s\\t%s\\n' "$i" "$(printf %s "$r" | oneline)"; i=$((i + 1)); done; fi; `
    : '';
  return (
    CLEAN_GIT +
    ONELINE +
    `${tmuxFunction('t', tmux)}; tab=$(printf '\\t'); nl='\n'; wts=''; now=$(date +%s); ` +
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
    // GNU's stat, else BSD's (macOS).
    `made=$(stat -c %Y "$gd/commondir" 2>/dev/null || stat -f %m "$gd/commondir" 2>/dev/null); age=''; ` +
    `case "$made" in ''|*[!0-9]*) ;; *) age=$((now - made)) ;; esac; ` +
    `printf 'W\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\t%s\\n' "$wt" "$main" "$br" "$((all - untracked))" "$untracked" "$ahead" "$lk" "$age" "$why"; ` +
    `top=$main; ` +
    hookScript('WorktreeRemove', true) +
    `done; ` +
    resolve +
    `true`
  );
}

/** A worktree as read on its machine: what the panel is told, and what its deletion needs. */
export interface LinkedWorktree {
  worktree: WindowWorktree;
  /** Its repository's main folder, from where it is deleted. */
  main: string;
  /** The machine's WorktreeRemove command hooks for that repository; none: git deletes it. */
  hooks: CommandHook[];
  /** Seconds since git made it, by the machine's own clock; missing when it cannot tell. */
  age?: number;
}

/** A folder a pane of another window of the machine is in, and that window as «space › window». */
export interface OtherFolder {
  folder: string;
  window: string;
}

/** Whether `folder` is `worktree` or is inside it: `login-2` is not inside `login`. */
const inside = (folder: string | undefined, worktree: string) => folder === worktree || !!folder?.startsWith(`${worktree}/`);

/** What readWorktreesScript printed, with the `others` whose real paths it was given. */
export function parseWorktrees(out: string, others: OtherFolder[] = []): LinkedWorktree[] {
  const blocks: { cols: string[]; hooks: string[] }[] = [];
  const real = new Map<number, string>();
  for (const line of out.split('\n')) {
    if (line.startsWith('W\t')) blocks.push({ cols: line.split('\t').slice(1), hooks: [] });
    else if (line.startsWith('R\t')) real.set(Number(line.split('\t')[1]), line.split('\t')[2]!);
    else blocks.at(-1)?.hooks.push(line);
  }
  return blocks.map((b) => {
    const [path = '', main = '', branch = '', dirty, untracked, ahead, locked, age = '', ...why] = b.cols;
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
    const user = others.find((other, i) => inside(other.folder, path) || inside(real.get(i), path));
    if (user) worktree.blocked = { why: 'used', by: user.window };
    else if (locked === '1' && !CLAUDE_LOCK.test(why.join(' ').trim())) worktree.blocked = { why: 'locked' };
    // A hook the hub cannot run, or cannot read, may be what saves the work: git does not stand in for it.
    else if (!hooks.length && (declared || unreadable)) worktree.blocked = { why: 'hook' };
    // A negative one is a clock set back since: it says nothing.
    return { worktree, main, hooks, ...(/^\d+$/.test(age) ? { age: Number(age) } : {}) };
  });
}

/**
 * The linked worktrees the folders of a window's panes work in; one that a folder of `others` is
 * in, or is inside of, is blocked as used.
 */
export async function readWorktrees(exec: Machine, folders: string[], others: OtherFolder[] = []): Promise<LinkedWorktree[]> {
  if (!folders.length) return [];
  const script = readWorktreesScript(folders, exec.tmuxCommand, others.map((o) => o.folder));
  return parseWorktrees(await exec.shell(script, READ_MS), others);
}

/** Where the panes of a window are, as folders another close must not delete. */
const foldersOf = (space: SessionInfo, window: WindowInfo): OtherFolder[] =>
  window.panes.filter((p) => p.path).map((p) => ({ folder: p.path, window: `${space.name} › ${window.name}` }));

/** A window of the snapshot and, apart, where the panes of the machine's other windows are. */
function splitWindows(sessions: SessionInfo[], id: string): { window?: WindowInfo; others: OtherFolder[] } {
  let found: WindowInfo | undefined;
  const others: OtherFolder[] = [];
  for (const session of sessions) {
    for (const window of session.windows) {
      // A window linked into several spaces is one window.
      if (window.id === id) found = window;
      else others.push(...foldersOf(session, window));
    }
  }
  return { window: found, others };
}

/** The linked worktrees of an open window, with those another window uses blocked. */
export function readWindow(host: Pick<HostMonitor, 'exec' | 'snapshot'>, id: string): Promise<LinkedWorktree[]> {
  const { window, others } = splitWindows(host.snapshot.sessions, id);
  return readWorktrees(host.exec, window?.panes.map((p) => p.path).filter(Boolean) ?? [], others);
}

/** What the panel offers to delete along with a window (`windowWorktrees`). */
export async function windowWorktrees(host: Pick<HostMonitor, 'exec' | 'snapshot'>, window: string): Promise<WindowWorktree[]> {
  return (await readWindow(host, window)).map((w) => w.worktree);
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

/**
 * A worktree to delete, from how it was read (`LinkedWorktree`) just before its window closed,
 * with the numbers of what the dialog showed: the most of each that may be lost.
 */
export interface RemovalTarget extends WorktreeRemoval {
  /** Its repository's main folder. */
  main: string;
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
 * direct children are stopped, and killed when they ignore that. The limit is `lim`: the shell has
 * no locals, and runHooks keeps in `s` that of the hook that failed.
 */
const HOOKED =
  `hooked() { lim=$1; shift; rm -f "$tmp.to"; "$@" >/dev/null 2>"$tmp" <"$tmp.in" & p=$!; ` +
  // The watchdog takes its own `sleep` with it when the command ends first.
  `( trap 'kill "$z" 2>/dev/null; exit' TERM; sleep "$lim" & z=$!; wait "$z"; : > "$tmp.to"; ` +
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

/**
 * git's deletion of `$w` from the main folder, and of its branch `$br` when origin has every commit.
 * Forced only when `clean` found changes (`$changed`): without them, git's own refusal stays.
 */
const GIT_REMOVE =
  `set --; [ -z "$changed" ] || set -- --force; ` +
  `git worktree remove "$@" "$w" 2>"$tmp" || fail git "$(oneline < "$tmp")"; ` +
  `kept=''; if [ -n "$br" ] && git show-ref --verify --quiet "refs/heads/$br"; then kept=1; ` +
  // Without origin every commit is missing from it, so the branch stays.
  `if git remote get-url origin >/dev/null 2>&1 && [ "$(git rev-list --count "refs/heads/$br" --not --remotes=origin)" = 0 ]; then ` +
  `git branch -D -- "$br" >/dev/null 2>&1 && kept=0; fi; fi; ` +
  `printf 'O\\t%s\\n' "$kept"`;

/**
 * `loose`: ends the script when `$w` has no branch and its HEAD holds more commits no branch and no
 * ref of origin does than `$max_commits`. With the folder gone, git still knows that HEAD, and
 * forgetting the worktree would forget them.
 */
const LOOSE =
  `loose() { ` +
  `if [ -e "$w" ]; then git -C "$w" symbolic-ref -q HEAD >/dev/null && return 0; h=$(git -C "$w" rev-parse -q --verify HEAD) || fail git ''; ` +
  `else h=$(git worktree list --porcelain | W="worktree $w" awk '$0 == ENVIRON["W"] { on = 1; next } /^$/ { on = 0 } on && /^HEAD / { h = $2 } on && $0 == "detached" { d = 1 } END { if (d) print h }'); ` +
  `[ -n "$h" ] || return 0; fi; ` +
  `n=$(git rev-list --count "$h" --not --remotes=origin --branches 2>"$tmp") || fail git "$(oneline < "$tmp")"; ` +
  `[ "$n" -le "$max_commits" ] || { printf 'E\\tcommits\\t%s\\n' "$n"; exit 0; }; }; `;

/**
 * `clean`: ends the script when `$w` has more files with changes than `$max_dirty`, or more untracked
 * ones than `$max_untracked`; else `changed` says whether it has any.
 */
const CLEAN =
  `clean() { changed=''; [ -e "$w" ] || return 0; ` +
  `st=$(git -C "$w" --no-optional-locks status --porcelain --untracked-files=all --ignore-submodules=none 2>"$tmp") || fail git "$(oneline < "$tmp")"; ` +
  `[ -z "$st" ] && return 0; all=$(printf %s "$st" | grep -c .); new=$(printf %s "$st" | grep -c '^??'); ` +
  `[ "$((all - new))" -le "$max_dirty" ] && [ "$new" -le "$max_untracked" ] || { printf 'E\\tchanges\\t%s\\t%s\\n' "$((all - new))" "$new"; exit 0; }; ` +
  `changed=1; }; `;

/**
 * The deletion (D10), in order: the changes and the commits no branch holds, neither of them more
 * than the target's numbers; the lock, waiting for the Claude Code session that holds it to end,
 * then both again, since it may have written while closing;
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
    `w=${shQuote(target.path)}; main=${shQuote(target.main)}; ` +
    `max_dirty=${target.dirty}; max_untracked=${target.untracked}; max_commits=${target.commits}; ` +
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
    CLEAN +
    LOOSE +
    `clean; loose; ` +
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
    `[ -z "$waited" ] || { clean; loose; }; ` +
    `git worktree unlock "$w" 2>"$tmp" || fail git "$(oneline < "$tmp")"; ` +
    `fi; ` +
    (hooked ? runHooks(target.hooks) : GIT_REMOVE)
  );
}

/** What a hook gets on its input, as Claude Code gives it. */
const hookInput = (target: RemovalTarget) =>
  JSON.stringify({ session_id: target.session ?? randomUUID(), cwd: target.main, hook_event_name: 'WorktreeRemove', worktree_path: target.path });

const cut = (text: string) => [...text.trim()].slice(0, REASON_CHARS).join('');

/** Why a script did not run to its end; past its limit, Node's message is the whole command. */
export function scriptFailure(err: unknown): string {
  const { code, message } = err as Error & { code?: unknown };
  return code === 'timeout' ? 'Tiempo agotado' : cut(message);
}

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
      return failed(`Tiene más cambios de los que mostró el diálogo (${rest[0]} con cambios, ${rest[1]} sin seguimiento)`);
    case 'commits':
      return failed(`Tiene más commits sin rama de los que mostró el diálogo (${rest[0]})`);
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
    return { removed: false, reason: scriptFailure(err) };
  }
}

/** What a restart of the hub leaves of a deletion it cut. */
const CUT_BY_RESTART = 'El hub se reinició mientras borraba el worktree';
/** The worktrees of one close that are looked at: far above the panes a window holds. */
const MAX_ASKED = 32;
const MAX_PATH = 4096;

/** A deletion that ended, or one that was not to be: for «Actividad» and its notification. */
export interface RemovalDone {
  host: string;
  hostName: string;
  space: string;
  windowName: string;
  worktree: ActivityWorktree;
  /** Why it was not deleted. */
  reason?: string;
}

/** A deletion to run, with the note that stands for it until it ends. */
interface Job {
  note: Note;
  target: RemovalTarget;
  /** The window that was closed: its id, and the tmux server that gave it. */
  closed: { window: string; server?: number };
}

/** A deletion under way, as kept in dataDir/worktree-removals.json in case the hub stops. */
type Note = Omit<RemovalDone, 'worktree' | 'reason'> & Pick<ActivityWorktree, 'path' | 'name' | 'branch'>;

const isNote = (note: unknown): note is Note =>
  ['host', 'hostName', 'space', 'windowName', 'path', 'name'].every((key) => typeof (note as Record<string, unknown> | null)?.[key] === 'string');

type Closing = Extract<ActionOp, { op: 'killWindow' | 'killSession' }>;
type ClosingHost = Pick<HostMonitor, 'id' | 'name' | 'exec' | 'snapshot' | 'refresh'>;

/** A number of the client's: anything but a whole number from zero lets nothing be lost. */
const count = (n: unknown): number => (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0);

/**
 * The worktrees a client asks to delete. Its paths are only compared with those read, and what it
 * says the dialog showed is taken as numbers and nothing else (`count`): of two entries for a path,
 * the smaller of each number counts.
 */
function askedRemovals(worktrees: unknown): WorktreeRemoval[] {
  if (!Array.isArray(worktrees)) return [];
  const asked = new Map<string, WorktreeRemoval>();
  for (const entry of worktrees as (Partial<Record<keyof WorktreeRemoval, unknown>> | null)[]) {
    const path = entry?.path;
    if (typeof path !== 'string' || !path.startsWith('/') || path.length > MAX_PATH) continue;
    const before = asked.get(path);
    if (!before && asked.size === MAX_ASKED) continue;
    const least = (key: 'dirty' | 'untracked' | 'commits') => Math.min(count(entry![key]), before?.[key] ?? Infinity);
    asked.set(path, { path, dirty: least('dirty'), untracked: least('untracked'), commits: least('commits') });
  }
  return [...asked.values()];
}

/** The window a close takes, its space, and where the panes of the windows that stay are. */
function closingWindow(sessions: SessionInfo[], op: Closing) {
  const space = sessions.find((s) => (op.op === 'killSession' ? s.id === op.session : s.windows.some((w) => w.id === op.window)));
  // A space takes its worktrees with it only when it is one window.
  const several = op.op === 'killSession' && !!space && space.windows.length > 1;
  const id = op.op === 'killWindow' ? op.window : several ? undefined : space?.windows[0]?.id;
  const { window, others } = splitWindows(sessions, id ?? '');
  // `kill-session` leaves open a window another space shows too.
  if (op.op === 'killSession' && window) {
    for (const other of sessions) if (other !== space && other.windows.some((w) => w.id === window.id)) others.push(...foldersOf(other, window));
  }
  return { space, window, others, several };
}

/** Why a worktree that was read is not to be deleted. */
function whyBlocked(blocked: NonNullable<WindowWorktree['blocked']>): string {
  if (blocked.why === 'used') return `Lo usa «${blocked.by}»`;
  if (blocked.why === 'locked') return 'El worktree está bloqueado';
  return 'El hook WorktreeRemove de la máquina no se puede leer o ejecutar desde aquí';
}

/** Why nothing is deleted when the machine could not say what a worktree holds. */
const unreadableReason = (err: unknown) => `No se ha podido leer el worktree: ${scriptFailure(err)}`;

/**
 * A deletion that waited its turn, as the machine is now: its target, with the hooks declared now,
 * or why it is not to run. The wait lasts what the hooks ahead take, long enough for a window to be
 * opened in the worktree. One that is not read any more is left to the script, which settles it.
 */
async function readAtTurn(host: ClosingHost, { target, closed }: Job): Promise<RemovalTarget | string> {
  await host.refresh().catch(() => {});
  const { sessions, serverPid } = host.snapshot;
  // A refresh that failed leaves the closed window in the snapshot. Another tmux server gives its
  // ids again, to windows that do count.
  const { others } = splitWindows(sessions, serverPid === closed.server ? closed.window : '');
  let read: LinkedWorktree | undefined;
  try {
    read = (await readWorktrees(host.exec, [target.path], others)).find((w) => w.worktree.path === target.path);
  } catch (err) {
    return unreadableReason(err);
  }
  if (!read) return target;
  return read.worktree.blocked ? whyBlocked(read.worktree.blocked) : { ...target, hooks: read.hooks };
}

/**
 * Closing windows along with their worktrees (D9): the worktrees are read again, the window is
 * closed, and the deletions run after the close has answered, one after another in each repository,
 * whichever close asked for them. One that had to wait reads its worktree again (`readAtTurn`).
 *
 * Events: 'done' (RemovalDone), once for each worktree asked for.
 */
export class WorktreeRemovals extends EventEmitter {
  private readonly file: string;
  private notes: Note[];
  private stopped = false;
  /** The last deletion under way or waiting in each repository, by its machine and main folder. */
  private readonly queues = new Map<string, Promise<void>>();

  constructor(dataDir: string) {
    super();
    this.file = join(dataDir, 'worktree-removals.json');
    this.notes = this.load();
  }

  /**
   * Reports, once, the deletions the last run of the hub left under way. None is run again: a hook
   * run twice may harm what it saved. To be called before any close, with its listeners in place.
   */
  start(): void {
    for (const note of this.notes) this.report(note, { removed: false, reason: CUT_BY_RESTART });
    this.notes = [];
    this.save();
  }

  /** The hub is stopping: what ends from now on is left noted for the next run, and nothing starts. */
  stop(): void {
    this.stopped = true;
  }

  /**
   * Closes a window, or a space, with `run`, and deletes the worktrees of `op` that are its own to
   * delete. It answers what `run` does and rejects as it does, with nothing deleted then.
   * `run` gets the worktrees as read just before it, or why they could not be, so a close nobody
   * confirmed can still be called off.
   */
  async close(host: ClosingHost, op: Closing, run: (read: LinkedWorktree[], failure?: string) => Promise<unknown>): Promise<unknown> {
    const asked = askedRemovals(op.worktrees);
    if (!asked.length) return run([]);
    // Which windows use a worktree is read from the snapshot: as it is now.
    await host.refresh().catch(() => {});
    const server = host.snapshot.serverPid;
    const closing = closingWindow(host.snapshot.sessions, op);
    const panes = closing.window?.panes ?? [];
    let found: LinkedWorktree[] = [];
    let failure: string | undefined;
    let unreadable: string | undefined;
    try {
      found = await readWorktrees(host.exec, panes.map((p) => p.path).filter(Boolean), closing.others);
    } catch (err) {
      // The window closes all the same.
      failure = scriptFailure(err);
      unreadable = unreadableReason(err);
    }
    const result = await run(found, failure);

    const space = closing.space?.name ?? '';
    const jobs: Job[] = [];
    const refused: { note: Note; reason: string }[] = [];
    for (const removal of asked) {
      const { path } = removal;
      const read = found.find((w) => w.worktree.path === path);
      const branch = read?.worktree.branch;
      const note: Note = { host: host.id, hostName: host.name, space, windowName: closing.window?.name ?? space, path, name: posix.basename(path), ...(branch ? { branch } : {}) };
      if (closing.several) refused.push({ note, reason: 'El espacio tiene varios agentes o terminales' });
      else if (unreadable) refused.push({ note, reason: unreadable });
      else if (!read) refused.push({ note, reason: `Ese ${closing.window ? windowNoun(panes) : 'agente o terminal'} no trabaja en ese worktree` });
      // Never to removeWorktree: blocked by its hook it comes with none, and git would delete it.
      else if (read.worktree.blocked) refused.push({ note, reason: whyBlocked(read.worktree.blocked) });
      else {
        const session = panes.find((p) => p.agentSession && inside(p.path, path))?.agentSession;
        const closed = { window: closing.window?.id ?? '', server };
        jobs.push({ note, closed, target: { ...removal, main: read.main, hooks: read.hooks, ...(session ? { session } : {}) } });
      }
    }
    // Noted before the answer: from here a stop of the hub is reported.
    this.notes.push(...jobs.map((job) => job.note));
    this.save();
    for (const { note, reason } of refused) this.report(note, { removed: false, reason });
    for (const job of jobs) this.enqueue(host, job);
    return result;
  }

  /**
   * Runs a deletion after those its repository already has: its worktrees share git's locks, and a
   * hook may not stand two runs at once.
   */
  private enqueue(host: ClosingHost, job: Job): void {
    const key = JSON.stringify([job.note.host, job.target.main]);
    const ahead = this.queues.get(key);
    const last = (ahead ?? Promise.resolve())
      .then(() => this.delete(host, job, !!ahead))
      .finally(() => {
        if (this.queues.get(key) === last) this.queues.delete(key);
      });
    this.queues.set(key, last);
  }

  /** Runs a deletion, or finds why not to, and takes its note off when it ends. */
  private async delete(host: ClosingHost, job: Job, waited: boolean): Promise<void> {
    if (this.stopped) return;
    const now = waited ? await readAtTurn(host, job) : job.target;
    // The hub may have stopped during that reading: nothing starts then.
    if (this.stopped) return;
    const { note } = job;
    const result: RemovalResult = typeof now === 'string' ? { removed: false, reason: now } : await removeWorktree(host.exec, now);
    // Stopping the hub ends the script too: its result says nothing, and the note tells the next run.
    if (this.stopped) return;
    this.report(note, result);
    this.notes = this.notes.filter((n) => n !== note);
    this.save();
  }

  private report({ path, name, branch, host, hostName, space, windowName }: Note, result: RemovalResult): void {
    const worktree: ActivityWorktree = {
      path,
      name,
      ...(branch ? { branch } : {}),
      removed: result.removed,
      ...(result.removed && result.branchKept !== undefined ? { branchKept: result.branchKept } : {}),
    };
    const done: RemovalDone = { host, hostName, space, windowName, worktree, ...(result.removed ? {} : { reason: result.reason }) };
    try {
      this.emit('done', done);
    } catch (err) {
      console.warn(`[worktrees] no se pudo avisar del borrado de ${path}: ${(err as Error).message}`);
    }
  }

  private load(): Note[] {
    if (!existsSync(this.file)) return [];
    try {
      const data: unknown = JSON.parse(readFileSync(this.file, 'utf8'));
      if (Array.isArray(data)) return data.filter(isNote);
    } catch {
      // Told below.
    }
    console.warn('[worktrees] worktree-removals.json ilegible: sin borrados pendientes');
    return [];
  }

  private save(): void {
    try {
      const tmp = `${this.file}.tmp`;
      writeFileSync(tmp, JSON.stringify(this.notes), { mode: 0o600 });
      renameSync(tmp, this.file);
    } catch (err) {
      console.warn(`[worktrees] no se pudo guardar worktree-removals.json: ${(err as Error).message}`);
    }
  }
}

/** A deletion into «Actividad» and, only when it failed, a push: a success is what was asked for. */
export function reportRemoval(deps: { activity: Pick<ActivityLog, 'add' | 'save'>; push: Pick<PushService, 'send'> }, done: RemovalDone): void {
  const { host, hostName, space, windowName, worktree, reason } = done;
  deps.activity.add({ kind: 'worktree', host, hostName, space, windowName, worktree, text: reason });
  // On disk at once: the note of the deletion is dropped right after.
  deps.activity.save();
  if (!reason) return;
  // Notices of one tag replace each other, both pending in the push service and shown by the
  // service worker: one tag per worktree of each machine, hashed only to keep it short.
  const tag = `worktree:${createHash('sha1').update(`${host}:${worktree.path}`).digest('hex').slice(0, 16)}`;
  deps.push
    .send({ title: `⚠️ ${hostName}: borrado fallido del worktree ${worktree.name}`, body: reason, tag, url: `/${ACTIVITY_HREF}` }, { about: { kind: 'activity' } })
    .catch((err: unknown) => console.warn(`[worktrees] no se pudo enviar el aviso de ${worktree.path}: ${(err as Error).message}`));
}
