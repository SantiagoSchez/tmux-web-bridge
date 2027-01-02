# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the branch `feature/team-rows-machine-badge` in its own worktree with `/ka:git-worktree create`; `git branch --show-current` prints it. There is no issue number: the owner asked for it in the chat
  - The agent that launched this one created both

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `space-teams.test.ts` and `board-teams.test.ts`, and note, one line per module, whether they describe the current behaviour
  - `space-teams.test.ts`: up to date; it draws the tree without the machine rule, which gets its cases in this change
  - `board-teams.test.ts`: up to date; `sameSpace` gets its cases in this change
- [x] 2.2 Read the specs of `web/browser-tests/` that draw a team in the side list or on the board, with `side-list-fleet.ts`, `board-fleet.ts` and `outline()` of `panel.ts`, with the same note
  - `side-list.spec.ts`, `side-list-menu.spec.ts`, `side-list-move.spec.ts` and `side-list-badge.spec.ts`: tests updated in this change
  - `side-list-fold.spec.ts`, `side-list-follow.spec.ts` and `space-shortcut.spec.ts`: up to date; they read no machine nor space of a row that hangs
  - `board-teams.spec.ts`: tests updated in this change
  - `board-messages.spec.ts` and `board-conversation.spec.ts`: up to date; they read no machine of a row
- [x] 2.3 List the cases the deltas contradict and update them in the group that makes them pass; see each one fail first
  - Group 3: the outline of «tests» in `side-list.spec.ts` and `side-list-menu.spec.ts` («1.2 tests @linux-box (shop)»), the one of `side-list-move.spec.ts` («1.2 tests (shop)»), and the row that hangs of `side-list-badge.spec.ts`, which is in the space of its orchestrator
  - Group 4: the machine of «tests» and «review» in `board-teams.spec.ts`, both in the space of the agent that opened them

## 3. The side list

- [x] 3.1 Delegate this group to `ka-developer`: layers server (`shared/` included) and web, tasks 3.2 to 3.6, `design.md` and the spec deltas
- [x] 3.2 Test-first in `space-teams.test.ts`: `sameSpace` of a row in the space of the one above, in another space of its machine, in a space of the same name on another machine, and of rows under a row that hangs, both in its space and back in the orchestrator's (D1, D2)
- [x] 3.3 Add `sameSpace` to `TeamRow` and set it in `rowsUnder`; see 3.2 pass
- [x] 3.4 Test-first in the browser tests of the side list: no badge and no name of the space on a row in the space of the one above, detailed and compact; its second line with only the branch and no «·»; both on a row of another space; the space's name with a single machine; the tip with the space and the machine
- [x] 3.5 Test-first in `side-list-badge.spec.ts`, on a touch screen: the row that hangs in the space above gives its name the width up to the buttons, with nothing above them. Move the case of a hanging row with a badge to one that hangs from another space
- [x] 3.6 Draw the badge and the space's name by `sameSpace` in `WindowEntry`, and bring its docstring up to date; see 3.4 and 3.5 pass
- [x] 3.7 Commit the group with `/ka:commit` once `space-teams` and the `side-list*` specs pass

## 4. The teams of the board

- [x] 4.1 Delegate this group to `ka-developer`: layers server (`shared/` included) and web, tasks 4.2 to 4.5, `design.md` and the spec deltas
- [x] 4.2 Test-first in `board-teams.test.ts`: `sameSpace` of two cards in one space, in two of one machine, on two machines with the same tmux ids, on two tmux servers, and with one in the queue, with its window lost or with no known server (D3)
- [x] 4.3 Add `sameSpace` to `shared/board-teams.ts`; see 4.2 pass
- [x] 4.4 Test-first in `board-teams.spec.ts`: the machine on the rows of a card and of «Sus agentes», under a row, under a gap and in the queue, and no empty line without machine and branch
- [x] 4.5 Pass the line above through `Lines` and draw the machine by it in `AgentRow`; see 4.4 pass
- [x] 4.6 Commit the group with `/ka:commit` once `board-teams` (both) passes

## 5. Check in a browser

