# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create the branch `feature/unify-automations` in its own worktree with `/ka:git-worktree create`; `git branch --show-current` prints it. There is no issue number: the owner asked for it in the chat

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the server tests of the modules this change touches and note, one line per module, whether they describe the intended behaviour: `automations`, `scheduled`, `scheduled-rules`, `rotation`, `agent-messages`, `agent-messenger`, `agent-store`, `board-messages`, `worktree-remove`, `activity`, `activity-groups`, `push`, `push-presence`, `settings-sections` and `launch-choices`
  - `automations`: up to date for the schedules that repeat, the skip while an earlier run works, the history and the interrupted run; gains the cases of `once`, `limits`, the messages and the migration
  - `scheduled`: its cases describe behaviour that stays for `once`; they move to `automations` and the file goes
  - `scheduled-rules`: the suggested times stay and move with `limitSuggestions()`; the checks of a message move to what an automation is checked for
  - `rotation`: up to date; `machineAccountPast()` keeps its cases and gains `machineAccountUsage()` below it
  - `agent-messages`: up to date; its header cases gain the automation as sender
  - `agent-messenger`, `agent-store` and `board-messages`: up to date; every sender in them is an agent, which stays as it is
  - `worktree-remove`: up to date; not touched, the cleanup uses it as it is
  - `activity`, `activity-groups` and `push`: up to date; the old source `scheduled` is still read
  - `push-presence`: names `reportScheduledRun`, which goes; updated in this change
  - `settings-sections`: its second block names «Automatizaciones»; updated in this change
  - `launch-choices`: up to date
  - `ext`: one case launches an automation and a scheduled message that do not start; updated in this change
- [x] 2.2 Read the browser tests that draw the right column, the head of the side list, the launch forms, the palette and Ajustes, `launch-runs.spec.ts`, `side-list-sections.spec.ts` and the fake hub of `panel.ts` among them, with the same note
  - `launch-runs.spec.ts`: opens Ajustes › Automatizaciones and «Programados»; its three cases move to the tab, in this change
  - `side-list-sections.spec.ts`: names the button «Programar mensaje»; updated in this change
  - `panel.ts`: sends the message `scheduled`; sends `automations` in this change
  - The other specs name neither; no spec covers the tabs of the right column nor the palette's automations, which get theirs
- [x] 2.3 List the cases the deltas contradict and the cases of `scheduled` and `scheduled-rules` that move to `automations`, and update them in the group that makes them pass; see each one fail first
  - Group 4: the cases of `scheduled.test.ts` (late, once, interrupted, moved while another launches, 7 days, edit and removal locks, 50, unknown ids) and of `scheduled-rules.test.ts` (name, place, prompt, past time, base, agent) in `automations.test.ts`; `ext.test.ts:1003` and `push-presence.test.ts:163`
  - Group 3: the suggested times of `scheduled-rules.test.ts`, in the tests of `shared/schedule.ts`
  - Group 8: `settings-sections.test.ts:18` and `:62`, `side-list-sections.spec.ts:40` and the three cases of `launch-runs.spec.ts`

## 3. The schedules and the types

- [x] 3.1 Delegate this group to `ka-developer`: layers server (`shared/` included), tasks 3.2 to 3.7, `design.md` and the spec deltas
- [x] 3.2 Test-first, in the tests of `shared/schedule.ts`: the schedule `once` in `nextRun()`, its check when saved (a time that has passed, one that is no number) and its text; the kinds of today stay as they are (D1, D2)
- [x] 3.3 Test-first in `rotation.test.ts`: `machineAccountUsage()`, with `machineAccountPast()` built on it and its cases unchanged
- [x] 3.4 Test-first: `limitsDue()`, with enough left, too little left, too early, a window it already ran in, a reset read some seconds later, another account on the same machine, and no reading (D3); its ranges of hours and of what is left
- [x] 3.5 Move `limitSuggestions()` to `shared/schedule.ts` with its tests
- [x] 3.6 Add `AutomationSchedule`, `LaunchAutomation`, `MessageAutomation`, the new fields of `AutomationRun` and `AutomationInfo`, and `AutomationSender` to `shared/types.ts`
- [x] 3.7 Test-first: `shared/automation-list.ts`, the order of the list and the words of a row and of a run
- [x] 3.8 Commit the group with `/ka:commit` once the tests of `schedule`, `rotation` and `automation-list` pass

