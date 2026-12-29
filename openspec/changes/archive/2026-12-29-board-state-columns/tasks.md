# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/board-state-columns` from `master` in its own worktree with `/ka:git-worktree create`. Verify: `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `board-rules.test.ts`, `board.test.ts`, `task-routes.test.ts`, `task-replies.test.ts` and `status.test.ts` against the deltas of `task-board`, `task-queue`, `board-sessions` and `status-api`. Mark the tests of the agent's own mark, which go. Output: one line per file.
  - `board-rules.test.ts`: tests updated in this change (3.2, 3.5): the refusals' words, and the tests of `boardOrder`, which cover three columns.
  - `board.test.ts`: tests updated in this change (3.5, 4.3): the refusals' words; five tests of the agent's own mark go, and three are rewritten with the owner's mark.
  - `task-replies.test.ts`: tests updated in this change (3.5, 4.3): the refusals' words, and the `task-done` notice, with a launched task and a malformed one.
  - `task-routes.test.ts` and `status.test.ts`: tests up to date.
- [x] 2.2 Read `ext.test.ts`, the tests of `git.ts`, `project-refs.ts`, `github.ts` and `trello.ts`, and the `task-done` part of `scripts/test-window-title.sh`. Output: one line per file.
  - `ext.test.ts`: tests updated in this change (4.2): the prompt loses its second instruction.
  - `git.test.ts` and `host-path.test.ts`: tests updated in this change (5.3): a linked worktree keeps its branch.
  - `project-refs.test.ts`: tests up to date.
  - `github.test.ts` and `trello.test.ts`: tests up to date, with new cases in this change (5.4, 5.6).
  - `test-window-title.sh`: its part of `task-done` goes in this change (4.4); its check of the notice's token moves to another notice.
- [x] 2.3 Read `keys.test.ts`, `actions.test.ts` and `svg.test.ts` of the Stream Deck plugin, and `logic.test.ts` of the extension. Output: one line per file.
  - `keys.test.ts`, `actions.test.ts` and `svg.test.ts`: tests updated in this change (3.6): the key's words. No test checks that a word fits the key.
  - `logic.test.ts`: tests updated in this change (3.5): the refusal's words and the notice of a launch that failed.

## 3. Five columns in the rules, and the new words

- [x] 3.1 Delegate this group to `ka-developer`: layers server, stream-deck-plugin, browser-extension (its test) and web (only what keeps its typecheck and its words right), tasks 3.2 to 3.6, `design.md` and the spec deltas.
- [x] 3.2 Test first, in `board-rules.test.ts`: `boardColumn` for each row of the table of D1, the offline ones included; `boardOrder` with its five lists; and that «Te esperan» holds the same tasks as the header's count.
- [x] 3.3 Test first: the settled columns (D5): a change undone within a second, one that lasts, a card in use, a card that stops being in use, and a new task.
- [x] 3.4 Write both in `shared/board.ts`.
- [x] 3.5 Test first, then change the words of D2 in `shared/board.ts`, `server/src/board.ts` and `server/src/task-replies.ts`, and in `logic.test.ts` of the extension.
- [x] 3.6 Test first, then the Stream Deck key says «En cola» and «En marcha», with the tooltip of its manifest. Verify: the key drawn with two-digit numbers cuts no word.
- [x] 3.7 Commit the group with `/ka:commit`.

## 4. The agent's own mark goes

