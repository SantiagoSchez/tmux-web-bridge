# Design

## Context

See proposal.md for why. This section holds only what the code does today and the constraints it sets on the approach.

- **Launching.** `launchTask(host, machine, req, { item })` (`server/src/tasks.ts`) opens a window in a space or in an added folder's space, prepares the worktree, types `withRename(prompt, item)` and returns the session, window and pane ids. `openSpace` reuses the open space of a folder and opens one otherwise. `launchFromRequest` (`server/src/index.ts`) serves `POST /api/ext/launch` and `POST /api/trello/launch`. It reads the card or the issue while the worktree is prepared, calls `launchTask`, then `trello.afterLaunch` or `github.afterLaunch` (move or assign, and comment) and returns the warnings. `launchOnHost` refuses only an unknown or disconnected machine: nothing limits how many tasks run.
- **Hub schedulers.** `ScheduledMessages` (`server/src/scheduled.ts`) is the model to follow. It keeps a JSON file in `dataDir`, written atomically (temporary file, rename, mode 0600). It checks on a 20 s `setInterval`, saves `'launching'` before it acts and turns a `'launching'` found at start into an error. It emits `'change'`, which `index.ts` broadcasts and sends on every new websocket.
- **Machine state.** `HostMonitor` polls `list-panes` every second with the `FIELDS` of `server/src/host.ts` and keeps a `snapshot` of sessions, windows and panes. A machine whose tmux has no server answers with status ok and no sessions. A machine that stops answering keeps its sessions for 60 s, then empties them. Nothing records which tmux server answered, and nothing emits an event when a window closes.
- **Kit notices.** `POST /api/notify` checks the machine's `notifyToken` and takes `NotifyRequest { host, pane, state, viewed, title, message }`, with `state` one of `question | attention | done`. The kit sends it from `hub_notify` in `host-kit/tmux-window-title.sh`, with `notify.env` (`HUB_URL`, `HOST_ID`, `NOTIFY_TOKEN`). The kit's `tmux.conf` publishes `@twb_kit_dir` and `@twb_kit_version`, and the hub reads the version on every poll.
- **Account usage.** `shared/rotation.ts` decides when a machine's account has passed `accountRotation.fiveHour` % or `sevenDay` % (`passed`, private), from `rotationAccounts(list, readings, now)`. The account of each machine is `accounts().hosts[hostId]`.
- **Origins.** `TrelloService` (`server/src/trello.ts`) lists the open boards by name and a board's open lists with their open cards (name, number, link, labels). It reads a card and moves it to the Doing list that `findDoingList` finds. `GitHubService` (`server/src/github.ts`) reads an issue, assigns it and comments. Its `call` supports GET and POST only, and nothing lists repositories or issues.
- **Panel.** The routes are `home | grid | window` (`web/src/router.ts`), and «Más vistas» is `viewsMenu()` in `web/src/components/Header.tsx`. The Trello drawer is `web/src/components/Trello.tsx` (`TrelloSheet`, `TrelloDrawer`, `LaunchCard`), opened by a header button. It is referenced from `App.tsx`, `state.ts`, `prefs.ts`, `BaseBranch.tsx` and `styles.css`.
- **Extension.** `content.ts` builds the dialog (`openDialog`, `buildForm`, `run()`), and `background.ts` posts the launch to `/api/ext/launch`.

## Goals / Non-Goals

**Goals:**

- One server module owns the tasks: store, queue, transitions to Done and the origin updates. The routes, the websocket and the kit notice only call it.
- Every launch of a work item goes through that module, so the duplicate rule, the limits and the origin updates have one implementation.
- The queue never launches a task twice, across hub restarts included, and never marks a task done on a guess: a machine that does not answer or a new tmux server leaves the task in Doing.

**Non-Goals:**

- Following the tasks launched outside the board (automations, scheduled messages, «Nuevo espacio»). They do not count against the limits.
- A general job runner: the queue launches only board tasks.
- Paging through more than the first 100 repositories or issues GitHub returns (see Risks).

## The flow across layers

**Adding a task from the extension.**

1. `content.ts` posts the dialog's form through `background.ts` to `POST /api/ext/tasks` (extension token) with `run: 'now' | 'queue'`.
2. The hub validates the form like a launch does, refuses a duplicate (409, with the column), and stores the task in the Inbox.
3. With `run: 'queue'`, it answers the task and its place in the Inbox and wakes the queue. With `run: 'now'`, it launches the task at once (steps 2 to 5 of the next flow) and answers the result with its warnings.
4. The board's `'change'` is broadcast as `{ t: 'tasks', … }` to every panel.