- [x] 5.1 With an isolated hub (its own data folder, port and tmux socket) and two machines, look at a team in the detailed and the compact list, with a mouse and on a touch screen, in both themes, and at the card and the detail on the board. Look at the list with a single machine too
  - Seen with a hub on a data folder and port of its own and one tmux server per machine: the detailed and the compact list with a mouse and on a 390 px touch screen, dark and light, the tip, the card and the detail on the board (also on the phone), and the list with a single machine. As specified, no page error.

## Fix of the review before the pull request

- [x] F.1 Delegate this group to `ka-developer`: R1-01, layers server (`shared/` included) and web, tasks F.2 and F.3, `design.md` (D3) and the `agent-families` delta
- [x] F.2 Test-first in `board-teams.test.ts`: `sameSpace` of a launched agent whose window is now in another space than the one kept in its card, of one that is back, and of a machine that does not answer or a window that is gone, which fall back to the kept one. In `board-teams.spec.ts`: the row of an agent moved out of the space of its orchestrator says its machine
- [x] F.3 Compare the space each window is in now (D3); see F.2 pass
- [x] F.4 Correct what the web standards say of the lines compared (R1-02) and what the README says of the machine on the rows of a team (R1-03)
- [x] F.5 Commit the group with `/ka:commit` once the test commands of group 6 pass
  - Server: 3683 pass in the second run; the first had one failure in `task-seen.test.ts` (Issue 278, open). Web: two whole runs of the same code, each with one failure that the other run passed: `vocabulary.spec.ts` (WebKit, 39 of 39 on its own) and `board-messages.spec.ts:552` (WebKit), which fails 3 times in 100 on v1.59.0 too, without this change. Typechecks clean.

## Change of scope: the machine and the space, each on its own

The owner tried the change on the hub: a row in another space of the machine of the agent it hangs from still repeated the machine. What groups 3 and 4 and the fix above say of `sameSpace` on the board no longer holds.

- [x] S.1 Delegate this group to `ka-developer`: layers server (`shared/` included) and web, tasks S.2 to S.6, `design.md` (D1 to D3) and the spec deltas
- [x] S.2 Test-first in `space-teams.test.ts`: `sameMachine` and `sameSpace` of a row in the space of the one above, in another space of its machine, in a space of the same name on another machine, and under a row that hangs, on its machine and back on the orchestrator's
- [x] S.3 Test-first in the browser tests of the side list: no badge and the name of the space on a row in another space of the same machine, under the orchestrator and under a row that hangs; the badge and the space on another machine. On a touch screen, the hanging row with a badge hangs from one of another machine
- [x] S.4 Add `sameMachine` to `TeamRow` and draw the badge by it in `WindowEntry`, with their docstrings; see S.2 and S.3 pass
- [x] S.5 Test-first in `board-teams.spec.ts`, on the card and under «Sus agentes»: no machine on a row in another space of the same machine nor on a queued one of the same machine, the machine on those of another one and under a gap. Then compare the machines in `AgentRow`; see it pass
- [x] S.6 Remove what nothing uses any more: `sameSpace()` of `shared/board-teams.ts` with its imports and tests, the `export` of `TaskMachine` if nobody else needs it, and the helpers of `board-fleet.ts` that only its browser test used
- [x] S.7 Say the new rule in the web standards, the README and the changelog entry
- [x] S.8 Commit the group with `/ka:commit` once the test commands of group 6 pass
  - Server: 3707 pass. Web: 1202 pass, 16 skipped. Typechecks clean.
  - Seen in a browser with an isolated hub and two machines: a row in another space of the machine of the one it hangs from, which hangs itself, says its space and no machine, in the detailed and the compact list and on a touch screen; on the board, only the agent of the other machine says its own.

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 `pnpm --filter server test` and `pnpm --filter server typecheck`
  - 3681 pass, typecheck clean. A first run, with the machine loaded, had failed; its output was cut and does not say which test. The run after it, with no change in between, passed.
