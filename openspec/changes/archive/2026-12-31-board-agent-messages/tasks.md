# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the branch `feature/board-agent-messages` in its own worktree with `/ka:git-worktree create`; `git branch --show-current` prints it. There is no issue number: the owner asked for it in the chat

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `board-rules.test.ts`, `board-teams.test.ts`, `board-jump.test.ts`, `agent-messages.test.ts`, `agent-messenger.test.ts` and the tests of `TaskBoard` that cover `moved`, and note, one line per module, whether they describe the current behaviour
  - `board-rules.test.ts`: up to date; the case of `waitsForOwner` passes bare states and is updated in this change, with cases of `writes`
  - `board-teams.test.ts`: up to date; the reason of a gap gets a case in this change
  - `board-jump.test.ts`: up to date; the envelope is added in this change
  - `agent-messages.test.ts` and `agent-messenger.test.ts`: up to date
  - `board.test.ts` (`moved`): up to date; `rig()` takes the messages that wait in this change
- [x] 2.2 Read the specs of `web/browser-tests/` that cover the board, «Pendientes» and the layers of the back button, with `panel.ts` and `board-fleet.ts`, with the same note, and say what `Panel` lacks to play `agentMessages`, `agentMail` and the conversation
  - `board-teams.spec.ts`, `change-bars.spec.ts` and `launch-space.spec.ts`: up to date
  - `side-list-sections.spec.ts`: up to date; it covers «Pendientes» with launches only, so the decisions of a message get their first test in group 4
  - The layers of the back button have no browser test: `board-conversation.spec.ts` brings the first ones
  - `Panel` lacks `agentMessages` and `agentMail` in `Fleet` and `show()`, an answer per card for the conversation that can change or fail, a record of what is read, and a reconnection of its socket; and it must not answer `agentDecide` as an action
- [x] 2.3 List the cases the deltas contradict and update them in the group that makes them pass; see each one fail first
  - Only the case of `waitsForOwner` in `board-rules.test.ts` contradicts the deltas: it goes with group 3

## 3. The rules and the hub

- [x] 3.1 Delegate this group to `ka-developer`: layer server (`shared/` included), tasks 3.2 to 3.9, `design.md` and the spec deltas
- [x] 3.2 Test-first in `board-rules.test.ts` and `board-teams.test.ts`: `withWriting` and what reads `writes` (the column at work, at rest, offline, in Done and with another reason; the urgency and its time; the count of a team; the reason of a gap), and `waitsForOwner` with a status (D1)
- [x] 3.3 Test-first in a new `server/src/board-messages.test.ts`: `endTask` by window, by names after another tmux server, with two of the same name, with one done and with none (D2)
- [x] 3.4 Test-first there: `boardMail` (every accepted one, the last delivered of each receiver, nothing pending nor ended otherwise), `plainMessage` (headings, lists, code, emphasis, links) and the cut (D3)
- [x] 3.5 Test-first there: `mailHold` with each reason and their order (D4), and `conversations` with several others, one with no card and two agents of one window (D2, D5)
- [x] 3.6 Test-first in the tests of `TaskBoard`: a message that waits writes `moved` in its sender's card a second later, deciding it takes it back, and it is as it was after the hub starts again
- [x] 3.7 Test-first in a new `server/src/agent-mail.test.ts`: `GET /api/tasks/:id/messages` answers the messages of a card in order, 404 with no card, and refuses an agent's token and an access token (D5)
- [x] 3.8 Wire it in `index.ts`: the board looks again when the messages change, `agentMail` in the snapshot and before `agentMessages` on each change, only when it differs from the last one sent, and the route
- [x] 3.9 Boot smoke test: start the hub built from the branch with its own data folder, port and `TMUX_TMPDIR`, wait for its ready line, read `agentMail` in the snapshot of `/ws`, and stop it
  - The hub built from the branch gave its ready line, `agentMail` came before `agentMessages` in the snapshot, and it stopped with no errors
- [x] 3.10 Audit every producer and consumer of `agentMessages`, `agentMail`, `TaskStatus` and `waitsForOwner` in `server`, `web`, `browser-extension` and `stream-deck-plugin`, and note here that each is up to date
  - `agentMessages`: sent by `index.ts`, read by `web/src/ws.ts` and `state.ts`; its shape does not change
  - `agentMail`: sent by `agent-mail.ts` and `index.ts`; the panel has its signal and reads it in group 5
  - `TaskStatus`: `shared/board.ts`, `shared/board-teams.ts` and `server/src/board.ts` are up to date; `family-notices.ts` and `space-teams.ts` read only its state; the panel (`taskBoard.ts`, `boardSettle.ts`, `Family.tsx`, `TaskCard.tsx`, `taskLooks.ts`) gets `writes` in group 4
  - `waitsForOwner`: `shared/board.ts`, `web/src/taskBoard.ts` and `TaskCard.tsx` pass a status
  - `browser-extension` and `stream-deck-plugin` use none of the four
