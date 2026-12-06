# Tasks

## 1. Create the branch

<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/135-modo-tareas-tablero-inbox-doing-done` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it

## 2. Review the existing tests

<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of the modules this change touches and write one line per module, «tests up to date» or «tests updated/added in this change»: `server/src/ext.test.ts` (`launchTask`, `withRename`), `server/src/trello.test.ts`, `server/src/github.test.ts`, `server/src/settings.test.ts`, `server/src/host.test.ts` (the poll's fields), `server/src/rotation.test.ts`, `server/src/notifications.test.ts`, `server/src/scheduled.test.ts` (the pattern the board copies), `browser-extension/src/logic.test.ts` and `scripts/test-window-title.sh`. Update before the groups below the ones that describe `/api/ext/launch`, `/api/trello/launch`, `launchFromRequest`, the open-space choice of the extension or the Trello drawer
  - `server/src/ext.test.ts`: tests updated in this change (the test of `launchItem`, the request parsing of the removed launch routes, goes with it in group 6; the done instruction is added in 6.1; the launch tests with a card or an issue keep `launchTask`'s `item`).
  - `server/src/trello.test.ts`: tests updated in this change (boards by activity, cards' details, the Done list; group 5).
  - `server/src/github.test.ts`: tests updated in this change (`PATCH`, repositories, issues, closing; group 5).
  - `server/src/settings.test.ts`: tests updated in this change (`tasks`; 3.4).
  - `server/src/host.test.ts`: tests updated in this change (`serverPid`; 4.1).
  - `server/src/rotation.test.ts`: tests updated in this change (`accountPast`; 3.3).
  - `server/src/notifications.test.ts`: tests up to date (pushes do not change; the `task-done` notice never reaches `Notifications`, it is tested on the board in 6.2).
  - `server/src/scheduled.test.ts` and `server/src/automations.test.ts`: tests up to date (they launch with `ExtLaunchRequest`, which keeps its shape without `card` and `issue`).
  - `browser-extension/src/logic.test.ts`: tests updated in this change (no space in the memory, the toast of a task; group 9).
  - `scripts/test-window-title.sh`: tests updated in this change (`task-done`; 7.1).

## 3. The task model and the pure rules in `shared/` (D3, D4, D5, D6)

- [x] 3.1 Add `BoardTask`, `TaskOrigin`, `TaskRequest` and the `{ t: 'tasks' }` `ServerMessage` to `shared/types.ts`, and `HubSettings.tasks` (`maxRunning`, `maxPerMachine`, `paused`). Verify with `pnpm --filter server typecheck`
- [x] 3.2 Write failing tests, then implement `shared/board.ts`:
  - the task's key (`trello:<card>`, `github:<repo>#<n>`) and the duplicate check, which names the column;
  - `nextTask`: arrival order, the global and per-machine limits counting Doing and `launching`, the pause, the skip of a task with `error`, the passing blocks (not connected, account past a threshold, machine at its limit) that set `waiting` and keep each machine's order, and the errors of a missing machine or folder;
  - the allowed moves (Inbox → Doing by a launch, Doing → Done, Done → Doing) and the refused ones;
  - the 7-day cleanup of Done, which restarts when a task returns to Done.

  Each scenario of `task-queue` and `task-board` about order, limits and blocks has its test
- [x] 3.3 Write a failing test in `server/src/rotation.test.ts` (or the shared rotation tests), then export `accountPast` from `shared/rotation.ts` and use it in `decideRotation`, so both read the same thresholds
- [x] 3.4 Write failing tests in `server/src/settings.test.ts`: `tasks` takes its defaults when missing, a limit of 0, 21 or 2.5 is refused and the previous value kept, and `paused` is a boolean. Then implement it in `DEFAULTS`, the sanitising and `update()`
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass. This first commit carries the change's OpenSpec artifacts

## 4. The machine's tmux server and the closed window (D8)

- [x] 4.1 Write a failing test in `server/src/host-offline.test.ts` (the real, isolated tmux the monitor is tested against): the snapshot carries the `serverPid` of the tmux server that answered, and a machine without a tmux server has none. Then add `pid` to `FIELDS` and `serverPid` to the snapshot
- [x] 4.2 Write failing tests in `shared/board.ts`'s tests for `windowChanges(tasks, host, machine)` (in `server/src/board-rules.test.ts`): a missing window on the same server moves the task to Done; another `serverPid` or no server sets `windowLost`; a machine not answering changes nothing; a window seen again clears `windowLost`. Then implement it
- [x] 4.3 Commit the group with `/ka:commit` once the server tests and typecheck pass