- [x] 4.1 Delegate this group to `ka-developer`: layers server and host-kit, tasks 4.2 to 4.5, `design.md` and the spec deltas.
- [x] 4.2 Test first, in `ext.test.ts`: the typed text is the instruction to rename and the prompt, for each kind of task. Then delete `doneInstruction`, `TASK_DONE_KIT` and the kit's version from `withInstructions` and its callers.
- [x] 4.3 Test first, in `task-replies.test.ts`: a `task-done` notice answers `{ done: false }` and changes no task, and a malformed one still answers 400. Then delete `doneByPane` and `marking` from `server/src/board.ts`, and their tests.
- [x] 4.4 Delete `task-done` from `host-kit/tmux-window-title.sh` (its comments, the branch out of tmux, `cmd_task_done`, its dispatch and its usage) and its part of `scripts/test-window-title.sh`. Verify: `rg task-done` finds only the hub's notice, its test and the documents of past versions.
- [x] 4.5 Audit the notice's payload: list every producer and consumer of `task-done` and of `{ done }`, and confirm that each one is updated or needs nothing. The list goes in the hand-back.
- [x] 4.6 Commit the group with `/ka:commit`.

## 5. The hub finds the links

- [x] 5.1 Delegate this group to `ka-developer`: layers server and web (only the readers of `PaneGit`), tasks 5.3 to 5.9, `design.md` and the spec deltas.
- [x] 5.2 The session, before delegating: read GitHub's documentation on the permission a fine-grained token needs to list pull requests and on what it answers without it, and write the result in D12. When the documentation does not settle it, say so there and treat only a 403 that names the resource as a missing permission.
- [x] 5.3 Test first: `parseGit` keeps the branch of a linked worktree, and one with no branch has none. Then change `PaneGit` and audit its readers in `shared/`, `server/` and `web/` (D11): each still shows the worktree's name. The list goes in the hand-back.
- [x] 5.4 Test first, with a fake `fetch`: `GitHubService` lists the pull requests of a branch, with its owner and its branch encoded in the address, and tells a missing permission from any other failure.
- [x] 5.5 Test first, in a new `task-links.test.ts`: which pull requests count (open, merged after and before the task was added, five at most), the number of a branch and what it links, and the join of the origin's link with the found ones without repeating one.
- [x] 5.6 Test first: `TaskLinks` asks once per repository and branch, on a new branch, at the end of a turn and every 2 minutes only with a panel connected; a failure keeps what there was; a branch with none leaves the earlier links; the number of a change's review gives a link on Bitbucket.
- [x] 5.7 Write `shared/task-links.ts` and `server/src/task-links.ts`, the field `links` of `BoardTask` and the repositories without permission of `GitHubInfo`, and wire them in `server/src/index.ts`.
- [x] 5.8 Test first: the links are saved, survive a restart of the hub and stay in Done; and no route lets a client write them.
- [x] 5.9 Boot smoke test: start the hub with its own data folder, port and tmux socket, wait for its ready line, ask `/api/health` and stop it.
- [x] 5.10 Commit the group with `/ka:commit`.

## 6. The board with five columns

- [x] 6.1 Delegate this group to `ka-developer`: layers web and server (`shared/board.ts` and its test), tasks 6.2 to 6.8, `design.md` and the spec deltas.
- [x] 6.2 Draw the five columns in `Tasks.tsx` from the settled ones, with their empty texts, and the five tabs of the phone, which fit 360 px.
- [x] 6.3 Remove «Hecha» from the card and the detail, and add the «⋯» button with its menu to both (D3), with «Reabrir» in place of «Volver a Doing».
- [x] 6.4 Show the row of links on the card and in the detail, with an icon per kind and per state of a pull request, over the layer that opens the detail and at least 36 px high on a touch screen (44 px to the touch since the group «Fix of the review before the pull request»).
- [x] 6.5 Change the words of D2 in the forms and the explorer, and tell in «Ajustes › GitHub» the permission of the pull requests and the repositories that lack it.
- [x] 6.6 Dim the cards of a machine that does not answer, in the Inbox and in Doing (D13). Verify: the line that names the machine keeps a contrast of at least 4.5 in both themes.
- [x] 6.7 «También en la ventana» (D15). Test first, in `board-rules.test.ts`: the other agents of a window for a session, for a launched task with its agent and without it, for a card held on another agent, with a pane without an agent, and in Done. Then the function in `shared/board.ts`, the section at the end of the card, and what the browser keeps of it while the machine does not answer.
- [x] 6.8 Check in Chrome, with a hub of its own: each scenario of `task-board`, `task-links` and «A window with several agents has one card» that shows on the screen, at 1440, 1000 and 390 px, in both themes and with the keyboard alone. Fix what it shows.
- [x] 6.9 Commit the group with `/ka:commit`.

