# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `chore/harness-update` in its own worktree, from `origin/master`, through the plugin's worktree hooks; verify with `git branch --show-current`.
  - Created with `EnterWorktree` (the plugin's `WorktreeCreate` hook) at the start of `/ka:update-harness`; `git branch --show-current` prints `chore/harness-update`.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 List the tests that cover `.github/workflows/deploy.yml`, `.claude/ka.json`, `openspec/config.yaml` and the documents this change edits, and write one line per inspected module saying whether its tests are up to date or which ones this change updates.
  - `.github/workflows/deploy.yml`: no test covers it; 4.1 parses it. Tests up to date.
  - `.claude/ka.json`: no test; `ka config` loads and validates it (3.1). Tests up to date.
  - `openspec/config.yaml`: no test; `openspec instructions tasks` reads it (3.3). Tests up to date.
  - The documents (`release-standards.md`, `base-standards.md`, `AGENTS.md`, the Shipping lines, `browser-extension/README.md`): no test; `ka docs-check` checks their references (5.5). Tests up to date.
- [x] 2.2 For the branch's line in the sidebar (group 7), inspect the tests of `server/src/updates.ts`, `shared/types.ts` (`UpdateInfo`), `web/src/components/Tree.tsx` (the version footer), `deploy/docker/deploy.sh` and the `Dockerfile`, and write one line per module.
  - `server/src/updates.ts`: no test; this change adds `server/src/updates.test.ts` (7.1).
  - `shared/types.ts`: a type, checked by both layers' typecheck. Tests up to date.
  - `web/src/components/Tree.tsx`: the web layer has no test runner; its typecheck covers it. Tests up to date.
  - `deploy/docker/deploy.sh` and the `Dockerfile`: no test; 7.5 and 7.6 check them by hand.

## 3. Update the harness and adopt the before-human-review action

- [x] 3.1 In `.claude/ka.json`, add `pullRequests.beforeHumanReview` with the action `Deploy the branch on the hub` as design.md D2 says (`confirm: true`, its `paths`, instructions that point at release-standards «Trying a branch before the merge» and restore the latest release when the pull request is left open or abandoned), and replace the `afterMerge` action `Follow the deploy` with `Return the hub to the latest release` as D3 says; verify with `ka config`, which loads it without error.
  - `ka config` loads both actions.
- [x] 3.2 Run `ka sync --dry-run`, then `ka sync`; go through its report (`REFUSED`, `OUTDATED`, `IGNORED`) with the owner until none is left, and check that `.claude/rules/ka-mandatory-steps.md` holds the action in step 9 and the new `afterMerge` action.
  - Wrote `.claude/rules/ka-mandatory-steps.md` and `docs/dev-standards/ka.md`. `docs/dev-standards/base-standards.md` was OUTDATED: merged with the owner's approval (the plugin's before-human-review line replaces the stopgap's two lines; principle 8 and the single-developer paragraph stay, the latter pointing at the action), then `ka sync --ack`. Seven `LEGACY` lines stay on purpose: tests and specs that check the hub no longer reads `.claude/koalarnes.json`. This note adds an eighth, since it names that file. The rule holds both actions (step 9 and the merge step).
- [x] 3.3 Remove the stopgap rule from `rules.tasks` of `openspec/config.yaml`; verify with `openspec instructions tasks --change deploy-the-hub-on-releases --json`, whose `rules` no longer hold it.
  - 8 rules, none about the branch deploy.
- [x] 3.4 Run `ka scope` on this branch: it reports whether `Deploy the branch on the hub` applies (it does once group 4 changes `.github/workflows/deploy.yml`).
  - Before group 4: «does not apply: no changed path matches its paths». Checked again in 4.1.
- [x] 3.5 Run `ka openspec-check`; it passes, or report what it asks for.
  - Passes (exit 0); `.claude/commands/opsx/` holds the nine workflows.
- [x] 3.6 Commit the group with `/ka:commit`; the first commit carries the change's OpenSpec artifacts.

## 4. Deploy the hub on releases

- [x] 4.1 In `.github/workflows/deploy.yml`, trigger on `push: tags: ['v*']` and `workflow_dispatch`, drop the `push` to `master` and its `paths-ignore`, and rewrite the header comment to say so; verify that the YAML parses (`node -e` with the `yaml` package of `server/`) and that `concurrency` and the job stay as they were.
  - Parses: `on` holds only `push.tags: ['v*']` and `workflow_dispatch`; `concurrency` and the job are unchanged. The header comment, rewritten, is now in English as the base standards ask. `ka scope` now says `Deploy the branch on the hub` applies.
- [x] 4.2 Commit the group with `/ka:commit`.

## 5. Document the deployment on releases

- [x] 5.1 `docs/dev-standards/release-standards.md`: «Deployment» says the hub deploys on the push of a release tag and by hand, never on a merge, and who has the runner; «Trying a branch before the merge» says the before-human-review action offers it, restores the latest release (not `master`), and that the `afterMerge` action returns the hub to the latest release after the merge; its caveats lose the ones about pushes to `master` and `paths-ignore`; «Cutting a release» says the tag also deploys the hub, and follows both runs by id with `--exit-status`.
  - Rewritten: «Deployment», a new «Following a deploy run» (the id after a tag push and after a dispatch, shared by the other sections), «Trying a branch before the merge», «Versions» (the owner's hub runs a fix only once released) and «Cutting a release» (both workflows, and how to redeploy a tag whose deploy failed).
- [x] 5.2 `docs/dev-standards/base-standards.md`, «Workflow»: the human review line and paragraph refer to the before-human-review action, not to a rule of `openspec/config.yaml`.
  - Done in the merge of 3.2.
- [x] 5.3 `AGENTS.md`: the release standards' row says what a release deploys, and the instruction to propose a release no longer waits for a deploy after the merge.
- [x] 5.4 The Shipping lines of `docs/dev-standards/host-kit-standards.md` and `docs/dev-standards/browser-extension-standards.md`, and `browser-extension/README.md`: say what a release deploys instead of what a push deploys.
- [x] 5.5 Verify with `grep -rn -i -E "push to .?master|paths-ignore|deploys nothing"` over the tracked documents outside the archive that no line still describes a deploy on a push, and run `ka docs-check`; it passes. Check that no text names a machine, project or address of the owner.
  - `git grep` finds only lines that state the new behaviour («A merge into master deploys nothing», the `afterMerge` action). `ka docs-check`: no dead reference. The diff names no machine, project or address of the owner.
- [x] 5.6 Commit the group with `/ka:commit`.

## 6. Restore what the hub ran before a trial

The fix of review round 1 (PR #169): restoring the latest release after a trial could take the hub below what it ran before, and one line of the server standards still described a deploy on `master`.

- [x] 6.1 In `.claude/ka.json`, replace the `afterMerge` action `Return the hub to the latest release` with `Restore the hub after a branch trial`, as design.md D3 says: when the latest `deploy` run is a `workflow_dispatch` of the merged branch, deploy the ref the hub ran before the trial (the `headBranch` of the latest successful `deploy` run whose ref is a `v*` tag or `master`) and follow the run by its id; otherwise change nothing and say what the hub runs. The instructions of `Deploy the branch on the hub` offer the same ref back when the pull request is left open or abandoned. Verify with `ka config`.
  - `ka config` loads both actions. The instructions point at release-standards for the command that finds the ref, and forbid the latest release's tag in its place.
- [x] 6.2 Run `ka sync`; check that `.claude/rules/ka-mandatory-steps.md` holds the new `afterMerge` action and the new instructions of the before-human-review action, and that nothing is `REFUSED`, `OUTDATED` or `IGNORED`.
  - Wrote the rule only; it holds both. The eight `LEGACY` lines of 3.2 stay.
- [x] 6.3 `docs/dev-standards/release-standards.md`, «Trying a branch before the merge»: putting the hub back means what it ran before the trial, found as 6.1 says, never the latest release by itself; with `master`, the current one, which already holds the merge. The caveat about `data/` says the branch carries every merge `master` has not released yet, so a stored format any of them changed stays changed.
  - The section holds the `gh run list … --jq` command that finds the ref; run read-only on the repository, it prints `master` today, as expected before the first release that deploys the hub.
- [x] 6.4 `docs/dev-standards/server-standards.md`, «Testing»: the line about `pnpm typecheck` and `pnpm test` says the deploy workflow (on a release tag or by hand) runs neither, not that it runs on `master`.
- [x] 6.5 Verify with `git grep` over the tracked files outside the archive that no line still names `Return the hub to the latest release` or describes a restore to the latest release, nor a deploy workflow on `master`; run `ka docs-check`; it passes. Check that no text names a machine, project or address of the owner.
  - `git grep` finds the old name and the restore to the latest release only in this change's notes of closed tasks (3.1, 9.1) and in lines that turn it down. `ka docs-check`: no dead reference. No private name in the diff.
  - Review round 2 found that the search missed the header comment of `.github/workflows/deploy.yml` («put the latest release back»); 6.7 fixes it and 6.8 searches again with a wider pattern.
- [x] 6.6 Commit the group with `/ka:commit`.
- [x] 6.7 The header comment of `.github/workflows/deploy.yml` says the run by hand tries a pull request's branch or puts back what the hub ran before the trial, not the latest release; `proposal.md` says the same of `workflow_dispatch`.
- [x] 6.8 Search the tracked files outside the archive with `git grep -i -E "release back|restore a release|latest release"` and read each match: none may say that a trial is undone by the latest release, except the notes of closed tasks and the lines that turn it down.
  - Each match read: `ka.json`, the rule, release-standards and design.md turn the latest release down; `release.yml:68` is about the version the kit updates to; the rest are `review.json` titles and notes of tasks. `/opsx:verify` again: no issue.
- [x] 6.9 Commit the fix with `/ka:commit`.

## 7. Name the branch the hub runs in the sidebar

A change of scope the owner asked for during the human review (`ka review-rounds reset`), as design.md D4 says; spec `hub-version`.

- [x] 7.1 Test first (`/ka:tdd`), in a new `server/src/updates.test.ts`: an `UpdateChecker` built on a temporary directory holding `VERSION` and `BRANCH` (`feature/42-dark-mode\n`) gives `info.branch` `feature/42-dark-mode`; with no `BRANCH`, or an empty one, `null`. See it fail.
  - Three tests. The branch's failed before 7.2 (no `branch`); the empty file's failed with the `|| null` taken out; the missing file's passed at once, since the `catch` comes from the reader `VERSION` already had. The tests use version `9.8.7`, not the repository's, so they also prove `VERSION` is read from the directory given.
- [x] 7.2 `server/src/updates.ts`: the constructor takes the directory `VERSION` and `BRANCH` are read from (the image's root by default); `readBranch` trims the file and gives `null` when it is missing or empty; `info` carries `branch`. `shared/types.ts`: `UpdateInfo` gains `branch: string | null`, documented. The test of 7.1 passes.
  - One reader, `readAppFile`, serves both files (`VERSION` falls back to `0.0.0` as before). `pnpm --filter server test`: 998 pass; typecheck clean.
- [x] 7.3 Audit the payload: list every producer and consumer of `UpdateInfo` (`server/src/updates.ts`, the `updates` message of `server/src/index.ts`, `web/src/updates.ts` and its readers) and confirm each still builds and needs nothing more.
  - Producer: `UpdateChecker.info` only. Carriers: `server/src/index.ts:394` (`broadcast` on change) and `:572` (on connect). Consumers: `web/src/ws.ts:162` stores it; `web/src/updates.ts` and `Settings.tsx` read other fields; `Tree.tsx` reads `branch`. Both typechecks pass.
- [x] 7.4 `web/src/components/Tree.tsx`, `VersionFooter`: under the version and its date, a line «rama <branch>» when `info.branch` is set, with the whole name in its `title`; `web/src/styles.css` cuts it with «…» on one line. Nothing shows when `branch` is `null`.
- [x] 7.5 `deploy/docker/deploy.sh`: after extracting the commit into `app.new`, write `GITHUB_REF_NAME` into `app.new/BRANCH` when `GITHUB_REF_TYPE` is `branch`; nothing otherwise. Check with `bash -n` and by running that step alone in a temporary directory, with `GITHUB_REF_TYPE` set to `branch` and to `tag`.
  - `bash -n` passes. The step, cut out of the file and run alone: `branch` writes `feature/42-dark-mode`; `tag` and an unset `GITHUB_REF_TYPE` write nothing.
- [x] 7.6 `Dockerfile`: copy `BRANCH` next to `VERSION` into `/out` when it is there. Check that the image builds with and without `BRANCH` (`docker build` of a temporary copy, if Docker is reachable here; otherwise say so).
  - Both images build from a copy of the working tree; `/app/BRANCH` exists only in the one built with it. Images and copy removed.
- [x] 7.7 Boot smoke test: start the hub built from the branch with a `BRANCH` beside `VERSION` (an isolated `dataDir` and config, no real tmux), wait for its ready line, check that the `updates` message carries `branch`, and stop it.
  - Each image run with `--network none`, a config of its own and a `dataDir` inside the container: «tmux-web-bridge escuchando en …» shows, and the `updates` message gives `{"current":"1.39.3","branch":"feature/42-dark-mode"}` with `BRANCH` and `"branch":null` without. Containers stopped.
- [x] 7.8 `docs/dev-standards/release-standards.md`, «Trying a branch before the merge»: the footer names the branch the hub runs.
- [x] 7.9 Commit the group with `/ka:commit`.

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 Run `ka scope` and the test and typecheck commands of every layer it lists; report each layer it does not list as not applicable.
  - Before group 7: `ka scope` listed no layer; `browser-extension/README.md` is the only file of that layer the branch edits, and its test and typecheck passed.
  - After group 7, the branch touches server, web and browser-extension (its README): server test 998 pass, typecheck clean; web typecheck clean; browser-extension test 23 pass, typecheck clean. host-kit: not applicable.
- [x] 8.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.
  - `ka features-check`: in sync, with `hub-version` pending for step 7. `ka docs-check`: no dead reference. `pnpm boundaries`: no violation (253 modules).

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 Run `/ka:update-docs` and record what it changed, or that nothing beyond groups 5, 6 and 7 applies.
  - Before group 7: nothing beyond groups 5 and 6 (`docImpacts` is empty). The first search missed `docs/dev-standards/server-standards.md`, whose line about the deploy workflow on `master` review round 1 found; group 6 fixed it (6.4).
  - After group 7: nothing beyond 7.8. Only `release-standards.md` describes `VERSION` and the deploy; no standard describes `UpdateInfo` or the version footer.
- [x] 9.2 Write the changelog entry with `/ka:changelog`: the footer of the side list names the branch the hub runs, which an owner who deploys branches sees.
  - `changelogs/unreleased/20261207T135935987-chore-harness-update.json`: `added`, scope `web`, PR #169.
- [x] 9.3 Commit the group with `/ka:commit` when 9.1 or 9.2 changed files.

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - Before group 7, twice with no issue: D1, D2 and D3 followed, then D3 again after the fix of round 1.
  - After group 7: the requirement of `hub-version` is implemented (`deploy.sh` writes `BRANCH`, the `Dockerfile` copies it, `UpdateChecker` sends `branch`, `VersionFooter` shows it) and D4 is followed. Its first three scenarios are covered by `server/src/updates.test.ts`, the run of the `deploy.sh` step alone and the boot smoke test (7.5 to 7.7). One warning, kept: the long name's scenario rests on CSS (`.version-branch`) that no test runs, since the web layer has no test runner; the trial of step 9 shows the line on the hub.
- [x] 10.2 Run `/ka:adversarial-review deploy-the-hub-on-releases`: it applies because the change has a spec delta.
  - Ran on `ac50fa1`: no blocker. One SUGGESTION (no automated test fails when the `BRANCH` step of `deploy.sh` or the footer's line goes; they rest on the checks of 7.5 to 7.7) and one NITPICK (13.1 had its note and was not ticked; ticked). `ka review-rounds record --source pre-pr` refuses the round, because review-pr rounds of the first budget came before it; the suggestion is left for the review rounds of the pull request.
- [x] 10.3 Open the pull request with `/ka:commit --pr`.
  - PR #169.
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Second budget: round 1 (full) on `4451f1a`, no blocker and one SUGGESTION (R4-01, no automated test of the `BRANCH` step and the `Dockerfile` copy). The gate passes on `4451f1a`. `ka-evaluator` scored R4-01 at 4: dropped.
  - First budget: round 1 (full), two REQUIRED and a nitpick, fixed in group 6; round 2 (incremental), one REQUIRED, fixed in 6.7; round 3 (final), no finding; the gate passed on `54d9a4d`. Then the owner widened the scope (group 7) and `ka review-rounds reset` opened a new budget.

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features deploy-the-hub-on-releases` for the new capability `hub-version`.
  - A new area «Versión del servidor central», with its line in the index, and the section «La rama que ejecuta el servidor central».
- [x] 11.2 Run `ka features-check --strict`; it exits 0.
  - 313 sections in sync.
- [x] 11.3 Commit the catalogue with `/ka:commit`.

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 Record that the project has no E2E suite, so this step does not apply.
  - Does not apply: the project has no E2E suite.

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 54d9a4d: applies; the owner said yes. `gh workflow run deploy --ref chore/harness-update` started a `workflow_dispatch` run of the branch at that commit, with a larger id than the latest run; `gh run watch <id> --exit-status` exited 0 (deploy in 31s).
  - at 3dc2c6f: applies (group 7 changed the hub's code); the owner said yes again. A `workflow_dispatch` run of the branch at that commit, with a larger id than the latest run, exited 0 under `gh run watch <id> --exit-status` (deploy in 1m11s).
- [x] 13.2 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.
  - At 54d9a4d the owner chose to review it, and asked for the branch's line in the sidebar (group 7) as part of this pull request.
  - At 3dc2c6f, deployed on the hub, the owner checked the branch's line and approved the pull request.

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.
  - Exits 0: 313 sections in sync.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive moves, merge the pull request with `squash`, then run the `afterMerge` actions as the rule says.
