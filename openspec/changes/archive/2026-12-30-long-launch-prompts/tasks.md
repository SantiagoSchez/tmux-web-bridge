# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/long-launch-prompts` from `master` in its own worktree with `/ka:git-worktree create`

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of `tasks.ts`, `agent-window.ts`, `agent-messenger.ts`, `agent-launcher.ts`, `board.ts` and `shared/board.ts`, and write one line per module: up to date, or updated in this change
  - `tasks.ts` (`ext.test.ts`, `tmux-text.test.ts`): updated in this change. They pin the line typed into the window and return with no agent running
  - `agent-window.ts` (`agent-window.test.ts`): updated in this change. It expects the agent's command typed with no text
  - `agent-messenger.ts` (`agent-messenger.test.ts`, `agent-store.test.ts`, `agent-messages.test.ts`): updated in this change. The message of a new window is pasted once the box is there
  - `agent-launcher.ts` (`agent-launcher.test.ts`): updated in this change. The answer waits for the board's check
  - `board.ts` and `shared/board.ts` (`board.test.ts`, `board-rules.test.ts`): updated in this change. The queue waits for each launch whole
- [x] 2.2 Before the fix, run `ka review-rounds escape --path server/src/tasks.ts --line 303 --reason "A long prompt typed while the shell loads is cut and the launch counts as done"` and verify it is recorded
- [x] 2.3 With `/ka:update-docs`, write in `server-standards.md` the question that would have caught it: what happens to a text typed into a window whose shell is not ready, and how does the hub know that what it typed ran? Name the section instead if it already asks it
  - `server-standards.md`, a rule of its own after the one on the text typed into a pane

## 3. Start an agent from a file and see it run

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.6, `design.md` (D1 to D3) and the spec delta of `agent-start`
- [x] 3.2 Test first, with a real tmux of its own, a shell that takes 2 seconds to start and a fake agent: a launch with a prompt of 5600 bytes reaches the agent whole. Verify it fails with the code of `master`, and write its output under this task
  - With the code of `master`, and a control of 3000 bytes that passed: `not ok 1 - a prompt of 5600 bytes reaches an agent whole when its shell takes 2 seconds to start`, `error: 'the agent never started'`
- [x] 3.3 In a new `server/src/agent-start.ts`, write the file and type the short line (D1, D2). Verify: `zsh` and `bash`, characters the shell would read, a hook line of 3000 bytes, a typed line under 1024 bytes, no file left, mode 700, and nothing typed when the file cannot be written
  - `fish` is not installed here, so its syntax is not tried
- [x] 3.4 Follow the start until the agent runs (D3), with a clock and limits the tests can set. Verify each scenario of «A launch is done only once its agent runs», with the agent not starting once the hub took `go` or `hook` back
- [x] 3.5 Make `launchTask` start its agent through the module, with `onTyped` and `attended` (D4, D5), and bring the tests that pin the typed line up to date
- [x] 3.6 Verify the test of 3.2 passes, and run the touched test files and `pnpm --filter server typecheck`
  - `agent-start`, `ext`, `tmux-text`, `agent-window` and `worktree-base`: 178 pass; typecheck passes
- [x] 3.7 Commit the group with `/ka:commit` once its test files pass

## 4. The board and the launching agent wait for the agent

- [x] 4.1 Delegate this group to `ka-developer`: layer `server`, tasks 4.2 to 4.5, `design.md` (D4, D5) and the spec deltas of `task-queue`, `agent-launch` and `agent-start`
- [x] 4.2 Test first: the queue launches the next task while the agent of the first one starts, never opens two windows at once, and leaves in the Inbox, with its error, a task whose agent did not start
- [x] 4.3 Test first: «Ejecutar ya» answers within its limit with the task still launching, and `addedNotices` says so
- [x] 4.4 Test first: `launch` of `twb-agent.sh` gets the address when the agent starts within 10 seconds, and the launching agent gets the notice when it does not start
- [x] 4.5 Verify that automations, scheduled messages and the panel's «Nuevo worktree» report an agent that did not start
  - Automations and scheduled messages also go on once the line of the one before is typed, through the helper the queue uses (`until-typed.ts`)
  - `agent-launcher`, `automations`, `scheduled`, `board`, `board-rules` and `ext`: 433 pass