**Launching an Inbox task (queue or «Ejecutar ya»).**

1. The queue picks the task (D5), or the owner presses «Ejecutar ya».
2. The board saves the task as `launching` and broadcasts it.
3. It reads the card or the issue (`readForLaunch`) while `launchTask` prepares the worktree, then types the rename instruction, the done instruction (D9) and the prompt.
4. On success, it saves the task in Doing with the window, the pane and the machine's tmux server pid, then runs `afterLaunch` (move the card to Doing or assign the issue, and comment) and stores its warnings on the task.
5. On failure, it saves the task back in the Inbox with the error (D7).

**A task reaches Done.**

- The owner moves it: `POST /api/tasks/:id/move { to: 'done' }`.
- Its window closes: each `HostMonitor` update calls the board, which compares the snapshot with its tasks in Doing (D8).
- The agent runs the kit command: the kit posts `NotifyRequest { state: 'task-done', pane }` to `/api/notify` and the hub calls the board with the machine and the pane (D9).

In every case the board saves the task in Done with the time, broadcasts it and then updates the origin (D10), storing the warnings on the task.

**The panel.**

- `{ t: 'tasks', tasks, queue }` arrives on connect and on every change, so the board needs no polling.
- The explorer reads `GET /api/trello/boards`, `GET /api/trello/boards/:id`, `GET /api/github/repos` and `GET /api/github/repos/:owner/:repo/issues`.
- The board writes through `POST /api/tasks`, `PATCH /api/tasks/:id`, `POST /api/tasks/:id/run`, `POST /api/tasks/:id/move`, `DELETE /api/tasks/:id`, and the limits and the pause through the `settings` websocket message, like every hub setting.

## Decisions

### D1. The board lives in one server module with its store in `dataDir/tasks.json`

**Context.** Tasks must survive a hub restart and be the same on every device. `ScheduledMessages` already solves storage, wake-ups and broadcasting.

**Decision.** A new `server/src/board.ts` holds a `TaskBoard` class modelled on `ScheduledMessages`: the list in `dataDir/tasks.json`, written atomically with mode 0600, a `'change'` event, and the queue's timer. Its pure parts (choosing the next task, the transitions, the 7-day cleanup) are functions in `shared/board.ts`, testable without a hub, as `shared/scheduled.ts` and `shared/rotation.ts` are. `server/src/tasks.ts` keeps launching windows and gains the done instruction.

**Consequences.** `index.ts` creates the board after the hosts, the settings and the Trello and GitHub services, and wires its `'change'` to the broadcast: a bootstrap change, which needs a boot smoke test. A corrupt `tasks.json` is moved aside and the board starts empty, as `ScheduledMessages` does.

**Alternatives.** Keeping the tasks in `settings.json` mixes preferences with data that changes every few seconds. Keeping them only in memory loses the queue on a restart.

### D2. A task targets a machine and a folder, never an open space

**Context.** A queued task may wait hours, and the space it would have used may be closed or renamed by then.

**Decision.** A task stores `host` and `target: { folder, sub? }`. At launch, `launchTask` with a folder target opens the folder's space or reuses it when open (`openSpace`), and opens a new window there.

**Consequences.** The extension's dialog and the explorer's form offer only the folders of «Nuevo espacio», and the space choice of the extension's dialog goes away. A folder removed from the panel is an error of the task (D7).

### D3. The task model

**Context.** The board, the queue and the extension need the same shape.

**Decision.** `shared/types.ts` gains:

- `BoardTask`: `id`, `origin` (`{ kind: 'trello', card, shortLink, idShort, board: { id, name }, title, url }` or `{ kind: 'github', repo, number, title, url }`), `host`, `target`, `prompt`, `worktree?`, `base?`, `skipPermissions`, `column: 'inbox' | 'doing' | 'done'`, `addedAt`, `doingAt?`, `doneAt?`.
- Inbox state: `launching?: true`, `error?: string`, `waiting?: string`. `error` is stored and stops the queue from taking the task; `waiting` is recomputed on every check and only explains a passing block.
- Once launched: `window: { session, space, window, windowName, pane, serverPid }`, `windowSeen?: true` and `windowLost?: true`.
- `warnings: string[]`, the origin's warnings of its last update.

A task's key for the duplicate rule is `trello:<card id>` or `github:<repo>#<number>`.

