# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `chore/deploy-a-branch-before-merge` in its own worktree with `/ka:git-worktree create`, from `origin/master`; verify with `git branch --show-current`.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 List the tests that cover `docs/dev-standards/release-standards.md` and `docs/dev-standards/base-standards.md`, and write one line per inspected module saying whether its tests are up to date or which ones this change updates.
  - `docs/dev-standards/release-standards.md`: no test covers it; `ka docs-check` checks its references (3.4). Tests up to date.
  - `docs/dev-standards/base-standards.md`: no test covers it; `ka docs-check` checks its references (3.4). Tests up to date.

## 3. Document the branch deploy

- [x] 3.1 In `docs/dev-standards/release-standards.md`, «Deployment»: say that the workflow runs on the repository's self-hosted runner labelled `twb`, so only the hub on that runner's host deploys, and a clone or a fork, which has no such runner, deploys nothing; verify against `runs-on` in `.github/workflows/deploy.yml`.
- [x] 3.2 In the same document, add the subsection «Trying a branch before the merge»: deploy with `gh workflow run deploy --ref <branch>` and follow with `gh run watch`, go back with `gh workflow run deploy --ref master`; the agent asks the owner with `AskUserQuestion` before each branch deploy and before deploying `master` back, and never reuses an earlier answer, because other work may be running; the moment is the human review (step 9 of the mandatory task steps), and a bug found there is fixed in the same pull request as a human reviewer's finding, then the branch is deployed again; the caveats: a push to `master` deploys `master` over the branch, `deploy/docker/deploy.sh` rolls back only when the build or `/api/health` fails, data the branch writes under `data/` stays after deploying `master` (copy `data/` first when the branch changes a stored format), and the host kit and the browser extension are not deployed this way. Verify that `deploy.yml` has `workflow_dispatch` and checks out with `actions/checkout` without a fixed `ref`, and that the text names no machine, project or address of the owner.
- [x] 3.3 In `docs/dev-standards/base-standards.md`, «Workflow»: the «human review» line of the pipeline points to «Trying a branch before the merge», and the sentence that says «step 8 of the mandatory task steps» says «step 9»; verify with `grep -n "step 8\|step 9" docs/dev-standards/base-standards.md .claude/rules/ka-mandatory-steps.md`.
- [x] 3.4 Run `ka docs-check`; it passes, with no dead reference or anchor.
  - `ka docs-check`: no dead reference. `deploy.yml` has `workflow_dispatch`, `runs-on: [self-hosted, twb]` and `actions/checkout@v5` with no `ref`; `base-standards.md` now says «step 9», as `ka-mandatory-steps.md` numbers the human review.
- [ ] 3.5 Commit the group with `/ka:commit`; the first commit carries the change's OpenSpec artifacts.

## 4. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [ ] 4.1 Run `ka scope` and the test and typecheck commands of every layer it lists; report each layer it does not list as not applicable.
- [ ] 4.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.

## 5. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [ ] 5.1 Run `/ka:update-docs` and record what it changed, or that nothing beyond group 3 applies.
- [ ] 5.2 Decide the changelog entry with `/ka:changelog`: the change only documents the development workflow, with nothing a user of the panel or the owner of a hub sees, so it records that no entry applies unless the skill finds a visible effect.
- [ ] 5.3 Commit the group with `/ka:commit` when 5.1 or 5.2 changed files.

## 6. Review loop
<!-- ka-step: 6 -->

- [ ] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
- [ ] 6.2 The adversarial review does not apply: the change skips specs.
- [ ] 6.3 Open the pull request with `/ka:commit --pr`.
- [ ] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.

## 7. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 7.1 Record that no requirement changes (`skip_specs: true`), so `docs/FEATURES.md` needs no update; verify with `ka features-check --strict`, which exits 0.

## 8. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 8.1 Record that the project has no E2E suite, so this step does not apply.

## 9. Human review
<!-- ka-step: 9 -->

- [ ] 9.1 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.

## 10. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 10.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive moves, merge the pull request with `squash` and follow the deploy (a change to `**.md` and `openspec/**` only deploys nothing).
