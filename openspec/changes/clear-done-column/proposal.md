# Proposal

## Why

«Hechas» fills up: a task stays there for 7 days, and the owner can only remove them one at a time, from the detail or the «⋯» menu of each. The owner asked in the chat for a button that clears the column at once (there is no GitHub issue).

## What Changes

- «Hechas» has a button, «Limpiar», that removes at once the tasks it shows. It is in the head of the column on a computer and at the top of the column on a phone, and it is not there when nothing shown can be removed.
- It asks first, with the panel's confirmation dialog, which says how many tasks go, how many stay and why, and that it cannot be undone.
- It removes what the cleaning after 7 days would remove, without waiting the 7 days: a task whose window is open with an agent, or whose machine does not answer, stays.
- It removes only what the owner has in view: with a filter on the board, the tasks the filter leaves out stay, and so does a done agent that is drawn in the team of a card of another column.
- A new request, `POST /api/tasks/clear-done`, does it in one go. The hub decides which of the tasks asked for can leave, and answers how many left and how many stayed.
- An empty «Hechas» no longer says that nothing finished in the last 7 days, which is false once it has been cleared.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `task-board`: new requirements for clearing «Hechas»: what it removes, what stays, what it asks before and who can ask for it.

## Non-goals

- Undoing it, or keeping a history of what was removed.
- Changing anything outside the board: cards of Trello, issues, mails, windows and worktrees stay as they are.
- Changing what a single «Quitar» accepts. It goes on removing the task of a machine that does not answer, since the owner has chosen that one.
- Clearing any other column, or choosing which tasks to remove.
- An entry in the search's «Acciones», which has none for what acts inside the board.

## Impact

- Layers: `server` (`server/src/board.ts`, `server/src/index.ts`, `shared/board.ts`, `shared/types.ts`, a new `shared/board-clear.ts` and their tests) and `web` (`Tasks.tsx`, `taskActions.tsx`, `taskCalls.ts`, the icons, the stylesheet and the browser tests). `browser-extension` and `stream-deck-plugin` compile `shared/` and are only typechecked. No external service is called.
- Contracts: one new route for the panel, `POST /api/tasks/clear-done`, with its request and answer types. No WebSocket payload, stored data nor environment variable changes.
- The open pull request «leave out the machine and space a team row repeats» (PR #280) changes `Family.tsx` and `board-teams.ts`, which this change reads and does not edit.