## 5. The origins: listing, Done list and closing an issue (D10, D11)

- [x] 5.1 Write failing tests in `server/src/trello.test.ts` with a fake `fetch`: `boards()` returns `dateLastActivity` and sorts the most recent first; `lists()` returns each card's `desc`, `dateLastActivity` and members' names; `findDoneList` finds «✅ Done», «Done» and a list with "done" in its name, and nothing on a board without one; `afterDone` moves the card to the end of the Done list, does nothing when it is already there, and turns a board without a Done list or a refused move into a warning. Then implement them
- [x] 5.2 Write failing tests in `server/src/github.test.ts`: `call` sends `PATCH` with its body; `repos()` calls `/user/repos?sort=updated&per_page=100`; `issues(repo)` drops the entries with `pull_request` and refuses a malformed repository without calling GitHub; `afterDone` closes an open issue with `state_reason: completed`, does nothing on a closed one, and turns a refusal into a warning. Then implement them
- [x] 5.3 Commit the group with `/ka:commit` once the server tests and typecheck pass

## 6. The board on the hub (D1, D2, D5, D7, D9, D10, D12)

- [x] 6.1 Write failing tests for the done instruction in `server/src/ext.test.ts`: `withInstructions(prompt, item, kitVersion)` gives the rename instruction, then «Cuando hayas terminado la tarea por completo…» with the kit command, then the prompt; leaves the done instruction out for a kit older than the release's version or with no version; and leaves the instruction alone when the prompt is empty. Then implement it in `server/src/tasks.ts` and use it in `launchTask`
- [x] 6.2 Write failing tests for `TaskBoard` (`server/src/board.test.ts`) with a temporary `dataDir`, a fake launcher and fake Trello and GitHub services (true boundaries): the store is written atomically with mode 0600 and read back; a corrupt file is moved aside; a `launching` task found at start gets the restart error and is not launched; adding with `queue` puts the task last and with `now` launches it whatever the limits; a duplicate is refused with its column; a failed launch goes back to the Inbox with its error and is not retried; «Reintentar» launches it; editing puts it back in the queue; removing changes nothing in the origin; reaching Done calls `afterDone` once and stores its warnings; Done → Doing calls nothing; `doneByPane` moves only a Doing task of that machine and pane; a task on a number that is a pull request is refused with 400, queued or run now, before it reaches the board (added by 13.1: the issue is read before the task is added). Then implement `server/src/board.ts`
- [x] 6.3 Wire the board in `server/src/index.ts`:
  - create it after the hosts, the settings and the Trello and GitHub services;
  - wake its `check()` on its own changes, the settings' changes, each machine's status and usage changes, and every 20 s;
  - call `windowChanges` on each machine update;
  - broadcast `{ t: 'tasks' }` on change and send it on connect.
- [x] 6.4 Add the routes as thin handlers over the board, with the request checks in module functions tested in `board.test.ts`: `GET/POST /api/tasks`, `PATCH /api/tasks/:id`, `POST /api/tasks/:id/run`, `POST /api/tasks/:id/move`, `DELETE /api/tasks/:id`, `POST /api/ext/tasks` (extension token), `GET /api/github/repos`, `GET /api/github/repos/:owner/:repo/issues`. `/api/notify` with `state: 'task-done'` calls `doneByPane` and sends no notification. Remove `launchFromRequest`, `launchItem`, `POST /api/ext/launch` and `POST /api/trello/launch`. The `card` and `issue` of `ExtLaunchRequest` and the `trello` and `github` of `ExtLaunchResult` go in 9.2, with the extension that still reads them, so the web and extension typechecks pass at every commit
- [x] 6.5 Check the routes with `curl` against an isolated hub (its own port, `dataDir` and `TMUX_TMPDIR`, a fake tmux in `hosts.json`, `TMUX` unset), restoring the data after each call: no token gives 401; a duplicate 409 with the column; a missing task 404; a move Inbox → Done 400; a limit of 0 sent in the websocket's `settings` message is ignored and the other fields kept; `POST /api/ext/launch` 404 with the extension's token and 401 without; `task-done` for a pane with no task 200 and no change. Done: also no GitHub account 409 with `setup`, a folder the machine lacks 400, «Ejecutar ya» on an offline machine back in the Inbox with its error, a queued task waiting «box no está conectada», `tasks.json` mode 600, no tmux call that opens a window. The first run found `POST /api/ext/launch` answering 403 «origen no permitido»: the hook now gives an unmatched `/api/ext/` path the extension's token check, then its 404
- [x] 6.6 Boot smoke test: start the hub in development, wait for its ready log line, and stop it
- [x] 6.7 Document the task routes, `/api/ext/tasks`, the explorer routes, the `task-done` notice and the removed routes in the API table of `README.md`
- [x] 6.8 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 7. The kit's `task-done` command (D9)