## 7. The jump and its trail

- [x] 7.1 Delegate this group to `ka-developer`: layers server and web, tasks 7.2 to 7.7, `design.md` and the spec deltas.
- [x] 7.2 Test first, in `board-jump.test.ts`: the arc starts and ends in place and never leaves the board, in every direction; the points of the trail lie on the grid with no gap; which tasks jump and which fade, with more than the limit at once, with a limit of 0, out of view and on a phone; and which values the limit takes.
- [x] 7.3 Write `shared/board-jump.ts` and the layer of the jump in `web/`: the mascot, the opening of the card, the slide of the others and the canvas of the trail (D6, D7).
- [x] 7.4 The phone: the jump to and from a tab, and the mark of the landing (D8).
- [x] 7.5 Reduced motion, the mascots turned off, the hidden tab, and the focus that follows its card.
- [x] 7.6 Add the setting «Mascotas que saltan a la vez» to «Ajustes › Apariencia» (D14).
- [x] 7.7 Check in Chrome: each scenario of `board-jumps`; no layer nor canvas left after a jump; the layers at the end of the animation, read from the browser's protocol, are not remade; and the time per frame with 6 and with 50 jumps at once and the processor slowed down six times. Write the numbers in the hand-back.
- [x] 7.8 Commit the group with `/ka:commit`.

## 7b. Fix of the review before the pull request

- [x] 7b.1 Delegate this group to `ka-developer`: layers server and web, findings R1-02, R1-03 and R1-05, tasks 7b.2 to 7b.5, `design.md` and the spec deltas.
- [x] 7b.2 Test first, in `board-rules.test.ts`: a launched task with no state or idle is launching and in «Trabajando» for 20 seconds after `doingAt`, any other state ends it, and a session or a task without `doingAt` has no such time. Write the rule in `shared/board.ts` and look again when it is over (D16, R1-03).
- [x] 7b.3 Hold a card only by what it shows, an answer half written or ticked, and say «Nadie te espera.» only when nobody does (D5, R1-02).
- [x] 7b.4 The links take a tap in 44 px of height on a touch screen, with no overlap between two rows; the «⋯» button uses `--tap`; the comment of `settleColumns` has no broken line (R1-05, R1-06, R1-07).
- [x] 7b.5 Check in Chrome, with a hub of its own: the scenarios the deltas gain, and the tap just outside a link on a phone.
- [x] 7b.6 Compare the mock-up with the board at 1440, 1000 and 390 px, in both themes, and write what differs in `design.md` (R1-01).
- [x] 7b.7 Run the test commands of group 8 and commit with `/ka:commit`.

## 7c. Fix of round 2

- [x] 7c.1 Delegate this group to `ka-developer`: layer web, finding R2-01, task 7c.2, `design.md` (D5) and the spec deltas.
- [x] 7c.2 End the press on a card with the browser's menu too when it is the mouse's, and check in Chrome with a menu that keeps the `pointerup` (R2-01).
- [x] 7c.3 Add «A task in Doing shows the state of its window» to the delta with «Lanzando», and look for other requirements of the main specs that the change contradicts and the delta leaves out (R2-02).
- [x] 7c.4 Run the test commands of group 8 and commit with `/ka:commit`.

## 7d. Fix of round 3

