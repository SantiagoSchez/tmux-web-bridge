# Design

## Context

See proposal.md, Why. In `server/src/actions.ts`, `openProject` calls `openSpace`, which looks for a tmux session named after the folder (`list-sessions`) and, when it finds one, returns it with no `pane`. `openProject` then answers `{ session, created: false }` and types nothing. The panel's dialog (`run` in `web/src/components/Dialogs.tsx`) opens a window when the answer carries `window`, and otherwise opens the space with `openSessionWhenReady`, which is what the owner sees.

The other callers of `openSpace` already handle an open space: `openWorktree` makes a window in it when no pane comes back, and so does the task launch in `server/src/tasks.ts`. `folderWindow` and `openFolderWindow` already make a window of a given space in an added folder, running the machine's command, for «Nueva ventana» on a folder.

## Goals / Non-Goals

**Goals:**

- `openProject` on an open space makes the same window «Nueva ventana» on that folder would make, with the same code.

**Non-Goals:**

- Changing `openSpace`: its other callers rely on getting the open space back without a window, to make one of their own with their own name and command.

## Decisions

### D1. openProject reuses openFolderWindow for an open space

**Context**: an open space needs a new window in the folder, running the machine's command; `openFolderWindow` does exactly that for «Nueva ventana» on a folder, including the folder's existence check and `create` for a subfolder.

**Decision**: when `openSpace` returns no `pane`, `openProject` calls `openFolderWindow` with the open space's id and the action's folder, `sub`, `create` and `skipPermissions`, and returns its `{ window, pane }`.

**Alternatives**: a `new-window` written inline in `openProject`, as `openWorktree` does. Rejected: it would be a second copy of `folderWindow`'s command line and folder check, which drift apart.

**Consequences**: the window is named by the kit, as a new space's first window is; the folder must still be on the disk (or is made with `create`), as for «Nueva ventana».

### D2. openProject answers a space or a window, without `created`

**Context**: `openProject` answers `{ session, created }`; the panel is its only consumer and never reads `created`. `createFolder` already answers either `{ session, created }` or `{ window, pane }`, and the dialog's `run` tells them apart by `window`.

**Decision**: `openProject` answers `{ session }` when it makes a new space and `{ window, pane }` when the space was open. `created` goes away, also from `createFolder`'s answer, which returns `openProject`'s.

**Alternatives**: keeping `created` beside the window. Rejected: nothing reads it, and a field kept only for symmetry would be read by nobody.

**Consequences**: the dialog needs no change. The tree action is internal to the hub and its panel, shipped together, so no outside consumer breaks.

## Risks / Trade-offs

- [The open space of that name was started in another folder] → the window opens in the folder picked, in that space, as the proposal's Non-goals accept; the space's name already ties it to the folder for `c <name>`.
- [The folder was removed after the list was read] → `folderWindow` refuses it with «No existe la carpeta», where before the space opened anyway. The list already marks a missing folder and the dialog does not offer it.

## Migration Plan

None: the hub and its panel ship together. Rolling back is reverting the commit.