- [x] 4.6 Commit the group with `/ka:commit` once its test files pass

## 5. A message that opens its window is its agent's first prompt

- [x] 5.1 Delegate this group to `ka-developer`: layer `server`, tasks 5.2 to 5.4, `design.md` (D6) and the spec delta of `agent-messaging`
- [x] 5.2 Test first: the agent of a window opened for a message starts with it, whole, with its header; a second message is pasted after it; the message is not delivered while the agent asks whether it trusts the folder; closing the window or an agent that does not start ends it with its reason
- [x] 5.3 Test first: a hub that stops before and after typing the line neither delivers the message twice nor opens a second window
- [x] 5.4 Implement D6 in `agent-window.ts` and `agent-messenger.ts`, and remove what only the paste into a new window needed
  - The touched test files and those that read them pass (463, twice)
  - The sender's notice of `not-started` and of an expired prompt now say what twb saw, not that the agent did not run
- [x] 5.5 Commit the group with `/ka:commit` once its test files pass

## 6. Check with real programs

- [x] 6.1 Boot smoke test: start the hub with its own data folder, port and tmux, wait for its ready line, launch a task of more than 4096 bytes on a slow shell through the API, and stop it. Write under this task what the agent got
  - A hub of its own (loopback port, data folder, tmux server) took a task written by hand of 5763 bytes with «Ejecutar ya». With a shell of 2 s: answered in 3.5 s, in Doing, the agent got the whole prompt after the line twb adds, and neither the temporary folder nor the shell's history kept it
  - Without `claude`: back in the Inbox in 2.2 s, with the error that the command ended without starting the agent
  - With a shell of 28 s: answered in 25.0 s still launching, in Doing seconds later, prompt whole
- [x] 6.2 With the real Claude Code and Antigravity, in a tmux of their own, start each one from the file with a long prompt, and write under this task what each one got
  - Shell of 2 s, new temporary folders, a prompt of 7203 bytes with quotes, backslashes, `$HOME` and backticks
  - Claude Code 2.1.358: started in 3.5 s; the first message of its transcript is the prompt, character for character; it answered the last line's number and the key word
  - Antigravity 1.6.6: started in 3.5 s; its screen shows the prompt to its last line and it answered both
  - Copilot CLI and macOS were not tried: neither is at hand

## Fix of the review before the pull request

- [x] F.1 Delegate tasks F.3 to F.6 to `ka-developer`: layers `server` and `web`, findings R1-01, R1-04, R1-05, R1-06 and R1-07, `design.md` (D2, D3, D4) and the spec delta of `agent-start`
- [x] F.2 R1-02, R1-03 and R1-07, in the artifacts: the deltas of `browser-extension` and `task-board`, «An accepted message reaches the receiver at once» of `agent-messaging`, and in `agent-start` the exception of a machine that stops answering
- [x] F.3 R1-01, test first with a real tmux: a `claude` that is a shell script without `exec` counts as done with the warning, and a function that waits in the window's own shell still fails
- [x] F.4 R1-04, test first: the run of an automation and a scheduled message keep the warning of their launch, and the panel shows it
- [x] F.5 R1-06, test first: the run of an automation is saved as `launching` before its window opens and with its window once the line is typed; a hub that starts and finds it turns it into an error, reports it once and does not launch it again; the panel names the new status
  - The board, automations and scheduled messages now get where the window is from `onTyped`
- [x] F.6 R1-05 and R1-07: the comments of `agent-start.ts` say which shells read what, and the exception of a machine that stops answering
- [x] F.7 Bring the README, the standards and the changelog up to date with the fix
- [x] F.8 Run `/opsx:verify` and the full test commands of group 7, and commit with `/ka:commit` once they pass
  - server 3566 tests, web, browser-extension 42 and stream-deck-plugin 130 pass, and the four typechecks. `/opsx:verify` found nothing to correct

## Fix of round 2

