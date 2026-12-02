# Design

## Context

Three shell scripts the hub runs on each machine read a project's harness configuration: `project-refs.ts` (repository and Trello board of the terminal links), `worktree-base.ts` (the project's base branch) and `change-progress.ts` (whether a repository runs the harness). They share one fragment, `CONFIG_FILE` in `server/src/harness-config.ts`, which sets `$f` to `.claude/ka.json` and falls back to `.claude/koalarnes.json`. Each script then tests `[ -f "$f" ]` before reading it. See proposal.md for why the fallback goes.

The change touches only the `server` layer's scripts and comments, plus a comment in `web`. No request or message between the layers changes shape: the hub sends the same fields, filled from one file instead of two.

## Goals / Non-Goals

**Goals:**

- One place decides the configuration's file name, as today.
- Every test that wrote `.claude/koalarnes.json` to prove the fallback either goes or proves that the old file is ignored.

**Non-Goals:**

- Renaming the `CONFIG_FILE` fragment or folding it into each script.

## Decisions

### D1. CONFIG_FILE keeps setting `$f`, now to `.claude/ka.json` only

**Context**: the three scripts already test `[ -f "$f" ]`, so a missing file is handled where it is read.
**Decision**: the fragment becomes `f="$top/.claude/ka.json"; ` and the scripts stay as they are.
**Alternatives**: inline the path in each script. Rejected: the three would have to agree on the name again by hand, which is what the fragment exists to avoid.
**Consequences**: a project with only `.claude/koalarnes.json` reads as a project without configuration in all three places at once.

### D2. Requirements that lose scenarios are replaced, not modified

**Context**: OpenSpec refuses a MODIFIED requirement that drops a scenario of the current spec, and the scenarios about `.claude/koalarnes.json` have to go.
**Decision**: the two requirements of `terminal-links` and the one of `worktree-base` are REMOVED and ADDED again under new names, with the same scenarios minus the old-file ones plus one that proves the old file is ignored. `change-progress` keeps a MODIFIED requirement, since it loses no scenario.
**Alternatives**: keep the old scenario names over new content. Rejected: a scenario called «koalarnes.json wins over the remote» that proves the opposite misleads every reader.
**Consequences**: the three requirements get new slugs, so their sections of `docs/FEATURES.md` change anchors; `/ka:update-features` rewrites them and `ka features-check --strict` confirms it.

## Risks / Trade-offs

- [A project on a machine not migrated yet loses its links, its base branch and its OpenSpec progress in the panel] → `ka sync` moves the file; the panel then shows them again on its next read, with no restart.

## Migration Plan

No data to migrate and no deploy order: the hub reads the file on each request. Rolling back the deploy restores the fallback.
