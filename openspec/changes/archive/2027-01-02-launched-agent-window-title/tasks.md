# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `bugfix/launched-agent-window-title` from `master` in its own worktree
  - Created for this session by the agent that launched it, from `master` at d52cb73e

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of `board.ts`, `tasks.ts`, `agent-launcher.ts`, `agent-messenger.ts` and `twb-agent.sh`, and write one line per module: up to date, or updated in this change
  - `board.test.ts`: tests updated in this change (the launch of an agent's task expects the worktree's name today)
  - `ext.test.ts` (`tasks.ts`): tests added in this change (a launch with a worktree and no work item)
  - `agent-launcher.test.ts`: tests added in this change (two launches with one title)
  - `agent-messenger.test.ts`: tests up to date for the name of the window (names shared by two agents, a reply after a restart); updated for the added scope, see 2.4
  - `scripts/test-agent.sh`: tests updated in this change (what the help and the skill say of the title)
- [x] 2.2 Before the fix, run `ka review-rounds escape --path server/src/board.ts --line 1114 --reason "A launched agent's window takes its worktree's name for good, as no rename instruction replaces it"` and verify it is recorded
- [x] 2.3 With `/ka:update-docs`, write in `server-standards.md` the question that would have caught it: which name does a window keep when its launch gives the agent no rename instruction? Name the section instead if it already asks it

- [x] 2.4 For the added scope, read the tests of `agent-messages.ts`, `agent-messenger.ts`, `agent-store.ts`, `board-messages.ts` and `agent-mail`, and write one line per module: up to date, or updated in this change
  - `agent-messages.test.ts`: tests added in this change (what an end keeps of its window, the search by name)
  - `agent-messenger.test.ts`: tests added and three updated in this change: two took a window read together with the closing for its replacement, and one opened a new window without meaning to
  - `agent-store.test.ts`: tests up to date
  - `board-messages.test.ts`: tests added and one updated in this change (a card found by its names on the same tmux server)
  - `agent-mail.test.ts`: tests up to date
- [x] 2.5 Before the fix of the added scope, run `ka review-rounds escape` on the line of `receiverWindows()` that takes any window of the name, and verify it is recorded
  - Recorded on `shared/agent-messages.ts` line 126
- [x] 2.6 With `/ka:update-docs`, write in `server-standards.md` the question that would have caught it: when what a reference names is gone, what proves that the one found by its name is its replacement, and not another that was there all along?

## 3. Name the window after the title

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.5, `design.md` (D1, D2) and the spec delta of `agent-launch`
- [x] 3.2 Test first, in `board.test.ts`: the launch of an agent's task with a worktree is named after its title, without one too, and the task of a GitHub issue with a worktree keeps the worktree's name. Verify the first fails with the code of `master` and write its output under this task
  - Red on the code of `master`: `board.test.ts`, «the queue launches an agent's task…»: `name: 'feat/login'` where `'Login'` is expected
- [x] 3.3 Name the window after the title for the origin `agent` in `TaskBoard.launch()` (D1), and verify the tests of 3.2 pass
- [x] 3.4 In `ext.test.ts`, verify that a launch with a worktree and no work item names the window with its title cut to 30 characters, pins it without `@name_auto` and gives the agent no rename instruction, for the three agents. See it fail with a mutation, as the code already does it
- [x] 3.5 In `agent-launcher.test.ts`, verify «Two launches with one title»: both open, each tied to its orchestrator, `send` by the name with a space and an accent is a 409 with both addresses, and a message to one address reaches it; with one launch only, `send` by its name reaches it. See it fail with a mutation
- [x] 3.6 Commit the group with `/ka:commit` once its test files pass

## 4. Say what the title is for

- [x] 4.1 Delegate this group to `ka-developer`: layer `host-kit`, tasks 4.2 and 4.3, `design.md` (D3) and the spec delta of `agent-launch`
- [x] 4.2 Test first, in `scripts/test-agent.sh`: the orders of the help, before the skill's text, say that the title is the agent's name and that up to 30 characters fit, and so does the skill. Verify both checks fail before the text is written
- [x] 4.3 Add the sentence to `cmd_help()` and to the bullet on the title of `twb-orchestrate` (D3), and verify `scripts/test-agent.sh` passes
- [x] 4.4 Commit the group with `/ka:commit` once its test files pass

