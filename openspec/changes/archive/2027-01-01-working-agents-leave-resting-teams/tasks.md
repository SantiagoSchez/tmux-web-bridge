# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the branch `bugfix/working-agents-of-a-resting-parent` in its own worktree with `/ka:git-worktree create`; `git branch --show-current` prints it. There is no issue number: the owner reported it in the chat

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `board-teams.test.ts`, `board-rules.test.ts` and `board-jump.test.ts`, and note, one line per module, whether they describe the current behaviour
  - `board-teams`: describes the old rule wherever a card in «En reposo» or «Te esperan» holds an agent at work as a row. Updated in this change (3.3)
  - `board-rules`: the counts of the agents in teams have «api» and «tests» at work in the team of «plan» at rest. Updated in this change (3.3)
  - `board-jump`: tests up to date; 3.5 adds a case
- [x] 2.2 Read the browser tests that use `teamBoard()` or a card with `parent`, with the same note, and list the cases the deltas contradict: they are updated in the group that makes them pass
  - `board-teams.spec.ts`: every case that opens `teamBoard()` with «plan» at rest and looks for the rows of «tests», «endpoints» or «review»; «3 agentes trabajan en sus equipos.»; the jump of «plan» alone; the presses on a row with «plan» at rest. Updated in this change (4.2 to 4.5)
  - `board-messages.spec.ts`: the same rows and lines in the card of «plan». Updated in this change (4.2)
  - `talk.spec.ts` and `side-list-menu.spec.ts`: not read as contradicting the deltas; 4.7 runs them
- [x] 2.3 No line holds the bug: `boardPlaces` did what the owner had approved (D2 of `2026-12-30-board-agent-teams`), and the owner has now chosen otherwise, so no review let anything through
- [x] 2.4 No question for a reviewer to write into the standards, for the same reason. The decision replaced is in «Earlier decisions» of `design.md`

## 3. The places and what holds them

- [x] 3.1 Delegate this group to `ka-developer`: layer server (`shared/` included), tasks 3.2 to 3.5, `design.md` and the spec deltas
- [x] 3.2 Test-first in `board-teams.test.ts`: an agent at work with its orchestrator in «En reposo» and in «Te esperan» has a card and a gap, and is a row with it in «Trabajando»; it takes its agents with it; under an agent at rest, under a gap and under a done one (which stays in view); the ones at rest and in the queue stay as rows (D1, D2). See each one fail first
- [x] 3.3 Change `boardPlaces` and its comment, and update the cases that describe the old rule; see 3.2 pass
- [x] 3.4 Test-first there: the function of D3 adds the holder of a row and of the gap of an agent at work, and the orchestrators in between, up to the top; adds none for one shown in «Te esperan», for a card with no gap nor for an id with no place. Write it and see it pass
- [x] 3.5 Test-first in `board-jump.test.ts`: `placeChanges` from the places before and after an orchestrator starts and stops gives it first and then its agents at work, and not those at rest. If it passes at once, see it fail under a mutation and note it here
- [x] 3.6 Commit the group with `/ka:commit` once `board-teams`, `board-rules` and `board-jump` pass

## 4. The board

- [x] 4.1 Delegate this group to `ka-developer`: layer web, tasks 4.2 to 4.6, `design.md` and the spec deltas
- [x] 4.2 Put «plan» at work in `teamBoard()` (D5) and update the tests that look for its card in «En reposo»; the ones about an orchestrator at rest say `plan: 'idle'` and what the deltas say
- [x] 4.3 Test-first in `board-teams.spec.ts`: with «plan» at rest and with its turn finished, the cards in «Trabajando» with «Del equipo de plan», the gaps, the counts and the header; the gap leads to the card and back; the folded team; an empty «En reposo» that says how many rest in their teams. Remove the text of «Trabajando» from `IN_TEAMS` (D2)
- [x] 4.4 Test-first there: a press on the card of an agent at work, and its menu open, keep it and the card of its team where they are while «plan» starts to work, and the press opens its detail; the same with a press on a gap under a row at rest that starts to work (the press names the orchestrators between the gap and the card, since one in «Te esperan» holds nobody by itself), and with the card of an agent whose orchestrator is a row at rest that starts to work; a half-written answer does not hold «plan» (D3). Pass the ids of D3 to `settleColumns` in `boardSettle.ts` and see them pass
- [x] 4.5 Test-first there: «plan» starts and stops with one agent at work and one at rest, and the mascots that leave and land are those of the deltas; with 2 jumps at once and four agents, two jump and the rest fade; with the focus on a card that becomes a row, the row gets it; nothing is left on the layer of the jumps. Fix what fails (D4)
- [x] 4.6 Look at the board at 1400 and 390 px, in both themes, with «plan» at rest and three agents at work, and note here what was seen
  - At 1400 px «En reposo» has «plan» with the gaps of «tests» and «endpoints» and the row of «docs», and «Trabajando» their two cards with «Del equipo de plan», «review» inside the one of «endpoints». At 390 px, the same in its two tabs. Nothing is cut off or overlaps, in either theme
