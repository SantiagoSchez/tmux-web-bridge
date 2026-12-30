# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the branch `feature/board-agent-teams` in its own worktree with `/ka:git-worktree create`; `git branch --show-current` prints it. There is no issue number: the owner asked for it in the chat

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `board-rules.test.ts`, `board-jump.test.ts`, `space-teams.test.ts` and `change-progress.test.ts`, and note, one line per module, whether they describe the current behaviour
  - `board-rules.test.ts`: updated in this change (the order of the counts of `familySummary`)
  - `board-jump.test.ts`: tests added in this change (places instead of columns)
  - `space-teams.test.ts`: up to date
  - `change-progress.test.ts`: up to date; tests of `changeParts` added in this change
- [x] 2.2 Read `side-list-badge.spec.ts` and the helpers of `web/browser-tests/` (`panel.ts`, `fixtures.ts`, `side-list-fleet.ts`), with the same note, and say whether `Panel` can open the board with teams or what it lacks
  - `side-list-badge.spec.ts`: up to date; it finds the lines of a change by `.change-lines`, which stays
  - `panel.ts`: opens the board by its route and takes cards with `parent`; `card()` gives every card the same `addedAt` and no other column, so the new tests pass their own
  - `side-list-fleet.ts`: up to date; it has no agent below an agent that asks on the same machine nor one queued or done, which the new tests add
- [x] 2.3 List the cases the deltas contradict (the order of the counts, the text of a change in a row) and update them in the group that makes them pass; see each one fail first
  - Only the order of the counts of `familySummary` contradicts the deltas: it goes with group 3

## 3. Shared rules

- [x] 3.1 Delegate this group to `ka-developer`: layer server, tasks 3.2 to 3.7, `design.md` and the spec deltas
- [x] 3.2 Test-first in a new `server/src/board-teams.test.ts`: `boardPlaces` of `shared/board-teams.ts` with an orchestrator at rest and at work, three levels, an agent in «Te esperan» with agents below it, a queued one, a failed launch and the order of the rows (D1)
- [x] 3.3 Test-first: `boardPlaces` with an orchestrator in «Hechas», alone and inside another team, with an orchestrator that is not among the tasks and with a loop (D1, D2)
- [x] 3.4 Test-first in `board-rules.test.ts`: `boardOrder` gives the columns only the cards of their own and `waiting` everybody, and the count of agents in teams by column (D3)
- [x] 3.5 Test-first in `board-jump.test.ts`: the changes between places and `planMoves` over them: row to card, card to row, row to row, a card with its team, a tie that appears or goes, and neither end in view (D4)
- [x] 3.6 Test-first in `board-rules.test.ts` and `space-teams.test.ts`: one order of the states in `familyCounts` (D11), and the agents of a team that are hidden as done, with the exception of those with agents below that are not
- [x] 3.7 Test-first in `change-progress.test.ts`: `changeParts` with progress, review, both, neither, and a pull request already linked (D10)
- [x] 3.8 Commit the group with `/ka:commit` once `board-teams`, `board-rules`, `board-jump`, `space-teams` and `change-progress` pass, with the change's OpenSpec artifacts

## 4. Bars of progress

- [x] 4.1 Delegate this group to `ka-developer`: layer web, tasks 4.2 to 4.5, `design.md` and the spec deltas
- [x] 4.2 Test-first in a new `web/browser-tests/change-bars.spec.ts`: in the detailed list, a bar with «7/23» filled to 30 % and its label «7/23 (30 %)», the text beside it, an empty one, one at 119 of 120 that is not full, two bars of the same width, and none in the compact list
- [x] 4.3 Draw the bar in `ChangeLines` from `changeParts`, with its styles in `web/src/styles.css`, and see 4.2 pass. Remove `changeLine`, which nothing uses then, and move the cases of its tests that `changeParts` does not have to it (D10)
- [x] 4.4 Test-first in the same file: the bar in a card of «Pendientes», in the card of a task and in its detail, with the pull request left out on the card that links it
- [x] 4.5 Change the sentence of «Ajustes › OpenSpec» that names the «☑» lines of the list; check the bar by hand in the light and the dark theme, with a contrast of 4.5:1 or more on both parts, and in a list of the least width
  - Contrast measured in Chromium: 5.17:1 and 4.64:1 (light), 6.19:1 and 4.67:1 (dark), on the empty and the filled part