- [x] 6.2 `pnpm --filter web test` and `pnpm --filter web typecheck`
  - 1146 pass, 15 skipped, typecheck clean. A first run, with the machine loaded, had one failure in `vocabulary.spec.ts` (the search, WebKit), which this change does not touch; it passed in the next run.
- [x] 6.3 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass
  - Passes; its warnings are the catalogue sections that group 9 writes.

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 Run `/ka:update-docs`: what the web standards say of a machine's name in a row
- [x] 7.2 Record the changelog entry with `/ka:changelog`
- [x] 7.3 Commit the group with `/ka:commit`

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 6 again when a file changed, and commit with `/ka:commit` once they pass
  - Run again after the fix of the review: the four requirements and their scenarios, the moved agent included, have their code and their test. One sentence of D3 still said that the line above always says its machine; corrected.
  - The four requirements and their scenarios are in the code and each has a test; D1 to D4 are followed. Nothing to fix, no file changed after group 7.
- [x] 8.2 Run `/ka:adversarial-review team-rows-same-space`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says
  - Round 1: R1-01 (REQUIRED) and two nitpicks, all three fixed in the group «Fix of the review before the pull request». No suggestions and no questions.
- [x] 8.3 Open the pull request with `/ka:commit --pr`
  - PR #280
- [x] 8.4 Run `/opsx:verify` on the new scope and fix what it reports through the artifacts
  - The four requirements and their scenarios are in the code and each has a test; D1 to D4 are followed. Nothing to fix.
- [x] 8.5 Rewrite the description of PR #280 to the new scope with `gh pr edit 280 --body-file <file>`
- [x] 8.6 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`
  - After the change of scope, round 1 of the new budget, full, at `20cf7730`: no findings of any severity. The gate passes.
  - The merge of `master` at `c14f01ef` (a conflict in one line of `README.md`): a round of `--source conflict`, no findings.
  - Round 1 on PR #280, full, at `ea48fb1a`: no new finding, R1-01 to R1-03 closed. No suggestions and no questions. The gate passes.

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features team-rows-same-space`
  - Again after the change of scope: the same four sections, the last one renamed to «La máquina, solo si es otra».
  - Four sections of `docs/FEATURES.md`, one of them new.
- [x] 9.2 `ka features-check --strict` exits 0
- [x] 9.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 6, and commit with `/ka:commit` once they pass
  - Server: 3707 pass. Web: 1201 pass, 16 skipped, 1 failed: `board-messages.spec.ts:287` (Firefox), which measures the buttons before their column shows. It fails 2 times in 60 on its own with the machine loaded, this change does not touch it, and it passed in the whole run of the same code before the catalogue. Typechecks clean.
  - No spec delta changed. Server: 3683 pass. Web: 1149 pass, 15 skipped. Typechecks clean.

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite: this step does not apply. Record it here
  - Does not apply: no E2E suite.

## 11. Human review
<!-- ka-step: 9 -->

- [x] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 5078382e: the owner declined it: they will try PR #276, PR #279 and PR #280 together in a single deploy, which another agent coordinates.
  - at a59becc2: deployed by that agent in the joint trial. The owner found that a row in another space of the same machine still repeats the machine: see «Change of scope: the machine and the space, each on its own».
  - at 20cf7730: not run from here: the agent that coordinates the joint trial deploys it again for the owner.
  - at b3faea2b: deployed by that agent in `6b4e5463`, with PR #284 and PR #285. The owner tried the three and said yes to merging them.
  - at c14f01ef: not deployed again: it is the merge of `master`, asked for after that yes, and the code of this change is the one the owner tried.
- [x] 11.2 Ask the owner who reviews the pull request, and record the answer here
  - Answer: the owner takes it as good without a manual review, after trying PR #280, PR #284 and PR #285 together on the hub. The agent that coordinated the trial passed the answer on.
  - The human review is that joint trial: no archive and no merge until the owner says yes after it.
- [x] 11.3 Handle the reviewer's findings until the approval
  - The joint trial found one, the machine repeated in another space, fixed by the change of scope; the second trial left none.

## 12. Features check before the archive
<!-- ka-step: 10 -->

- [x] 12.1 `ka features-check --strict` exits 0
