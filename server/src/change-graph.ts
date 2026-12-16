// What GET /api/openspec/changes reads on a machine for the tab «Cambios» (the capability
// change-graph): the active changes of a pane's worktree and those archived on its branch, each
// with its artifacts, tasks.md and review.json, in one script run when the panel's tab asks for
// it, apart from the git scanner's pass (git.ts), which keeps only the counts.

import { buildChangeGraph } from '../../shared/change-graph.js';
import type { ChangeEntry, ChangesResult } from '../../shared/types.js';
import { MAX_CHANGES, MAX_REVIEW } from './change-progress.js';
import { shPath } from './exec.js';
import { BRANCH_BASE_SCRIPT } from './files.js';
import { CONFIG_FILE } from './harness-config.js';

/** At most this much of a tasks.md is read: a bigger one shows its first groups. */
export const MAX_TASKS = 262_144;

/** At most this many changes archived on the branch are read, the newest. */
export const MAX_ARCHIVED = 10;

/**
 * The script, run in the pane's folder `cwd`: T the worktree's top folder, then nothing more
 * without the harness configuration (the list's own check). Then each active change, in name
 * order (at most MAX_CHANGES, a name with a tab or a line break left out, as CHANGES_SCRIPT
 * lists them), and each change archived on the branch, newest first (at most MAX_ARCHIVED): an
 * archive folder `YYYY-MM-DD-<name>` that the branch added since its base (BRANCH_BASE_SCRIPT),
 * committed, staged or untracked. Each change is a C line (its name and its archive folder or
 * nothing), an A line (the artifacts it has: p proposal, d design, t tasks, k specs skipped;
 * and its number of spec deltas), its tasks.md as L lines and its review.json on one X line
 * when it has at most MAX_REVIEW bytes. Outside a repository it prints nothing.
 */
export function changesScript(cwd: string): string {
  return (
    `cd ${shPath(cwd)} 2>/dev/null || exit 0; here=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0; ` +
    `printf 'T\\t%s\\n' "$here"; ` +
    // The list's own check of the harness configuration (CHANGES_SCRIPT), so both agree on what is active.
    `top=$here; ${CONFIG_FILE}[ -f "$f" ] || exit 0; tb=$(printf '\\t'); nl=$(printf '\\nx'); nl=\${nl%x}; ` +
    `one() { fl=; [ -f "$1/proposal.md" ] && fl=p; [ -f "$1/design.md" ] && fl="\${fl}d"; [ -f "$1/tasks.md" ] && fl="\${fl}t"; ` +
    `grep -qE '^[[:space:]]*skip_specs:[[:space:]]*true[[:space:]]*$' "$1/.openspec.yaml" 2>/dev/null && fl="\${fl}k"; ` +
    `k=0; for s in "$1"/specs/*/spec.md; do [ -f "$s" ] && k=$((k + 1)); done; ` +
    `printf 'A\\t%s\\t%s\\n' "$fl" "$k"; ` +
    `[ -f "$1/tasks.md" ] && head -c ${MAX_TASKS} "$1/tasks.md" | awk '{ print "L\\t" $0 }'; ` +
    `r="$1/review.json"; if [ -f "$r" ]; then z=$(wc -c < "$r"); [ $z -le ${MAX_REVIEW} ] && printf 'X\\t%s\\n' "$(tr '\\n\\r\\t' '   ' < "$r")"; fi; }; ` +
    `n=0; for d in "$here"/openspec/changes/*/; do [ -d "$d" ] || continue; c=\${d%/}; c=\${c##*/}; [ "$c" = archive ] && continue; ` +
    `case "$c" in *"$tb"*|*"$nl"*) continue ;; esac; n=$((n + 1)); [ "$n" -gt ${MAX_CHANGES} ] && break; ` +
    `printf 'C\\t%s\\t\\n' "$c"; one "\${d%/}"; done; ` +
    `cd "$here" || exit 0; ${BRANCH_BASE_SCRIPT}[ -n "$dbase" ] || exit 0; ` +
    `{ git -c core.quotePath=false diff --name-only --diff-filter=A "$dbase" -- openspec/changes/archive/; ` +
    `git -c core.quotePath=false ls-files --others --exclude-standard -- openspec/changes/archive/; } 2>/dev/null | ` +
    `sed -n 's|^openspec/changes/archive/\\([^/]*\\)/.*|\\1|p' | sort -u -r | while IFS= read -r a; do ` +
    `case "$a" in *"$tb"*) continue ;; [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]-?*) ;; *) continue ;; esac; ` +
    `[ -d "$here/openspec/changes/archive/$a" ] || continue; m=$((\${m:-0} + 1)); [ "$m" -gt ${MAX_ARCHIVED} ] && break; ` +
    `printf 'C\\t%s\\t%s\\n' "\${a#??????????-}" "$a"; one "$here/openspec/changes/archive/$a"; done; ` +
    `exit 0`
  );
}

/** What changesScript printed, as the worktree's changes with their graphs. */
export function parseChangesView(out: string): ChangesResult {
  let root: string | null = null;
  const changes: ChangeEntry[] = [];
  let open: { name: string; archive: string; artifacts?: string[]; tasks: string[]; review?: string } | null = null;
  const close = () => {
    if (!open || !root || !open.artifacts || open.artifacts.length !== 2) {
      open = null;
      return;
    }
    const [flags, specs] = open.artifacts;
    let json: unknown;
    try {
      json = open.review === undefined ? undefined : JSON.parse(open.review);
    } catch {
      json = undefined;
    }
    const graph = buildChangeGraph({
      artifacts: { proposal: flags.includes('p'), design: flags.includes('d'), tasks: flags.includes('t'), specs: Number(specs) || 0, skipSpecs: flags.includes('k') },
      tasks: flags.includes('t') ? open.tasks.join('\n') : undefined,
      review: json,
    });
    const entry: ChangeEntry = open.archive
      ? { name: open.name, path: `${root}/openspec/changes/archive/${open.archive}`, archived: open.archive.slice(0, 10), graph }
      : { name: open.name, path: `${root}/openspec/changes/${open.name}`, graph };
    changes.push(entry);
    open = null;
  };
  for (const line of out.split('\n')) {
    const tag = line.slice(0, 2);
    const rest = line.slice(2);
    if (tag === 'T\t') root = rest;
    else if (tag === 'C\t') {
      close();
      const [name, archive = ''] = rest.split('\t');
      open = { name, archive, tasks: [] };
    } else if (!open) continue;
    else if (tag === 'A\t') open.artifacts = rest.split('\t');
    else if (tag === 'L\t') open.tasks.push(rest);
    else if (tag === 'X\t') open.review = rest;
  }
  close();
  return { root, changes };
}
