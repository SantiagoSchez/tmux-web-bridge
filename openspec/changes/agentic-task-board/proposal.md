# Proposal

## Why

The «Tareas» board says which tasks exist but not what their agents are doing: to see it, answer a question or say one more thing, the owner has to leave the board and open each window. And a task can only come from a card, an issue or an email, so work the owner has in mind has to become an issue first.

twb is meant to become an ADE, an agentic development environment: the place where one person runs several agents and attends to each one when it needs them. The board is where that happens, so it has to show who waits and let the owner go through them fast.

## What Changes

- **The cards show the agent.** Every card, in the three columns, carries its agent's mascot in the state its window has now, the state in words, how long it has been there, its machine, folder and branch, and the progress of its OpenSpec change. Cards that wait for the owner are tinted and come first, and the header counts them («Te esperan 2»).
- **Going through who waits.** «Te esperan» opens the detail of the most urgent task, whose top bar has two arrows, to the previous and the next one that waits, and its place among them («1/5»). After an answer the detail stays, the arrows go on from there, and the task answered is not visited again unless its agent asks something else.
- **Buttons with an icon.** Every button of the board that does something carries an icon beside its text, the same one for the same action.
- **Answering from the card.** A card whose agent asks shows the question with its options, a free answer («Otra respuesta…») and, when the question takes several answers, checkboxes with «Enviar». A permission shows only its options. An answer is typed only while the agent still asks that same question. A question too long for its window is read whole: the hub makes the window taller for a moment when nobody looks at it.
- **Writing to the agent.** The task's detail has a box that sends a text to its agent, by the same path as the messages between agents: only into an empty input box.
- **A detail for every task.** Tapping a card opens a panel with the mascot, the actions, the live terminal of the window, what was asked for and where it came from. **BREAKING** for the owner's habit: tapping a task in Doing no longer opens its window; the button «Ver ventana» does.
- **Tasks written by hand.** «Añadir» opens «Nueva tarea»: what to do, who does it, where, and in a new worktree or not, to the queue or at once. Bringing a card or an issue is a link of that form, which opens the explorer as it is today.
- **The limits go behind a button.** The two limits and the pause move from the header to a «Límites de la cola» window; the header still says when the queue is paused.
- **The board's maximum of 200 tasks counts Inbox and Doing only**, so a full week in Done never blocks a new task.

## Non-goals

- An agent ordering a task from another one, teams on the board, approvals, results and stopped tasks: they are the next change, `delegated-tasks`, which builds on this board.
- Claude Code's own subagents and teammates on the board.
- Answering a question in one's own words, or with several answers, from a notice.
- Writing to the agent of a task in Done, or to a window that no task launched.
- Answering a question the hub cannot read, or one cut in a window somebody has open: the card says so and offers the window.
- Editing a task once it launched, a maximum for Done, or reordering the Inbox by hand.
- The browser extension's dialogs, which keep adding tasks as they do.

## Capabilities

### New Capabilities

- `task-agent-reply`: answering the question of a task's agent and writing to it from the «Tareas» board, what is offered for each kind of question, and when the hub refuses to type.

### Modified Capabilities

- `task-board`: cards with the agent's mascot, state and progress, ordered by who waits for the owner; the detail of a task; tasks written by hand; the limits in their own window; the maximum without Done.
- `work-item-explorer`: it opens from «Nueva tarea» instead of from «Añadir».
- `worktree-base`: the form of a task written by hand also asks for the base branch, and proposes the last one used for its folder.
- `change-progress`: the card of a task shows the lines of its window's active changes.
- `push-notifications`: a notice's button picks its option by the same path as the board, so it types nothing into a window in copy mode or being written to; Claude Code's buttons leave out the row to answer in one's own words, and a question with several answers has no buttons, whatever its agent.
- `agent-messaging`: a message, and the notice to its sender, wait while the hub types something else into the window.
- `agent-mascots`: on the board, only the mascots of the tasks at work move.
- `panel-build`: a text for an agent, or a new task, not sent yet also keeps the panel from reloading.

## Impact

- **Layers**: `server` (with `shared/`) and `web`. `browser-extension` and `stream-deck-plugin` compile against the shared types and are only checked. `host-kit` does not change, so no machine needs a new kit.
- **Contracts**:
  - `TaskOrigin` and `WorkItemKind` gain the kind `own`; every consumer in `shared/`, `server/` and `web/` handles it in the same change. `POST /api/tasks` takes it; `POST /api/ext/tasks` refuses it.
  - New routes, reached only with the panel's session: `GET /api/tasks/questions`, `POST /api/tasks/:id/answer` and `POST /api/tasks/:id/message`.
  - `GET /api/previews` takes an optional `pane`, to read the screen of one pane. Without it, it answers as before.
- **Stored data**: `tasks.json` can hold tasks of the kind `own`. No migration. A hub of the previous version started on that file would show them without an origin and launch them with their prompt alone (see the design's migration plan).
- **External services**: none new. A task written by hand reads and changes nothing in Trello or GitHub.
- **GitHub issue**: none; the owner asked for it in the chat.