- [x] 7.1 Add a failing case to `scripts/test-window-title.sh`: `tmux-window-title.sh task-done` in a pane posts `{ state: "task-done", pane }` with the machine's token to a fake hub, and without `notify.env` says so on stderr and posts nothing. Then implement it in `host-kit/tmux-window-title.sh` and its usage line. Run it only with the test's isolated tmux (`-L`, `-f /dev/null`, its own `TMUX_TMPDIR`, `TMUX` unset), never the real server
- [x] 7.2 Commit the group with `/ka:commit` once `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh` passes

## 8. The «Tareas» board in the panel (D13)

- [x] 8.1 Add the `tasks` route to `web/src/router.ts` and «Tareas» as the second entry of «Más vistas» in `Header.tsx`. Keep the tasks of `{ t: 'tasks' }` in `state.ts`
- [x] 8.2 Build `web/src/components/Tasks.tsx`: three columns on a computer and tabs with their counts on a phone; each task with its title, origin, machine, its window's state from the snapshot or «no se encuentra la ventana», its `waiting`, `error` and warnings; the actions of each column («Ejecutar ya», editing, removing, «Reintentar», «Hecha», «Volver a Doing»); tapping a Doing task opens its window; the limits and the pause switch; a button back to the list
- [x] 8.3 Build `TaskExplorer.tsx` (the boards and repositories with their missing-account notices, their items with labels, assignees, the start of the description, the last update and «ya en Inbox / Doing», the search by title or `#number`, the last origin remembered per device) and `TaskForm.tsx` (machine, folder, prompt, worktree with `BaseBranch.tsx`, «Saltarse los permisos», «A la cola» and «Ejecutar ya», remembered per board or repository in `prefs.ts`)
- [x] 8.4 Remove `web/src/components/Trello.tsx`, its header button, its state, its preferences and its styles, and check with `grep` that nothing names `TrelloDrawer`, `TrelloSheet` or `LaunchCard`
- [x] 8.5 Check in the panel against the isolated hub of 6.5, on a computer and at a phone's width: add a task to the queue and run another now; see the queue launch within the limits and stop when paused; close a task's window and see it move to Done; move it back; check the explorer with a fake Trello and a fake GitHub. Done against an isolated hub with a fake Trello and a fake GitHub: the explorer listed the board and both repositories, an issue's open items without its pull requests, the search by `#7`, and «Ya en Doing» on an issue already launched; an issue queued launched at once with a slot free, a card run now moved to the Doing list and got its comment, the issue got its assignee and comment; with the queue paused a queued issue waited with «La cola está en pausa», its edit was saved and its removal took it off; on resuming, with 2 per machine, one card launched and the other waited for the machine's limit until «Hecha» on another task freed it; «Hecha» closed the issue as completed and left its window open, «Volver a Doing» touched no origin; closing a card's window moved it to Done and the card to the Done list; a tap on a Doing task opened its window; at 390 px the columns are tabs with their counts
- [x] 8.6 Commit the group with `/ka:commit` once `pnpm --filter web typecheck` passes
- [x] 8.7 Build `TaskForm.tsx` on `web/src/components/LaunchFields.tsx`, as the web standards ask of every form of a task the hub launches later: `LaunchInit` gains `named: false` (no name field) and `keepTarget: false` (a remembered folder the machine lacks is dropped), and `LaunchOptionFields` a `worktreeName` slot for the item's worktree name; `prefs.taskLaunch` keeps the folder as a target. Found by step 5's reading of the web standards. Checked against the isolated hub: the form shows machine, folder, prompt, worktree with its name, and permissions, no name; a task queued and edited; the folder remembered for the repository; the automation form still has its name. `LaunchInit` also gains `connectedOnly` (found by 13.1): a new task's form offers only the connected machines, as the explorer's spec asks, while an Inbox task's edit keeps its machine

## 9. The extension adds tasks (D2, D14)

