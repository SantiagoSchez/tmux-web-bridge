# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the branch in its own worktree with `/ka:git-worktree create`: `feature/clear-done-list`, with no issue number because there is no GitHub issue
  - The launch of this task had already made the worktree and the branch from `master`; nothing else was created

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `board-rules.test.ts` (`expiredDone`, `openWithAgent`), `board.test.ts` (`remove`, the cleaning after 7 days) and `board-teams.test.ts` (done agents), and note, one line per module, whether they describe the current behaviour
  - `board-rules`: tests up to date; 3.2 adds those of `doneHeld`
  - `board`: tests up to date; 3.3 adds those of `clearDone`
  - `board-teams`: tests up to date. They already say that a card in «Hechas» holds its done agents as rows and lets the others out
- [x] 2.2 Read the browser tests that look at «Hechas» or at the head of a column (`board-teams.spec.ts`, `board-messages.spec.ts`), with the same note
  - `board-teams.spec.ts`: tests up to date. It reads the headings by their whole text, so the button stays out of the heading. No test reads the text of an empty «Hechas»
  - `board-messages.spec.ts`: tests up to date. Its cards in «Hechas» have an agent open, or belong to an earlier tmux server

## 3. The rule, the plan and the request

- [x] 3.1 Delegate this group to `ka-developer`: layer server (`shared/` included), tasks 3.2 to 3.5, `design.md` and the spec deltas
- [x] 3.2 Test-first in `board-rules.test.ts`: `doneHeld` gives `'open'`, `'offline'` or `null` for an open agent, a shell, a closed window, another tmux server, a machine that does not answer, one out of the panel and a task with no window (D2). Take it out of `expiredDone`, whose tests stay as they are and pass
- [x] 3.3 Test-first in `board.test.ts`: `TaskBoard.clearDone` removes among the ids only those in Done that nothing holds, in one `change`, and they are gone from the files; it ignores an unknown id, a reopened one and a repeated one; it touches no done task that was not named; it calls neither Trello nor GitHub; an agent of a removed orchestrator keeps its `parent` names; with nothing to remove it emits no `change`; a body without a list of texts is a `BoardError` 400. Write it with `ClearDoneRequest` and `ClearDoneResult` in `shared/types.ts`
- [x] 3.4 Add `POST /api/tasks/clear-done` to `index.ts`, with `panelOnly`, and check it on a hub started for it, with no machine and its own data folder: 200 with its counts, 400 without a list, 401 with a bearer token. Stop it and note the answers here
  - On a hub with no machine: `{"ids":["nada"]}` gives 200 `{"removed":0,"open":0,"offline":0}`; `{}` gives 400 «Falta la lista de las tareas que quitar»; with `Authorization: Bearer x` it gives 401 «Solo se puede desde el panel». The hub is stopped
- [x] 3.5 Test-first in `board-clear.test.ts`: the plan of `shared/board-clear.ts` over places made by `boardPlaces`, one case per scenario of «removes only what the owner has in view» and «leaves what the 7 days would leave», plus a card drawn in «Hechas» that was reopened; the texts of the dialog in singular and plural, with teams, with a filter and with each reason to stay; the notice of an answer, and none when nothing stayed (D3, D4)
- [x] 3.6 Commit the group with `/ka:commit` once `board-rules`, `board` and `board-clear` pass

## 4. The button

- [x] 4.1 Delegate this group to `ka-developer`: layer web, tasks 4.2 to 4.6, `design.md` and the spec deltas
- [x] 4.2 Test-first in a new `web/browser-tests/board-clear.spec.ts`, at a computer's and a phone's width: «Limpiar» is in «Hechas» and in no other column, asks first, sends one request with the ids in view and nothing when cancelled; it is not there with nothing to remove; with a project chosen it sends only the ones shown; a done team goes whole and a done agent of a team at work does not. Write the action, its icon, the call and the button (D5)
- [x] 4.3 Test-first there: the dialog says how many go and how many stay and why, a notice says what stayed after the answer, and a failed request shows its error and leaves the cards
- [x] 4.4 Test-first there: the focus after cancelling and after the button is gone (D6)
- [x] 4.5 The text of the empty column (D7), with its check in 4.2 or 4.3
- [x] 4.6 Look at the column at 1400 and 390 px, in both themes, with and without the button, and note here what was seen: the heads of every column as tall, nothing cut off
  - At 1400 px the five heads are 40 px tall and every list starts at the same line, with and without the button, in both themes. At 390 px the button has a row of its own over the cards, 44 px tall. On a touch screen of 1200 px the heads are 52 px tall and the strip scrolls sideways to «Hechas», as before. Nothing is cut off, and the dialog reads well in both sizes
