# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/126-quitar-el-fallback-a-claude-koalarnes-json` in its own worktree with `/ka:git-worktree create`, from `origin/master`; verify with `git branch --show-current`.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/project-refs.test.ts`, `server/src/worktree-base.test.ts`, `server/src/git.test.ts` and `server/src/change-progress.test.ts`, and write one line per module saying whether its tests are up to date or which ones this change updates (the ones that write `.claude/koalarnes.json`).
  - `project-refs.test.ts`: tests updated in this change (three prove the fallback, three use `koalarnes.json` for something else).
  - `worktree-base.test.ts`: tests updated in this change (one proves the fallback, one mixes both files, two `prepare` tests use `koalarnes.json` as the configuration); the `koalarnes@koalarnes` plugin-hook tests are up to date.
  - `git.test.ts`: tests updated in this change (the repository «old 100%» uses `koalarnes.json`).
  - `change-progress.test.ts`: tests up to date (it does not read the harness configuration).

## 3. Read only `.claude/ka.json`

- [x] 3.1 In `server/src/project-refs.test.ts`, replace the tests that prove the fallback («koalarnes.json gives the repository…», «ka.json wins over koalarnes.json…», «koalarnes.json wins over the origin remote») with one test where a project has only `.claude/koalarnes.json` naming a repository and a board, and an `origin`: the repository comes from `origin` and there is no board. Move the tests that use `koalarnes.json` for something else (no repository, malformed file, wrong values) to `ka.json`, renaming them. Run `pnpm --filter server test` and see the new test fail.
- [x] 3.2 In `server/src/worktree-base.test.ts`, replace «koalarnes.json's git.baseBranch is the base while origin has it» with a test where only `.claude/koalarnes.json` sets `git.baseBranch` and the base is `origin`'s default branch; drop the «wins over koalarnes.json» part of the `ka.json` test; move the two `prepare` tests that write `.claude/koalarnes.json` as the project's configuration to `ka.json`. Leave the tests that install a `koalarnes@koalarnes` plugin hook as they are. Run `pnpm --filter server test` and see the new test fail.
- [x] 3.3 In `server/src/git.test.ts`, give the repository «old 100%» a `.claude/ka.json` and rename it «full 100%» (it tests the oversized registry and a `tasks.md` with no checkbox), and add a repository with only `.claude/koalarnes.json` and an active change that yields no change. Run `pnpm --filter server test` and see it fail.
- [x] 3.4 Make `CONFIG_FILE` in `server/src/harness-config.ts` set `$f` to `.claude/ka.json` only, and update its comments; run `pnpm --filter server test` and see 3.1 to 3.3 pass.
- [x] 3.5 Update the comments that describe the fallback or the old name: `server/src/project-refs.ts`, `server/src/change-progress.ts`, `server/src/git.ts`, `shared/types.ts` and `web/src/refLinks.ts`; verify with `grep -rn koalarnes server/src shared web/src`, which lists only the tests that prove the old name is not read, the plugin-hook tests of `worktree-base.test.ts` and the hook comment of `ext.test.ts`.
- [x] 3.6 Commit the group with `/ka:commit` once `pnpm --filter server test` passes.

## 4. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 4.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`; both pass.
- [x] 4.2 Run `pnpm --filter web typecheck`; it passes.
- [x] 4.3 Run the checks `ka scope` says apply: `ka features-check`, `ka docs-check` and `pnpm boundaries`; each passes, or is reported as not applicable.

## 5. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 5.1 Update `README.md`: the base branch of «Nuevo worktree» and «Cómo va cada cambio de OpenSpec» name only `.claude/ka.json`; verify with `grep -n koalarnes README.md`.
- [x] 5.2 Add the changelog entry with `/ka:changelog` (type `removed`, scope `server`): a project with only `.claude/koalarnes.json` is treated as one without a harness configuration, and `ka sync` moves the file.
- [x] 5.3 Run `/ka:update-docs` for the standards documents and record what it changed or that nothing applies.
  - Nothing applies: no standard describes how the panel reads other projects' harness configuration, and the change touches no API contract, payload, data model or environment variable. The changelog entry is the one of 5.2.
- [x] 5.4 Commit the group with `/ka:commit`.

## 6. Review loop
<!-- ka-step: 6 -->

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 6.2 Run `/ka:adversarial-review drop-koalarnes-config-fallback`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its QUESTION findings, and fix its blockers through the artifacts.
- [x] 6.3 Open the pull request with `/ka:commit --pr`.
- [x] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 7. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 7.1 Run `/ka:update-features drop-koalarnes-config-fallback`: the sections of the three replaced requirements take their new anchors, and the sections of `change-progress`, `terminal-links` and `worktree-base` stop treating `.claude/koalarnes.json` as a source and say it is not read.
- [x] 7.2 Run `ka features-check --strict`; it exits 0.
- [x] 7.3 Commit the catalogue with `/ka:commit`.

## 8. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 8.1 Record that the project has no E2E suite, so this step does not apply.
  - The project has no E2E suite (`e2e: null` in `.claude/ka.json`): not applicable.

## 9. Human review
<!-- ka-step: 9 -->

- [x] 9.1 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.
  - The user takes the pull request as good, without a manual review.

## 10. features-check before the archive
<!-- ka-step: 10 -->

- [x] 10.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive moves, merge the pull request with `squash` and follow the deploy.