- [x] 9.1 Write failing tests in `browser-extension/src/logic.test.ts`: the memory per place keeps machine, folder and base and no space; the toast's text for a queued task (its place) and for a launched one (machine, window, warnings); a 404 from the hub reads as a hub older than the board; a 409 shows the hub's message. Then implement them. Done: the memory is `placeMemory`/`rememberPlace` (a memory of before, with a space, keeps its folder), the toasts are `addedNotices` in `shared/board.ts`, used by the panel's form too, and the hub's failures `hubFailure`. To say that the issue was assigned or the card moved, `TaskAddResult` gains `followed`, set by the board's launch and tested in `server/src/board.test.ts`, seen failing first
- [x] 9.2 Change `content.ts` and `background.ts`: the dialog offers only folders, shows «A la cola» and «Ejecutar ya», Ctrl+Enter runs «Ejecutar ya», and the service worker posts to `/api/ext/tasks`. Then remove the `card` and `issue` of `ExtLaunchRequest` and the `trello` and `github` of `ExtLaunchResult` from `shared/types.ts`, their last readers gone (`Trello.tsx` in 8.4)
- [x] 9.3 Check in a headless Chrome against the isolated hub (build with `TWB_EXTRA_HOSTS`, as in the layer's testing standards): «A la cola» on a Trello card adds it to the Inbox; «Ejecutar ya» on a public repository's issue launches it; a second add on the same issue is refused; Ctrl+Enter launches. Done against the isolated hub of 8.5 with its fake Trello and GitHub (a public board's card rewritten to a fake card's id; the issue pages of the fake repository, whose button floats): the dialog shows no space, only the machine's folders, and its two buttons off until a folder is picked; «A la cola» closed it with «En la cola de box: puesto 1 del Inbox»; «Ejecutar ya» on issue 42 said «Lanzada en box › shop · ventana «…» · issue asignado», the fake GitHub got the assignee and the comment; a second «A la cola» on it left the dialog open with «El issue ya tiene una tarea en Doing»; the folder was remembered for the repository; Ctrl+Enter in the prompt of issue 7 launched it with its prompt on one line
- [x] 9.4 Update `browser-extension/README.md`: the two actions and the board
- [x] 9.5 Commit the group with `/ka:commit` once `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck` pass

## 10. Payload audit

- [x] 10.1 List every producer and consumer of `TaskRequest`, `BoardTask`, the `{ t: 'tasks' }` `ServerMessage`, `NotifyRequest` (`task-done`), `HubSettings.tasks`, the snapshot's `serverPid`, and `ExtLaunchRequest` and `ExtLaunchResult` without their work-item fields, with `findReferences` (or `grep` when the LSP does not start), and confirm each one is updated: `board.ts`, `index.ts`, `tasks.ts`, `host.ts`, `settings.ts`, `Tasks.tsx`, `TaskExplorer.tsx`, `TaskForm.tsx`, `state.ts`, `background.ts`, `content.ts`, `tmux-window-title.sh`. Write the list in this task. Done with `grep`, every one updated, the typechecks of the three layers passing:
  - `TaskRequest` and `TaskAddResult` (with `followed`): produced by `TaskForm.tsx` and `content.ts`/`background.ts`, read by `board.ts` (`parseTaskRequest`, `add`); the answer read by `addedNotices` in `shared/board.ts`, used by `TaskForm.tsx` and `content.ts`.
  - `BoardTask`: produced by `board.ts`, sent by `index.ts` (`/api/tasks`, `{ t: 'tasks' }`), read by `state.ts`, `ws.ts`, `Tasks.tsx`, `TaskExplorer.tsx` (`openTaskOf`), `TaskForm.tsx` (editing) and `shared/board.ts`.
  - `{ t: 'tasks' }`: sent by `index.ts` on connect and on each change of the board, read by `ws.ts`.
  - `NotifyRequest` with `task-done`: sent by `tmux-window-title.sh task-done`, read by `handleNotify` in `index.ts` (`board.doneByPane`); `notifications.ts` takes only the other states.
  - `HubSettings.tasks`: sanitized by `settings.ts` (`sanitizeTaskSettings`), read by the board through `index.ts`, shown and sent by `Tasks.tsx` through the websocket's `settings` message.
  - The snapshot's `serverPid`: read by `host.ts` from tmux, read by `index.ts` for the board (`serverPid`, `machineChanged`) and by `windowChanges` in `shared/board.ts`.
  - `ExtLaunchRequest` without `card` and `issue`, `ExtLaunchResult` without `trello` and `github`: produced and read by `tasks.ts` (`launchTask`), `board.ts`, `automations.ts`, `scheduled.ts`, `index.ts` (`launchOnHost`, the `launchTask` action), `trello.ts` and `github.ts` (`afterLaunch`), `shared/launch.ts` and `shared/github.ts` (comments) and `Dialogs.tsx` (the «Nuevo worktree» action); none read the removed fields

## 11. Run tests, typecheck and lint

<!-- ka-step: 4 -->

- [x] 11.1 Run every command of the touched layers: `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter web typecheck`, `pnpm --filter browser-extension test`, `pnpm --filter browser-extension typecheck`, and `scripts/test-kit-update.sh && scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh`. Verify that all pass. Done: server 812 tests pass, extension 22 pass, the three typechecks clean (web again after 8.7), the four kit scripts «Todo bien»
- [x] 11.2 Run the project checks that `ka scope` lists: `ka features-check`, `ka docs-check` and `pnpm boundaries`. Verify that each passes, or report it as not applicable. Done: all three apply; `ka features-check` passes with the change's requirements pending for step 7; `ka docs-check` first found the browser-extension standards naming the removed `Trello.tsx`, and passes after 12.1; `pnpm boundaries` finds no violation

## 12. Update the documentation and the changelog

<!-- ka-step: 5 -->

- [x] 12.1 Run `/ka:update-docs`: the server standards (the board module, its store and routes, the removed launch routes, `serverPid`, the `task-done` notice), the web standards (the «Tareas» route, the Trello drawer gone), the browser-extension standards (tasks instead of launches) and the host-kit standards (the `task-done` command)
- [x] 12.2 Add a changelog entry with `/ka:changelog` (the board, the queue, the removed routes, the kit command, the extension's two actions)
- [x] 12.3 Commit with `/ka:commit` if the documentation or the changelog changed

## 13. Review loop

<!-- ka-step: 6 -->

- [x] 13.1 Run `/opsx:verify` and fix what it reports through the artifacts. Done: two divergences from the specs, both fixed in the code the specs already described: the board's form let a machine that is not connected be chosen (`connectedOnly`, 8.7), and a task on a number that is a pull request reached the board instead of being refused with 400 (6.2)
- [x] 13.2 Run `/ka:adversarial-review tasks-board`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, ask its questions, and fix its blockers through the artifacts. Done: recorded at a04233b; no questions; four REQUIRED findings (R1-01 to R1-04), each fixed through a scenario added to the spec deltas and the design, in 13.2.1 to 13.2.4; one suggestion (R1-05) waits for the evaluator, and the design's three drifts (the nitpick) were corrected
  - [x] 13.2.1 R1-01: write a failing test in `server/src/board.test.ts` (a task in Done whose window closed, moved back to Doing, stays in Doing with `windowLost` after the next poll of its machine, and `afterDone` ran once), then make `move(…, 'doing')` drop `windowSeen` and set `windowLost` unless the window is in the machine's current snapshot on the same server. Replace the board's `serverPid(host)` dependency with `snapshot(host)` and build the machine's windows in one helper shared with `machineChanged`
  - [x] 13.2.2 R1-02: write a failing test in `server/src/board.test.ts` (a task lost to a tmux restart and a new one with the same pane on the new server: `doneByPane` moves the new one only), then make `doneByPane` take only a Doing task that is not `windowLost` and whose window's `serverPid` is the machine's current one
  - [x] 13.2.3 R1-03: write a failing test in `server/src/github.test.ts` (asked as «ACME/shop», `issue()` returns `repo: 'acme/shop'` from the `html_url` GitHub sends), then make `GitHubService.issue` name the repository from `html_url`
  - [x] 13.2.4 R1-04: write failing tests in `browser-extension/src/logic.test.ts` for `olderHub(status, tokenWorks)`: 404 is an older hub; 401 or 403 is one only when the token still reads `/api/ext/targets`; any other status is not. Then use it in `background.ts`'s `add`, probing `/api/ext/targets` after a 401 or 403 of `/api/ext/tasks`
  - [x] 13.2.5 Run `/opsx:verify`, then commit with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck`, `pnpm --filter browser-extension test` and `pnpm --filter browser-extension typecheck` pass
- [x] 13.3 Open the pull request with `/ka:commit --pr`. Done: PR #139
- [x] 13.4 Run `/ka:review-pr` in rounds until `ka review-rounds gate` passes, and send the pending suggestions to `ka-evaluator`. Done: three rounds on PR #139; round 1 found R2-01 (the back button) and the strict validation, round 2 the question R3-01, escalated by the owner and fixed; `ka review-rounds gate` passed on 88e0b62. `ka-evaluator` scored R1-05 5 (listed in the final comment of the PR) and R2-02 3 (dropped); nothing reached 8
  - [x] 13.4.1 Round 1 (R2-01 and `ka pr-check`): add «The phone's back button closes what is open over the board» to the task-board delta and the back button to D13; split the ADDED requirements longer than 500 characters, which `openspec validate --strict` refuses, without changing what they ask. Done: `openspec validate tasks-board --strict` passes
  - [x] 13.4.2 R2-01: move the explorer's place and item and the edited Inbox task to the `taskLayer` signal of `web/src/state.ts`, count its steps in `layers()` and close the top one in `closeTop()` of `web/src/backButton.ts`, and clear it when `Tasks.tsx` unmounts. Check at a phone's width against the isolated hub: back from the explorer's form shows the items, then the boards and repositories, and the board stays open; back from an Inbox task's form closes it. Done: at 390×844 against the isolated hub, back from issue 7's form showed the issues of «acme/shop», then the boards and repositories, then closed the explorer with the board still open; back from an Inbox task's form closed it, and the next back left the board for the list
  - [x] 13.4.3 The round's nitpicks: `TaskExplorer.tsx` imports `fold` from `web/src/text.ts`; `hubFailure`'s JSDoc goes back above it in `browser-extension/src/logic.ts`; and, with a failing case in `scripts/test-window-title.sh` first, `tmux-window-title.sh task-done` outside tmux says so on stderr and exits 1
  - [x] 13.4.4 Run `/opsx:verify`, then commit with `/ka:commit` once `pnpm --filter web typecheck`, `pnpm --filter browser-extension test` and its typecheck, and the four kit scripts pass
  - [x] 13.4.5 R3-01 (round 2, escalated by the owner): `prefs.taskPlace` keeps the last board or repository opened whole, in place of `taskOrigin`; «Añadir» sets `taskLayer` to the explorer on it from the tap, and `Places` no longer opens it by itself once its lists arrive. Check at a phone's width against the isolated hub: «Añadir» shows the last repository's issues at once, back shows the boards and repositories, and a second back closes the explorer. Done: at 390×844 against the isolated hub, with «acme/shop» opened once, «Añadir» showed its issues at once, back showed the boards and repositories, and a second back closed the explorer with the board open
  - [x] 13.4.6 Run `/opsx:verify`, then commit with `/ka:commit` once `pnpm --filter web typecheck` passes

## 14. Update the feature catalogue

<!-- ka-step: 7 -->

- [x] 14.1 Run `/ka:update-features tasks-board` for `task-board`, `task-queue`, `work-item-explorer`, `trello-card-launch`, `github-issue-launch`, `browser-extension`, `trello-launch-dialog`, `worktree-base` and `top-bar-views`. Done: three new areas (Tablero de tareas, Cola de tareas, Explorador de tareas), the Trello, GitHub, extension, extension dialog, bar views and worktree base sections rewritten, the section of the card's window renamed to the board requirement, and the index updated
- [x] 14.2 Run `ka features-check --strict` and verify that it exits 0. Done: exit 0, 242 sections verified
- [x] 14.3 Commit the catalogue with `/ka:commit`

## 15. Green E2E pipeline run

<!-- ka-step: 8 -->

- [x] 15.1 The project has no E2E suite, so this step does not apply. Recorded: not applicable

## 16. Human review

<!-- ka-step: 9 -->

- [x] 16.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here. Wait for the approval or for the owner taking it as good. Answer: the owner takes it as good, without a manual review

## 17. features-check before the archive

<!-- ka-step: 10 -->

- [x] 17.1 Run `ka features-check --strict` as the last task before the archive, and verify that it exits 0. Done: exit 0, 242 sections verified

## Workflow follow-up

- Archive the change with `/opsx:archive`, run `ka pr-check --archived`, and commit the archive moves into the pull request.
- Merge with `gh pr merge --squash --match-head-commit <head>`, and follow the `deploy` run.
- Offer to comment on and close Issue #135, and to remove the worktree.
- Remind the owner to update each machine's kit and the extension together with the hub.
