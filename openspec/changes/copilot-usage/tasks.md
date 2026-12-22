# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/232-copilot-usage` in its own worktree with `/ka:git-worktree create`, from the head of the contributor's branch (`pr/copilot-usage`, PR 232) instead of `master`, merge the finished branch of PR 231 into it, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules the contribution and this change touch (`copilot`, `limits`, `limits-check`, `push`, `exec`) and output one line per module («tests up to date» or «tests updated/added in this change»)
  - `copilot`: tests of the contribution; they never run the script, and their only failure is on one machine. Updated and extended in this change
  - `limits`, `limits-check`, `exec`: tests up to date, their behaviour does not change
  - `push`: tests up to date; the usage watch now reads `quiet`, checked in `copilot`

## 3. The hub reads the right account and loses no warning

- [x] 3.1 Delegate this group to `ka-developer`: layer `server` (with `shared`), tasks 3.2 to 3.8, `design.md` and the spec deltas
- [x] 3.2 Test first, in `server/src/copilot.test.ts`, running the script for real with `/bin/sh` in a made-up home with fake `curl`, `gh` and tmux: the scenarios of «A reading belongs to the account Copilot CLI uses» and of «The hub reads the month's usage of each Copilot account», and that the token is in no command line. Move the script to `copilotUsageScript(tmux)` in `server/src/copilot-usage.ts` (D3, D4)
- [x] 3.3 Test first: the scenarios of «A failed reading keeps the last one» (D5)
- [x] 3.4 Test first: the scenarios of «The hub warns when a Copilot month runs out» and of «A Copilot warning nobody received is sent later», with a file of another shape read as empty (D6)
- [x] 3.5 Test first: the scenarios of «An account no machine uses is not kept»; add `forget(id)` and call it where a machine is removed (D7)
- [x] 3.6 Audit the payload: list the producers and consumers of `copilotAccounts` (`CopilotAccountsInfo`) and confirm each handles an account with no usage, with an error and with no machine
- [x] 3.7 Boot smoke test: start the hub with a throwaway data folder and no machine, wait for its ready log line, and stop it
- [x] 3.8 Test first: the scenario «The first reading of the new account fails», with GitHub refusing and with `curl` unable to connect (D3)
- [x] 3.9 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 4. The strip's row

- [x] 4.1 Delegate this group to `ka-developer`: layer `web`, task 4.2, `design.md` and the `usage-limits` delta
- [x] 4.2 Take the ⚠ of a Copilot row out of the name's box, which cuts its text on a phone, as the count of spare logins of a Claude Code account is
- [x] 4.3 See the strip in a browser, wide and at a phone's width, with a hub of made-up machines: a month past its credits, one with no budget, an unlimited plan, a failed reading, one never read, a month that ended, and Copilot accounts beside a Claude Code and a Gemini one. Write under this task what was seen, and fix through the artifacts what does not match the `usage-limits` delta
  - Wide (1440 and 1920 px) and phone (390 px), 7 Copilot accounts beside 2 Claude Code and 1 Gemini: «Mes» 122 % and «Extra» 44 %, no «Extra» without a budget, only the plan when unlimited, the last percentage with its ⚠ after a failure, 0 % and «reiniciado» once the month ended, and the amounts in the tooltips
  - Found and fixed here: on the phone the ⚠ was cut away with the name
- [x] 4.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify both pass
- [x] 5.2 Run `pnpm --filter web typecheck` and verify it passes
- [ ] 5.3 Run `ka pr-check --before-review --change copilot-usage` and fix every failure

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Update the server standards with `/ka:update-docs`: where Copilot's usage is read, that its token never leaves the machine, and how its warnings are recorded
- [x] 6.2 Correct the README's paragraph on Copilot's usage: which account is read, and that a token kept in the system's credential store needs `gh` logged in with the same account
- [x] 6.3 Check the changelog entry the contributor wrote (`changelogs/unreleased/20261222T150200000-feature-copilot-usage.json`) against `/ka:changelog`, and complete it with what this change adds
- [x] 6.4 Commit with `/ka:commit` once `pnpm --filter server test` passes

## 7. Review loop
<!-- ka-step: 6 -->

- [ ] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [ ] 7.2 Run `/ka:adversarial-review copilot-usage`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [ ] 7.3 Push the branch to the contributor's pull request (PR 232), already open, in place of opening one with `/ka:commit --pr`
- [ ] 7.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 8.1 Run `/ka:update-features copilot-usage` and verify `ka features-check --strict` exits 0
- [ ] 8.2 Run the tests of each layer the change touches and commit with `/ka:commit` once they pass

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 9.1 The project has no E2E suite; this step does not apply

## 10. Human review
<!-- ka-step: 9 -->

- [ ] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
- [ ] 10.2 Ask the owner who reviews the pull request and record the answer

## 11. features-check before the archive
<!-- ka-step: 10 -->

- [ ] 11.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- PR 231 merges first; then merge `master` into this branch, so this pull request holds only its own change.
- After the approval: `openspec archive copilot-usage -y`, `ka pr-check --archived --change copilot-usage`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
- Tell the contributor that what `GET /api/status` and the Stream Deck should show of Copilot is still the owner's decision.
