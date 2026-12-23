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

## 5. Fix of the review before the pull request

- [x] 5.1 Delegate this group to `ka-developer`: layer `server`, tasks 5.2 to 5.6, and layer `web`, tasks 5.7 and 5.8, `design.md` (D2, D3, D8, D9) and the spec deltas; findings R1-01 to R1-06 and R1-08 of the adversarial review
- [x] 5.2 R1-02, test first in `server/src/copilot.test.ts`: the scenarios of the environment tokens; `gh` is asked without those variables, and a classic token is never used, wherever it comes from
- [x] 5.3 R1-01, test first: the scenario «gh keeps its token in the Mac's Keychain», with a `gh` that answers only when the fake tmux runs it; no token in any recorded command line, and the private folder gone at the end, also when `gh` fails
  - Also run against an isolated real tmux, with a stand-in for `gh` that answers only inside it: the token comes back, the folder is gone and no pane shows anything. Not tried: a real Mac's Keychain
- [x] 5.4 R1-03, test first: the scenario «The answer no longer carries the credits», and answers with the numbers as text, renamed or missing; an unlimited plan without them is still a reading
- [x] 5.5 R1-04, test first in `server/src/push.test.ts`: a push service that takes the connection and never answers is given up at the time limit
- [x] 5.6 R1-05: tests of the scenarios «A machine that is not connected» and «Less than 10 minutes since the last reading», each seen failing with its check removed
- [x] 5.7 R1-06: the account's name opens a menu, as the rows of the other agents do
- [x] 5.8 R1-08: the comments of `LimitsBar.tsx` that leave Copilot's rows and meters out
- [x] 5.9 R1-07 and the documents: `README.md` says «horario de descanso» and which token is read, and the server standards name the new order and the push's time limit
- [x] 5.10 See the menu in a browser at a phone's width, with a failed reading and with an unlimited plan
  - 390 px, 7 Copilot accounts: past the credits, with no budget, unlimited, a failed reading, never read, a month that ended and no reset date. Each menu gives its lines, none is wider than the sheet, and the ⚠ opens it too
  - Found and fixed here: a menu with no action left an empty list for a screen reader
- [x] 5.11 Commit the group with `/ka:commit` once `pnpm --filter server test` and the typechecks of `server` and `web` pass

## 6. Fix of round 2

- [x] 6.1 Delegate this group to `ka-developer`: layer `server`, tasks 6.2 and 6.3 (findings R2-01 and R2-02), `design.md` (D5) and the `copilot-usage` delta
- [x] 6.2 R2-01, test first in `server/src/copilot.test.ts`: the scenario «A machine that does not answer in time», with the error the real `TmuxExec` gives, and a command that fails with nothing on its error output. No reason shows any of the script
- [x] 6.3 R2-02, test first in `server/src/copilot.test.ts`: the scenario «The other machine is off», and that with no machine connected the readings of all of them count
- [x] 6.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 7. Fix of round 3

- [x] 7.1 Delegate this group to `ka-developer`: layer `server`, task 7.2 (finding R3-01), `design.md` (D5) and the `copilot-usage` delta
- [x] 7.2 R3-01, test first in `server/src/copilot.test.ts`: the three scenarios of «Open panels hear at once what a connection changes». Then the call from the machine's `change` in `server/src/index.ts`
- [x] 7.3 Check the wiring on a started hub: it starts, and an open panel hears the change
- [x] 7.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify both pass
- [x] 8.2 Run `pnpm --filter web typecheck` and verify it passes
- [x] 8.3 Run `ka pr-check --before-review --change copilot-usage` and fix every failure

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 Update the server standards with `/ka:update-docs`: where Copilot's usage is read, that its token never leaves the machine, and how its warnings are recorded
- [x] 9.2 Correct the README's paragraph on Copilot's usage: which account is read, and that a token kept in the system's credential store needs `gh` logged in with the same account
- [x] 9.3 Check the changelog entry the contributor wrote (`changelogs/unreleased/20261222T150200000-feature-copilot-usage.json`) against `/ka:changelog`, and complete it with what this change adds
- [x] 9.4 Commit with `/ka:commit` once `pnpm --filter server test` passes

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 10.2 Run `/ka:adversarial-review copilot-usage`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 10.3 Push the branch to the contributor's pull request (PR 232), already open, in place of opening one with `/ka:commit --pr`
- [x] 10.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features copilot-usage` and verify `ka features-check --strict` exits 0
- [x] 11.2 Run the tests of each layer the change touches and commit with `/ka:commit` once they pass

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite; this step does not apply

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at f8adbcb: the owner declined the deploy
- [x] 13.2 Ask the owner who reviews the pull request and record the answer: the owner took it as good

## 14. features-check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- PR 231 merges first; then merge `master` into this branch, so this pull request holds only its own change.
- After the approval: `openspec archive copilot-usage -y`, `ka pr-check --archived --change copilot-usage`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
- Tell the contributor that the Stream Deck shows GitHub Copilot CLI only on «Agente esperando», so the month's usage stays out of `GET /api/status`.