**Consequences.** The panel and the extension add tasks with `TaskRequest` (origin, host, target, prompt, worktree, base, skipPermissions, `run`). `ExtLaunchRequest` stays the shape of a window launch, which the board, the automations, the scheduled messages and «Nuevo worktree» pass to `launchTask`, without its `card` and `issue`; `ExtLaunchResult` loses `trello` and `github`, which the task's warnings replace. The payload audit of tasks.md lists their producers and consumers.

### D4. The limits and the pause are hub settings

**Context.** They are the same for every device and are read by the queue.

**Decision.** `HubSettings` gains `tasks: { maxRunning: 3, maxPerMachine: 2, paused: false }`, sanitised to whole numbers from 1 to 20 (a value out of range is ignored and the previous value kept, as `SettingsStore.update()` does for every setting), and changed through the `settings` websocket message like the other settings.

**Consequences.** Changing a limit or the pause emits the settings' change, which wakes the queue.

### D5. The queue launches one task at a time, in arrival order, keeping each machine's order

**Context.** The limits must hold even when several checks run close together, and a blocked machine must not let its later tasks pass its first one.

**Decision.** `TaskBoard.check()` runs on every change of the board, of the settings, of a machine's status or of its account usage, and every 20 s. A call while one runs joins it, as `AccountRotation.evaluate` does. One check:

1. Empties Done of the tasks older than 7 days.
2. Stops if the queue is paused or the tasks in Doing reach the global limit.
3. Walks the Inbox in arrival order, skipping tasks with an `error` and tasks of a machine already seen blocked in this walk.
4. For each task, sets an `error` when its machine or folder is gone (D7). It sets `waiting` and marks the machine blocked when the machine is not connected, its account is past a threshold (D6) or its tasks in Doing reach the limit per machine.
5. Launches the first task that passes, then ends. The launch's own change starts the next check.

`launching` counts as Doing for the limits, so a check during a launch cannot overshoot them. «Ejecutar ya» bypasses steps 2 and 4's limits but not the errors of step 4.

**Consequences.** A burst of «A la cola» starts tasks one after another, a launch apart. The choice of the next task is a pure function `nextTask(tasks, settings, machines, now)` in `shared/board.ts`.

### D6. A machine is at its limit when its account passes the thresholds of «Cambio automático de cuenta»

**Context.** The owner chose this rule. The thresholds exist (`accountRotation.fiveHour`, `sevenDay`) and the decision of when an account has passed them is in `shared/rotation.ts`.

**Decision.** `shared/rotation.ts` exports `machineAccountPast(hostId, accounts, readings, settings, now)`, built on the private `usagePast` that `decideRotation` uses too, and the board uses it for the task's machine. It applies whether or not the machine takes part in the automatic switch. A machine whose account or usage is unknown is not blocked.

**Consequences.** When the automatic switch moves the machine to another account, the usage change wakes the queue and the task launches on the new account.

### D7. A task's own error stops it but not the queue, and a launch is never retried on its own

**Context.** The owner must see why a task did not run, and a launch that failed may have half-created a window or a worktree.

**Decision.** A missing machine or folder, a failed launch or a `launching` task found at start leaves the task in the Inbox with `error`. The queue skips it from then on. «Reintentar» (`POST /api/tasks/:id/run`, or editing the task) clears the error. «Reintentar» launches the task at once, like «Ejecutar ya»; editing it puts it back in the queue at its place.

**Consequences.** A restart in the middle of a launch never opens a second window; the owner checks the machine and retries.

### D8. A task reaches Done when its window closes on the same tmux server

**Context.** A window id like `@12` is unique only within one tmux server: after a server restart, ids start again and an old id can name another window. A machine that does not answer looks empty after 60 s.

**Decision.** `FIELDS` gains `#{pid}`, the tmux server's pid, and the snapshot gains `serverPid`. A task stores it at launch. On each update of a machine, the board looks at that machine's tasks in Doing:

- Status ok, same `serverPid`, window absent, and a poll has seen the window since the launch (`windowSeen`): the task moves to Done. A poll that started before the launch does not have the window, so its absence means nothing until the window has been seen once.
- Status ok, different `serverPid` (or no server at all): the task stays in Doing with `windowLost`.
- Status not ok: nothing changes.
- Window present: `windowLost` is cleared.

**Consequences.** A task moved back from Done to Doing starts over: unless its window is in the machine's current snapshot, on the same server, it loses `windowSeen` and gets `windowLost`, so it stays in Doing until a poll sees its window again or the owner moves it, and its card or issue is never updated twice. The board reads the snapshot through its `snapshot(host)` dependency, which also gives the server pid a launch stores. Reading `#{pid}` adds one field to the poll and no command.