- [x] 4.7 Commit the group with `/ka:commit` once `board-clear`, `board-teams` and `board-messages` pass

## 5. Fix of the review before the pull request

- [x] 5.1 Delegate this group to `ka-developer`: layers web and server, findings R1-01 and R1-02, tasks 5.2 and 5.3, `design.md` and the spec deltas
- [x] 5.2 R1-01, test-first in `board-clear.spec.ts`: Page Down scrolls «Hechas» after a click between its cards, and after clearing with the keyboard when the cards that stay do not fit. The focus goes to the part of the column that scrolls (D6)
- [x] 5.3 R1-02, in `task-routes.test.ts`: `POST /api/tasks/clear-done` in the table of the routes that refuse a token, a request of the panel that removes a done task and answers its counts, and one with no list that gets 400. Seen failing with `panelOnly` taken off the route and with the route taken out
- [x] 5.4 Commit the group with `/ka:commit` once the full test commands pass
  - server: 3724 of 3725 pass, the one of 6.1 fails; web: 1249 pass, 14 skipped

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 `pnpm --filter server test` and `pnpm --filter server typecheck`
  - 3723 of 3724 pass. «every finished turn of a session's window counts as seen, and the agent at work is left alone» fails on `master` too, 8 of 8 times on the same computer: it is issue 278
- [x] 6.2 `pnpm --filter web test` and `pnpm --filter web typecheck`
  - The first run had one failure, in `form.spec.ts` («launches at once with Control+Enter»), which then passed 15 of 15 times alone; the run of 5.4 passes whole
- [x] 6.3 `pnpm --filter browser-extension typecheck` and `pnpm --filter stream-deck-plugin typecheck`: both compile files of `shared/`
- [x] 6.4 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 Run `/ka:update-docs`: the server standards (the rule of what can leave Done), the web standards (`board-clear.ts` in the list of `shared/`, the browser tests of the board) and the README's paragraph of the board
- [x] 7.2 Record the changelog entry with `/ka:changelog`
- [x] 7.3 Commit the group with `/ka:commit`

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 6 again when a file changed, and commit with `/ka:commit` once they pass
  - Again after group 5: every scenario has its test, the two of Page Down included
- [x] 8.2 Run `/ka:adversarial-review clear-done-column`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says
  - Two REQUIRED findings, R1-01 and R1-02, fixed in group 5; no suggestion and no question
- [x] 8.3 Open the pull request with `/ka:commit --pr`
- [x] 8.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`
  - Round 2, on 51ddc0b: approved, R1-01 and R1-02 fixed, no suggestion and no question; one nitpick, in the server standards, fixed with the catalogue
  - Round 3, of the merge of `master`, on 7f1909d: approved with no finding. The gate passes and no suggestion is left to offer

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features clear-done-column`
- [x] 9.2 `ka features-check --strict` exits 0
- [x] 9.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 6, and commit with `/ka:commit` once they pass
  - On the tree merged with `master`, whose only conflict was in the web standards: server 3864 of 3864, web 1267 pass and 32 skipped, every typecheck passes

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite: this step does not apply. Record it here
  - Does not apply

## 11. Human review
<!-- ka-step: 9 -->

- [x] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 7f1909d8: declined; the owner tries it together with other changes, and it is deployed from outside this change
- [x] 11.2 Ask the owner who reviews the pull request, and record the answer here
  - Taken as good by the owner without a manual review of the code, after trying it on the hub
- [x] 11.3 Handle the reviewer's findings until the approval
  - The owner reported no finding

## 12. Features check before the archive
<!-- ka-step: 10 -->

- [x] 12.1 `ka features-check --strict` exits 0