## 4. The store, the one-off automations and the migration

- [x] 4.1 Delegate this group to `ka-developer`: layers server (`shared/` included), tasks 4.2 to 4.7, `design.md` and the spec deltas
- [x] 4.2 Test-first in `automations.test.ts`: a one-off runs once, late on the first check after a stop and with the time it was due; it is finished after any run made since it was set to run once (`onceSince`), by hand included, so a nightly one with history that changes to run once is still pending; it is not skipped for an earlier run at work; a finished one is neither edited nor run; it leaves 7 days after; only the unfinished ones count for the 50
- [x] 4.3 Test-first: a run is saved before it launches, and one found started when the hub starts ends in the error of a restart and is not tried again, one-off or not
- [x] 4.4 Test-first: pausing and resuming, a one-off resumed after its time, and a removed machine that pauses its automations; refusals with their status (400, 404 and 409)
- [x] 4.5 Test-first: the schedule of the limits in the check of every 20 seconds. It waits with the machine away, the usage unknown or the earlier agent at work, runs once for each account and week (the keys of `ranIn`, the last 10), and leaves nothing in the history while it waits; an agent other than Claude Code is refused with that schedule
- [x] 4.6 Test-first, on files written by the version of today: the migration keeps every automation, turns each message into a one-off with its id, time and result, writes the two copies, and neither loses nor repeats any when it stops between each two writes or runs again (D9)
- [x] 4.7 Make `Automations` do it and remove `scheduled.ts` and its tests, once each case that still applies is in `automations.test.ts`. `index.ts` stops using it, so the server builds; `shared/scheduled.ts`, its tests and its types go in group 8 with the form that uses them
  - «Ejecutar ahora» does not use up the week of an automation of the limits, and removing one while it launches stays allowed: its window opens and leaves nothing in the list
- [x] 4.8 Commit the group with `/ka:commit` once `automations` passes and the server and the web typecheck

## 5. The messages of an automation

- [x] 5.1 Delegate this group to `ka-developer`: layers server (`shared/` included), tasks 5.2 to 5.7, `design.md` and the spec deltas
- [x] 5.2 Test-first in `agent-messages.test.ts`: the header of an automation's message, without the reply command, for an open agent and for one opened again
- [x] 5.3 Test-first in `agent-messenger.test.ts`: `sendFromAutomation()` to an agent that is idle, at work or asking; to a closed one; to one whose space and folder are gone. A reply refused with 409, no notice to anybody, no tie of a team and nothing in «Actividad»
- [x] 5.4 Change the sender of `AgentMessage` to `MessageSender` and settle each place the compiler names as D4 says, `board-messages.ts` with its test among them
- [x] 5.5 Test-first in `automations.test.ts`: a message run goes from `launching` to `sending` to `sent`, or to an error; it goes on after a restart; the next run is skipped while it waits; and `to` follows the agent through `follow()` (D5, D6)
  - A run whose message the hub no longer keeps, or whose number now belongs to another one, ends in an error that says it is not known whether it arrived