- [x] 4.6 Commit the group with `/ka:commit` once `change-bars.spec.ts` and `side-list-badge.spec.ts` pass

## 5. The team in the card

- [x] 5.1 Delegate this group to `ka-developer`: layer web, tasks 5.2 to 5.8, `design.md` and the spec deltas
- [x] 5.2 Test-first in a new `web/browser-tests/board-teams.spec.ts`: an orchestrator at rest with three agents, one of them nested: its rows and what each says, no card for them, the counts of the columns, the header and the text of the empty column (D1, D3)
- [x] 5.3 Take the columns of the board from `boardPlaces` in `web/src/taskBoard.ts` and draw the team in `web/src/components/Family.tsx`: rows, gaps, head and tree, as on the approved sample (D8); see 5.2 pass
- [x] 5.4 Test-first: an agent that asks has its card with «Del equipo de plan» and its gap, with its own agents under the gap; an orchestrator in «Hechas» with an agent at work; an agent whose machine does not answer
- [x] 5.5 Test-first: pressing a row opens its detail; the gap and «Del equipo de plan» lead to each other, on a computer and on a phone with its tabs, with the focus on what they show (D7)
- [x] 5.6 Test-first: folding a team, after a reload and apart from the side list (D9); «Ver 2 hechos»; «Ver solo este equipo» and the name after «Abierto por»; the filter by project with an orchestrator of another one
- [x] 5.7 Draw «Sus agentes» of the detail with the same rows, with no gaps, each one opening its detail, and see its case pass
- [x] 5.8 Watch the team with `useScrolledOut`, apart from the head of its card, and check by hand that its mascots stop when it is out of view (D12)
  - Checked with a browser test instead of by hand: the mascots move while any part of the team is in view and stop when none is
- [x] 5.9 Commit the group with `/ka:commit` once `board-teams.spec.ts` passes

## 6. Leaving the team and going back

- [x] 6.1 Delegate this group to `ka-developer`: layer web, tasks 6.2 to 6.6, `design.md` and the spec deltas
- [x] 6.2 Test-first in `board-teams.spec.ts`: an agent that asks goes from its row to a card and back, with the count of «Te esperan» changed and the focus kept; with reduced motion, no mascot on the layer of the jumps
- [x] 6.3 Compare places in the effect of `web/src/boardSettle.ts` and move from and to a row in `web/src/boardJump.ts`, with one lookup of the element of an agent (D4, D6)
- [x] 6.4 Test-first: with a team folded, the mascot leaves from its line (D5); «Separar» gives the agent its card; a change of the filter moves nothing; when the orchestrator changes column, only its mascot jumps
- [x] 6.5 Test-first: a press held on a row keeps the row and its card in place, and opens the detail when it ends (D6)
- [x] 6.6 Check by hand, against a hub isolated as the testing standards say, on a computer and on a phone-sized screen: the arc and the trail from a row and back, from a row scrolled out, to a tab, and six agents that ask at once
  - Checked frame by frame with the panel fixture of the browser tests, which serves the real panel, instead of an isolated hub: it sets the states of six agents at the same moment. Flicker on a real phone is left for the trial on the hub.
- [x] 6.7 Commit the group with `/ka:commit` once `board-teams.spec.ts` passes

## 6b. Fix of the review before the pull request

