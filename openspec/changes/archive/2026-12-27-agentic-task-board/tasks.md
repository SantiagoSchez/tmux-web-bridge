# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/agentic-task-board` from `master` in its own worktree with `/ka:git-worktree create`. Verify: `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `board.test.ts`, `board-rules.test.ts` and `ext.test.ts` against the deltas of `task-board`. Update what they say of the maximum of tasks and of the kinds of origin. Output: one line per file.
  - `board.test.ts`: tests up to date. The refusals of an unknown origin, the email origin and the temporary folder stay; nothing tested the maximum of tasks (4.4 adds it) nor the kind `own`.
  - `board-rules.test.ts`: tests up to date. `taskKey`, `openTaskOf` and `duplicateError` keep what they say of the three existing kinds.
  - `ext.test.ts`: tests up to date. The instructions per kind and «without a card or an issue the prompt goes alone» stay; 4.5 adds those of `own`.
- [x] 2.2 Read `notifications.test.ts`, `choices.test.ts`, `agent-claude.test.ts`, `agent-agy.test.ts` and `agent-copilot.test.ts`: the notices still leave out the free-text rows, so what they say of it stays. Output: one line per file.
  - `notifications.test.ts`: tests up to date. `/api/respond` keeps its contract, and its refusals are what the board's answers start from.
  - `choices.test.ts`: tests up to date. The free-text row stays out of `choices`; `freeRow` is new beside it.
  - `agent-claude.test.ts`, `agent-agy.test.ts`, `agent-copilot.test.ts`: tests up to date.
- [x] 2.3 Read `paste.test.ts` and `agent-messenger.test.ts`, which cover the paste and what the lock touches, `panel-build.test.ts`, `task-explorer.test.ts` and `status.test.ts`. Output: one line per file.
  - `paste.test.ts`: tests up to date, `pasteIntoBox` with `empty: false` included.
  - `agent-messenger.test.ts`: tests up to date; the lock adds a case, changes none.
  - `panel-build.test.ts`, `task-explorer.test.ts`, `status.test.ts`: tests up to date.

## 3. Learn how each agent takes a free answer