- [x] 3.11 Commit the group with `/ka:commit` once `board-rules`, `board-teams`, `board-messages`, `agent-mail` and the tests of `TaskBoard` and of the messenger pass

## 4. The message that waits, on the board

- [x] 4.1 Delegate this group to `ka-developer`: layer web, tasks 4.2 to 4.6, `design.md` and the spec deltas
- [x] 4.2 Test-first in a new `web/browser-tests/board-messages.spec.ts`: an agent at work with a message goes to «Te esperan», says «Trabajando», shows the text in three lines and its decisions, counts in the header and sends `agentDecide`; once decided it goes back
- [x] 4.3 Take `writes` into the states of `web/src/taskBoard.ts` and `boardSettle.ts`, extract `AskDecisions` from `AgentAsks.tsx` (D8) and draw the message on the card; see 4.2 pass
- [x] 4.4 Test-first: the gap of an agent of a team and its count, an orchestrator with its team, two messages, one with a question, a new window and its third decision, a card in «Hechas», a machine that does not answer, and a message that expires
- [x] 4.5 Show it in the detail, with the arrows and the header through it; see 4.4 pass
- [x] 4.6 Check the card at 320 px wide and in both themes: the three decisions in one row, nothing cut off
- [x] 4.7 Commit the group with `/ka:commit` once `board-messages`, `board-teams` and `side-list-sections` pass

## 5. The last message received

- [x] 5.1 Delegate this group to `ka-developer`: layer web, tasks 5.2 to 5.5, `design.md` and the spec deltas
- [x] 5.2 Test-first in `board-messages.spec.ts`: the last message on a card, a row, a card in «Hechas» and the detail, replaced by the next one, none in a folded team, with no marks of format
- [x] 5.3 Read `agentMail` in `ws.ts` and `state.ts`, and draw the message on the card, the row (D9) and the detail; see 5.2 pass
- [x] 5.4 Test-first: each reason of `mailHold` with its dashed border, and «Leer entero ›» only when the text does not fit, also after the width changes
- [x] 5.5 Draw them; see 5.4 pass
- [x] 5.6 Commit the group with `/ka:commit` once `board-messages` and `board-teams` pass

## 6. The conversation

- [x] 6.1 Delegate this group to `ka-developer`: layer web, tasks 6.2 to 6.6, `design.md` and the spec deltas
- [x] 6.2 Test-first in a new `web/browser-tests/board-conversation.spec.ts`: pressing a message opens it and not the detail; the sides, the mascots, the names and the times; the last one in view; the buttons of several others; «Responde a»; «Ver entero»; the one that waits, whole, with its decisions; the one rejected
- [x] 6.3 The panel `web/src/components/AgentTalk.tsx` with `taskTalk` (D6); see 6.2 pass
- [x] 6.4 Test-first, in `board-messages.spec.ts`: the row of an agent done in its team shows the message it left, with its decisions. In `board-conversation.spec.ts`: a new message while it is open, one that expires, the other end with no card, the hub that does not answer and «Reintentar»; Escape and the back button before the detail; the focus back on the message
- [x] 6.5 Its layer in `backButton.ts`, Escape, `covered()` and `unsavedWork`; see 6.4 pass
- [x] 6.6 Test-first: pressing a card beside the conversation closes it and shows its detail, with the focus in the detail. Check the conversation on a phone (390 px and 320 px) and on a computer, in both themes
- [x] 6.7 Commit the group with `/ka:commit` once `board-conversation`, `board-messages` and `board-teams` pass

## 7. The envelope

- [x] 7.1 Delegate this group to `ka-developer`: layers server (`shared/board-jump.ts` and its test) and web, tasks 7.2 to 7.5, `design.md` and the spec deltas
- [x] 7.2 Test-first in `board-jump.test.ts`: the curve of the envelope, over the top and to one side, and which ones fly of those that come, by their ends, their number and what was seen (D7)
- [x] 7.3 Test-first in `board-messages.spec.ts`: it flies after the card is back, and at once for a rule; once per message; to a folded team; to the tab on a phone; none with reduced motion, with the board just opened, with 0 jumps nor with both ends out of view; to a new card when it is delivered
- [x] 7.4 `web/src/boardMail.ts` over the elements and the layer of `boardJump.ts`, with the mark on the receiver's mascot; see 7.2 and 7.3 pass
- [x] 7.5 Check the flight in the three browsers and that nothing is left on the layer when the board closes in the middle
- [x] 7.6 Commit the group with `/ka:commit` once `board-jump`, `board-messages` and `board-teams` pass

## 7b. Fix of the review before the pull request