### D9. The agent marks its task done with a kit command, announced before the prompt

**Context.** The owner chose that the hub's typed text tells the agent to run a kit command when the task is completely done. The kit already posts notices with the machine's token, and `$TMUX_PANE` names the agent's pane, as the rename instruction relies on.

**Decision.**

- **Kit.** `tmux-window-title.sh task-done`, run in the agent's pane, posts `$TMUX_PANE` as `NotifyRequest { state: 'task-done', pane }` with `hub_notify`, and says on stderr when `notify.env` is missing.
- **Hub.** `/api/notify` with `state: 'task-done'` calls `board.doneByPane(host, pane)` and sends no notification. A pane with no task in Doing changes nothing, and the route answers 200 either way. tmux reuses pane ids on a new server, so `doneByPane` takes only a Doing task whose window's `serverPid` is the machine's current one and that is not `windowLost`.
- **Instruction.** It goes after the rename instruction and before the prompt, in Spanish: «Cuando hayas terminado la tarea por completo, y no antes, márcala como hecha en el tablero de twb. Ejecuta: "$(tmux show-options -gqv @twb_kit_dir)/host-kit/tmux-window-title.sh" task-done». It is left out when the machine's `@twb_kit_version` is older than the first kit with the command, the version of this release (a constant in `server/src/tasks.ts`).

**Consequences.** `NotifyRequest.state` gains `'task-done'`. A machine must update its kit for the agent's command; until then its tasks reach Done by the window or by the owner.

**Alternatives.** A Claude Code hook on the end of a turn cannot tell a finished task from a turn that waits for the owner.

### D10. The origin follows the task to Doing and to Done, and never back

**Context.** `afterLaunch` already moves the card to Doing or assigns the issue, and comments.

**Decision.**

- **Doing.** On a successful launch the board calls the existing `afterLaunch`.
- **Done.** For a card, `shared/trello.ts` gains `findDoneList` (a list named «Done», emoji aside, or else the first one with "done" in its name, like `findDoingList`). The board reads the card and moves it to the end of that list unless it is already there. For an issue, `GitHubService.call` gains `PATCH`, and the board closes the issue (`state: closed`, `state_reason: completed`) unless it is closed already.
- **Back to Doing.** Moving a task from Done back to Doing changes nothing in the origin.

Each failure becomes a warning on the task and changes nothing else.

**Consequences.** A GitHub token without write access to issues closes nothing and shows the warning on the task, as assigning does today.

### D11. The explorer reads the origins through four hub routes

**Context.** The panel never talks to Trello or GitHub directly: the hub holds the credentials.

**Decision.**

- `GET /api/trello/boards` returns the open boards with `dateLastActivity`, the most recently active first.
- `GET /api/trello/boards/:id` returns the open lists with their open cards, which now carry `desc`, `dateLastActivity` and their members' names (from the board's members, read once per call).
- `GET /api/github/repos` calls `GET /user/repos?sort=updated&per_page=100`.
- `GET /api/github/repos/:owner/:repo/issues` calls `GET /repos/{repo}/issues?state=open&sort=updated&per_page=100` and drops the entries with `pull_request`.

Each item carries whether it has a task in Inbox or Doing, from the board. The search is done in the panel over what these routes return. Errors go through `workItemError`, as the other origin routes do.

**Consequences.** A repository with more than 100 open issues shows the 100 most recently updated.

### D12. The task routes replace the two launch routes

**Context.** The owner chose to remove `POST /api/ext/launch` and `POST /api/trello/launch`.

**Decision.**

- **Panel routes (session):** `GET /api/tasks`, `POST /api/tasks` (with `run`), `PATCH /api/tasks/:id` (Inbox only), `POST /api/tasks/:id/run`, `POST /api/tasks/:id/move` (`doing → done`, `done → doing`), `DELETE /api/tasks/:id` (Inbox and Done).
- **Extension route (extension token):** `POST /api/ext/tasks`, the same body as `POST /api/tasks`.
- `launchFromRequest`, its two routes, `launchItem` and the `card` and `issue` of `ExtLaunchRequest` are removed, and their reading and updating of the origin move into the board.
- A duplicate answers 409 with the column. A missing task answers 404, and a move the board does not allow answers 400.