- [x] 5.6 Test-first: a run that fails is recorded in «Actividad» and sent as a push, for a launch and for a message, and old entries with the source `scheduled` are still read
- [x] 5.7 Audit the payload: list here every producer and every consumer of `AgentMessage.from`, of `Automation` and of the websocket message `scheduled`, in every layer, with what each one does now
  - `AgentMessage.from`, producers: `agent-messenger.ts` `send()` and `reply()` (the agent that calls, as before) and `sendFromAutomation()` (an `AutomationSender`, accepted as it is added); `seenMessage()` updates an agent and leaves an automation as it is; `agent-store.ts` keeps and loads either; `boardMail()` of `board-messages.ts` copies it to `AgentMail.from`
  - `AgentMessage.from`, consumers in `shared/`: `agent-messages.ts` (the header names the automation and gives no reply command, an expired one leaves no notice) and `board-messages.ts` (an automation has no card, and its messages are one conversation by its id)
  - `AgentMessage.from`, consumers in the server: `agent-messenger.ts` (a reply is refused with 409, `status` answers 404, no decision, rule, team permission, notice, tie nor «Actividad»), `agent-mail.ts` (the conversation of the receiver's card), `automations.ts` (how its run ends). `AgentLaunch.from` of `agent-launcher.ts` and `agent-teams.ts` is still an agent
  - `AgentMessage.from`, consumers in the web: `taskBoard.ts`, `boardMail.ts` (no envelope flies), `AgentAsks.tsx`, `Assist.tsx`, `CardMessages.tsx` and `AgentTalk.tsx` (the name of the automation, no mascot); `Activity.tsx` unchanged. None in `browser-extension` nor `stream-deck-plugin`; `host-kit/twb-agent.sh` only documents the header, which says itself when there is nobody to reply to
  - `Automation`, producers: `automations.ts` (saving, migrating, loading), `POST /api/automations` and `Automations.tsx` (launches only until group 8). Consumers: `automations.ts`, `index.ts` (the wiring, its routes, the removal of a machine), `automation-list.ts`, `Automations.tsx` (leaves messages out until group 8), `Palette.tsx` with `actions.ts` (its confirmation speaks of a launch until group 8) and `launchInit` of `LaunchFields.tsx` (launches only)
  - Websocket `scheduled`: no producer since group 4. Its type stays in `ServerMessage`, read by `ws.ts`, `state.ts` and `Scheduled.tsx`, which go in groups 7 and 8
- [x] 5.8 Commit the group with `/ka:commit` once `agent-messages`, `agent-messenger`, `agent-store`, `board-messages`, `activity`, `push` and `automations` pass

## 6. Closing the earlier runs

- [x] 6.1 Delegate this group to `ka-developer`: layers server (`shared/` included), tasks 6.2 to 6.4, `design.md` and the spec deltas
- [x] 6.2 Test-first in `automation-cleanup.test.ts`: it closes a run already seen, and leaves one at work, asking, finished unseen, with no state, split, shown by a device, or of another tmux server (D7)
- [x] 6.3 Test-first, with worktrees: a clean and pushed one goes with its window; with changes, untracked files, commits origin lacks, a block or a git that does not answer, the window and the worktree stay and the run keeps why; a change made between the two readings stops the deletion
  - Also covered: an automation whose folder is itself a worktree of the owner, which is kept while its earlier windows close
- [x] 6.4 Write `server/src/automation-cleanup.ts` over `WorktreeRemovals`, called only after a launch that ended well and with `closeEarlier` on
  - It runs once the new run is saved and told, without delaying either, one closing at a time for each automation. A run left open is never dropped from the history for its length, so it is looked at again
- [x] 6.5 Commit the group with `/ka:commit` once `automation-cleanup`, `worktree-remove` and `automations` pass

## 7. The routes and the wiring

- [x] 7.1 Delegate this group to `ka-developer`: layers server (`shared/` included), tasks 7.2 to 7.4, `design.md` and the spec deltas
- [x] 7.2 Test-first where the module can be tested without the hub: what `POST /api/automations` takes and refuses. Then change the routes of `index.ts` as D8 says and remove those of `/api/scheduled`
  - The routes moved to `automationRoutes()` of `server/src/automation-routes.ts`, tested against a listening hub
- [x] 7.3 Wire the messenger, the cleanup and the account readings into `Automations`, and send the websocket message `automations` on each change and in the snapshot of `/ws`
  - `Automations.publish()` tells the devices only when the list differs from the last one told, so a change of only the limits reaches them too, at the next check. The type of the old message `scheduled` goes in group 8, with `ws.ts`, which reads it
- [x] 7.4 Boot smoke test, with a data folder, a port and a tmux socket of its own: start the hub on an empty folder and on one with the `automations.json` and `scheduled.json` of today, wait for its ready line, read `GET /api/automations`, start it again and see the same list, and stop it
  - Empty folder: ready line and an empty list in both starts. With the files of today (a nightly one with a run, and a pending, a sent and a failed message): the four of them with their ids, `version: 2`, the two `v1` copies identical to the originals, and the same answer, byte for byte, after a second start
- [x] 7.5 With that hub and `curl`: create, edit, pause, run and delete an automation, and the refusals (400, 404 and 409)
  - Created, edited, paused, resumed, run and deleted; a one-off, one of the limits (`waiting: unknown`, with no account) and a message, which a fake agent received with its header. A second run closed the window of the first
  - 400 with no name, a time that has passed or a wrong `enabled`; 404 with an unknown id in the four routes; 409 to edit, pause or run a finished one; 403 from another origin; 404 in `/api/scheduled`
- [x] 7.6 Commit the group with `/ka:commit` once the test files of groups 3 to 7 pass

## 8. The tab, the list and the form

- [x] 8.1 Delegate this group to `ka-developer`: layers web and server (`shared/` included), tasks 8.2 to 8.9, `design.md` and the spec deltas
  - Reviewed by the session, which added one fix: an edit saved over a pause made meanwhile on another device turned the automation on again.
- [x] 8.2 Test-first in a browser test of its own: the three tabs on a wide screen and in the drawer, the strip with its three buttons, and the tab kept after a reload
- [x] 8.3 Test-first: the list in its order, the empty state, the last run that failed in words, an automation created on another device, and the actions of a row (pause, run now with its confirmation, edit, duplicate, delete), with the keyboard and on a touch screen
- [x] 8.4 Test-first: the history, with a run skipped, one failed, one closed and one left open with its reason, and the button that goes to the window of a run, which closes the drawer on a phone
- [x] 8.5 Test-first: the form. Each «Cuándo», the next run in words, the suggestions of «Una vez», an open agent chosen among those of two machines, a closed one that is kept, the switch to close the earlier runs, no limits for Antigravity, and the errors of the hub shown in it
- [x] 8.6 Write `AutomationsTab.tsx` and `AutomationForm.tsx` with the signal `automations`, over `LaunchFields`, `Sheet` and `Select` (D10)
- [x] 8.7 Remove `Automations.tsx`, `Scheduled.tsx`, `shared/scheduled.ts` with its tests and its types, the clock button of `Tree.tsx`, «Programados» of `Scratchpads.tsx`, the section of Ajustes (`settings-sections` with its test), `prefs.scheduledFolded` and the styles and icons nobody uses any more
- [x] 8.8 Test-first: the palette runs an automation, opens the form of a new one and shows the tab, with the column folded too; the panel does not reload over the open form
- [x] 8.9 Test-first: the card of the board and the conversation of an agent name the automation as the sender of its message, with nothing to reply to, and «Actividad» names it when its message could not be delivered
- [x] 8.10 Commit the group with `/ka:commit` once the browser tests it touched and `settings-sections` pass

## 9. Check in a browser

- [x] 9.1 With an isolated hub (its own data folder, port and tmux socket) and a fake agent, look at the tab, the form and the history with a mouse and on a touch screen, in both themes, at the narrowest width of the column and with it folded
  - Seen in Chromium at 1400 px with a mouse and at 360 px with touch, in both themes, and with the column at 240 px and folded: nothing overflows
- [x] 9.2 With that hub, see a one-off launch at its time, a message reach an open agent and a closed one, and a second run close the first one once it was seen, and leave it while it was not
  - The one-off launched at its time; the message reached the open agent, and opened again the closed one with the message as its first prompt
  - The second run left the first one open while it was not seen (its entry says so), and the third closed it and deleted its worktree, while the second, not seen, stayed
  - Two runs in the same minute shared a worktree, so neither could be closed: each now gets its own (new scenario «Two runs in the same minute»)

## 17. Fix of the review before the pull request

- [x] 17.1 Delegate this group to `ka-developer`: layers `server` (with `shared/`) and `web`, tasks 17.2 to 17.9 (findings R1-01 to R1-09 of `review.json`), `design.md` (D4, D7, D8 and D10) and the spec deltas
- [x] 17.2 R1-01 and the owner's answer on worktrees: closing an earlier run deletes only worktrees created after it started, by the age the machine gives; the `folder` of a run goes away with what reads it. Test-first with real git: the folder of the automation, an older worktree the agent moved into, one the agent made, a run saved before the update and an age that cannot be read
- [x] 17.3 R1-02 and R1-05: the history keeps the last 20 runs and up to 30 older ones still of use, test-first with 25 windows left open, a skip and a failure after them; rewrite the test that took the loss of a skipped run as right
- [x] 17.4 R1-03: an edit that keeps the machine and the folder is saved though the hub no longer knows them; a new one and one that moves are refused, test-first
- [x] 17.5 R1-07: every route of the automations refuses a bearer token with 401, test-first in `automation-routes.test.ts`
- [x] 17.6 R1-09: pausing or deleting withdraws the message that waits, test-first in the messenger and the store: waiting, being typed, its window being opened, handed over at that moment, and a removed machine
- [x] 17.7 R1-08: the form says why the agent it keeps is not open: closed, machine not connected, or no agent in its window. Browser tests of the three
- [x] 17.8 R1-04 and R1-06, in the code: what the specs now say holds (the name of the automation in the card, the drawer on its third tab), with a test where there is none. `waitText` of `shared/automation-list.ts` names a `threshold` that does not exist: correct its comment
- [x] 17.9 «is all reached with the keyboard» of `automations.spec.ts` failed once in WebKit in the full run and passed 4 times alone: find what it does not wait for, or the fault it shows, and fix it
  - A real fault: a sheet listened for Escape only after its first frame, so a key pressed at once was lost, 7 of 80 times in WebKit. It listens from the start now, and 80 of 80 pass
- [x] 17.10 Run `/opsx:verify` on what the fix changed, the full test commands and the typechecks of `server` and `web` and `ka pr-check --before-review`, and commit with `/ka:commit` once they pass
  - The full `server` run passes but for «every finished turn of a session's window counts as seen» of `task-seen.test.ts`, which this change does not touch and which fails as much on `master`: 9 of 10 runs there, 10 of 10 here, in turns. The branch `chore/fix-flaky-tests` holds its fix. Other timing tests failed once each under load and passed in the next run
  - The reading against the deltas found one more gap, fixed here: a message whose typing does not go through after a pause is withdrawn, not delivered later

## 18. Fix of round 2

- [x] 18.1 Delegate this group to `ka-developer`: layer `server`, tasks 18.2 and 18.3 (findings R2-01 and R2-02 of `review.json`), `design.md` (D1 and D7) and the spec delta of `automations`
- [x] 18.2 R2-01: a skipped run keeps the machine and the tmux server of the window it names, and closing the earlier runs never takes it for theirs, test-first. The browser test of the history covers tmux restarted and an automation that moved
  - An entry of an earlier version, which names no tmux server, has no button either
- [x] 18.3 R2-02: the agent of a message is built again from its checked fields, at the save and when the file is read, and a check that fails is logged and does not stop the hub, test-first
  - A stored message that cannot be read is left out, with a line in the log
- [x] 18.4 Run `/opsx:verify` on what the fix changed, the full test commands and the typechecks of `server` and `web` and `ka pr-check --before-review`, and commit with `/ka:commit` once they pass
  - `web`: 1427 passed and 34 skipped in the three browsers. `server`: 4094 of 4097, and both typechecks pass. The three are in files this change does not touch: `task-seen`, which fails on `master` too, and one timing test each of `actions` and `host-refresh`, which pass alone 6 of 6 times

## 10. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 10.1 `pnpm --filter server test` and `pnpm --filter server typecheck`
  - first run: typecheck clean, 4068 of 4074 tests pass, on a machine with a load of 50. The 6 that fail are in `gemini-accounts` (twice), `actions`, `paste`, `task-seen` and `worktree-remove`. `paste` passes alone. The other files also fail now and then on `master` with that load: in 15 runs in turns, `worktree-remove` failed once on `master` and never on the branch, and `actions` once and twice. Open until the whole suite passes, after the fix of the review.
  - After the fix of the review: 4089 of 4090, and the typecheck passes. The one left is «every finished turn of a session's window counts as seen» of `task-seen.test.ts`, which this change does not touch and which fails as much on `master`: 9 of 10 runs there, 10 of 10 here, in turns. The branch `chore/fix-flaky-tests` holds its fix. Other timing tests failed once each under load and passed in the next run
- [x] 10.2 `pnpm --filter web test` and `pnpm --filter web typecheck`
  - After the fix of the review: 1421 passed and 34 skipped, in Chromium, Firefox and WebKit, and the typecheck passes
- [x] 10.3 `ka pr-check --before-review`, and commit the fixes with `/ka:commit` once the commands pass
  - passed; the only warning is the catalogue, which group 13 writes

## 11. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 11.1 Run `/ka:update-docs`: the stores and the launches of the server standards, the right column and the launch forms of the web standards, the copies of D9 in «Trying a branch before the merge» of the release standards, the README, and the Purpose of the main specs that name the scheduled messages (`launch-agent`, `launch-place`, `project-tree`)
- [x] 11.2 Record the changelog entry with `/ka:changelog`, saying where the two old places went
- [x] 11.3 Commit the group with `/ka:commit`

## 12. Review loop
<!-- ka-step: 6 -->

- [x] 12.1 Run `/opsx:verify` and fix what it reports through the artifacts. Run the test commands of group 10 again when a file changed, and commit with `/ka:commit` once they pass
  - the 14 deltas and D1 to D10 read against the code: every requirement has its code, and nothing is left of the scheduled messages but their migration and the old entries of «Actividad». Read against the test names, not run again scenario by scenario. No file changed
- [x] 12.2 Run `/ka:adversarial-review unify-automations`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, and handle its findings as the rule says
  - round 1 on 14b1d477: 6 REQUIRED, 2 suggestions, both to fix here, and a question whose answer makes it a blocker. An earlier review of 6c4c9fa1, not recorded because the branch had moved on, asked what becomes of a worktree of the owner that the agent moved into: the owner keeps every worktree that was there before the run. All of it is in group 17
  - All of it fixed in group 17; the first round on the pull request verifies it
- [x] 12.3 Open the pull request with `/ka:commit --pr`
  - PR #290
- [ ] 12.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and offer the suggestions routed to `follow-up`
  - round 2 on 256e4854, the first on the pull request: the nine findings before it are solved, and 2 REQUIRED, fixed in group 18

## 13. Update the feature catalogue
<!-- ka-step: 7 -->

- [ ] 13.1 Run `/ka:update-features unify-automations`
- [ ] 13.2 `ka features-check --strict` exits 0
- [ ] 13.3 Run `ka pr-check --before-review` if a spec delta changed, then the test commands of group 10, and commit with `/ka:commit` once they pass

## 14. Green E2E pipeline run
<!-- ka-step: 8 -->

- [ ] 14.1 The project has no E2E suite: this step does not apply. Record it here

## 15. Human review
<!-- ka-step: 9 -->

- [ ] 15.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies). The change alters a stored format: copy `data/` first
- [ ] 15.2 Ask the owner who reviews the pull request, and record the answer here
- [ ] 15.3 Handle the reviewer's findings until the approval

## 16. Features check before the archive
<!-- ka-step: 10 -->

- [ ] 16.1 `ka features-check --strict` exits 0
