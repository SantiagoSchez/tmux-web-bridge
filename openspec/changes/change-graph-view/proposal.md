# Proposal

Issue: [#208 Vista de grafo de un cambio OpenSpec en la ventana](https://github.com/SantiagoSchez/tmux-web-bridge/issues/208)

## Why

The «☑ 7/23 (30 %)» button of a window's header says how much of an OpenSpec change is ticked, and opens its `tasks.md`: a long list that does not show at a glance which phase the change is in, which review rounds it went through or which findings are still open. The harness already keeps all of that in the repository (the groups of `tasks.md` with their `ka-step` markers, the change's artifacts, and `review.json` with each round and each finding, the round that opened it and the one that fixed it), and the owner often runs several worktrees of the same repository in parallel without a view of how each one stands.

## What Changes

- The header's «☑» button of a change opens, as a tab of the window, a graph of that change instead of its `tasks.md`. **BREAKING** for the owner's habit only: each group's tasks are one tap away in the graph.
- The graph lays the change out in four lanes: «Plan» (proposal, design, specs and tasks, each present or missing), «Implementación» (the task groups of `tasks.md` that carry no `ka-step` marker of the review or the closing, and steps 1 to 5), «Revisión» (step 6, each review round of `review.json` and each finding that is not a nitpick) and «Cierre» (steps 7 to 10). Each group shows its state («Hecho», «En curso», «Pendiente») and its ticked checkboxes; each round its source and its findings by severity; each finding its id, severity, title and state («Abierto», «Corregido», «Retirado», «Descartado»).
- Edges join the groups in the order of `tasks.md`, each round with the next one, each round with the findings it opened, and each fixed finding with the round that verified the fix.
- Tapping a group shows, in a details panel of the tab, only that group's tasks of `tasks.md`, rendered as Markdown with their checkboxes, never the whole raw file. Tapping a finding shows its details with a button that opens its file at its line; tapping a round shows its facts and findings; tapping an artifact opens it rendered. The phone's back button closes the panel before the tab.
- The graph scrolls in both directions and zooms with buttons, with a two-finger pinch on a touch screen, and with a trackpad pinch or Ctrl and the wheel on a computer, around the fingers or the pointer.
- Under the graph, the other worktrees of the repository (and the main checkout, when the window works in a linked worktree), and the other active changes of the window's own worktree, show as collapsed lanes: the worktree's name and branch, each active change with the facts the list already writes («7/23 (30 %) · PR #74 · ronda 2/3 · 1 bloqueante»), and the panel's windows working in that worktree, each with its state, which open on a tap. Expanding a change's row shows its graph in place.
- While the tab shows, the graph is read again every 15 seconds and whenever the change's progress, as the hub already reports it for the pane, changes.
- A new read-only REST route, `GET /api/openspec/change`, returns the graph of one change and the summary of the other worktrees, read on the machine in one shell script.
- The README describes the graph instead of saying the «☑» button opens `tasks.md`, and, at the owner's request, catches up with what earlier releases changed and it missed: «Abrir carpeta» of the viewer, of a folder's tab and of each row of «Archivos»; the «..» row, entering a folder and «Volver a la carpeta del proyecto» of «Archivos»; one-window spaces named after their window; `stream-deck-plugin/` in the folders table; and every `scripts/test-*.sh` in «Desarrollo».

Layers: `server` (the route, the shell script and its parser), `web` (the tab, the graph view, the header button), and `shared` (the types, the parsing of `tasks.md` and `review.json` into the graph, and its layout, tested from `server`). One new web dependency, `@use-gesture/vanilla`, recognises the pinch. No external service is touched: everything is read from the machine's repository over the existing SSH connection.

Contract changes:

- New REST route `GET /api/openspec/change?host&window&pane&change[&worktree]` with its result type `ChangeGraphResult` in `shared/types.ts`.
- `FileScreen` of `web/src/windowTabs.ts` gains the kind `change`; it is panel-internal state, not a payload.
- No websocket message, stored data or environment variable changes.

## Non-goals

- Dependencies between tasks or between changes beyond the order `tasks.md` and `review.json` already give; nothing is written into the repository.
- A global view of every change of every machine, and any change to the «Tareas» board or its queue.
- Editing from the graph (ticking a task, withdrawing a finding): it only reads and opens files.
- Changes already archived, and `review.json` of a version other than 1 (the graph then shows its groups and artifacts without the «Revisión» rounds).
- Linking the pull request to its page on GitHub.

## Capabilities

### New Capabilities

- `change-graph`: the graph of an OpenSpec change shown in a window's tab, its lanes, nodes, edges and what tapping each node opens, how it stays current, and the collapsed lanes of the repository's other worktrees and changes.

### Modified Capabilities

- `change-progress`: the requirement «The open window's header opens each change's tasks» changes: the header's button opens the change's graph instead of its `tasks.md`.

## Impact

- `shared/types.ts`: `ChangeGraphResult` and its parts.
- `shared/change-graph.ts` (new): parsing `tasks.md` into groups, building the nodes and edges from the groups, the artifacts and `review.json`, and laying them out in lanes; tested in `server/src/change-graph.test.ts`.
- `server/src/change-graph.ts` (new): the shell script that reads the change and the worktrees' summaries, reusing `CHANGES_SCRIPT` and `parseChanges` of `change-progress.ts` and the porcelain parsing of `parseWorktrees`; tested by running the script against a temporary repository.
- `server/src/index.ts`: the route.
- `web/src/windowTabs.ts`, `web/src/components/WindowTabs.tsx`: the `change` tab.
- `web/src/components/ChangeGraph.tsx` (new), `web/src/components/WindowView.tsx`, `web/src/styles.css`: the view, its details panel, its zoom and the header button.
- `web/package.json`: the dependency `@use-gesture/vanilla`, for the pinch only, loaded with the graph's view.
- `README.md`: the user-facing description of the graph and the catch-up above.
- `web/src/backButton.ts`: the details panel as a layer the back button closes.
- `docs/FEATURES.md`, the changelog, and the web standards' list of `shared/` modules tested from `server`.