- [x] 7d.1 Say five columns in the Purpose of `openspec/specs/task-board/spec.md`, which the archive does not touch (R1-04, on the owner's answer).
- [x] 7d.2 Run the test commands of group 8 and commit with `/ka:commit`.

## 7e. Fix of the human review: many cards that change at once

- [x] 7e.1 Delegate this group to `ka-developer`: layer web, tasks 7e.2 and 7e.3, `design.md` (D17) and the spec deltas.
- [x] 7e.2 Measure in Chrome the longest frame with 50 cards changing at once, then have the cards share one watcher of what is scrolled out of view (D17), and measure it again in the same conditions.
  - From 583 to 283 ms, and from 3783 to 1333 ms with the processor six times slower (D17).
- [x] 7e.3 Check in Chrome that a mascot scrolled out of its column, or of the strip of columns, still stops and moves again on coming back, also after a card grows, changes place or leaves, and update the line of `docs/dev-standards/web-standards.md` that names `useScrolledOut` if it stops being true.
- [x] 7e.4 Run the test commands of group 8 and commit with `/ka:commit`.

## 7f. Fix of the human review: «En reposo» before «Trabajando»

- [x] 7f.1 Delegate this group to `ka-developer`: layers server and web, task 7f.2, `design.md` and the spec deltas.
- [x] 7f.2 Put the columns in the order «En cola», «En reposo», «Trabajando», «Te esperan» and «Hechas» in `shared/board.ts`, keep «Te esperan» the wider one in `styles.css`, and check in Chrome at 1440 and 390 px the columns, the tabs, the swipe and a jump.
- [x] 7f.3 Say the new order in the deltas, the proposal, the catalogue, the `README.md`, the changelog entry and the pull request's description.
- [x] 7f.4 Run the test commands of group 8 and commit with `/ka:commit`.

## 7g. Fix of the human review: the last card that moved goes on top

- [x] 7g.1 Delegate this group to `ka-developer`: layers server and web, tasks 7g.2 to 7g.4, `design.md` (D18) and the spec deltas.
- [x] 7g.2 Test first, in `board-rules.test.ts`: every column shows first the last card that got to it; a card that moves goes above all the others; another state in the same column, a state that passes and a machine that stops answering move none; a later time of the hub for the same column counts; «Te esperan» of the header keeps its order by urgency.
- [x] 7g.3 Test first, in the board's own test: the hub records when a card changes column, and not when its state passes, when its machine does not answer or when the hub starts again; a task saved with no time takes that of its stage; the order of the queue does not change.
- [x] 7g.4 Check in Chrome at 1440 and 390 px, with a hub of its own: a card that jumps lands on top of its column, the others slide down, a card in use does not change place, and the order is the same after a reload and after the hub starts again.
- [x] 7g.5 Say the order in the server and web standards, the catalogue (`/ka:update-features`), the changelog entry and the pull request's description.
- [x] 7g.6 Run the test commands of group 8 and commit with `/ka:commit`.

## 7h. Fix of round 6

- [x] 7h.1 Delegate this group to `ka-developer`: finding R6-01, layers server and web, task 7h.2, `design.md` (D18) and the spec deltas.
- [x] 7h.2 R6-01, test first in `board-rules.test.ts`: a card that moves, or that went and came back unseen, goes on top of its column but below the cards the hub says a later time for: after a sleep, after being in use, and back to a column the hub never saw it leave.
- [x] 7h.3 R6-02: D18 says which time a task whose mark outlived its question has until the mark changes.
- [x] 7h.4 Run the test commands of group 8 and commit with `/ka:commit`.

## 7i. Fix of round 7

- [x] 7i.1 Delegate this group to `ka-developer`: findings R7-01, R7-02 and R7-03, layers server and web, tasks 7i.2 to 7i.5, `design.md` (D18) and the spec deltas.
- [x] 7i.2 R7-01, R7-02, R7-03, test first in `board-rules.test.ts`: the place of a card is the hub's time for its column or, with none, the time the device saw the change, in the hub's clock; 50 cards at once, a card in use whose first time comes meanwhile, and a menu closed before the hub's time comes all end in the hub's order.
- [x] 7i.3 Test first, in the board's own test: the hub records a change as soon as it has lasted its second, with no new poll.
- [x] 7i.4 The message with the tasks carries the hub's time. Audit of the payload: every producer and consumer of the `tasks` message is listed and updated.
- [x] 7i.5 Check in Chrome at 1440 and 390 px, and start the hub until it is ready: the jump lands on top and stays there when the hub's time comes, also with the device's clock an hour off.
- [x] 7i.6 Run the test commands of group 8 and commit with `/ka:commit`.

## 7j. Fix of round 8

- [x] 7j.1 Delegate this group to `ka-developer`: findings R8-01 and R8-02, layers server and web, tasks 7j.2 to 7j.4, `design.md` (D16, D18) and the spec deltas.
- [x] 7j.2 R8-01, test first in the board's and the replies' own tests: the read of the questions tells the board which agents ask nothing any more, the hub records then that the card got to «Trabajando», and records nothing when the mark goes; a new question takes it back to «Te esperan».
- [x] 7j.3 R8-02: the comment of `withLaunching` and the web standards say that the 20 seconds are read by the hub's clock, as D16 does now.
- [x] 7j.4 Test first: the panes that ask nothing any more travel with the tasks and are the only source of the browser; the route no longer answers `answered`, with every producer and consumer of both payloads listed. The hub looks again when the 20 seconds of a launch are over. Checked in Chrome: a refused permission and a reload keep the card in its place.
- [x] 7j.5 Run the test commands of group 8 and commit with `/ka:commit`.

## 7k. Bring in the questions asked at once (`master`)

- [x] 7k.1 Merge `origin/master` (pull request #262) and resolve the conflicts: the board's panes that ask nothing any more stay in `unasked`, never in the answer of the questions route.
- [x] 7k.2 A card with a page answered and not sent is in use, by the same rule that decides which agent it talks to (`halfAnswered`), so it neither jumps nor changes place (D5).
- [x] 7k.3 Check in Chrome, with a hub of its own: pages answered on a card whose state changes, sent, and left with the questions gone; the order of the column and the jump after sending.
- [x] 7k.4 Run the test commands of group 8 and conclude the merge with `/ka:commit`.

## 7l. The human review: less text on each card

- [x] 7l.1 Delegate this group to `ka-developer`: layers server and web, tasks 7l.2 and 7l.3, `design.md` (D19) and the spec deltas.
- [x] 7l.2 Test first, in the tests of `shared/change-progress.ts`: the line of a change leaves out a pull request that has its link, and keeps any other.
- [x] 7l.3 The card: the title and the state beside the mascot; below, at full width and in one line each, the machine with the origin no link says, the branch, and the progress. The folder and the whole texts stay in the detail.
- [x] 7l.4 Check in Chrome at 1440 and 390 px, with a hub of its own: long titles, branches and origins, a Trello card, an issue, a session, a dimmed card, and a jump.
- [x] 7l.5 Update the changelog, the README and the feature catalogue where they say what a card shows.
- [x] 7l.6 Run the test commands of group 8 and commit with `/ka:commit`.

## 7m. The human review: mark a finished turn as read from its card

- [x] 7m.1 Delegate this group to `ka-developer`: layers server and web, tasks 7m.2 to 7m.4, `design.md` (D20) and the spec deltas.
- [x] 7m.2 Test first: the pure function that says which panes' finished turns a card waits for (a task's own agent, a session's, a pane with no state of its own, none).
- [x] 7m.3 Test first: `POST /api/tasks/:id/seen` (404, the machine that does not answer, nothing finished, one and several panes), open to the panel only as the other routes of the board that act on an agent.
- [x] 7m.4 The button on the card, in the row of the links with «Ejecutar ya» and «Reintentar».
- [x] 7m.5 Check in Chrome at 1440 and 390 px, with a hub of its own: the press, two devices, a session with two agents, the jump to «En reposo».
- [x] 7m.6 Update the changelog, the README (the route too) and the feature catalogue.
- [x] 7m.7 Run the test commands of group 8 and commit with `/ka:commit`.

## 7n. The human review: answer a permission that counts down

- [x] 7n.1 Delegate this group to `ka-developer`: layer server, tasks 7n.2 and 7n.3, `design.md` (D21) and the spec deltas.
- [x] 7n.2 Test first: the same permission with another time left has the same fingerprint, also when the sentence wraps elsewhere; another command, another option and a time in the command do not.
- [x] 7n.3 Test first: an answer from the board and one from a notice are typed after the time went by; one for another permission is refused.
- [x] 7n.4 Update the changelog, the feature catalogue and, if a reader of a menu needs to know it, the server standards.
- [x] 7n.5 Run the test commands of group 8 and commit with `/ka:commit`.

## 7o. The human review: «Ver ventana» over the terminal

- [x] 7o.1 Delegate this group to `ka-developer`: layer web, task 7o.2, `design.md` (D22) and the spec deltas.
- [x] 7o.2 The icon in the top right corner of the terminal of the detail, in place of the button under it.
- [x] 7o.3 Check in Chrome at 1440 and 390 px, in both themes: the press, the keyboard, the screen scrolled both ways, a terminal of one line.
- [x] 7o.4 Update the changelog and the feature catalogue.
- [x] 7o.5 Run the test commands of group 8 and commit with `/ka:commit`.

## 7p. The human review: the view is called «Agentes»

- [x] 7p.1 Delegate this group with 7q to `ka-developer`: layers web, server, browser-extension and stream-deck-plugin, tasks 7p.2 and 7p.3, `design.md` (D23) and the spec deltas.
- [x] 7p.2 Change the name wherever the panel, the hub, the extension and the Stream Deck plugin name the view, tests and comments included; keep the filter of «Actividad» and the node of the change graph.
- [x] 7p.3 Check that no text of the four layers still names the view «Tareas».
- [x] 7p.4 Update the changelog, the README files, the standards and the feature catalogue.
- [x] 7p.5 Run the test commands of group 8 and commit with `/ka:commit`.

## 7q. The human review: the buttons of the top bar

- [x] 7q.1 Delegate this group to `ka-developer`: layer web with `shared/`, tasks 7q.2 to 7q.5, `design.md` (D24) and the spec deltas.
- [x] 7q.2 Test first: the position of a tip under its anchor, inside the screen.
- [x] 7q.3 The four buttons, their order, their sizes, the icon of «Agentes» and the «Más» menu with the connections and the settings.
- [x] 7q.4 The dot of the chevron, the colours on hover and the tips.
- [x] 7q.5 Check in Chrome, in both themes: a phone of 360 and 390 px, the list at 240, 340 and 440 px, with and without a pending count, one and two connections, muted, the mouse and the keyboard.
- [x] 7q.6 Update the changelog, the README and the feature catalogue.
- [x] 7q.7 Run the test commands of group 8 and commit with `/ka:commit`.

## 7r. The human review: the robot moves and «Marcar como leída» is a double tick

- [x] 7r.1 Delegate this group to `ka-developer`: layer web, tasks 7r.2 to 7r.6, `design.md` (D19, D20, D24 and D25) and the spec deltas.
- [x] 7r.2 The robot of «Agentes» blinks and lights its antenna in the bar, still with reduced motion.
- [x] 7r.3 «Marcar como leída» as a green double tick with no text, with its name in the tip and for a screen reader, and no row of its own on a card without links.
- [x] 7r.4 The button that closes the board always goes to the list (D25), and the shortcut goes back to where it was opened.
- [x] 7r.5 Every card shows its space beside the machine, or its folder before it launches (D19).
- [x] 7r.6 Check in Chrome, in both themes, at 1440 and 390 px: the way back from a list and from a window, a card of each origin, the card with and without links, the mouse, the keyboard, a press, reduced motion, and what the animation costs with the panel idle.
- [x] 7r.7 Update the changelog and the feature catalogue.
- [x] 7r.8 Run the test commands of group 8 and commit with `/ka:commit`.

## 7s. Fix of round 11: the detail shows the space

- [x] 7s.1 Delegate this group to `ka-developer`: layer web, finding R11-01, `design.md` (D19) and the spec deltas.
- [x] 7s.2 The detail shows the space beside the machine, whole, and the folder when its name is another; checked in Chrome.
- [x] 7s.3 Run the test commands of group 8 and commit with `/ka:commit`.

## 8. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 8.1 `pnpm --filter server test` and `pnpm --filter server typecheck`.
- [x] 8.2 `pnpm --filter web typecheck`.
- [x] 8.3 `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck`.
- [x] 8.4 `pnpm --filter stream-deck-plugin test` and `pnpm --filter stream-deck-plugin typecheck`.
- [x] 8.5 `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh`.
- [x] 8.6 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass.

## 9. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 9.1 Run `/ka:update-docs`: the board in the server and web standards (the stage and the visible column, the links, the layer of the jump), and the kit's command in the host-kit ones.
- [x] 9.2 Update the `README.md`, and those of the extension and the Stream Deck plugin: the five columns, what ends a task, the links, the token's permission and the key's words.
- [x] 9.3 Record the changelog entry with `/ka:changelog`, saying that an agent no longer ends its own task.
- [x] 9.4 Commit the group with `/ka:commit`.

## 10. Review loop
<!-- ka-step: 6 -->

- [x] 10.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 8 again when a file changed, and commit with `/ka:commit` once they pass.
- [x] 10.2 Run `/ka:adversarial-review board-state-columns`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says.
- [x] 10.3 Open the pull request with `/ka:commit --pr`.
- [x] 10.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`.
  - The fix of the human review (groups 7e and 7f) was reviewed at d9d3c40c, in a round of `--source human`: approved, no findings.
  - The order of the cards (groups 7g to 7j) and the merge of `master` (group 7k) were reviewed up to cd4970da, in rounds of `--source human`: approved, no findings open and no suggestion to follow up.
  - The compact card, «Marcar como leída», the icon of «Ver ventana», the permissions that count down, the name «Agentes» and the top bar (groups 7l to 7q) were reviewed up to 2eba4b25, in a round of `--source human`: approved, with two nitpicks and no suggestion.
  - The robot, the double tick, the space on every card and the way back to the list (group 7r) were reviewed at 0349834c, and the space in the detail (group 7s) at 99786b49, in rounds of `--source human`: approved, with one nitpick open and no suggestion to follow up.

## 11. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 11.1 Run `/ka:update-features board-state-columns`.
- [x] 11.2 `ka features-check --strict` exits 0.
- [x] 11.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 8, and commit with `/ka:commit` once they pass.

## 12. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 12.1 The project has no E2E suite: this step does not apply. Record it here.
  - Does not apply: the project has no E2E suite.

## 13. Human review
<!-- ka-step: 9 -->

- [x] 13.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at 265e3c43: deployed on the owner's yes; the hub answers with that commit. It replaced the trial of pull request #262.
  - at b74dcdc8: deployed on the owner's yes, with groups 7e and 7f; the hub answers with that commit. The owner took it as good and then asked for group 7g, before the merge.
  - at 98837f6a: deployed on the owner's yes, with groups 7g to 7k and pull request #262; the hub answers with that commit.
  - at 52f0e140: deployed on the owner's yes, with groups 7l to 7q; the hub answers with that commit. The owner said it works and asked for group 7r.
  - at 911c5e48: deployed on the owner's yes, with groups 7r and 7s; the hub answers with that commit.
- [x] 13.2 Ask the owner who reviews the pull request, and record the answer here.
  - The owner tried 911c5e48 on the hub and took the pull request as good.
- [x] 13.3 Handle the reviewer's findings until the approval.

## 14. Features check before the archive
<!-- ka-step: 10 -->

- [x] 14.1 `ka features-check --strict` exits 0.
