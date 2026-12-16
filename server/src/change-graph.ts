// What GET /api/openspec/change reads on a machine for a change's graph (the capability
// change-graph): the worktrees of the pane's repository with their active changes, and the
// asked change's artifacts, tasks.md and review.json, in one script run when the panel's tab
// asks for it, apart from the git scanner's pass (git.ts), which keeps only the counts.

import { buildChangeGraph } from '../../shared/change-graph.js';
import type { ChangeGraphResult, WorktreeChanges } from '../../shared/types.js';
import { parseWorktrees } from './actions.js';
import { CHANGES_SCRIPT, MAX_REVIEW, parseChanges } from './change-progress.js';
import { shPath, shQuote } from './exec.js';
import { CONFIG_FILE } from './harness-config.js';

/** At most this much of a tasks.md is read: a bigger one shows its first groups. */
export const MAX_TASKS = 262_144;

/**
 * Why a change's name cannot be read, or null: only the names of the folders of
 * openspec/changes/ (letters, digits, `.`, `_` and `-`, not starting with a symbol), never
 * `archive`. It goes into the script quoted, and this keeps it inside openspec/changes/.
 */
export function changeNameProblem(name: string): string | null {
  return name.length <= 200 && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) && name !== 'archive' ? null : 'Nombre de cambio inválido';
}

/**
 * The script, run in the pane's folder `cwd`: T the repository's top folder; W each line of
 * `git worktree list --porcelain`; the S and R lines of CHANGES_SCRIPT for every worktree;
 * then the asked change, from the worktree `worktree` when it is exactly one of the listed
 * ones (E otherwise) or from the pane's: G when it or the harness configuration is not
 * there, else A (its root, the artifacts it has: p proposal, d design, t tasks, k specs
 * skipped; and its number of spec deltas), its tasks.md as L lines and its review.json on
 * one X line when it has at most MAX_REVIEW bytes. Outside a repository it prints nothing.
 */
export function changeGraphScript(cwd: string, change: string, worktree?: string): string {
  return (
    `cd ${shPath(cwd)} 2>/dev/null || exit 0; here=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0; ` +
    `printf 'T\\t%s\\n' "$here"; ` +
    `git worktree list --porcelain | awk '{ print "W\\t" $0 }'; ` +
    `git worktree list --porcelain | sed -n 's/^worktree //p' | while IFS= read -r top; do [ -d "$top" ] || continue; ${CHANGES_SCRIPT}done; ` +
    `want=${worktree === undefined ? "''" : shQuote(worktree)}; root=$here; ` +
    `if [ -n "$want" ]; then root=$(git worktree list --porcelain | sed -n 's/^worktree //p' | while IFS= read -r w; do [ "$w" = "$want" ] && printf '%s' "$w"; done); ` +
    `[ -n "$root" ] || { printf 'E\\tworktree\\n'; exit 0; }; fi; ` +
    `d="$root/openspec/changes/"${shQuote(change)}; ` +
    // The list's own check of the harness configuration (CHANGES_SCRIPT), so both agree on what is active.
    `top=$root; ${CONFIG_FILE}if [ ! -f "$f" ] || [ ! -d "$d" ]; then printf 'G\\t%s\\n' "$root"; exit 0; fi; ` +
    `fl=; [ -f "$d/proposal.md" ] && fl=p; [ -f "$d/design.md" ] && fl="\${fl}d"; [ -f "$d/tasks.md" ] && fl="\${fl}t"; ` +
    `grep -qE '^[[:space:]]*skip_specs:[[:space:]]*true[[:space:]]*$' "$d/.openspec.yaml" 2>/dev/null && fl="\${fl}k"; ` +
    `n=0; for s in "$d"/specs/*/spec.md; do [ -f "$s" ] && n=$((n + 1)); done; ` +
    `printf 'A\\t%s\\t%s\\t%s\\n' "$root" "$fl" "$n"; ` +
    `[ -f "$d/tasks.md" ] && head -c ${MAX_TASKS} "$d/tasks.md" | awk '{ print "L\\t" $0 }'; ` +
    `r="$d/review.json"; if [ -f "$r" ]; then s=$(wc -c < "$r"); [ $s -le ${MAX_REVIEW} ] && printf 'X\\t%s\\n' "$(tr '\\n\\r\\t' '   ' < "$r")"; fi; ` +
    `exit 0`
  );
}

/**
 * What changeGraphScript printed, as the change's graph and the repository's worktrees (the
 * pane's first, then the others in git's order). Null when the asked worktree is not one of
 * the repository's.
 */
export function parseChangeGraph(out: string, change: string): ChangeGraphResult | null {
  let here: string | undefined;
  let gone = false;
  let artifacts: string[] | undefined;
  let review: string | undefined;
  const porcelain: string[] = [];
  const progress: string[] = [];
  const tasks: string[] = [];
  for (const line of out.split('\n')) {
    const tag = line.slice(0, 2);
    const rest = line.slice(2);
    if (tag === 'T\t') here = rest;
    else if (tag === 'W\t') porcelain.push(rest);
    else if (tag === 'S\t' || tag === 'R\t') progress.push(line);
    else if (tag === 'E\t') return null;
    else if (tag === 'G\t') gone = true;
    else if (tag === 'A\t') artifacts = rest.split('\t');
    else if (tag === 'L\t') tasks.push(rest);
    else if (tag === 'X\t') review = rest;
  }
  if (!here) return { state: 'gone', change, worktrees: [] };

  const changes = parseChanges(progress);
  const list = parseWorktrees(`T\t${here}\nP\t\n${porcelain.join('\n')}`);
  const worktrees: WorktreeChanges[] = [
    { path: here, name: here.split('/').pop() || here, ...(list.repo && list.branch ? { branch: list.branch } : {}), own: true, changes: changes.get(here) ?? [] },
    ...(list.repo ? list.worktrees : []).map((w) => ({ path: w.path, name: w.name, ...(w.branch ? { branch: w.branch } : {}), own: false, changes: changes.get(w.path) ?? [] })),
  ];
  if (gone || !artifacts || artifacts.length !== 3) return { state: 'gone', change, worktrees };

  const [root, flags, specs] = artifacts;
  let json: unknown;
  try {
    json = review === undefined ? undefined : JSON.parse(review);
  } catch {
    json = undefined;
  }
  const graph = buildChangeGraph({
    artifacts: { proposal: flags.includes('p'), design: flags.includes('d'), tasks: flags.includes('t'), specs: Number(specs) || 0, skipSpecs: flags.includes('k') },
    tasks: flags.includes('t') ? tasks.join('\n') : undefined,
    review: json,
  });
  return { state: 'active', change, root, path: `${root}/openspec/changes/${change}`, graph, worktrees };
}