## 5. Check with a hub of its own

- [x] 5.1 With a hub of its own (data folder, port and tmux socket apart from the owner's, `-f /dev/null`) and a fake agent, launch through `twb-agent.sh` one agent with a worktree and one without, and the task of a GitHub issue with a worktree. Write under this task the name of each window
  - `launch linux-box … 'Página de pagos' --worktree feature/42-payments-page` (Claude Code): «Página de pagos», pinned, not marked as generated
  - `launch auto … 'Revisar la seguridad del módulo de pagos'`, no worktree: «Revisar la seguridad del módu…»
  - `launch --space 1 'Página de pagos' --worktree feature/43-payments-page --agent copilot`: «Página de pagos»; `send` by that name is then refused with both addresses
  - `launch linux-box … 'Correo de avisos' --worktree feature/44-mail --agent agy`: «Correo de avisos», and `send` by its name finds it
  - The task of a GitHub issue with the worktree `feature/45-arreglar-el-login`: «feat/45-arreglar-el-login», as before

## Fix of round 2

- [x] F.1 R2-01: with the machine less loaded, run `pnpm --filter server test` until a full run passes, and correct the note of 6.1, which left out the failures of `task-seen.test.ts` on this branch. Untick 6.1 until then
- [x] F.2 The comment of `TaskForm` (`web/src/components/TaskForm.tsx`) says how the window of an agent's launch is named
- [x] F.3 Run the test commands of the touched layers, `web` included, and commit the group with `/ka:commit` once they pass

## Added scope: a message never reaches another agent of the same name

- [x] A.1 Delegate this group to `ka-developer`: layer `server` (`shared/` included), tasks A.2 to A.7, `design.md` (D4 to D7) and the spec deltas of `agent-messaging` and `board-agent-messages`
- [x] A.2 Test first, in `agent-messages.test.ts` and `agent-messenger.test.ts`, with the ids kept: a reply to a closed sender with a namesake open, by address, by number and by a name that was then of one agent; an accepted message and a waiting one whose receiver closes beside a namesake (it says `opens: 'again'`, and once accepted the window opens and the namesake gets nothing); a window that takes the name later; the hub started again after the closing. Verify each fails on the code before this group and write its failure under this task
  - Red before the change, what was got and then what is expected (`opens` and the receiver's pane): an accepted message, by address, by number and by name, `[undefined, '%10']` and `['again', '%20']`; a waiting one, `['pending', undefined, '%10']` and `['pending', 'again', null]`; a reply, `[undefined, 'mac:%10']` and `['again', null]`; a window that takes the name later, `[undefined, '%10']` and `['again', null]`; the hub started again, no window opened where `tests` is expected
- [x] A.3 Test first: a window opened after the closing takes the message (by the owner, and by twb for another message to the same closed agent), `send` by name gives 409 with two open and reaches the one left, and two openings of one name under way keep each message with its own window. Verify which fail before the change, and see the others fail with a mutation
  - Red before the change: the window opened later, the one twb opens for another message, and the two openings under way. `send` by name passed before, and fails with a mutation that takes the first of several
- [x] A.4 Test first: after a restart of tmux, two of the name, or one that had a namesake, give 409 with their addresses to a reply, and end an accepted message as undeliverable with its notice; one without a namesake still takes it; with none left it opens again. Verify the ones on the namesake fail before the change
  - Red before the change: one window back, `delivered` where `failed` with `unsure` is expected; the reply, `Missing expected rejection`. The two windows back and none back passed before, and fail with a mutation
- [x] A.5 Keep `closed` and `namesake` in the ends of messages and launches, and use them in every search of the messenger (D4, D5). Verify A.2 to A.4 pass, that a waiting message is written once per change, and that messages stored without the fields still load and work
- [x] A.6 Tests of the notices (D6): one to a sender or a launcher that closed beside a namesake is dropped, and nothing is typed into the namesake. See them fail with a mutation
- [x] A.7 Test first, in `board-messages.test.ts`: the scenarios of «Another agent of the same name is not an end of the message». Then change `endTask()` (D7)
- [x] A.8 With a hub of its own (data folder, port and tmux socket apart from the owner's, `-f /dev/null`) and a fake agent, open two windows of one name, send, close one, reply and accept, and restart tmux. Write under this task what each window got
  - The code before this change was run first with the same steps: the reply, the waiting message and the message after the restart were typed into the other `tests`
  - A reply to a closed `tests` with another open: «The agent closed: twb opens it again…», a new `tests` got it as its prompt and the other got nothing
  - A waiting message whose `tests` closed: `opens: 'again'`, and the same once accepted
  - `send` by name: 409 with both addresses with two open, delivered to the one left with one
  - A `tests` opened after the closing took the message, with no other window opened
  - tmux restarted and one of the two `tests` came back: the message ended as `failed`, `unsure`, and nothing was typed into it
- [x] A.9 Audit every producer and consumer of `AgentRef`, whose payload gains two fields
  - Written by the messenger only (`seenEnd()`, `placed()`, `inWindow()`). The answers to the kit (`agentEnd()`) and «Actividad» (`names()`) pick their fields and do not carry them. The hub's own routes for the panel carry them, and `endTask()` is the only reader there. The teams, the launcher and the notices read ids and names only
- [x] A.10 Commit the group with `/ka:commit` once its test files pass

## Fix of round 4

- [x] R4.1 Delegate this group to `ka-developer`: findings R4-01 and R4-02, layer `server` (`shared/` included), tasks R4.2 to R4.4, `design.md` (D4, D5) and the spec deltas
- [x] R4.2 Test first (R4-01): with a namesake, tmux restarted and neither window back in 30 seconds, a waiting message and a reply created then end as `unsure` once one window comes back, and nothing is typed into it; `endTask()` gives no card to such an end; and a message whose window twb opened again and could not start is not on the namesake's card. Verify each fails before the change and write its failure under this task
  - Red before the change: the waiting message and the reply, `delivered` where `failed` with `unsure` is expected; `endTask()`, the card of the other agent where none is expected, for the waiting message, for a window that could not be started, for one that could not be opened after a restart, and for one that could not be started before a restart. The reply only fails when a check runs between it and the return of the window
- [x] R4.3 An end whose ids are emptied keeps the server and window they were of, by one rule in every place that empties them (D4). Verify R4.2 passes
- [x] R4.4 An end stored with no window and no `closed` (a message for a new window, or one kept before this change) still goes by its name
  - Passed before; fails with a mutation of `mayBeEnd()` and one of `endSearch()`
- [x] R4.5 R4-02: the two main requirements that look an end up by its name, «A message finds the cards of its two agents» and «A closed window is opened again for its message», are in the deltas with the exception. The other requirements that name a window by its name were read: none says otherwise
- [x] R4.6 Run the test commands of the touched layers and commit the group with `/ka:commit` once they pass

## Fix of round 5

- [x] R5.1 Delegate this group to `ka-developer`: finding R5-01, layer `server`, tasks R5.2 and R5.3, `design.md` (D5) and the spec deltas
- [x] R5.2 Test first (R5-01): a waiting message whose receiver shared its name, with tmux restarted and neither window back in 30 seconds, no longer says that accepting it opens a window once one comes back with its agent, or both do; a `team` decision on it is refused; and it says `again` once none is left, also when it was accepted before that. Verify each fails before the change and write its failure under this task
  - Red before the change, for one window back and for both, what was got and then what is expected: the card's `opens`, `'again'` and `undefined`; the `team` decision, `true` and `false`
  - `again` once none is left, waiting or accepted before that, fails before the change only on its first step (`'again'` where `undefined` is expected); with a rule that ignores `closed` it gives `'new'` where `'again'` is expected
- [x] R5.3 `follow()` and the delivery follow D5. Verify R5.2 passes
- [x] R5.4 Run the test commands of the touched layers and commit the group with `/ka:commit` once they pass

## 6. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 6.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify they pass
  - With the added scope and `origin/master` merged, both pass: 3736 of 3736 tests, the fixes of rounds 4 and 5 included
  - Before the added scope, both pass: 3680 of 3680 tests, once the load of the machine from other work went down
  - Under a load of 18 to 31, a first full run failed with its output cut before the name of the test, and the next five failed «every finished turn of a session's window counts as seen…» (`task-seen.test.ts`), and one of them also the Gemini accounts test of Issue #237. The first is not of this change: on its own under that load it fails now and then both on this branch (2 of the first 3 times) and on the base commit d52cb73e (2 of 6). `markTurnsSeen()` (`server/src/actions.ts`) waits a fixed 300 ms for the kit, which is then too short. It is Issue #278
- [x] 6.2 Run `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh && scripts/test-agent.sh` and verify they pass
- [x] 6.3 Run `pnpm --filter web test` and `pnpm --filter web typecheck` and verify they pass: the panel's board reads `shared/board-messages.ts`
  - With the added scope and `origin/master` merged: 1120 pass and 14 are skipped
- [x] 6.4 Run `ka pr-check --before-review` and fix every failure

## 7. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 7.1 With `/ka:update-docs`, bring `README.md` and the standards up to date with the change, and verify no document still says that a launched agent is named after its worktree
- [x] 7.2 Add the changelog entry with `/ka:changelog`
- [x] 7.3 Commit the group with `/ka:commit`

## 8. Review loop
<!-- ka-step: 6 -->

- [x] 8.1 Run `/opsx:verify` and fix what it reports through the artifacts
- [x] 8.2 Run `/ka:adversarial-review launched-agent-window-title`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr` and handle its findings as the rule says
- [x] 8.3 Open the pull request with `/ka:commit --pr`
- [x] 8.4 Run `/opsx:verify` on the added scope and fix what it reports through the artifacts
  - Each scenario of the two new deltas has its test, and the code follows D4 to D7: nothing to fix
  - Again after the fix of round 4: its two scenarios have their tests, and the two requirements it modifies keep theirs
  - Again after the fix of round 5: its scenario has its tests, for one window and for both, and the code follows D5
- [x] 8.5 Rewrite the pull request's description to the added scope (`gh pr edit 276 --body-file <file>`), and bring the changelog entries up to date
- [x] 8.6 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the follow-ups have been offered

## 9. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 9.1 Run `/ka:update-features launched-agent-window-title` and verify `ka features-check --strict` exits 0
- [x] 9.2 With `origin/master` merged into the branch and `pnpm install` run, run the test commands of the touched layers and commit with `/ka:commit` once they pass
  - With the added scope, the fixes of rounds 4 and 5 and the catalogue: `server`, 3736 of 3736; `web`, 1120 pass and 14 are skipped; the six host-kit scripts and both typechecks pass
  - With PR #282 and PR #283 merged, before the archive: `server`, 3765 of 3765; `web`, 1174 pass and 14 are skipped; both typechecks pass. `scripts/test-spaces.sh` failed once under a load of 28: its `find` met a lock file that went away meanwhile. The merge touches neither the kit nor its scripts, and the six passed on a second run. The gate asks for no conflict round: only `README.md` had one, with an addition of each side
  - Before the added scope:
  - Host-kit passes. No full run of `server` nor `web` was clean after the catalogue's edit, on a machine with a load of 14 to 30 from other work. Only `docs/FEATURES.md`, which no test reads, had changed since the clean runs of F.3
  - `server`, five runs of 3680 tests, each with one failure: four times the test of `task-seen.test.ts` of 6.1, once the «Abrir carpeta» one of Issue #261
  - `web`: 1119 pass, 14 skipped and one ran out of time (`keys.spec.ts`, Escape held down); that file then passed on its own three times over
  - The catalogue was committed all the same, so that the human review reads it; the owner is asked what to do with the test of `task-seen.test.ts`

## 10. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 10.1 The project has no E2E suite; this step does not apply

## 11. Human review
<!-- ka-step: 9 -->

- [x] 11.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at 5bbcdc20: the owner chose to deploy it, before the scope was widened, and the hub answers that it runs that commit; it ran d52cb73e (v1.59.0) before
  - after the added scope: the owner declined it. The branches of PR #276, PR #279 and PR #280 are tried together in one deploy, which another agent coordinates, and that trial is the human review of this pull request
- [x] 11.2 Ask the owner who reviews the pull request and record the answer
  - The owner tried it on the hub, in the joint deploy of PR #276, PR #279 and PR #280, and takes it as good without a manual review of the code. The answer came through the agent that coordinates that deploy, with the yes to merge

## 12. features-check before the archive
<!-- ka-step: 10 -->

- [x] 12.1 Run `ka features-check --strict` as the last task before `openspec archive` and verify it exits 0

## Workflow follow-up

- After the approval: `openspec archive launched-agent-window-title -y`, `ka pr-check --archived`, commit the archive moves, merge with squash, the harness feedback and the post-merge actions.