- [x] 7b.1 Delegate this group to `ka-developer`: layers server (`shared/` included) and web, findings R1-01, R1-02 and R1-05, tasks 7b.2 to 7b.5, `design.md` (D2, D3 and D4) and the spec deltas
- [x] 7b.2 Test-first in `board-messages.test.ts`: with the old card on the board, done or without its window, the end is the only live card with its names on another tmux server; the old one with none, with two, or with one on the same server. A pending message of a sender that came back gives `writes` to the new card (R1-01)
  - With two or none in use, and for a window of the same server, the tests passed at once; each was seen failing under a mutation
- [x] 7b.3 Test-first there: the card and the conversation give the same reason for one accepted message with `opens`, a pane and no `openedAt`; one function has the rule and the messenger uses it too (R1-02)
- [x] 7b.4 Test-first there: a message of 8,000 characters on one line of unclosed marks is cleaned within its first 1,600, and is cut (R1-05)
  - `messageStart` has the limit, and the panel uses it too for a message that waits and for the one an answer answers
- [x] 7b.5 Test-first in the browser tests of the board, the scenarios the deltas gain and no test covers yet: the new card after tmux starts again, a turn seen or marked as read with a message to decide, and the same reason in the conversation
  - The scenarios held in the code already: the tests were seen failing under mutations
- [x] 7b.6 Bring the deltas of `task-board` and `agent-families` up to date with what a message changes in them (R1-03)
- [x] 7b.7 Compare the mock-up with the board and the conversation at 1400 and 390 px, in both themes, and write what differs in `design.md` (R1-04)
  - D11 has the list; nothing in it needed a change of the code
- [x] 7b.8 Run `/opsx:verify` and the test commands of group 8, and commit with `/ka:commit` once they pass
  - `/opsx:verify`: no divergence. Server 3658/3658, web 875 passed and 13 skipped, typechecks clean. A run before failed once in `keys.spec.ts` (the Escape that closes the launch dialog), which this change does not touch and passed 15 of 15 on its own

## 7c. Fix of round 2

- [x] 7c.1 Delegate this group to `ka-developer`: layer server, finding R2-01, tasks 7c.2 and 7c.3
- [x] 7c.2 In `agent-mail.test.ts`, replace the budget of 500 ms by an order: the card moved no later than the answer to the decision arrived. Seen failing without the call that tells the board of a change of the messages
  - Without the call it failed 10 of 10 times
- [x] 7c.3 In `board-messages.spec.ts`, take out the upper limit of 5 s of the envelope that waits for its sender's card: the wait for the envelope has its own
- [x] 7c.4 Run `/opsx:verify` and the test commands of group 8, and commit with `/ka:commit` once they pass
  - Server and web tests, typechecks and `ka pr-check --before-review` passed before the commit
  - `/opsx:verify` ran after the commit and after round 2, not before them: no divergence. Since the previous one only the two tests changed, and the specs and D7 still say what they check

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 `pnpm --filter server test` and `pnpm --filter server typecheck`
- [x] 8.2 `pnpm --filter web test` and `pnpm --filter web typecheck`
- [x] 8.3 `pnpm --filter browser-extension typecheck` and `pnpm --filter stream-deck-plugin typecheck`: both compile files of `shared/`
- [x] 8.4 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 Run `/ka:update-docs`: the server standards (`agentMail`, the route), the web standards (the message on the board, the conversation as a layer, the envelope) and the list of `shared/` modules with a test
- [x] 9.2 Update the `README.md` where it describes the board or the messages between agents
- [x] 9.3 Record the changelog entry with `/ka:changelog`
- [x] 9.4 Commit the group with `/ka:commit`

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 8 again when a file changed, and commit with `/ka:commit` once they pass
- [x] 10.2 Run `/ka:adversarial-review board-agent-messages`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says
  - Round 1: 4 REQUIRED and 1 SUGGESTION, routed to `fix`. All handled in group 7b; the first round on the pull request verifies the fix
- [x] 10.3 Open the pull request with `/ka:commit --pr`
- [x] 10.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`
  - Round 1 (full): R2-01, a test with a time budget, fixed in group 7c. Round 2 (incremental): approved, no findings. No suggestions to offer

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features board-agent-messages`
  - A new area, «Mensajes en el tablero», with 13 sections, and 13 sections updated
- [x] 11.2 `ka features-check --strict` exits 0
- [x] 11.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 8, and commit with `/ka:commit` once they pass
  - No delta changed. `ka pr-check --before-review`, the server and web tests and the typechecks pass

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite: this step does not apply. Record it here
  - Does not apply: the project has no E2E suite

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at c944322b: deployed on the owner's yes, in place of the trial of PR #273, and the hub answers with that commit
- [x] 13.2 Ask the owner who reviews the pull request, and record the answer here
  - The owner tried it on the hub, says that everything works, and takes it as good without a manual review of the code
- [x] 13.3 Handle the reviewer's findings until the approval
  - No findings: the owner takes it as good

## 14. Features check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 `ka features-check --strict` exits 0
  - The owner waived the full tests after the archive: only files under `openspec/` changed since they last passed, on what c944322b holds
