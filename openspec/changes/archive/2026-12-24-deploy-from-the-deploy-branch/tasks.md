# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `chore/deploy-from-the-deploy-branch` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/updates.test.ts` and look for tests of `/api/health` and of `deploy/docker/`, and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `server/src/updates.test.ts`: tests added in this change (group 3)
  - `/api/health` and `deploy/docker/`: no test. `server/src/index.ts` starts the hub when it is imported, so the boot smoke test (3.7) covers the route

## 3. The hub tells its commit

- [x] 3.1 Delegate this group to `ka-developer`: layers `server`, tasks 3.2 to 3.5, `design.md` (D1) and the spec delta
- [x] 3.2 In `server/src/updates.test.ts`, first: `commit` is the hash of `deploy.json`, and `null` without the file, with JSON cut short, and with a `commit` that is missing or not a string. Verify each fails before the change
- [x] 3.3 Read `deploy.json` in `UpdateChecker` (`commit: string | null`), and correct the comment of `branch`, which names `deploy.sh`
- [x] 3.4 Return `commit` from `GET /api/health` in `server/src/index.ts`, with and without a session, and verify `pnpm --filter server typecheck` passes
- [x] 3.5 Copy `deploy.json` beside `VERSION` in the `Dockerfile` when it is there, and verify the image builds with and without the file
- [x] 3.6 Audit the consumers of `/api/health` (`grep` over every layer, the kit and the documents) and note that each one takes the added field
  - nothing in `web`, `browser-extension`, `stream-deck-plugin`, `host-kit` or `shared` reads it; only `deploy.sh` did, and it looked at the status code
- [x] 3.7 Boot smoke test with password access: start the hub with a `config.yaml` and a `dataDir` of its own, and check `/api/health` with no session, with a session, and without `deploy.json`; stop it
  - no session: `{ ok, commit }`; with a session: also `hosts`; without `deploy.json`: `commit: null`
- [x] 3.8 Commit the group with `/ka:commit` once the tests of the layer pass; the commit carries the change's OpenSpec artifacts

## 4. The repository stops deploying

- [x] 4.1 Delete `.github/workflows/deploy.yml`, `deploy/docker/deploy.sh` and `deploy/docker/strip-config-hosts.mjs`, and verify `grep -rn "deploy\.sh\|deploy\.yml\|strip-config-hosts\|workflow run deploy"` finds them only in the archive and the changelog
  - the release and server standards still name them; group 7 rewrites those lines
- [x] 4.2 Take out of `README.md` the sentence about `deploy.sh` and the `hosts` block
- [x] 4.3 Rewrite the two actions of `pullRequests` in `.claude/ka.json` for D5 and D6, and their `paths` (nothing under `deploy/` or `.github/` reaches the image now), and verify `ka scope` says the trial applies to this branch. Do not run `ka sync`: with the plugin installed it would also bring its new version's rules, and the owner leaves that update for later (design, Risks)
- [x] 4.4 Commit the group with `/ka:commit` once `pnpm --filter server test` passes

## 5. Rehearse the deployer

- [x] 5.1 With the real deployer and a copy of the stack on this machine (only `twb`, on another port, with its own data, under a memory limit), deploy `v1.54.1` by hand, then this branch, and verify that `/api/health` answers with the branch's commit without a session and that the panel's footer names the branch
  - `v1.54.1` by hand answered with no commit; the deployer then deployed the branch in 34 s, `/api/health` answered with its commit without a session, the footer named the branch, and the other container of the stack was not touched. The same commit with a `v*` tag shows no branch
- [x] 5.2 Deploy a commit whose hub does not answer, and verify the deployer goes back to the previous one; note the result of 5.1 and 5.2 and remove the containers, images and folders of the rehearsal
  - a commit that starts and does not answer, and `v1.54.1` deployed by the deployer, were both refused: the previous version came back, a notice went out and the commit was not tried again

## Fix of the review before the pull request

- [x] F.1 Delegate to `ka-developer` R1-03: layer `server`, a pure function that builds the answer of `/api/health`, with its tests, `design.md` and the spec delta
  - `healthAnswer` of `server/src/health.ts`, with four tests seen failing first
- [x] F.2 R1-01: a failed deploy moves `deploy` back to the commit the hub still runs, and the restore skips a commit that did not work and never pushes an empty one (D5, D6 and the release standards)
- [x] F.3 R1-02: the deployer names the branch that contains the commit, `master` first, when none ends at it, so the footer never shows a hash
  - changed in the deployer, with its test; the documents here say it
- [x] F.4 The two nitpicks: the title of the scenario of a hub installed by hand, and the rollback of the Migration Plan
- [x] F.5 Commit the group with `/ka:commit` once the tests of the layer pass

## Fix of round 2

- [x] G.1 R2-01: after a deploy that failed by a cause on the host, `deploy` is moved to the release again instead of forcing the commit it points at, which is already the previous one (the release standards and the risks of `design.md`)
- [x] G.2 R2-02: `design.md` says when the generated rule is updated, as the owner answered
- [x] G.3 Commit the group with `/ka:commit`

## Fix of round 3

- [x] H.1 R3-01: the release standards ask for two minutes between moving `deploy` back and moving it again to the release that failed, and `design.md` says why
- [x] H.2 Commit the group with `/ka:commit`

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
- [x] 6.2 Run `ka pr-check --before-review` and fix every failure

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 Rewrite with `/ka:update-docs` the Deployment section of the release standards (the `deploy` branch, following a deploy, the trial and its restore, what a failed deploy leaves, versions with no commit) and «Cutting a release» (D3), with no name or address of the owner's
- [x] 7.2 In the same run, correct the server standards (`/api/health` returns the commit without a session and nothing else, and why; a deploy runs no tests) and verify the base standards and `AGENTS.md` still say what is true
- [x] 7.3 Correct the Purpose of `openspec/specs/hub-version/spec.md`, which speaks only of the footer
- [x] 7.4 Add the changelog entry with `/ka:changelog` and verify it says what someone running their own hub notices
- [x] 7.5 Commit the group with `/ka:commit` once the tests of the layer pass

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - nothing to fix: both requirements are implemented and D1 to D6 followed. The route has no test of its own; the smoke test (3.7) and the rehearsal (5.1) cover it
- [x] 8.2 Run `/ka:adversarial-review deploy-from-the-deploy-branch`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 8.3 Open the pull request with `/ka:commit --pr`
- [x] 8.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features deploy-from-the-deploy-branch` and verify `ka features-check --strict` exits 0
- [x] 9.2 Run the tests of the layer and commit with `/ka:commit` once they pass

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite; this step does not apply

## 11. Human review
<!-- ka-step: 9 -->

- [x] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies). This once it includes step 2 of the Migration Plan: on the owner's yes, create the ruleset of D4, move `deploy` to the branch and have the deployer installed on the hub's host. Verify the hub answers with the branch's commit and that the other containers of the stack were not recreated
  - at cd0f057: deployed on the owner's yes. The ruleset of D4 is active, `deploy` points at the commit and the deployer is installed on the hub's host. The hub answers with that commit, and the stack's other containers kept their id and start time
- [x] 11.2 Ask the owner who reviews the pull request and record the answer: taken as good by the owner after the trial, with no manual review

## 12. features-check before the archive
<!-- ka-step: 10 -->

- [x] 12.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive deploy-from-the-deploy-branch -y`, `ka pr-check --archived`, commit the archive moves, merge with squash and the harness feedback.
- After the merge, steps 3 to 6 of the Migration Plan: move `deploy` to the merge commit in place of the usual restore, unregister the runner and clean the host, update the harness in a change of its own, and propose the release.