**Consequences.** **BREAKING** for an extension older than this release: its launch gets a 404. A hub older than this release does not answer `/api/ext/tasks` with a 404 but with a 401 or a 403 (its access hook treats a route it does not know as a panel route), so the new extension takes a 404, 401 or 403 from `/api/ext/tasks` as an older hub when the same token still reads `/api/ext/targets`, and as a token problem otherwise. `GitHubService.issue` names the repository as GitHub spells it in `html_url`, so the origin the extension builds from a page in other case matches the explorer's `full_name`, and the duplicate key is one per issue. The extension and the hub ship in the same release.

### D13. The panel's «Tareas» route

**Context.** The board takes the whole screen, like the windows view on a phone.

**Decision.**

- **Route and menu.** `router.ts` gains the `tasks` route, opened from «Más vistas» as its second entry.
- **Components.** `web/src/components/Tasks.tsx` holds the board (three columns, tabs below the phone breakpoint, the limits and the pause), `TaskExplorer.tsx` the explorer, and `TaskForm.tsx` the form shared by the explorer and the editing of an Inbox task, built on `LaunchFields.tsx` like every form of a task the hub launches later, without the name field.
- **Back button.** What is open over the board lives in the `taskLayer` signal of `state.ts`: the explorer with the board or repository and the item it shows, or the Inbox task being edited. `layers()` of `backButton.ts` counts each step and `closeTop()` closes the top one, so the phone's back button goes from the form to the items, to the boards and repositories, and out of the explorer before it leaves the board, as it closed the Trello drawer. `Tasks.tsx` clears it when the board unmounts. «Añadir» opens the explorer on the last board or repository from the tap itself (`prefs.taskPlace` keeps it whole, not only its key), so both of its back-button entries are pushed under the owner's tap: Chrome on Android skips on back an entry added without one, as one added once the explorer's lists arrive would be.
- **Opening a window.** A Doing task opens its window with `openWindow(host, window)`.
- **Removed.** `Trello.tsx`, its header button and its state and preferences go. The remembered machine, folder and base per board or repository live in `prefs.ts`, keyed by `trello:<board id>` or `github:<repo>`.
- **Window state.** A task's state is that of its window's pane in the snapshot the panel already has, so it needs no new message.

**Consequences.** `BaseBranch.tsx` is used by `TaskForm.tsx`, through `LaunchOptionFields`, instead of the drawer.

### D14. The extension adds tasks, and Ctrl+Enter keeps launching at once

**Context.** Ctrl+Enter launches today; the dialog now has two actions.

**Decision.** The dialog shows «A la cola» and «Ejecutar ya». Ctrl+Enter (Cmd+Enter) does what «Ejecutar ya» does, as it launches today. `background.ts` posts to `/api/ext/tasks`. The toast says the task's place in the Inbox, or the machine and window it launched on and what its card or issue went through (`TaskAddResult.followed`: moved to Doing, assigned), plus the warnings. The panel's form says the same, through `addedNotices` in `shared/board.ts`. The dialog drops the open-space choice (D2) and remembers machine, folder and base per board or repository.

**Consequences.** The specs of `trello-launch-dialog` and `browser-extension` keep their Ctrl+Enter scenario with «Ejecutar ya».

## Risks / Trade-offs

- **[Risk] A launch that times out may still open its window** while the task goes back to the Inbox with an error. → The error says the launch may have half-happened, and the task is never retried on its own (D7).
- **[Risk] An agent runs `task-done` before it has really finished**, or in another pane. → The command names only its own pane, and the owner can move the task back to Doing.
- **[Risk] The kit version gate uses the release's version**, so a development kit with an older `VERSION` leaves the instruction out. → Acceptable: the window and the owner still move the task.
- **[Trade-off] The GitHub explorer stops at 100 repositories and 100 issues.** → The most recently updated come first; paging can come later without changing the routes' shape.
- **[Risk] A rate limit of Trello or GitHub during a burst of launches.** → The queue launches one task at a time, and each launch reads its origin once.
- **[Trade-off] The queue does not follow tasks launched outside the board.** → It may start a task on a machine already busy with automations; the per-machine limit counts board tasks only, as the owner chose.

## Migration Plan

- No stored data changes. `tasks.json` starts empty, and `HubSettings.tasks` takes its defaults when missing.
- The release ships the hub, the panel, the extension and the kit together. The extension updates through its zip, and each machine's kit through the panel's update.
- Rollback: deploying the previous version ignores `tasks.json` and `HubSettings.tasks`. An older extension needs the previous hub.
