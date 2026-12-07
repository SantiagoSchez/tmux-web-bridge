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

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `ka scope` and the test and typecheck commands of every layer it lists; report each layer it does not list as not applicable.
  - `ka scope` lists no layer: server, web and host-kit do not apply. The branch only edits `browser-extension/README.md` in that layer; its test and typecheck ran anyway and pass.
- [x] 7.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.
  - `ka features-check`: in sync (312 sections). `ka docs-check`: no dead reference. `pnpm boundaries`: no violation (it applies through `browser-extension/README.md`); its warning about TypeScript 7.0 predates this change.

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 Run `/ka:update-docs` and record what it changed, or that nothing beyond group 5 applies.
  - Nothing beyond groups 5 and 6: `docImpacts` is empty. The first search missed `docs/dev-standards/server-standards.md`, whose line about the deploy workflow on `master` review round 1 found; group 6 fixes it (6.4).
- [x] 8.2 Decide the changelog entry with `/ka:changelog`: the owner's hub now changes only with a release, which concerns whoever operates it; record the entry or why none applies.
  - None applies: the change is internal (the harness, the standards and the workflow that deploys only the owner's hub, whose runner no other installation has). The product's users see nothing new.
- [x] 8.3 Commit the group with `/ka:commit` when 8.1 or 8.2 changed files.
  - Neither changed a file; no commit.

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No issue. Specs: not applicable (`skip_specs: true`). Design: D1 (`deploy.yml` on `push: tags: ['v*']` and `workflow_dispatch`), D2 (`beforeHumanReview` with `confirm` and the `paths` listed, the stopgap rule gone) and D3 are followed. Non-goals kept: `deploy/docker/deploy.sh` and `release.yml` unchanged. The open tasks are the steps after this one.
  - After the fix of round 1 (group 6), verified again: D3 now restores what the hub ran before the trial, and `ka.json`, the rule and release-standards say the same (the `afterMerge` action, the restore of an abandoned trial, the command that finds the ref, the caveat about `data/`). No issue.
- [x] 9.2 The adversarial review does not apply: the change skips specs.
- [x] 9.3 Open the pull request with `/ka:commit --pr`.
  - PR #169.
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full): two REQUIRED (the restore to the latest release, a stale line of the server standards) and a nitpick, fixed in group 6. Round 2 (incremental): one REQUIRED (the header comment of `deploy.yml`), fixed in 6.7. Round 3 (final): no finding. `ka review-rounds gate` passes on `54d9a4d`; no suggestion was left for `ka-evaluator`.

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Record that no requirement changes (`skip_specs: true`), so `docs/FEATURES.md` needs no update; verify with `ka features-check --strict`, which exits 0.
  - No requirement changes; `ka features-check --strict` exits 0 (312 sections in sync).

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 Record that the project has no E2E suite, so this step does not apply.
  - Does not apply: the project has no E2E suite.

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 54d9a4d: applies; the owner said yes. `gh workflow run deploy --ref chore/harness-update` started a `workflow_dispatch` run of the branch at that commit, with a larger id than the latest run; `gh run watch <id> --exit-status` exited 0 (deploy in 31s).
- [ ] 12.2 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 13.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive moves, merge the pull request with `squash`, then run the `afterMerge` actions as the rule says.