- [x] 6b.1 Delegate this group to `ka-developer`: layer web, findings R1-01, R1-04, R1-05, R1-06 and R1-07, tasks 6b.2 to 6b.6, `design.md` and the spec deltas
- [x] 6b.2 Test-first in `board-teams.spec.ts`: the row of a launched agent says «También en la ventana» with the other agent that asks, on the card and in the detail, and keeps it while its machine does not answer (R1-01, D8)
- [x] 6b.3 The test of the jump reads the counts of the columns with the movement stopped or as the flyer appears, never against the clock; it passes 20 times in a row with 8 workers (R1-04)
- [x] 6b.4 A test of the row of a queued agent: «En cola» and its place in the queue; seen failing with the line taken out (R1-05)
- [x] 6b.5 Test-first: a folded team dims the mascots by the machine of each agent, both ways (R1-06)
- [x] 6b.6 Test-first: a press on a gap holds its agent, and lifting it shows the card (R1-07, D6)
  - The session added that the gap keeps saying why its agent left: in a narrow column it got shorter under the finger, and the click was lost. Seen failing first
- [x] 6b.7 The deltas the review asked for: `agent-families` («The orchestrator hears when one of its agents finishes», R1-02), `change-graph` (R1-03) and `board-sessions` (R1-01)
- [x] 6b.8 Run `/opsx:verify` again and the test commands of group 7, and commit the group with `/ka:commit` once they pass
  - Web: 511 passed, 11 skipped, in the three browsers. Server: 3524 passed; the first run had one failure in `task-seen.test.ts`, which this branch does not touch, and which passed 15 times alone and in the second full run. The four typechecks pass. Nothing to fix in the verification

## 6c. Fix of round 2

- [x] 6c.1 The deltas the review asked for: `agent-launch` (R2-01) and «Every window with an agent has a card» of `board-sessions`, renamed (R2-02), with both in `proposal.md`
- [x] 6c.2 Read every main spec for what else the change contradicts, and add its delta
  - Three more: «The changes are read apart…» (`change-progress`), «Every card has a menu…» (`task-board`) and «An older kit launches nothing…» (`agent-launch`)
- [x] 6c.3 Give the agent `lint` of the test board an agent that exists, with no cast to hide a wrong one (nitpick)
- [x] 6c.4 Run `/opsx:verify` again and the test commands of group 7, and commit the group with `/ka:commit` once they pass
  - Nothing to fix in the verification: the new scenarios are held by `board-teams.test.ts` and `board-teams.spec.ts`
  - Web: 511 passed, 11 skipped, in the three browsers. The first run failed in WebKit in the jump to «Te esperan»: the test paused every animation of the page, which froze WebKit for seconds. It now pauses only those of the jump: 195 of 195 in the three browsers
  - Server: 3524 passed with the machine at rest. With it loaded, two tests this branch does not touch failed by turns: `task-seen.test.ts` (one reading 300 ms after the kit is told) and the one of `gemini-accounts` in Issue #237

## 6d. The icon of a window with no agent (D13)

- [x] 6d.1 Delegate this group to `ka-developer`: layers `server` (`shared/` and its test) and `web`, tasks 6d.2 to 6d.5, `design.md` and the spec deltas
- [x] 6d.2 Review the tests of the modules it touches (`Mascot.tsx`, `Tree.tsx`, `Palette.tsx`, `WindowView.tsx`, `Grid.tsx`), one line per module
  - `Mascot.tsx`: `mascots.test.ts` up to date. `Tree.tsx`: the `side-list*`, `change-bars` and `board-teams` specs up to date; `win()` of the shared fixture now gives the icon the hub gives (none with no state, 📡 for ssh)
  - `Palette.tsx`, `WindowView.tsx` and `Grid.tsx` had no test: tests added in `window-icon.spec.ts`
