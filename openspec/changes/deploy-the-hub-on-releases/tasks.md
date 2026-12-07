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
  - Wrote `.claude/rules/ka-mandatory-steps.md` and `docs/dev-standards/ka.md`. `docs/dev-standards/base-standards.md` was OUTDATED: merged with the owner's approval (the plugin's before-human-review line replaces the stopgap's two lines; principle 8 and the single-developer paragraph stay, the latter pointing at the action), then `ka sync --ack`. Seven `LEGACY` lines stay on purpose: tests and specs that check the hub no longer reads `.claude/koalarnes.json`. The rule holds both actions (step 9 and the merge step).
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

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 Run `ka scope` and the test and typecheck commands of every layer it lists; report each layer it does not list as not applicable.
  - `ka scope` lists no layer: server, web and host-kit do not apply. The branch only edits `browser-extension/README.md` in that layer; its test and typecheck ran anyway and pass.
- [x] 6.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.
  - `ka features-check`: in sync (312 sections). `ka docs-check`: no dead reference. `pnpm boundaries`: no violation (it applies through `browser-extension/README.md`); its warning about TypeScript 7.0 predates this change.

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 Run `/ka:update-docs` and record what it changed, or that nothing beyond group 5 applies.
  - Nothing beyond group 5: `docImpacts` is empty, and a search of the tracked documents outside the archive finds no other line that describes a deploy on a merge (`README.md`, `deploy/`, `docs/`).
- [x] 7.2 Decide the changelog entry with `/ka:changelog`: the owner's hub now changes only with a release, which concerns whoever operates it; record the entry or why none applies.
  - None applies: the change is internal (the harness, the standards and the workflow that deploys only the owner's hub, whose runner no other installation has). The product's users see nothing new.
- [x] 7.3 Commit the group with `/ka:commit` when 7.1 or 7.2 changed files.
  - Neither changed a file; no commit.

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - No issue. Specs: not applicable (`skip_specs: true`). Design: D1 (`deploy.yml` on `push: tags: ['v*']` and `workflow_dispatch`), D2 (`beforeHumanReview` with `confirm` and the `paths` listed, the stopgap rule gone) and D3 (`afterMerge` reads the latest run and redeploys the latest release's tag only after the merged branch) are followed. Non-goals kept: `deploy/docker/deploy.sh` and `release.yml` unchanged. The open tasks are the steps after this one.
- [x] 8.2 The adversarial review does not apply: the change skips specs.
- [ ] 8.3 Open the pull request with `/ka:commit --pr`.
- [ ] 8.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 9.1 Record that no requirement changes (`skip_specs: true`), so `docs/FEATURES.md` needs no update; verify with `ka features-check --strict`, which exits 0.

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 10.1 Record that the project has no E2E suite, so this step does not apply.

## 11. Human review
<!-- ka-step: 9 -->

- [ ] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
- [ ] 11.2 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.

## 12. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 12.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive moves, merge the pull request with `squash`, then run the `afterMerge` actions as the rule says.
