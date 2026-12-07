# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `chore/deploy-a-branch-before-merge` in its own worktree with `/ka:git-worktree create`, from `origin/master`; verify with `git branch --show-current`.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 List the tests that cover `docs/dev-standards/release-standards.md` and `docs/dev-standards/base-standards.md`, and write one line per inspected module saying whether its tests are up to date or which ones this change updates.
  - `docs/dev-standards/release-standards.md`: no test covers it; `ka docs-check` checks its references (3.4). Tests up to date.
  - `docs/dev-standards/base-standards.md`: no test covers it; `ka docs-check` checks its references (3.4). Tests up to date.
  - `openspec/config.yaml` (group 4): project configuration, no test; `openspec instructions tasks` shows the rule it adds (4.1). Tests up to date.

## 3. Document the branch deploy

- [x] 3.1 In `docs/dev-standards/release-standards.md`, «Deployment»: say that the workflow runs on the repository's self-hosted runner labelled `twb`, so only the hub on that runner's host deploys, and a clone or a fork, which has no such runner, deploys nothing; verify against `runs-on` in `.github/workflows/deploy.yml`.
- [x] 3.2 In the same document, add the subsection «Trying a branch before the merge»: deploy with `gh workflow run deploy --ref <branch>`, identify the new run without taking the previous one (note the id of the latest `deploy` run before the dispatch, and wait until `gh run list --workflow deploy --event workflow_dispatch --branch <branch> --limit 1` gives a larger one: ids grow, and a run shows a few seconds after the dispatch) and follow it with `gh run watch <run-id> --exit-status` (without the id it fails outside a terminal, without `--exit-status` it exits 0 on a failed deploy, and on a run already completed it exits at once); the «Deployment» paragraph follows the merge's run, found by its commit with `gh run list --workflow deploy --commit <merge commit>`, the same way; go back with `gh workflow run deploy --ref master`; the agent asks the owner with `AskUserQuestion` before each branch deploy and before deploying `master` back, and never reuses an earlier answer, because other work may be running; the moment is the human review (step 9 of the mandatory task steps), and a bug found there is fixed in the same pull request as a human reviewer's finding, then the branch is deployed again; after the merge, its push deploys `master` with no run back by hand, unless the merge only touched `paths-ignore`; the caveats: a push to `master` that deploys puts `master` back over the branch, `deploy/docker/deploy.sh` rolls back only when the build or `/api/health` fails, data the branch writes under `data/` stays after deploying `master` (copy `data/` first when the branch changes a stored format), and the host kit and the browser extension are not deployed this way. Verify that `deploy.yml` has `workflow_dispatch` and checks out with `actions/checkout` without a fixed `ref`, and that the text names no machine, project or address of the owner.
- [x] 3.3 In `docs/dev-standards/base-standards.md`, «Workflow»: the «human review» line of the pipeline points to «Trying a branch before the merge», and the sentence that says «step 8 of the mandatory task steps» says «step 9»; verify with `grep -n "step 8\|step 9" docs/dev-standards/base-standards.md .claude/rules/ka-mandatory-steps.md`.
- [x] 3.4 Run `ka docs-check`; it passes, with no dead reference or anchor.
  - `ka docs-check`: no dead reference. `deploy.yml` has `workflow_dispatch`, `runs-on: [self-hosted, twb]` and `actions/checkout@v5` with no `ref`; `base-standards.md` now says «step 9», as `ka-mandatory-steps.md` numbers the human review.
- [x] 3.5 Commit the group with `/ka:commit`; the first commit carries the change's OpenSpec artifacts.
  - Commit `docs: document trying a branch on the hub before the merge`, with the artifacts, pushed to `origin`.

## 4. Offer the branch deploy at every human review

- [x] 4.1 In `openspec/config.yaml`, `rules.tasks`, add the rule: step 9 (Human review) of every `tasks.md` holds, before the task that asks who reviews, the task «Offer to deploy the branch on the owner's hub», as `docs/dev-standards/release-standards.md` «Trying a branch before the merge» says: when the branch changes a path outside the `paths-ignore` of `.github/workflows/deploy.yml` (`git diff --name-only origin/master...HEAD`), ask the owner with `AskUserQuestion` whether to deploy it first and deploy it only on a yes; when it changes none, record that the branch deploys nothing. Verify with `openspec instructions tasks --change deploy-a-branch-before-merge --json`, whose `rules` hold the new rule.
  - The last entry of `rules` is the new rule.
