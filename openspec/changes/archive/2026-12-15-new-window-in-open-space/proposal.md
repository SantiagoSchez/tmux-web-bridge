# Proposal

## Why

In «Nuevo espacio», picking a folder whose space is already open (a tmux session named after the folder) creates nothing: the panel only opens that space, with no new window and no Claude started. The owner picks the folder precisely to get a new Claude there, so the dialog silently does less than asked (GitHub issue [#195](https://github.com/SantiagoSchez/tmux-web-bridge/issues/195)).

## What Changes

- `openProject` (the tree action behind «Nuevo espacio» on a folder) makes a new window in the folder's space when that space is already open: in the folder, running the machine's command, as «Nueva ventana» on a folder does. It answers `{ window, pane }`, and the panel opens that window.
- The same applies wherever `openProject` runs: «Abrir esta» of «Otra carpeta» on a folder already of the machine, and «Nueva aquí…» inside a folder with subfolders when the new folder's name is one whose space is open.
- `openProject` still answers `{ session }` when it makes a new space. The `created` flag of its answer goes away: no client reads it.
- Launching a task or a worktree in an open space already makes a new window there; that does not change.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `new-space-dialog`: a new requirement, «A folder whose space is open opens in a new window of that space».

## Impact

- Layers: `server` (`server/src/actions.ts`, `shared/types.ts` only if the answer's type is declared there; it is not today). `web` needs no change: the dialog's `run` in `web/src/components/Dialogs.tsx` already opens an answer that carries `window`.
- Contract: the answer of the `openProject` tree action becomes `{ session }` for a new space and `{ window, pane }` for an open one; `{ session, created }` is gone. Its only consumer is the panel's «Nuevo espacio» dialog, shipped with the hub in the same version, so nothing outside the repository depends on it.
- No external service, environment variable, data model or migration changes.

## Non-goals

- Asking the owner whether to reuse the open space or make another one: a folder's space stays one per folder, named after it.
- Changing how a space gets its name, or what happens when the open space of that name was started in another folder: the new window opens in the folder picked, in the space of that name.
- Changing «Nueva ventana», tasks, scheduled messages or worktree launches.
