# Proposal

GitHub issue: [Issue #126](https://github.com/SantiagoSchez/tmux-web-bridge/issues/126).

## Why

The panel reads a project's harness configuration from `.claude/ka.json` and, when that file is missing, from `.claude/koalarnes.json`, the name it had before the plugin was renamed ka. The projects have moved to `.claude/ka.json`, so the fallback is dead weight: a second file to look for on every read, and scenarios and tests that keep describing a name nobody uses.

## What Changes

- **BREAKING** The panel reads only `.claude/ka.json`. A project that has only `.claude/koalarnes.json` is treated as a project without a harness configuration:
  - repository references (`PR #N`, `Issue #N`) take the repository from the `origin` remote;
  - `Trello #N` is not underlined;
  - the base branch offered first is the remote's default branch;
  - its active OpenSpec changes are not shown.
- The scenarios about `.claude/koalarnes.json` leave the specs, and the tests that cover them go with them.
- The README, the feature catalogue and the code comments stop mentioning the old file.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-progress`: a repository has a harness configuration only when it has `.claude/ka.json`.
- `terminal-links`: the repository of a reference and the Trello board come only from `.claude/ka.json`. Both requirements are replaced under new names, because a modified requirement cannot drop the scenarios about the old file.
- `worktree-base`: the project's base comes only from the `git.baseBranch` of `.claude/ka.json`. The requirement is replaced under a new name, for the same reason.

## Impact

- Layers: `server` (`server/src/harness-config.ts`, the shell scripts of `project-refs.ts`, `worktree-base.ts` and `change-progress.ts` that use it, their tests, comments in `shared/types.ts` and `server/src/git.ts`) and `web` (a comment in `web/src/refLinks.ts`).
- No API payload, message, migration or environment variable changes: the payloads keep their shape and only stop being filled from the old file.
- External services: none.
- Documentation: `README.md` and `docs/FEATURES.md`.

## Non-goals

- Detecting `WorktreeCreate` hooks of any plugin, which does not depend on the configuration file's name (the tests that install a `koalarnes@koalarnes` plugin stay as they are).
- Migrating projects: `ka sync` already moves `.claude/koalarnes.json` to `.claude/ka.json`.
