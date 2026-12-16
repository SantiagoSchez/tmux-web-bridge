# Design

## Context

See proposal.md (Why). Today:

- `GitScanner` (`server/src/git.ts`) runs one script for every pane folder apart from the poll and, once per repository top folder with `.claude/ka.json`, `CHANGES_SCRIPT` of `server/src/change-progress.ts`, which prints an `S` line per active change (ticked and unticked checkboxes, `tasks.md` and `proposal.md` present) and an `R` line with its `review.json` flattened to one line; `parseChanges` turns them into `ChangeProgress[]` on each `PaneInfo.changes`. Only counts reach the panel.
- The window header (`web/src/components/WindowView.tsx`) renders a `.wv-changes` button per change with tasks, which calls `openFile(origin, '<change>/tasks.md')`.
- What a window opens is a tab (`openTab` of `web/src/windowTabs.ts`, `FileScreen` kinds `file`, `dir`, `changes`, `diff`), rendered by `TabPanels` (`web/src/components/WindowTabs.tsx`), every tab mounted and the hidden ones `inert`.
- `parseWorktrees` of `server/src/actions.ts` parses `git worktree list --porcelain` for «Nuevo espacio».
- `review.json` version 1 holds `rounds[]` (`n`, `budgetRound`, `source`: `pre-pr`, `review-pr`, `human`, `manual`, `e2e`, `conflict`…, `counted`, `counts` by severity) and `findings[]` (`id`, `severity`, `title`, `path`, `line`, `round` and `fixedIn` as round numbers `n`, `state`: `open`, `fixed`, `withdrawn`, `dropped`).
- `web` has no test runner: pure logic it needs lives in `shared/` and is tested from `server/src/<module>.test.ts` (web standards, Testing).

## Goals / Non-Goals

Goals: read one change's whole state on demand when its tab shows, build the graph in tested pure code, and render it with one small dependency, for the pinch only.

Non-goals: changing what `GitScanner` reads on every pass (it keeps counts only), and any write to the repository. See proposal.md, Non-goals.

## Decisions

### D1. A route read on demand, not more data in the scanner's pass

Context: the scanner runs for every pane folder at least every 15 s. Carrying every change's `tasks.md` text and findings there would multiply what every pass moves over SSH, for a view that is rarely open.

Decision: a read-only route, `GET /api/openspec/change?host&window&pane&change[&worktree]`, runs one script on the machine when the tab asks, in the pane folder `paneFolders(host, window, pane)[0]` gives, as `/api/git/stat` does. The scanner is untouched.

Alternative: a `ServerMessage` pushed on each scanner pass. Rejected: every panel would receive every change's graph whether or not it shows one.

Consequences: the server standards' rule that folder reads go into the scanner's one script gets a sentence saying that a tab's on-demand reading is a route, like `/api/git/stat`.

### D2. One script prints the worktrees, their changes and the asked change

Decision: `changeGraphScript(cwd, change, worktree?)` in `server/src/change-graph.ts`:

1. `cd` to the pane folder and `git rev-parse --show-toplevel` into `here`; outside a repository it prints nothing.
2. `W` blocks: the output of `git worktree list --porcelain`.
3. For each listed worktree that is not bare or prunable, `top=<it>` and `CHANGES_SCRIPT` inside a loop, so each worktree's active changes come out as the `S`/`R` lines `parseChanges` already reads, keyed by top folder.
4. The root of the asked change: the `worktree` parameter when it equals one of the listed worktree paths (compared in the script), else `here`; a `worktree` that matches none prints `E\tworktree` and stops. The harness configuration is checked in that root through `CONFIG_FILE` of `harness-config.ts` (with `top` set to it), the same check the list's progress makes, so both agree on which changes are active.
5. Without `.claude/ka.json` at that root, or without the folder `openspec/changes/<change>/`, it prints `G` (gone). Otherwise an `A` line with the artifacts (`p` proposal, `d` design, `t` tasks, the number of `specs/*/spec.md`, `k` when `.openspec.yaml` holds `skip_specs: true`), the `tasks.md` text as `L\t<line>` lines (its first 256 KB), and the `review.json` as one `X` line when it has at most `MAX_REVIEW` bytes, flattened as `CHANGES_SCRIPT` does.

`change` is checked on the server against `^[A-Za-z0-9][A-Za-z0-9._-]*$` and not `archive`; `change` and `worktree` reach the script only through `shQuote`/`shPath`. `parseChangeGraph(out)` reads it into `ChangeGraphResult`.

Alternative: two routes (the graph, the worktrees). Rejected: two SSH round trips per reading of the same repository.

### D3. The graph model is built on the hub from shared pure functions

Decision: `shared/change-graph.ts` holds:

