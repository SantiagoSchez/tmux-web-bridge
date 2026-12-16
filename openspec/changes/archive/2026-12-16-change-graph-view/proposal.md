# Proposal

Issue: [#208 Vista de grafo de un cambio OpenSpec en la ventana](https://github.com/SantiagoSchez/tmux-web-bridge/issues/208)

## Why

The «☑ 7/23 (30 %)» button of a window's header says how much of an OpenSpec change is ticked, and opens its `tasks.md`: a long list that does not show at a glance which phase the change is in, which review rounds it went through or which findings are still open. The harness already keeps all of that in the repository (the groups of `tasks.md` with their `ka-step` markers, the change's artifacts, and `review.json` with each round and each finding, the round that opened it and the one that fixed it).

## What Changes

- The header's «☑» button of a change opens the window's tab «Cambios» (one per window) with that change's graph expanded, instead of its `tasks.md`. **BREAKING** for the owner's habit only: each group's tasks are one tap away in the graph.
- The tab lists, as rows, the active changes of the pane's worktree and the changes archived on its branch («Archivado» and its date), so a finished worktree not removed yet still shows its graph; each row expands or collapses its graph. Other worktrees of the repository do not show.
- The graph lays the change out in four lanes: «Plan» (proposal, design, specs and tasks, each present or missing), «Implementación» (the task groups of `tasks.md` that carry no `ka-step` marker of the review or the closing, and steps 1 to 5), «Revisión» (step 6, each review round of `review.json`, each reset or extension of its budget and every finding, nitpicks included) and «Cierre» (steps 7 to 10). Each group shows its state («Hecho», «En curso», «Pendiente») and its ticked checkboxes; each round its source and its findings by severity; each finding its id, severity, title and state («Abierto», «Corregido», «Retirado», «Descartado»).
- Edges join the groups in the order of `tasks.md`, each round with the next one, each round with the findings it opened, and each fixed finding with the round that verified the fix.
- Tapping a group shows, in a details panel of the tab, only that group's tasks of `tasks.md`, rendered as Markdown with their checkboxes, never the whole raw file. Tapping a finding shows its details with a button that opens its file at its line; tapping a round shows its facts and the findings it opened, found fixed and left open; tapping a budget mark shows its reason; tapping an artifact opens it rendered. The phone's back button closes the panel before the tab.
- The graph scrolls in both directions, with each lane's name whole at its left, and zooms with buttons («100 %» and «Ajustar» among them), with a two-finger pinch on a touch screen, and with the wheel or a trackpad on a computer, around the fingers or the pointer; dragging with the mouse pans it.
- While the tab shows, the changes are read again every 15 seconds and whenever their progress, as the hub already reports it for the pane, changes.
- A new read-only REST route, `GET /api/openspec/changes`, returns the graph of each active and branch-archived change of the pane's worktree, read on the machine in one shell script.
- The README describes the graph instead of saying the «☑» button opens `tasks.md`, and, at the owner's request, catches up with what earlier releases changed and it missed: «Abrir carpeta» of the viewer, of a folder's tab and of each row of «Archivos»; the «..» row, entering a folder and «Volver a la carpeta del proyecto» of «Archivos»; one-window spaces named after their window; `stream-deck-plugin/` in the folders table; and every `scripts/test-*.sh` in «Desarrollo».

Layers: `server` (the route, the shell script and its parser), `web` (the tab, the graph view, the header button), and `shared` (the types, the parsing of `tasks.md` and `review.json` into the graph, and its layout, tested from `server`). One new web dependency, `@use-gesture/vanilla`, recognises the pinch. No external service is touched: everything is read from the machine's repository over the existing SSH connection.

Contract changes:

- New REST route `GET /api/openspec/changes?host&window&pane` with its result type `ChangesResult` in `shared/types.ts`.
- `FileScreen` of `web/src/windowTabs.ts` gains the kind `change`; it is panel-internal state, not a payload.
- No websocket message, stored data or environment variable changes.

## Non-goals

- Dependencies between tasks or between changes beyond the order `tasks.md` and `review.json` already give; nothing is written into the repository.
- A global view of every change of every machine, and any change to the «Tareas» board or its queue.
- Editing from the graph (ticking a task, withdrawing a finding): it only reads and opens files.
- The repository's other worktrees, changes archived before the branch left its base, and `review.json` of a version other than 1 (the graph then shows its groups and artifacts without the «Revisión» rounds).
- Linking the pull request to its page on GitHub.

## Capabilities

### New Capabilities

- `change-graph`: the tab «Cambios» of a window with the graphs of its worktree's active and branch-archived changes, their lanes, nodes, edges and what tapping each node opens, the zoom and the gestures, and how it stays current.

### Modified Capabilities

- `change-progress`: the requirement «The open window's header opens each change's tasks» changes: the header's button opens the change's graph instead of its `tasks.md`.

## Impact

- `shared/types.ts`: `ChangesResult`, `ChangeEntry` and the graph's nodes and edges.
- `shared/change-graph.ts` (new): parsing `tasks.md` into groups, building the nodes and edges from the groups, the artifacts and `review.json`, and laying them out in lanes; tested in `server/src/change-graph.test.ts`.
- `server/src/change-graph.ts` (new): the shell script that reads the worktree's active and branch-archived changes, reusing `CONFIG_FILE` and the branch base of `files.ts` (`BRANCH_BASE_SCRIPT`, exported); tested by running the script against a temporary repository.
- `server/src/index.ts`: the route.
- `web/src/windowTabs.ts`, `web/src/components/WindowTabs.tsx`: the `change` tab, one per window.
- `web/src/menus.ts`: «Cambios de OpenSpec» in the window's menu.
- `web/src/components/ChangeGraph.tsx` (new), `web/src/components/WindowView.tsx`, `web/src/styles.css`: the view, its details panel, its zoom and the header button.
- `web/package.json`: the dependency `@use-gesture/vanilla`, for the pinch only, loaded with the graph's view.
- `README.md`: the user-facing description of the graph and the catch-up above.
- `web/src/backButton.ts`: the details panel as a layer the back button closes.
- `docs/FEATURES.md`, the changelog, and the web standards' list of `shared/` modules tested from `server`.
