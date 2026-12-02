// Where a project keeps its harness configuration (the ka plugin's): .claude/ka.json. The panel
// reads it on each machine from shell scripts (project-refs.ts, worktree-base.ts, change-progress.ts);
// this fragment makes them pick the same file.

/** A harness configuration is small; more than this is not one. */
export const MAX_CONFIG = 65_536;

/**
 * Shell that sets `f` to the configuration of the repository whose top level is in `$top`,
 * which may not exist.
 */
export const CONFIG_FILE = `f="$top/.claude/ka.json"; `;