- [x] 4.7 Commit the group with `/ka:commit` once `board-teams`, `board-messages`, `board-conversation` and the other browser tests the group touched pass

## 4b. Fix of the review before the pull request

No finding's path lies in a layer, so the session writes the fix.

- [x] 4b.1 `board-jumps`, «Separated by the owner»: the card opens where the time it got to «Trabajando» puts it, below a «plan» that began later. `task-board`, «The last card that moved goes on top»: the same for an agent that leaves its team, with its scenario (R1-01)
  - The code stays: every card already goes by that time, which the hub keeps, so every device orders them alike
- [x] 4b.2 A test for each in `board-teams.spec.ts` and `board-rules.test.ts`
  - Both passed at once, and each was seen failing with a mutation of `boardOrder` that puts the agents of a team on top
- [x] 4b.3 `board-sessions`, «The row of an agent in a team says the other agents of its window»: in the delta, with «plan» at work (R1-02)
- [x] 4b.4 The sentence of `README.md` this change made incomplete (R1-03), and `TaskCard.tsx` in the Impact of the proposal (R1-04)
- [x] 4b.5 Commit the group with `/ka:commit` once the test commands of group 5 pass

## 5. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 5.1 `pnpm --filter server test` and `pnpm --filter server typecheck`
- [x] 5.2 `pnpm --filter web test` and `pnpm --filter web typecheck`
- [x] 5.3 `pnpm --filter browser-extension typecheck` and `pnpm --filter stream-deck-plugin typecheck`: both compile files of `shared/`
- [x] 5.4 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass

## 6. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 6.1 Run `/ka:update-docs`: the web standards, where they say what holds a card in its column
- [x] 6.2 Record the changelog entry with `/ka:changelog`
- [x] 6.3 Commit the group with `/ka:commit`

## 7. Review loop
<!-- ka-step: 6 -->

- [x] 7.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 5 again when a file changed, and commit with `/ka:commit` once they pass
- [x] 7.2 Run `/ka:adversarial-review working-agents-leave-resting-teams`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says
  - Round 1 at d78a8c8a: no fault in the code; two REQUIRED in the specs, a suggestion and a nitpick, all handled in group 4b. `/opsx:verify` again: the new scenarios have their tests
- [x] 7.3 Open the pull request with `/ka:commit --pr`
- [x] 7.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`
  - Round 1 at 039bb73c: approved with a nitpick, and the findings of the review before it closed. No suggestion left to offer

## 8. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 8.1 Run `/ka:update-features working-agents-leave-resting-teams`
- [x] 8.2 `ka features-check --strict` exits 0
- [x] 8.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 5, and commit with `/ka:commit` once they pass

## 9. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 9.1 The project has no E2E suite: this step does not apply. Record it here
  - Does not apply: the project has no E2E suite

## 10. Human review
<!-- ka-step: 9 -->

- [x] 10.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 862d918f: deployed, and the hub answers with that commit
- [x] 10.2 Ask the owner who reviews the pull request, and record the answer here
  - The owner took it as good, with no manual review
- [x] 10.3 Handle the reviewer's findings until the approval
  - None: taken as good

## 11. Features check before the archive
<!-- ka-step: 10 -->

- [x] 11.1 `ka features-check --strict` exits 0