- `parseTaskGroups(text)`: each `## ` heading starts a group (`## 3b. Title` gives number `3b`; a heading without `<n>.` has no number), with its `<!-- ka-step: N -->` marker when the next non-empty line holds it, its line number, its ticked and unticked checkboxes (the regexes of `CHANGES_SCRIPT`) and its section's text: the lines after the heading up to the next `## `, without the marker line and trimmed of blank lines at both ends, which the details panel renders (D8). Text before the first `## ` belongs to no group. A group without a number and without checkboxes is left out.
- `buildChangeGraph({ artifacts, tasks, review })`, `tasks` being the text of `tasks.md`, read with `parseTaskGroups`: the nodes and edges of the spec. Lane: step 6 is `review`, steps 7–10 and groups without a number are `closing`, the rest `implementation`; artifacts are `plan`. Group state: `done` when all are ticked, `doing` for the first group with an unticked checkbox, `pending` after it, `empty` without checkboxes. Rounds are read only from `review.json` version 1 (the guard style of `reviewState`), each with its source, mode, short commit and date; findings with severity `NITPICK` left out, each with its path, line and recorded reason; an edge dropped when an end is missing. The step 6 group, when present, gets an edge to the first round, so the rounds sit after it.
- `layoutGraph(graph)`: a column per node, the longest path from a node without predecessors (edges always point forward: groups in file order, rounds by `n`, findings between the round that opened them and the one that fixed them); nodes of the same lane and column stack in rows; lanes stack in their fixed order, each as tall as its tallest column. It returns each node's column and row inside its lane and each lane's height in rows; the component turns them into pixels.

The hub sends the built graph (`ChangeGraph`: nodes and edges), not the raw text; the panel lays it out.

Alternative: a layout library. dagre (`@dagrejs/dagre`) ranks and orders nodes to cut crossings, but has no fixed horizontal lanes: it would mix «Plan», «Implementación» and «Revisión» nodes in one rank. elkjs has lane partitioning, but weighs over 1 MB and runs its layout in a worker. Rejected both: the graph is small, already ranked by its lanes and file order, and a longest-path pass gives the layout the lanes need.

### D4. The view is positioned HTML buttons over one SVG of edges

Decision: `web/src/components/ChangeGraph.tsx` renders the tab as a `TabPage` with `fill`: the graph and its details panel (D8). The graph is a scroll container holding a layer sized to the graph at the zoom (its width and height multiplied by the zoom) with an inner layer scaled with `transform: scale()` from its top left: an `<svg aria-hidden="true">` of cubic curves between node boxes, and an absolutely placed `<button>` per node with its accessible name (title and state). Lane names sit in a column outside the scaled layer, `position: sticky; left: 0`, each as tall as its lane at the zoom. The zoom (0.25 to 2; the buttons step by 0.1, «Ajustar» = tab width over graph width, clamped; a pinch is continuous, D9) lives in the component's state, so it lasts while the tab is mounted. A node that takes the keyboard focus is scrolled into view with `scrollIntoView({ block: 'nearest', inline: 'nearest' })`, which native scrolling allows. States are text inside the node («Hecho», «En curso»…) plus a theme colour from `:root` custom properties.

Alternative: draw the nodes in the SVG. Rejected: SVG text does not wrap titles, and buttons give focus and keyboard for free.

### D5. A window has one tab per change

Decision: a `FileScreen` kind `{ kind: 'change'; name: string }`; `holds` matches the same `name`; its tab is titled with the name and a «☑» icon. `openChange(origin, name)` in `web/src/components/Files.tsx`, beside `openChanges`, opens it through the same `openInTab`. The header button calls it instead of `openFile`.

### D6. The tab reads again on show, every 15 s, and when the hub's counts change

Decision: while its tab is the one shown in the open window and the page is visible, the component fetches on show, every 15 s, and when the `ChangeProgress` of its change on the origin pane (from `hosts`) serialises differently from the last one seen. A failed fetch keeps the last result and shows the error as a line over the graph; a `gone` result replaces the graph with «<name> ya no es un cambio activo».

Consequences: a Claude turn that ticks a task reaches the graph about a second after the turn ends, through the scanner's re-read on state change.

### D7. The other worktrees and changes are rows under the graph; expanding fetches the same route

Decision: the result carries every worktree with its folder, branch and active changes. The component lists every worktree but the change's own, then the own worktree's other changes, as rows. A change of a row is a toggle; expanded, it renders a nested `ChangeGraph` body fetched with `worktree=<its folder>`, without its own rows of worktrees. Its nodes open files by absolute path from the same window, which `/api/files` resolves as is. The windows of a row come from `windowsInFolder(sessions, folder, worktrees)` in `shared/change-graph.ts`: every window of the same machine with a pane whose `path` is the folder or under it and under no other worktree of the list nested inside it (a linked worktree under the main checkout, as `.claude/worktrees/<name>`), once each, in the list's order; each is a button calling `openWindow`, with its state from `STATE_LABEL`.