- [x] G.1 Delegate G.2 to `ka-developer`: layer `server`, finding R2-01, `design.md` (D4) and the spec delta of `agent-start`
- [x] G.2 R2-01, test first: a run is skipped while an agent works in the window of the last launched run or of a later one that failed. Verify each scenario of «An automation does not run beside an agent of its own at work»
  - The history of 20 runs also keeps the runs that check looks at, however many were skipped since
- [x] G.3 The two nitpicks on the delta of `agent-start`: which failed launches leave their window open, and a blank line
- [x] G.4 Run `/opsx:verify` and the full test commands of group 7, and commit with `/ka:commit` once they pass
  - `/opsx:verify`: the four scenarios of the requirement have their test, nothing to correct. server 3572 pass, 0 fail (a first run under a load of 33 failed one test of `task-seen.test.ts`, which this branch does not touch; it passes alone three times and in the second full run); web exit 0; browser-extension 42 pass; stream-deck-plugin 130 pass; the four typechecks pass

## Fix of round 3

- [x] H.1 Delegate H.2 and H.3 to `ka-developer`: layer `server`, findings R3-01 and R3-02, `design.md` (D4) and the spec delta of `agent-start`
- [x] H.2 R3-01, test first: failed runs without a window do not push out of the history the runs whose window is looked at. Verify «A machine that was away for many runs»
- [x] H.3 R3-02, test first: a run keeps its machine and its tmux server, and only the windows of the automation's machine and running server hold the next run. Verify «The automation moves to another machine» and «tmux restarted since the last run»
- [x] H.4 Run `/opsx:verify` and the full test commands of group 7, and commit with `/ka:commit` once they pass
  - `/opsx:verify`: the seven scenarios of the requirement have their test, nothing to correct. server 3580 pass, 0 fail; web exit 0; browser-extension 42 pass; stream-deck-plugin 130 pass; the four typechecks pass

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `test` and `typecheck` of `server`, `web`, `browser-extension` and `stream-deck-plugin` (the last three read `shared/`) and verify they pass
  - server 3552 tests, web (its browser tests 379, with 11 skipped as before), browser-extension 42, stream-deck-plugin 130: all pass, and the four typechecks
- [x] 7.2 Run `ka pr-check --before-review` and fix every failure
  - Two requirements were over 500 characters: each gave one behaviour to a requirement of its own. It passes, with the catalogue pending for step 10

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 With `/ka:update-docs`, bring `README.md`, the help and the standards up to date with the change
  - README: the launch API, messages, automations and scheduled messages. Server standards: `launchTask`, the worktree hook and the messages. The help of `twb-agent.sh` stays true
- [x] 8.2 Add the changelog entry with `/ka:changelog`
- [x] 8.3 Commit the group with `/ka:commit`

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - Every added or modified requirement has its code and each scenario its test; the design holds. Only the tasks of the steps to come are open
- [x] 9.2 Run `/ka:adversarial-review long-launch-prompts`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
  - Round 1, at 4653cca6: two REQUIRED in the artifacts and one in the code, three suggestions routed to `fix` and a nitpick, all in «Fix of the review before the pull request». No questions
- [x] 9.3 Open the pull request with `/ka:commit --pr`
  - PR #272
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered
  - Three rounds on PR #272: the first left one suggestion routed to `fix` (R2-01) and two nitpicks, the second two REQUIRED (R3-01, R3-02), the third nothing. The gate passes on 846fe99, with no follow-up to offer

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features long-launch-prompts` and verify `ka features-check --strict` exits 0
  - A new area, «Arranque de los agentes», with eight sections; two new sections and nineteen updated in the others; one left as it was, on record in `catalogue.json`
- [x] 10.2 Run the test commands of the touched layers and commit with `/ka:commit` once they pass
  - server 3580 pass, 0 fail; web exit 0; browser-extension 42 pass; stream-deck-plugin 130 pass. The changelog entry also tells of the automations fixed by the review

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply
  - Does not apply: no E2E suite

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 6af05079: the owner said yes; `deploy` moved from 722d2a11 (1.58.0) and the hub answers with that commit
- [x] 12.2 Ask the owner who reviews the pull request and record the answer
  - The owner asked the agent to try it on the hub and then took it as good. Two launches with a prompt of 7103 bytes, on two Linux machines, the one of the bug among them, reached their agents whole

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive long-launch-prompts -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