- [x] 4.2 In `docs/dev-standards/release-standards.md`, «Trying a branch before the merge», say that the agent offers the branch deploy at step 9 of every change whose branch deploys the hub, through that task of its `tasks.md`, and that a branch that changes only `paths-ignore` gets no offer; in `docs/dev-standards/base-standards.md`, «Workflow», the human review says the agent offers it. Verify with `ka docs-check`, which passes.
  - `ka docs-check`: no dead reference.
- [x] 4.3 Add the task to step 9 of this change's own `tasks.md` (10.1, under the «Human review» heading) and number the rest after it.
- [x] 4.4 Commit the group with `/ka:commit`.

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `ka scope` and the test and typecheck commands of every layer it lists; report each layer it does not list as not applicable.
  - `ka scope` lists no layer: the branch changes no path of `server`, `web`, `browser-extension` or `host-kit`, so their commands are not applicable.
- [x] 5.2 Run the checks `ka scope` says apply (`ka features-check`, `ka docs-check`, `pnpm boundaries`); each passes, or is reported as not applicable.
  - `ka features-check`: passes (310 sections verified). `ka docs-check`: passes, no dead reference. `pnpm boundaries`: not applicable, no changed path matches its paths.

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs` and record what it changed, or that nothing beyond groups 3 and 4 applies.
  - Nothing beyond groups 3 and 4: the diff changes standards documents, OpenSpec artifacts and `openspec/config.yaml`, which no impact category covers, and no other document speaks of the human review or `paths-ignore`.
- [x] 6.2 Decide the changelog entry with `/ka:changelog`: the change only documents and configures the development workflow, with nothing a user of the panel or the owner of a hub sees, so it records that no entry applies unless the skill finds a visible effect.
  - No entry: only the development harness changes, with no effect for whoever uses, deploys or operates the hub.
- [x] 6.3 Commit the group with `/ka:commit` when 6.1 or 6.2 changed files.
  - Neither changed a file: no commit.

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - First pass fixed through 3.2 and the proposal (the merge deploys `master` back by itself; a push that only touches `paths-ignore` does not replace the branch). After group 4: valid, no issue; the rule, the standard and 10.1 name the task alike. Specs and design not applicable (`skip_specs: true`, no `design.md`).
- [x] 7.2 The adversarial review does not apply: the change skips specs.
- [x] 7.3 Open the pull request with `/ka:commit --pr`.
  - PR #166.
- [x] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick this task only once `ka review-rounds gate` passes and the pending suggestions have gone through `ka-evaluator`.
  - First budget: 3 rounds; R1-01 (REQUIRED) fixed in `715c1c3`, R2-01 (REQUIRED) fixed in `77f8d9a`; the gate passed on `77f8d9a`. `ka-evaluator` scored R1-02 at 5 (listed in the final comment of PR #166) and R1-03 at 4 (dropped).
  - The owner then asked for the offer to be part of every change (group 4): `ka review-rounds reset`, and a new budget starts with a full review.
  - Second budget: a full round on `50b7152` with no blocker; the gate passes. R1-02, the only open suggestion, already scored 5 and listed in the final comment.

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Record that no requirement changes (`skip_specs: true`), so `docs/FEATURES.md` needs no update; verify with `ka features-check --strict`, which exits 0.
  - No requirement changes; `ka features-check --strict` exits 0 (310 sections verified).

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 Record that the project has no E2E suite, so this step does not apply.
  - The project has no E2E suite (`ka scope`: «the project has no E2E suite»): not applicable.

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Offer to deploy the branch on the owner's hub, as `docs/dev-standards/release-standards.md` «Trying a branch before the merge» says: when the branch changes a path outside the `paths-ignore` of `.github/workflows/deploy.yml`, ask with `AskUserQuestion` and deploy only on a yes; otherwise record that the branch deploys nothing.
  - The branch deploys nothing: `git diff --name-only origin/master...HEAD` lists only `docs/dev-standards/*.md` and `openspec/**`, both under `paths-ignore`. No offer.
- [x] 10.2 Ask the user who reviews the pull request, and record the approval or that the user takes it as good.
  - The user takes the pull request as good, without a manual review.

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 Run `ka features-check --strict` right before `/opsx:archive`; it exits 0.
  - Exits 0 (310 sections verified).

## Workflow follow-up

- Archive with `/opsx:archive`, run `ka pr-check --archived`, commit the archive moves, merge the pull request with `squash` and follow the deploy (a change to `**.md` and `openspec/**` only deploys nothing).