### D8. A node's details show in a panel of the tab; only an artifact opens a file

Context: the owner wants a group's tasks, not the whole `tasks.md` in the file viewer.

Decision: tapping a group, a round or a finding sets the tab's selected node; a details panel, inside the tab's `TabPage`, shows it. A group shows its number, title, state and its section's text (D3) through `Markdown` of `web/src/components/Markdown.tsx`, whose sanitising keeps a task list's checkboxes; a finding its facts and a button that calls `openFile(origin, '<root>/<path>', line)`; a round its facts and its findings as buttons that select them. An artifact opens with `openFile` (rendered Markdown) or `openExplorer` (`specs`), with no panel. On a wide tab (container query, from 720 px, as the explorer) the panel is a column at the right of the graph; narrower, it covers the lower half of the graph. Its × button, Escape and the back button close it. The node picked keeps the key of its graph (the tab's own, or `<worktree>#<change>` of an expanded row): each reading of that graph, the tab's own or one an expanded row reports through `onResult`, replaces it with the same node read again, and closes it when the node is gone, the change is gone, the row's reading fails or the row collapses. Escape closes it from a capture listener with the explorer's guards: only while the tab shows, no drop-down is open and no sheet, dialog, search or «Tareas» layer is over it.

The panel is a layer of the back button with the tab as its owner, like the explorer's preview. That list stops being the explorer's only: `explorerPreviews`, `ExplorerPreview` and `closeExplorerPreview` of `web/src/windowTabs.ts` become `previewLayers`, `PreviewLayer` and `closePreviewLayer`, with every user (`Explorer.tsx`, `backButton.ts`) and the web standards' mention updated in this change, and no alias. `backButton.ts` counts a preview layer only while its owner is open (the dialog, the sheet or the tab shown), so a layer kept by a hidden tab, which keeps its state, has no history entry and never makes `closeTop()` look for an owner that is not on top; and its `popstate` loop stops when `closeTop()` closes nothing, so no other miscount can hang the page.

Alternative: open `tasks.md` at the group's line. Rejected by the owner: it shows the whole raw file.

Consequences: the payload carries each group's section text, bounded by the 256 KB read of `tasks.md`.

### D9. The pinch comes from `@use-gesture/vanilla`; scrolling stays native

Context: pinching has to work on iOS Safari (touch events), Android Chrome (pointer and touch events), Safari on a Mac trackpad (`gesturestart`/`gesturechange`, not wheel events) and Chrome and Firefox on a trackpad or Ctrl+wheel (`wheel` with `ctrlKey`). Each source needs its own handling, and the panel's viewport lets the browser zoom the page.

Decision: add `@use-gesture/vanilla` (10.3.1, with its only dependency `@use-gesture/core`) to `web`, imported dynamically by the graph view the first time it mounts. A `PinchGesture` on the scroll container gives the scale and the origin from every source above. On each step the component sets the new zoom, clamped, and moves `scrollLeft`/`scrollTop` so that the graph point under the origin stays under it. One finger and the wheel alone keep scrolling natively, with momentum, scroll bars and focus scrolling. The container sets `touch-action: pan-x pan-y`, so the browser pans the graph and never zooms the page from it, and the gesture's `preventDefault` stops Safari's page gesture and Ctrl+wheel's browser zoom over the graph.

Alternatives: `@panzoom/panzoom`, which pans and zooms with a transform. Rejected: replacing native scrolling loses momentum, scroll bars and keyboard focus scrolling, and the sticky lane names would need their own sync. Hand-written listeners for the four sources. Rejected: four code paths to keep in step with browser quirks that the library already handles.

Consequences: one small dependency (about 40 KB unpacked) in a chunk only the graph loads.

## Risks / Trade-offs

- [A long `tasks.md` or many findings make a wide graph] → zoom and «Ajustar», both-way scroll; `tasks.md` read up to 256 KB.
- [The harness changes `review.json` or its markers] → only version 1 is read, and a missing marker places a group in «Implementación»; groups and artifacts still show.
- [A fix group (`3b`) sits before group 4 by file order, though it happened after the review] → accepted: the graph follows the file's order; the round and finding edges carry the review's own history.
- [A path or a change name crafted to break the script's lines] → the change name is checked on the server, the worktree must equal a listed one, and every value is quoted; `CHANGES_SCRIPT` already skips names with tabs or line breaks.
- [Transform scaling blurs text at odd zooms] → an integer-pixel layer size; the buttons step by 0.1.
- [`touch-action: pan-x pan-y` with a pinch library behaves differently between iOS and Android] → checked with phone emulation during the implementation; the owner's check on real phones is listed for the human review.
- [`@use-gesture` has had no release since 2024] → it is stable, has no browser API it depends on that has changed, and the view only uses its pinch; replacing it touches one effect of one component.

## Migration Plan

No data or deployment step: the route and the tab ship with the hub. Rollback is reverting the release.