- [x] 3.1 Delegate this group to `ka-developer`: layers server, tasks 3.2 to 3.5, `design.md` and the spec deltas.
- [x] 3.2 In a tmux of its own (`-S <path>`, `-f /dev/null`, without the session's `TMUX`, under a memory limit) and a temporary folder, start Claude Code and make it ask a question with one answer, one with several and two in a row. Record which keys open the free field, whether it takes line breaks, which keys submit it, and what the screen shows at each step. Verify: the screens are saved as test fixtures with no personal data.
- [x] 3.3 The same with Antigravity.
- [x] 3.4 The same with Copilot CLI.
- [x] 3.5 Write the result of each agent in decision D5 of `design.md`: its keys, or why its field is not offered. Verify: `openspec validate agentic-task-board --strict` passes. Tell the owner if an agent is left without a free answer.
- [x] 3.6 Commit the group with `/ka:commit`.

## 4. Tasks written by hand in the hub

- [x] 4.1 Delegate this group to `ka-developer`: layers server and web, tasks 4.2 to 4.8, `design.md` and the spec deltas.
- [x] 4.2 Test first, in `board-rules.test.ts`: the title from a prompt (first line that is not blank, 90 characters, control characters), `taskKey` and `openTaskOf` with two equal tasks written by hand.
- [x] 4.3 Add the kind `own` to `TaskOrigin` and `WorkItemKind` in `shared/types.ts` and the functions of 4.2 in `shared/board.ts`.
- [x] 4.4 Test first, in `board.test.ts`: adding with and without a prompt, the title after an edit, launching with neither account, `done` touching nothing outside, and 200 tasks counted without Done.
- [x] 4.5 Handle `own` in `server/src/board.ts`, `server/src/tasks.ts` (`ITEM_WORDS`, with the text of the instructions tested) and the `ready` of `server/src/index.ts`.
- [x] 4.6 Test first, against a listening server: `POST /api/tasks` takes `own` and `POST /api/ext/tasks` answers 400 to it.
- [x] 4.7 Handle `own` in the web's readers of an origin (`TaskForm.tsx`, `TaskExplorer.tsx`, `Tasks.tsx`), so the panel builds and shows such a task.
- [x] 4.8 Audit the payload: list every producer and consumer of `TaskOrigin`, `WorkItemKind` and `origin.url` in `shared/`, `server/`, `web/`, `browser-extension/` and `stream-deck-plugin/`, and confirm each one is updated or needs nothing. Verify: the four typechecks pass; the list goes in the hand-back.
- [x] 4.9 Commit the group with `/ka:commit`.

## 5. Answering and writing from the hub

- [x] 5.1 Delegate this group to `ka-developer`: layers server, tasks 5.2 to 5.11, `design.md` and the spec deltas.
- [x] 5.2 Test first, with the fixtures of group 3: each provider reports `freeRow` and still leaves that row out of `choices`; `freeAnswer` reads a field closed, open and empty, and with text; a permission has no `freeRow`.
- [x] 5.3 Test first, with the fixtures of group 3, what the probe found wrong in the parsers (D5): Claude Code's free row left out of `choices` by its place, with text in it too, and a text of its own for the review step; Copilot CLI's «Other (type your answer below)», its questions with several answers, its tab row and a question with a long text in its field; and `readBox` of Copilot CLI null under a question, so that no message pasted into the box answers it.
- [x] 5.4 Add `freeRow` to `ChoicePrompt` and `freeAnswer` to `AgentProvider`, and implement them for the agents group 3 found safe.
- [x] 5.5 Test first, then move the reading and the fingerprint of `respondToChoice` to `server/src/answers.ts`, with `/api/respond` answering as before.
- [x] 5.6 Test first: an answer with one option, with several (only the marks that differ are toggled, and they are read again before submitting) and with free text, on an isolated tmux with a program that draws a menu.
- [x] 5.7 Test first, the refusals: another question on the screen, another `serverPid`, a permission that replaces the question before each step of the free text, a field that never opens. In each one, check that no submit key was sent.
- [x] 5.8 Test first: the lock per pane, held by an answer and asked for by another answer, by `/api/respond` and by `AgentMessenger`, which leaves its message for the next pass.
- [x] 5.9 Test first: `message` with an empty box, a box with a draft, a pane in copy mode, a pane that asks, a task out of Doing, and a text over 10,000 characters.
- [x] 5.10 Add `GET /api/tasks/questions`, `POST /api/tasks/:id/answer` and `POST /api/tasks/:id/message` to `server/src/index.ts`, with their types in `shared/types.ts`. Test against a listening server that an access token and an agent token are refused, and that the questions route captures only the panes that wait and shares a recent capture.
- [x] 5.11 Boot smoke test: start the hub with its own data folder, port and tmux socket, wait for its ready line, ask `/api/health` and stop it.
- [x] 5.12 Commit the group with `/ka:commit`.

## 6. The state of a task and the screen of one pane

- [x] 6.1 Delegate this group to `ka-developer`: layers server, tasks 6.2 to 6.4, `design.md` and the spec deltas.
- [x] 6.2 Test first, in `board-rules.test.ts`: `taskState` for each row of the table of D9, `waitsForOwner`, `boardOrder` in the three columns, the order «Te esperan» follows, and `stepWaiting` (D16): both ways, going round, from a task that no longer waits, with tasks that arrived meanwhile, with one that waits and with none.
- [x] 6.3 Add those functions to `shared/board.ts`.
- [x] 6.4 Test first: `/api/previews` with `pane` captures that pane only, answers what changed since `since`, says when the pane is gone, and refuses a badly written one; without `pane` it answers as before.
- [x] 6.5 Commit the group with `/ka:commit`.

## 7. The board, its cards and its header

- [x] 7.1 Delegate this group to `ka-developer`: layers web, tasks 7.2 to 7.7, `design.md` and the spec deltas.
- [x] 7.2 Add to `Mascot.tsx` the option of a still frame.
- [x] 7.3 Redraw the card in `Tasks.tsx`: mascot, title, state in words and since when, machine, folder and branch, origin, the lines of its OpenSpec changes, its reason when it waits in the queue, its tint and its own action. Columns as labelled lists, in the order of `boardOrder`, with their empty texts.
- [x] 7.4 Add the icons that are missing to `icons.tsx` and the table of actions of D17, and use it in every action button of the board; groups 8, 9 and 10 take theirs from it.
- [x] 7.5 Rework the header: how many work, «cola en pausa», «Te esperan N» (it opens the detail once group 8 writes it) and the gear that opens «Límites de la cola» with the limits and the pause.
- [x] 7.6 Phone tabs with the number of tasks and of those that wait, in text.
- [x] 7.7 Verify in a browser at 1440, 900, 390 and 360 px, in both themes: nothing overflows the page, every button is at least 44 px on a phone, and the texts pass the contrast of the web standards. `pnpm --filter web typecheck` passes.
- [x] 7.8 Commit the group with `/ka:commit`.

## 8. The detail of a task

- [x] 8.1 Delegate this group to `ka-developer`: layers web, tasks 8.2 to 8.7, `design.md` and the spec deltas.
- [x] 8.2 Move `usePreviews` and `PaneShot` out of `Grid.tsx` to a file both use, with the option of one pane. Verify: the windows grid works as before.
- [x] 8.3 Write the detail: mascot, state, actions of each column, screen with «Ver ventana», what was asked for, link to the origin and warnings. It closes when its task leaves the board.
- [x] 8.4 Panel at the right from 900 px, under the board's header, which stays in use; whole screen below that width, with `taskDetail` counted in `backButton.ts` and closed by Escape after any window over the board.
- [x] 8.5 The top bar of the detail: the two arrows with `stepWaiting`, the place («1/5») or how many wait, and the close button; the order kept beside `taskDetail`, the focus that stays on the arrow and the announcement of the task it opens.
- [x] 8.6 Check who reads `taskLayer` (`panelBuild.ts`, `shortcuts.ts`, `ChangeGraph.tsx`, `TaskExplorer.tsx`) and give each one what it needs of the new kinds and of the detail.
- [x] 8.7 Verify in a browser: another card changes the panel on a computer, the arrows stay in the same place of the screen at 1440, 390 and 360 px, back closes one step at a time on a phone (a form opened from the detail included), and a keyboard reaches everything. `pnpm --filter web typecheck` passes.
- [x] 8.8 Commit the group with `/ka:commit`.

## 9. Answering and writing from the board

- [x] 9.1 Delegate this group to `ka-developer`: layers web, tasks 9.2 to 9.7, `design.md` and the spec deltas.
- [x] 9.2 Read `/api/tasks/questions` while the board is visible and some task waits, at once when a task starts waiting, and stop otherwise.
- [x] 9.3 One component for the question, on the card and in the detail: options, checkboxes with «Enviar», «Otra respuesta…» with its box, the state while it is sent, and the notice with «Ver ventana» when it cannot be read.
- [x] 9.4 «Escríbele algo» in the detail, hidden while the agent asks.
- [x] 9.5 `web/src/taskDrafts.ts` with the drafts per task, kept when a request is refused, and counted by `unsavedWork`.
- [x] 9.6 Leave a task out of who waits once the hub accepts its answer or its text, and bring it back as D16 says.
- [x] 9.7 Verify in a browser with a hub, a data folder and a tmux of their own: each kind of answer reaches a program that draws the menu, a question answered in the terminal leaves the card, three tasks that wait are answered one after another with the arrows of the detail and none is visited twice, and a refused text is still there. `pnpm --filter web typecheck` passes.
- [x] 9.8 Commit the group with `/ka:commit`.

## 10. «Nueva tarea»

- [x] 10.1 Delegate this group to `ka-developer`: layers web, tasks 10.2 to 10.5, `design.md` and the spec deltas.
- [x] 10.2 Write `NewTask.tsx` over `LaunchFields.tsx` and `AgentPicker`: the text first, the place remembered under its own key, the base branch by folder, the worktree's name following the text until it is changed by hand, and the draft kept.
- [x] 10.3 «Añadir» opens it, and its link opens the explorer in its place, on the last board or repository.
- [x] 10.4 Edit an Inbox task written by hand with `TaskForm.tsx`, with no link.
- [x] 10.5 Verify in a browser: to the queue and at once, a temporary folder, a worktree with its base, going to the explorer and back with a text written, and a panel with no account. `pnpm --filter web typecheck` passes.
- [x] 10.6 Commit the group with `/ka:commit`.

## 11. The whole change with real agents

- [x] 11.1 With a hub, a data folder and a tmux of their own, launch from the board one task written by hand per agent (Claude Code, Antigravity, Copilot CLI) in a temporary folder. For each one, answer from the card a question with an option and with free text, answer a permission, send a text while it works and mark it done. Output: what each agent did in each case, what failed included.
  - Claude Code and Antigravity ran on their real services, Copilot CLI against a local fake one. With the three, a task written by hand was launched from the board («Ejecutar ya» for Claude Code and Antigravity, the queue for Antigravity and Copilot CLI) and it took an option, a free text, a permission allowed and refused, a text sent while it worked, and «Hecha», which leaves the window open.
  - After «No», Claude Code and Copilot CLI show «Trabajando» for some seconds and then «Ya no pregunta nada»; Antigravity shows «Turno terminado». A text sent then is acted on.
  - Antigravity asked for no permission of its own in auto mode: a `permissions.ask` rule of the trial made it ask.
  - The arrows went from 1/5 to 5/5 and round, and skipped the task just answered.
  - Failed, and fixed in 11.3: «Pide permiso» shown together with «Ya no pregunta nada»; «No se puede leer desde aquí lo que pregunta» for a moment between two questions; the text box pushed off the screen by the phone's keyboard; options that wrap onto a second row cut in the questions of Antigravity, in the permissions of Claude Code and Copilot CLI, and in the questions of Claude Code in a narrow window.
  - Not tried: two questions in a row in Antigravity, a question with several answers from the board, a real phone, Safari and a screen reader.
- [x] 11.2 Measure the board with 20 cards, 6 of them in Doing, on a phone-sized screen with the processor slowed down: time per frame with and without the mascots. If the mascots cost more than the background does, stop those out of view (D14). Output: the two numbers.
  - At 390x844 with the processor slowed down 6 times, 6 cards in Doing and 3 of them in view (median of 3 runs of 10 s, Chrome without a GPU): 50.0 ms per frame with the mascots, 16.7 ms without them. Main thread on their own: mascots 876 ms/s, background 62 ms/s. The mascots cost more, so those out of view stop: 33.3 ms per frame, and 612 ms/s for the mascots on their own.
- [x] 11.3 Fix what 11.1 and 11.2 show, test first, delegated to `ka-developer` when it lies in a layer, and commit it with `/ka:commit`.

## Fix of the review before the pull request

- [x] F.1 Delegate this group to `ka-developer`: layers web and server, findings R1-04, R1-05 and R1-06, tasks F.3 to F.6, `design.md` (D3, D9) and the deltas of `task-board` and `push-notifications`.
- [x] F.2 R1-01, R1-02 and R1-03, in the artifacts: the deltas of `agent-messaging`, `push-notifications` and `agent-mascots` say what the lock, the buttons of the notices and the board's still mascots changed, and the proposal no longer says that the notices do not change. Each new scenario has a test that proves it, or the task says why not.
- [x] F.3 R1-04: opening a detail from the header or from a card records again who waits, also with another detail open; an arrow keeps the order it walks.
- [x] F.4 R1-05: «Límites de la cola» sends only the field that changed, and the hub keeps the others.
- [x] F.5 R1-06: the devices share the reading of a pane that asks nothing any more, as they share its question. Verify in `server/src/answers.test.ts` or `server/src/task-replies.test.ts`, failing first.
- [x] F.6 The nitpick on `respondToChoice`: an answer button that cannot pick its option from where the cursor is answers with that reason, not with «la pregunta ya no está». Verify in `server/src/notifications.test.ts`, failing first.
- [x] F.7 Check F.3 in the browser on an isolated hub, together with the three fixes of 14.1 that were only typechecked: the text written while another one is sent, the cancelled answer whose question goes away and the icons of the header.
  - In Chrome without a window, at 1440x900 and 390x844: «Te esperan 3» opened the one that had just asked as 1/3 and the arrow gave the one that was open as 2/3; the second text stayed after the first was sent; the cancelled answer appeared as «Tu respuesta sin enviar»; a limit and the pause changed at once, also from two tabs, were both kept.
  - With real agents, a text that starts with «/» does what it does in the terminal. Claude Code and Copilot CLI run «/help» and Claude Code «/clear»; «/noexiste» is answered with «Unknown command»; a word that begins an order runs the one their list offers («/hel» runs «/help»). Antigravity was not tried.
- [x] F.8 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of round 2

- [x] R2.1 Delegate this group to `ka-developer`: layers server (with `shared/`) and web, finding R2-01 and the nitpicks of round 2, tasks R2.2 and R2.3, and the delta of `push-notifications`.
- [x] R2.2 R2-01: the notice of a question with several answers has no answer buttons, whatever its agent. Verify in `server/src/notifications.test.ts` for Claude Code, Antigravity and Copilot CLI, failing first.
- [x] R2.3 The nitpicks: the doc comment left above `QUESTION_FOOTER`, the `long` parameter of `originLink` that every caller passes, and the touch targets of the board that write `44px` instead of `var(--tap)`.
- [x] R2.4 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of the owner's review

The owner tried the branch on a phone and could not answer from the board: the window was too low for the question (D18).

- [x] O.1 Delegate this group to `ka-developer`: layer server (with `shared/`), tasks O.2 to O.6, `design.md` (D18) and the deltas of `task-agent-reply` and `push-notifications`.
- [x] O.2 The parsers: `↓ N more` is hidden options, a Claude Code question taller than 24 rows is read, and a Copilot CLI question cut without a mark is not taken as whole in a low pane. Verify in the tests of `shared/`'s agents with real screens of both agents at several heights, saved as fixtures with invented texts, failing first.
- [x] O.3 The hold that makes a window tall (D18), in a module of its own. Verify against a real tmux of its own: the size and the layout come back, a window with a client or with a `window-size` of its own is not touched, a client that arrives keeps its size, and two holds at once resize once.
- [x] O.4 `readQuestion`, `answerQuestion`, the notice's menu and its button go through the hold, once per question while the board polls. Verify in `server/src/answers.test.ts`, `task-replies.test.ts` and `notifications.test.ts`, failing first.
- [x] O.5 The previews keep the last screen of a window in a hold. Verify in `server/src/preview.test.ts`, failing first.
- [x] O.6 With a real Claude Code and Copilot CLI against a local fake model, on an isolated hub: read and answer from the board a question of four long options in a window of 48x15, with one option out of sight, several answers and a free text. Output: what each did and the size of the window after it.
  - Real Claude Code 2.1.358 and Copilot CLI 1.0.129 at 48x15, through the board's routes: an option out of sight, a free text, and several answers (with a text in Claude Code) were read whole, answered and taken, and each window was 48x15 again. Antigravity was not run.
- [x] O.7 Commit the group with `/ka:commit` once the full test commands pass.
- [x] O.8 Run `/opsx:verify`, update `docs/dev-standards/server-standards.md` if the hold is a pattern others must follow, and the changelog entry if what it says changed.

## Fix of round 4

The automated review of the fix above: a failed reading was kept for good, and the seconds on Claude Code's screen made the window tall at every poll.

- [x] R4.1 Delegate this group to `ka-developer`: layer server (with `shared/`), findings R4-01, R4-02 and R4-03, tasks R4.2 to R4.5, `design.md` (D18) and the delta of `task-agent-reply`.
- [x] R4.2 R4-01: a redraw is a screen other than the one right after the resize, and the window is looked at again after the reading. Verify in `server/src/tall-window.test.ts` against a real tmux, failing first: a program that draws at 700 ms, one that never draws again, and a client of the same size that comes and goes.
- [x] R4.3 R4-01: a reading that failed or is not sure is tried again with growing waits, and the same waits hold back a screen that keeps changing around the same question. Verify in `server/src/answers.test.ts`, failing first.
- [x] R4.4 R4-02: `steady` of Claude Code and Antigravity. Verify with `2.1.357-permission-first` and `2.1.357-permission-first-later`, failing first, and with captures of a real Claude Code waiting at a permission for 20 s; Antigravity, which needs the owner's Google account, with the captures in the fixtures. Output: what moves on each screen.
  - Claude Code 2.1.358 blinks the bullet of the tool's row and counts nothing in 45 s (2.1.357 counted the seconds); its questions do not move. Copilot CLI 1.0.129 counts the seconds of «Asking user». Antigravity's permission captures show nothing that moves; its spinner row is left out as a precaution. Polled every 2 s for 25 s, each real question made its window tall once. The redraw was seen every time but in a Copilot CLI that had stopped drawing on its own.
- [x] R4.5 R4-03: the low screen kept is the one taken right before the resize, whoever asked for it. Verify in `server/src/answers.test.ts`, failing first: a notice holds the window at the board's first poll, and it is made tall once.
- [x] R4.6 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of round 5

- [x] R5.1 Delegate this group to `ka-developer`: layer server, finding R5-01, task R5.2, `design.md` (D18) and the delta of `task-agent-reply`.
- [x] R5.2 A low screen with the input box and no menu makes no window tall, counts for no wait and forgets the last reading. Verify in `server/src/answers.test.ts`, failing first: a minute of polls on it with no resize and the next question of the same mark read at the first poll, after a refused permission and after an allowed command.
  - It showed that Copilot CLI's open field reads as an input box once a low pane hides the question's footer: `readBox` and `findInputBox` of `shared/agent-copilot.ts` now go by the rule over it, with a real capture of 8 rows. Left as it was: a working pane of about 6 rows or fewer that is still marked shows no box, so its next question can take up to 30 s to be read.
- [x] R5.3 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of the owner's second review

The owner asked to remove the limit R5.2 left: in a pane too low for the input box, a question could take up to 30 s to be read.

- [x] P.1 Measure a real Claude Code at 48 columns and 3 to 8 rows: a permission, its command running, the next permission and a refused one. Output: what tells them apart.
  - Claude Code 2.1.358: a permission stays still at every height; while the command runs, the row «Forming… (5s · ↓ 1 tokens)» is in sight at every height and changes every second; the whole input box shows only from 8 rows.
- [x] P.2 Delegate this group to `ka-developer`: layer server, tasks P.3 to P.5, `design.md` (D18) and the delta of `task-agent-reply`.
- [x] P.3 After a reading with no question, a low screen that changed and is the same at two polls running is read at once, and the waits start over. Verify in `server/src/answers.test.ts`, failing first, with captures of the real screens of P.1: the next question of the same mark is read within two polls after a minute of work, a screen that changes at every poll keeps its waits, and one that stays still after a reading with no question is not read at every poll.
- [x] P.4 With a real Claude Code against a local fake model, at 48x5 and 48x3: how long the second question takes to be read after 40 s of an allowed command, and how many times the window was made tall. Copilot CLI the same way when its pane can stay marked while it works. Output: both numbers before and after the change.
  - From the second permission drawn to its question read: Claude Code 2.1.358 at 48x5, from 23.6 to 29.5 s before and 3.5 to 4.4 s after; at 48x3, from 29.5 s to 3.5 s. Copilot CLI 1.0.129 at 48x5 and 48x3, from 13 s to 3 s. The window was made tall as many times as before, but for one more in a run at 48x3. Antigravity was not run.
- [x] P.5 A reading is not kept for a pane no poll has asked about for `UNWATCHED_MS`. Verify in `server/src/answers.test.ts`, failing first: two permissions with the same 5 rows and mark, with no poll in between, and a board that keeps polling still makes the window tall once.
- [x] P.6 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of round 7

The automated review of the fix above: every stop of the screen started the waits over, so it cost four readings more and not the one D18 said.

- [x] R7.1 Delegate this group to `ka-developer`: layer server, findings R7-01, R7-02 and R7-03, tasks R7.2 and R7.3, `design.md` (D18).
- [x] R7.2 A reading forced by a screen that stopped starts the waits over only when the tall window was not seen drawn with the input box and no menu. Verify in `server/src/answers.test.ts`, failing first: two minutes of work with three fixed tips cost one reading more per tip, and a question whose reading failed after a stop is tried again after 2 s.
  - Two minutes of work with three stops: 11 readings, 8 with no stop and 20 before the fix.
- [x] R7.3 R7-02, which the owner asked to fix: a question whose low screen is the same is read again when the window wrote something since its reading and has stopped (`window_activity`), by the growing waits. Verify in `server/src/answers.test.ts`, failing first: two permissions with the same rows and mark under a board that never sees others, a window that writes all the time, and one that writes now and then around the same question; and with a real Claude Code at 48x5. Output: how long the second permission takes and how many times the window was made tall.
  - Measured before: with Claude Code 2.1.358 at 3, 5, 8 and 15 rows `window_activity` stands still for the 15 s of a permission and changes with the next one; at 30 it changes every second. At 3 and 5 rows both permissions leave the same screen.
  - Claude Code 2.1.358 at 48x5 and 48x3, from the first permission allowed to the second one read, with a command of 1 s: 4.7 s with the board open and 9.7 s with it closed for 7 s, where it never came in 60 s before; the window was made tall once. A permission that waits 60 s: once. Left as it is: a first permission allowed in the 2 s between its reading and the next poll, whose second leaves the same rows, stays on the card until the window writes again or nobody asks for 10 s; its answer is refused.
- [x] R7.4 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of round 8

The automated review of the fix above: the time the window wrote was first taken at the poll after the reading, so a second permission already there at that poll was not told apart (R7-02, still open), and the requirement and the server standards said that a window is made taller once per question (R8-01).

- [x] R8.1 Delegate this group to `ka-developer`: layer server, findings R7-02 and R8-01, tasks R8.2 and R8.3, `design.md` (D18) and the delta of `task-agent-reply`.
- [x] R8.2 The first value of `window_activity` is taken when the window is back at its size and drawn again, with no poll needed. Verify in `server/src/answers.test.ts`, failing first: a board that comes back after 8 s with no poll between, and one that stays open while the permission is allowed before its first poll, both show the second permission; the question is still read once while nothing else is written.
- [x] R8.3 Measure with a real Claude Code at 48x5 (board back after 4 and 8 s, permission allowed right after the reading) and with a real Copilot CLI (whether two permissions in a row leave the same low rows). Output: when the second permission is read, and how many times the window was made taller.
  - Claude Code 2.1.358 at 48x5, seconds from the first card to the second permission read, window made taller once for it (never read before this fix): board back after 4 s, 6.7; after 8 s, 10.7; allowed right after the reading with a command of 1 s, 4.7; an instant command allowed after 800 ms, 4.7; the same allowed after 0 ms, never (the limit D18 gives).
  - Copilot CLI 1.0.129 at 48x5: two permissions leave the same low rows when neither was seen whole; one already read whole has another footer. It writes nothing while a permission waits. Board back after 4 s, 6.7; after 8 s, 10.7; allowed after 1 s, 4.7; after 0 and 300 ms, never. With the real hub and hooks, read 2.6 s after an instant command is allowed and 8.2 s after one of 8 s. With the board open each new permission makes the window taller twice, since its footer changes once it was seen whole.
- [x] R8.4 The requirement, D18, the server standards and the catalogue say when a question is read again. Output: the texts changed.
- [x] R8.5 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of round 9

The automated review of the fix above: a program that draws itself more than some 600 ms after its window is put back passes for one that asked something else, so the window is made taller again and again for the same question (R9-01), and R8.3 was ticked without the measurements it asks for (R9-02).

- [x] R9.1 Delegate this group to `ka-developer`: layer server, finding R9-01, task R9.2, `design.md` (D18) and the delta of `task-agent-reply`.
- [x] R9.2 A reading that gives the same question again leaves the first value of `window_activity` to the next poll. Verify in `server/src/answers.test.ts`, failing first: with a program that draws itself 700 and 1200 ms late, a board open for two minutes makes the window taller twice at most; a second permission after such a reading is still told apart; and the wait for that value (`null`), which no test told from its absence, goes away or gets a test that does.
- [x] R9.3 The measurements of R8.3 are noted under it, and the pull request's description says when a question is read again. Output: the texts changed.
- [x] R9.4 Commit the group with `/ka:commit` once the full test commands pass.

## Change of scope: a queue per machine

The owner asked for it while trying the branch (D15, D22, D23).

- [x] Q.1 Delegate this group to `ka-developer`: layers server, web and browser-extension, tasks Q.2 to Q.7, `design.md` and the spec deltas.
- [x] Q.2 Read the tests of `shared/board.ts`, `server/src/board.ts`, `settings.ts`, `tasks.ts` and the extension's form. Output: one line per module saying which ones describe the two old limits or the maximum of 200 and change here.
  - `shared/board.ts`: `board-rules.test.ts` described both limits; rewritten.
  - `server/src/settings.ts`: `settings.test.ts` described both; rewritten.
  - `server/src/board.ts`: `board.test.ts` had them in its fixture, in the waiting text and in the maximum; updated.
  - `server/src/tasks.ts`: `ext.test.ts` described neither; it changes only for the load in `extTargets`.
  - The extension's form: `logic.test.ts` described neither; it changes only for the text of the notice.
- [x] Q.3 Test first, in `board-rules.test.ts` and `settings.test.ts`: a limit per machine with 10 for one with no entry; a patch that changes one machine and keeps the others and the pause; 0, a fraction and a text refused; no limit for all the machines together; sessions and launching tasks counted; each machine's order kept; the pause. Then `TaskSettings`, `sanitizeTaskSettings` and `planQueue`.
- [x] Q.4 Test first, in `board.test.ts`: the board takes task 201; «Ejecutar ya» launches on a machine at its limit and over it; the place answered counts only the tasks of its machine that the queue can launch. Then `MAX_TASKS` goes away, and the notice and the card say the place in the machine's queue.
- [x] Q.5 Test first: the load of a machine and its text, below its limit, at it and over it, in `board-rules.test.ts`; `running` and `limit` in `GET /api/ext/targets`, in `ext.test.ts`. Then both functions in `shared/board.ts` and the fields of `ExtHostTargets`.
- [x] Q.6 The panel: «Límites de la cola» with a row per machine, its load and its limit; the load in `LaunchPlaceFields` and in `MachineStep`, in red and in words at the limit or over it, with nothing disabled.
- [x] Q.7 The extension: the load in the options of its machine field and under it, in red and in words at the limit or over it, and only the name with a hub that gives no load; tested in the extension's own tests.
- [x] Q.8 Commit the group with `/ka:commit`.

## Change of scope: the sessions, in the hub

- [x] H.1 Delegate this group to `ka-developer`: layer server, and in web only what stops compiling, tasks H.2 to H.8, `design.md` and the spec deltas.
- [x] H.2 Read the tests of `server/src/board.ts`, `task-replies.ts` and the task routes. Output: one line per module.
  - `board.ts`: `board.test.ts` and `board-rules.test.ts`, updated and added to in this change.
  - `task-replies.ts`: `task-replies.test.ts`, updated and added to.
  - The task routes: `task-routes.test.ts`, updated and added to.
- [x] H.3 Test first, in `board-rules.test.ts`: which windows get a session (an agent, a shell, a window of a task in any column, one in two spaces, a machine that does not answer or with no known tmux server), the pane a session speaks for, and which tasks in Done expire or can be removed. Then the pure rules in `shared/board.ts` and the kind `session` of `TaskOrigin`.
- [x] H.4 Test first, in `board.test.ts`: the card is created once, follows its window's name, folder and agent, and survives a restart of the hub; a poll in the middle of a launch leaves one card; the sessions go to `task-sessions.json` and never to `tasks.json`; a damaged file is put aside as `tasks.json` is. Then the adoption and the file.
- [x] H.5 Test first: the ends of a session (window closed, another tmux server, none, agent gone 30 s, agent back before, machine out of the panel, machine that does not answer, «Hecha»), and that a launched task keeps its own rules. Then the code.
- [x] H.6 Test first: the way back to Doing (a new turn, a new agent in an empty window, the turn that marked the task done, a permission for that command), and that the second Done tells nothing to Trello or GitHub unless the owner moved it by hand. Then the code.
- [x] H.7 Test first, in `task-replies.test.ts` and `task-routes.test.ts`: the pane in both bodies, and refused when it is another window's, has no agent or is not the launched task's; the questions of a session, with their pane; adding, editing or launching a session refused, with an access token too; the kit's command on a session's pane changes nothing. Then the code.
- [x] H.8 Boot smoke test: the hub starts on a data folder with both files, answers `/api/health` and stops. Output: the ready line.
  - `tmux-web-bridge escuchando en http://127.0.0.1:35853 (1 máquinas, config …/config.yaml)`; `/api/health` answered 200, and it stopped.
- [x] H.9 Commit the group with `/ka:commit`.

## Change of scope: the sessions, on the panel

- [x] P.1 Delegate this group to `ka-developer`: layer web, tasks P.2 and P.3, `design.md` and the spec deltas.
- [x] P.2 The card and the detail of a session: its title, «Sesión» and its space, its folder and branch, its agent's mascot, no «Editar» and no section of what was asked for, «Volver a Doing» only with its window open; and, on any task in Done with its window open, no «Quitar» and why.
- [x] P.3 The pane shown in the detail, its terminal and its drafts, one per agent, held while one has text; both requests carry it.
- [x] P.4 Commit the group with `/ka:commit`.

## Change of scope: the whole of it on a real tmux

- [x] W.1 On an isolated hub with its own tmux server, data folder and port, with stand-ins for the agents: a window opened by hand gets its card, asks and is answered from the board, closes and goes to Done, and comes back when its agent works again; a window with two agents; a task that launches meanwhile. Output: what each one gave.
  - Every scenario of board-sessions, and those of the limits, the queue and Done, on the real hub with two machines (one through a fake ssh) and stand-ins for the agents: as written. One fault: once its agent quit, the card of a session took the name of the shell («bash»). It now keeps the last one it had with its agent.
- [x] W.2 In a browser, at 390 and 1440 px, light and dark: the board with sessions and tasks, «Límites de la cola», and the machine field below, at and over the limit in «Nueva tarea», «¿En qué máquina?» and the extension's dialog, with «Ejecutar ya» launching over the limit. Output: the screenshots looked at and what was fixed.
  - Looked at in the four combinations, the built extension included, its page a local stand-in. Fixed: in «Nueva tarea» the machine field shared its row with the folder and cut the load at both sizes; each has its own row. The board, the detail, the limits and the dialog: nothing cut.
- [x] W.3 Commit the group with `/ka:commit`, when something changed.

## Fix of round 11

The first review of the new scope: with two agents in a window, a task in Done comes back, or stays, by the work of any of them (R11-01).

- [x] R11.1 Delegate this group to `ka-developer`: layer server, finding R11-01, task R11.2, `design.md` (D20) and the delta of `board-sessions`.
- [x] R11.2 Each agent of a window is followed on its own on the way back to Doing. Verify in `server/src/board.test.ts`, failing first: a session with an agent that never stops and another that asks comes back; a launched task whose neighbour starts to work stays in Done, and comes back when its own agent works again; one whose pane has no agent any more comes back by the other's new work; the task marked done by its agent with a neighbour at work comes back at its agent's next request, and not in that same turn; all of it after a restart of the hub too.
- [x] R11.3 Commit the group with `/ka:commit`.

## Fix of the owner's trial of 81ddd80

What the owner found on the hub: the columns scroll together, a swipe does not change the column on a phone, and a finished turn still waits after opening its detail.

- [x] U.1 Delegate this group to `ka-developer`: layers web and server (`shared/`), tasks U.2 to U.5, `design.md` (D14, D16, D21, D24, D25) and the delta of `task-board`.
- [x] U.2 The detail sends the `view` of the pane it is on, and again when its turn finishes. The function that gives the pane has its tests in `server/src/board-rules.test.ts`, failing first: a launched task, a window with two agents, a pane that closed, a task out of Doing, a machine that does not answer.
- [x] U.3 Each column scrolls on its own with its name in view, also with the detail open beside them, and the mascots out of view stay still.
- [x] U.4 On a phone the three columns are a strip that a swipe moves, with the tab that follows it, the columns out of view `inert`, and each one keeping its place.
- [x] U.5 On an isolated hub with its own tmux server and stand-ins for the agents, in a browser at 390x844 with touch and at 1440x900: the scenarios added to the delta, the detail opened and closed on a phone from each column, a rotation, reduced motion, and the milliseconds per frame with 20 cards as D14 measured them. Output: what each one gave.
  - Seen turns, at 1440x900: four seconds on the board mark nothing; ten waiting tasks gone through at 250 ms each, none; staying on a finished one takes «Te esperan» from 10 to 9 with its detail open; one that finishes with its detail open, a few seconds later; of two finished agents in the window of a launched task, only its own (a session's was not tried: R13-01). «Ver ventana» leaves the window's view set.
  - Phone, 390x844 with touch events: the strip follows the finger and the tab changes past half way, stops at both ends, and scrolling down changes no tab. Each column keeps its place through swipes and the detail; a rotation and crossing 900 px keep the column. With reduced motion a tab jumps.
  - Computer, 1440x900 and 1000x700: the wheel moves only the column under it, with the names in view; with the detail open at 1000 px the three still scroll sideways together.
  - 20 cards at 390x844, processor slowed 6 times, mean milliseconds per frame before and after: 24.9 and 26.8 at rest, 26.4 and 28.0 scrolling. Without mascots, no change. Not tried: a real phone, Safari and Firefox.
- [x] U.6 The web standards say when the detail marks a turn as seen and where a card is out of view, and the changelog entry says what changed, if it has to.
- [x] U.7 Commit the group with `/ka:commit` once the full test commands pass.

## Fix of round 13

- [x] W13.1 Delegate this group to `ka-developer`: layers `web` and `server` (the tests of `shared/board.ts`), tasks W13.2 and W13.3 (R13-01), `design.md` (D21, D24) and the deltas `board-sessions` and `task-board`.
- [x] W13.2 The detail of a session stays on the agent whose finished turn it shows, and says when another agent of the window has finished too. The rule goes in `shared/board.ts`, with its tests in `server/src/board-rules.test.ts`; the detail only remembers the pane, by task.
- [x] W13.3 Check in a browser, with the hub isolated and stand-in agents, the three scenarios of «The detail stays on the agent whose finished turn it shows» and «The other one starts to ask», at 1440x900 and 390x844.
  - All of them right at both sizes, with no page error. Two finished agents, watched for 8.5 s: the hub was told only of the one on the left, and the other stayed unseen. Beside one at work, the detail goes to the one that finishes and stays. A launched task keeps to its own pane. With the memory taken out, the same check fails 9 times with the jumps of R13-01.
  - The new line has a contrast of 4.71 or more in both themes. Not tried: a real screen reader.
- [x] W13.4 R13-02: D11 no longer says that reading the pane leaves the turn unseen, and points at D24.
- [x] W13.5 Commit the group with `/ka:commit` once the full test commands pass.

## 12. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 12.1 `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 12.2 `pnpm --filter web typecheck` passes.
- [x] 12.3 `pnpm --filter browser-extension test` and `typecheck`, and `pnpm --filter stream-deck-plugin test` and `typecheck`, pass: both compile against the types this change touches.
- [x] 12.4 `ka pr-check --before-review` passes. Commit any fix with `/ka:commit`.

## 13. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 13.1 `/ka:update-docs`: the server standards (the lock for whatever types into a pane, `freeAnswer` in the providers, the routes only the panel opens) and the web standards (the detail as a layer, the drafts, the pane screen as a shared piece, the table of actions with their icons).
- [x] 13.2 Name the tasks written by hand and on emails in the Purpose of `openspec/specs/task-board/spec.md`, which a delta cannot change.
- [x] 13.3 `/ka:changelog`: the new board, answering and writing from it, the tasks written by hand, and that a tap on a task now opens its detail.
- [x] 13.4 Commit the group with `/ka:commit`.
- [x] 13.5 For the change of scope: `/ka:update-docs` (the sessions' file and rules, the limits per machine, the load) and `/ka:changelog` (every session on the board, a queue per machine, the load where a machine is chosen).
- [x] 13.6 Commit the group with `/ka:commit`.

## 14. Review loop
<!-- ka-step: 6 -->

- [x] 14.1 Run `/opsx:verify agentic-task-board` and fix what it reports through the artifacts. If a file changed after group 12, run its test commands again and commit with `/ka:commit`.
- [x] 14.2 Run `/ka:adversarial-review agentic-task-board`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions and ask its questions; its blockers go in a group «Fix of the review before the pull request».
- [x] 14.3 Open the pull request with `/ka:commit --pr`.
- [x] 14.4 For the change of scope: run `/opsx:verify agentic-task-board` again, fix what it reports through the artifacts, and commit once the test commands of group 12 pass.
  - Nothing missing. Fixed: a task marked done by its agent in a short turn needed two requests to come back; a session in Done kept an old name; the specs of the issue, the card and the extension's dialog, and the one-at-a-time rule, now say what the new scope does. The silence of a new card has its test.
- [x] 14.5 For the change of scope: rewrite the pull request's description with `gh pr edit 256 --body-file`.
- [x] 14.6 Run `/ka:review-pr` in rounds, recording each one, until `ka review-rounds gate` passes; then offer the suggestions routed to `follow-up`.
  - Round 11 at d5457ab: one REQUIRED (R11-01, group «Fix of round 11») and a nitpick, the outputs of Q.2, H.2 and H.8, noted under them.
  - Round 12 at 00a1a75: approved, no findings; the gate passed. No follow-ups to offer.
  - The fix of the owner's review took three rounds outside the budget (`--source human`): R4-01 to R4-03, then R5-01, then approved with no findings at 3190a52, where the gate passed. No follow-ups to offer.
  - The fix of windows too low for the input box (groups «Fix of round 7» to «Fix of round 9») took three more rounds of that source: R7-01 to R7-03, then R8-01, then R9-01 to R9-03, and was approved with no findings at f4eeb12, where the gate passed. No follow-ups to offer.
  - Round 13 (human, `d340a46`), over the owner's trial of 81ddd80: CHANGES REQUIRED, R13-01 and R13-02, fixed in «Fix of round 13». Round 14 (human, `79b5c0b`): APPROVED, no findings. The gate passes and no follow-up is left to offer.

## 15. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 15.1 Run `/ka:update-features agentic-task-board`.
- [x] 15.2 `ka features-check --strict` exits 0.
- [x] 15.3 Run the test commands of group 12 and commit with `/ka:commit` once they pass.

## 16. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 16.1 Not applicable: the project has no E2E suite. Record it here.

## 17. Human review
<!-- ka-step: 9 -->

- [x] 17.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies), asked first.
  - at dea9279b1345dac602923168c697e6d731d06073: the owner said yes; `deploy` moved from b5929f5 and the hub answers with that commit
  - at 3780560c6bf2104ca113b7bb08d6842170e56a4b: the owner said yes; `deploy` moved from dea9279 and the hub answers with that commit
  - at 81ddd80ba3d7a5244be5e3ec273738d999171671: the owner said yes; `deploy` moved from 3780560 and the hub answers with that commit
  - at 59e7657715ccb341a1c92d85090dcd73fcc5ddb2: the owner said yes; `deploy` moved from 81ddd80 and the hub answers with that commit
- [x] 17.2 Ask who reviews the pull request, wait for the approval or for the owner to take it as good, and record it with `ka review-rounds human-review`. For the owner to try: the board on a real phone, with its keyboard over the free answer and its back button.
  - The owner tried the board on the hub at 59e7657 and approved the pull request; recorded as their review.

## 18. features-check before the archive
<!-- ka-step: 10 -->

- [x] 18.1 `ka features-check --strict` exits 0.

## Workflow follow-up

- Archive with `openspec archive agentic-task-board -y`, run `ka pr-check --archived` and the test commands, and push the archive into the same pull request.
- Merge with squash once the platform shows the last commit, on the owner's yes in the chat.
- Run `/ka:harness-feedback`, then «Restore the hub after a branch trial».
- Propose a release, and removing the worktree and its branch.