- [x] 6d.3 The rule that tells a window where no agent runs, in `shared/`, with its test in `server/src/`
- [x] 6d.4 `WindowIcon` in the side list, the window search, the header of the open window and the windows view, in place of what each decides, with a browser test for each scenario of «A window with no agent shows the icon of a terminal»
- [x] 6d.5 Its style: the size inside the box of the mascots, in the normal and the compact list, with the number over its corner and no row taller
- [x] 6d.6 Look at the four places in a screenshot, in the light and the dark theme and on a phone
  - Looked at: the four places, both themes, both lists and a phone of 390 px
- [x] 6d.7 The web standards say what draws the icon of a window (`/ka:update-docs`), and a changelog entry of its own (`/ka:changelog`)
- [x] 6d.8 Commit the group with `/ka:commit`

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 `pnpm --filter server test` and `pnpm --filter server typecheck`
  - 3524 passed.
- [x] 7.2 `pnpm --filter web test` and `pnpm --filter web typecheck`
  - 496 passed, 11 skipped (each says why beside its `skip`), in the three browsers.
- [x] 7.3 `pnpm --filter browser-extension typecheck` and `pnpm --filter stream-deck-plugin typecheck`: both compile files of `shared/`
- [x] 7.4 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass
  - Passed, with the catalogue still to write (group 10) as its only warning.

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 Run `/ka:update-docs`: the web standards (the board has browser tests, the places of the agents, the jump from a row, the bar) and the list of `shared/` modules with a test
- [x] 8.2 Update the `README.md` where it describes the board or the «☑» lines; `rg -n "☑|Sus agentes" README.md docs` leaves none out of date but the feature catalogue
- [x] 8.3 Record the changelog entry with `/ka:changelog`
- [x] 8.4 Commit the group with `/ka:commit`

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 7 again when a file changed, and commit with `/ka:commit` once they pass
  - Nothing to fix: every requirement has its code and its tests, and the code follows D1 to D12. No file changed after group 7 but the documents and the changelog.
- [x] 9.2 Run `/ka:adversarial-review board-agent-teams`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says
  - Round recorded: 5 REQUIRED and 2 SUGGESTION, the two routed to `fix`; all in group 6b
- [x] 9.3 Open the pull request with `/ka:commit --pr`
  - PR #271
- [x] 9.4 Verify the new scope, the icon of group 6d: `/opsx:verify`, the test commands of group 7 and `ka pr-check --before-review`, and commit what they change
  - Nothing to fix: each scenario of the icon has its test in `window-icon.spec.ts`, and the code follows D13. Server: 3525 passed. Web: 544 passed, 11 skipped, in the three browsers. The four typechecks and `ka pr-check --before-review` pass
- [x] 9.5 Rewrite the description of the pull request to the new scope
- [x] 9.6 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`
  - Merge of `master` (PR #272) at `f3fd3f8c`, reviewed in a round of `--source conflict`: approved with no finding. On the merge: server 3608 passed (the run before failed only `task-seen.test.ts`, which this change does not touch), web 553 passed and 11 skipped, the four typechecks pass
  - Round on `65f4bdb1`: approved with no finding, the three of the round before fixed. The gate passes and there is no follow-up to offer

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features board-agent-teams`
- [x] 10.2 `ka features-check --strict` exits 0
- [x] 10.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 7, and commit with `/ka:commit` once they pass
  - No spec delta changed. Server: 3525 passed, after a run under load that failed three tests outside this change (Issue #237, Issue #261 and `task-seen.test.ts`). Web: 544 passed, 11 skipped

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite: this step does not apply. Record it here
  - Does not apply: the project has no E2E suite

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 776ce232: deployed on the hub, which answers with that commit; the owner is trying it. It replaced the trial of PR #273, with the owner's yes
- [x] 12.2 Ask the owner who reviews the pull request, and record the answer here
  - The owner tried the change on the hub and took it as good, without a manual review of the code
- [x] 12.3 Handle the reviewer's findings until the approval
  - No finding to handle: taken as good

## 13. Features check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 `ka features-check --strict` exits 0
