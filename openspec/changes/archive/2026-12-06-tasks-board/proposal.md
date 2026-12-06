# Proposal

Issue: [#135](https://github.com/SantiagoSchez/tmux-web-bridge/issues/135), «Modo «Tareas»: tablero Inbox, Doing y Done para las tareas de Trello y GitHub». It depends on #134 (GitHub issues and the «Extensión de twb»), merged in #137.

## Why

Today a Trello card or a GitHub issue becomes a Claude task only by launching it at once, from the extension or the panel's Trello drawer, and nothing in twb follows it afterwards: the owner cannot queue work, cap how many agents run, or see in one place what is pending, running and finished. The «Tareas» mode turns twb into the place where tasks from Trello and GitHub are queued, launched by the hub within limits, followed and closed, without going back to Trello or GitHub.

## What Changes

- **A «Tareas» mode in the panel**: a full-screen kanban board with three columns, Inbox, Doing and Done, opened from «Más vistas». On a phone the columns are tabs. A task names its origin (a Trello card or a GitHub issue, treated alike), its machine, its folder, its prompt, its worktree and base branch, and whether to skip permissions.
- **Adding tasks**:
  - From the board: an explorer of the Trello boards and the GitHub repositories the panel's accounts reach, with their open cards or issues, a search, and more than the title (labels, assignees, an excerpt of the description, the last update). It replaces the panel's Trello drawer, which is removed with its header button.
  - From the extension: its dialog always creates a board task, with «Ejecutar ya» or «A la cola». **BREAKING** for an extension older than this version: the direct launch is gone.
  - A card or an issue that already has an unfinished task is refused.
- **The hub's scheduler** takes Inbox tasks in arrival order and launches them on their own, one at a time, on every change and every 20 s, within a global limit (3 by default) and a limit per machine (2 by default, one value for every machine), both editable from the board. A task holds its slot from Doing until Done. «Ejecutar ya» skips the limits but counts in Doing. A pause switch stops the queue.
- **Blocks**: a task whose machine cannot take it for a passing reason (not connected, its Claude account past the thresholds of «Cambio automático de cuenta», its machine at its limit) is skipped for the next one that can run, keeping the order within each machine. A task whose machine or folder is gone gets an error and does not block the queue. A failed launch goes back to the Inbox with its error and is not retried on its own. A task left half launched by a hub restart gets an error and is not launched again.
- **Done**: the owner moves the task, or its window closes (only when the machine answers and its tmux server is the one the task launched on), or the agent runs a kit command, which the hub's instruction before the prompt tells it to run once the task is finished. A task can always go back to Doing. Done is emptied after 7 days.
- **The origin**: when a task enters Doing, the hub moves the card to Doing and comments, or assigns the issue and comments, as a launch does today. When it reaches Done, unless the work already did it, the hub moves the card to the board's Done list or closes the issue.
- **Progress**: every task in Doing shows its window's state (working, waiting for an answer, turn finished) and opens its window in the terminal mode.
- **BREAKING** (API): `POST /api/ext/launch` and `POST /api/trello/launch` are removed; tasks are created through the new task routes.

## Capabilities

### New Capabilities

- `task-board`: the «Tareas» mode: its columns, what a task holds, adding tasks from the board, moving them between columns, the duplicate rule, the limits and the pause switch as the owner sets them, the progress of a task in Doing, and emptying Done.
- `task-queue`: how the hub launches Inbox tasks: order, limits, the blocks that skip a task or give it an error, a restart, a failed launch, and the three ways a task reaches Done (owner, closed window, the agent's kit command).
- `work-item-explorer`: the explorer of Trello boards and GitHub repositories with their open cards or issues, what it shows of each, its search, and adding one to the board.

### Modified Capabilities

- `trello-card-launch`: a card's task is launched by the board, not from the drawer or the extension; the warnings show on the board; the hub moves the card to the board's Done list when its task is done.
- `github-issue-launch`: an issue's task is launched by the board; the refusals apply when a task is created; the warnings show on the board; the hub closes the issue when its task is done.
- `browser-extension`: the dialog adds a board task («Ejecutar ya» or «A la cola») instead of launching, and remembers the machine, the folder and the base branch per board or repository.
- `trello-launch-dialog`: Ctrl+Enter launches the task at once, as the dialog's «Ejecutar ya» does.
- `worktree-base`: the board's explorer and the extension's dialog ask for the base branch; the Trello drawer is gone.
- `top-bar-views`: «Más vistas» gets «Tareas», and the bar loses the Trello button.

## Impact

- **Layers**:
  - **server**: a task store (`dataDir/tasks.json`) and the scheduler, the task routes, the explorer routes (Trello boards and lists, GitHub repositories and issues), moving a card to Done (`shared/trello.ts`) and closing an issue (`PATCH`, which `GitHubService.call` gains), reading the tmux server's pid in the machine's poll, detecting a task's closed window, the `task-done` notice, removing `launchFromRequest`'s routes.
  - **web**: the «Tareas» route and its board, the explorer, the task form, «Más vistas», the removal of the Trello drawer and its header button.
  - **browser-extension**: the dialog creates a task («Ejecutar ya» / «A la cola»), the toast, the remembered choices.
  - **host-kit**: a `task-done` command the agent runs, sending the notice to the hub with `notify.env`.
  - **shared**: the task types, the new `ServerMessage`, `HubSettings` (limits, pause), the instruction before the prompt.
- **External services**: the Trello REST API (boards, lists, cards, moving a card) and the GitHub REST API (repositories, issues, assigning, commenting, closing an issue).
- **Contract changes**:
  - **API**: new `GET/POST /api/tasks…` routes for the panel and `POST /api/ext/tasks` for the extension; new explorer routes; `POST /api/ext/launch` and `POST /api/trello/launch` removed (**BREAKING** for an older extension).
  - **Websocket**: a `ServerMessage` with the task list.
  - **Kit notice**: `NotifyRequest` gains the `task-done` notice on `/api/notify`.
  - **Data**: a new `tasks.json` store; `HubSettings` gains the task limits and the pause; no migration of existing data.
  - **No new environment variable.**
- **Release**: the extension and the board ship together in the next release, as 1.40.0 has not been cut; a machine's kit must update for the agent's `task-done` command.

## Non-goals

- Launching tasks from other origins than Trello and GitHub (the model allows more later).
- Retrying a failed launch on its own, or relaunching a task after a hub restart.
- Per-machine limits with a different value on each machine.
- Counting launches outside the board (automations, scheduled messages, «Nuevo espacio») against the limits.
- Editing a card or an issue from the board (title, labels, description).
- A GitHub drawer, or keeping the Trello drawer beside the explorer.
