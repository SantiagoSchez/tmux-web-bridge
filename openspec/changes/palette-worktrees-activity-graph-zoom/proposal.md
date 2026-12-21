# Proposal

GitHub issues: [#142 La paleta ⌘K](https://github.com/SantiagoSchez/tmux-web-bridge/issues/142), [#143 Borrar el worktree al cerrar su ventana](https://github.com/SantiagoSchez/tmux-web-bridge/issues/143) and [#144 Agrupar los eventos repetidos en «Actividad»](https://github.com/SantiagoSchez/tmux-web-bridge/issues/144). The zoom bar of the change graph and the delivery of the agents' messages have no issue of their own: the owner asked for the first with the request that groups the four, and for the second later, while the change was in review.

## Why

Five everyday paths of the panel get in the owner's way:

- In the change graph, the floating zoom buttons cover the nodes at the bottom right, which cannot be read or tapped there.
- The search (⌘K) only finds windows. Everything else (a new space, a settings section, an automation, a file, the changes against a branch) needs its button or menu, which on a computer means leaving the keyboard.
- The panel creates worktrees but never removes them: closing the window leaves the folder and its branch on the machine.
- «Actividad» lists each event apart, so an automation skipped every hour or a Claude that asks four times in a row pushes the rest out of sight.
- A message between agents waits until its receiver stops working and its input box is empty, so an agent at a long task, or one with a forgotten draft, does not get it for hours.

## What Changes

- **Change graph**: the zoom buttons move to a row of their own between a row's head and its graph, so they cover no node at any zoom or scroll.
- **Search with tabs**: the search gets the tabs «Ventanas» (the default, as today), «Acciones», «Ficheros» and «Ramas». The last two show only with a window open. Tab and Shift+Tab change tab from the keyboard, a tap does it on a phone.
  - «Acciones» lists the panel's main actions, one per settings section and one per automation, each with its shortcut when it has one.
  - «Ficheros» finds a file of the open window's repository or folder and opens it in the viewer.
  - «Ramas» opens «Ficheros cambiados» on «Toda la rama», compared with the branch chosen.
  - The search is also opened without a keyboard: a magnifier «Buscar» in the list's top bar and an entry «Buscar» in the window's «⋯». Its title and its shortcut's name become «Buscar».
- **Delete the worktree when its window closes**: the dialog that closes a window, or a space with one window, offers an unticked checkbox for each linked worktree the window works in, and says what would be lost. The window closes at once and the hub deletes the worktree in the background, with Claude Code's `WorktreeRemove` hook when the machine has one, else with git. The result goes to «Actividad»; a failure is also notified.
- **Grouped «Actividad»**: equal events in a row from the same origin show as one row with `×N` and their time range, which expands to show each one.
- **Agents' messages at once**: an accepted message is pasted and submitted while the receiver works, which queues it without a break in its turn. Text in the receiver's input box no longer holds it: the hub empties the box, and that text is lost. A permission or a question still holds the message, because its Enter would answer it. The notices from twb to a sender go to a working agent too, but never over a draft.

## Capabilities

### New Capabilities

- `palette`: the search, its tabs and how to move between them, the panel's actions, the files and the branches of the open window.
- `worktree-removal`: the offer to delete a worktree when its window closes, what it warns of, how the hub deletes it and how it says the result.
- `activity`: how «Actividad» groups repeated events and shows a group.

### Modified Capabilities

- `change-graph`: the zoom buttons never cover a node, and the graph's box leaves them their row.
- `worktree-base`: «Ficheros cambiados» can open on a branch chosen in the search, also when its tab is already open.
- `top-bar-views`: the bar gains the magnifier, so six buttons share one width.
- `agent-messaging`: an accepted message no longer waits for a receiver that works or holds text in its input box.

## Impact

- Layers: `server` (with `shared`), `web` and `host-kit` (only the words `twb-agent.sh` prints about the delivery). No external service changes. The browser extension and the Stream Deck plugin are not touched.
- API contract, all additive:
  - `GET /api/files/list?host&window&pane` answers `FileList { root, files, truncated }`.
  - Websocket action `{ op: 'windowWorktrees', window }`, read-only.
  - `killWindow` and `killSession` accept `worktrees?: { path, dirty, untracked, commits }[]`.
  - `ActivityEvent.kind` gains `'worktree'`, with a `worktree` field that holds the folder, the branch and the outcome.
- Stored data: `activity.json` holds the new kind; a new `worktree-removals.json` in the hub's data folder holds the deletions under way. No migration.
- Machines: the hub deletes a worktree folder, and its local branch when `origin` has every commit of it, only for the checkbox the owner ticked. With a hook, it runs the commands of the machine's `WorktreeRemove` hooks.
- Code: `shared/types.ts`, `shared/shortcuts.ts`, `shared/search.ts` (new), `shared/activity-groups.ts` (new), `server/src/files.ts`, `server/src/worktree-base.ts`, `server/src/worktree-remove.ts` (new), `server/src/actions.ts`, `server/src/index.ts`, `server/src/agent-messenger.ts`, `server/src/paste.ts`, `shared/agents.ts` and its providers, `shared/agent-messages.ts`, `shared/dictation.ts`, `host-kit/twb-agent.sh`, `web/src/components/Palette.tsx`, `ChangeGraph.tsx`, `Activity.tsx`, `Dialogs.tsx`, `Header.tsx`, `Files.tsx`, `Automations.tsx`, `web/src/actions.ts` (new), `web/src/api.ts`, `web/src/menus.ts`, `web/src/windowTabs.ts`, `web/src/state.ts` and `web/src/styles.css` and `README.md`.

## Non-goals

- Mixing the search's tabs in one result list, prefixes such as `>`, searching inside files, local branches, and fetching from `origin` to list branches.
- A screen that lists the machine's worktrees; the offer when a single pane closes, when a space with several windows closes, or when tmux closes the window.
- `WorktreeRemove` hooks of a type other than `command`, and a warning about ignored files.
- Grouping events that are not in a row, changing the 300 events the view shows or the week the hub keeps, and grouping push notifications.
- Any other change to the zoom of the graph: its limits, the wheel, the pinch and the drag stay as they are.
- Keeping or giving back the text the hub empties from a receiver's input box, interrupting the receiver's turn to deliver, and changing who decides on a message or its rules.
