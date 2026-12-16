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

Goals: read the whole state of the changes of a pane's worktree on demand when its tab shows, build the graph in tested pure code, and render it with one small dependency, for the pinch only.

Non-goals: changing what `GitScanner` reads on every pass (it keeps counts only), and any write to the repository. See proposal.md, Non-goals.

## Decisions

### D1. A route read on demand, not more data in the scanner's pass

Context: the scanner runs for every pane folder at least every 15 s. Carrying every change's `tasks.md` text and findings there would multiply what every pass moves over SSH, for a view that is rarely open.

Decision: a read-only route, `GET /api/openspec/changes?host&window&pane`, runs one script on the machine when the tab asks, in the pane folder `paneFolders(host, window, pane)[0]` gives, as `/api/git/stat` does. The scanner is untouched.

Alternative: a `ServerMessage` pushed on each scanner pass. Rejected: every panel would receive every change's graph whether or not it shows one.

Consequences: the server standards' rule that folder reads go into the scanner's one script gets a sentence saying that a tab's on-demand reading is a route, like `/api/git/stat`.

### D2. One script prints the worktree's active and archived changes

Decision: `changesScript(cwd)` in `server/src/change-graph.ts`:

1. `cd` to the pane folder and `git rev-parse --show-toplevel` into `here`, printed as `T`; outside a repository it prints nothing. Without the harness configuration, checked through `CONFIG_FILE` of `harness-config.ts` with `top=$here` (the list's own check), it stops there.
2. The active changes: every folder of `openspec/changes/` but `archive`, in alphabetical order, at most 20, a name with a tab or a line break left out, as `CHANGES_SCRIPT` lists them.
3. The changes archived on the branch: the branch's base commit as `/api/git/stat` finds it (`BRANCH_BASE_SCRIPT`, exported from `server/src/files.ts` and shared with its `baseScript`: the branch it was created from, else origin's HEAD, `main` or `master`), then the folders under `openspec/changes/archive/` that `git diff --name-only --diff-filter=A <base>` adds (committed or staged) or that `git ls-files --others --exclude-standard` lists (archived and not committed yet), newest first by name, at most 10. On the base branch itself the base is HEAD, so the main checkout has none.
4. For each change, a `C\t<name>\t<archive folder or empty>` line, then an `A` line with the artifacts (`p` proposal, `d` design, `t` tasks, the number of `specs/*/spec.md`, `k` when `.openspec.yaml` holds `skip_specs: true`), its `tasks.md` as `L\t<line>` lines (its first 256 KB) and its `review.json` as one `X` line when it has at most `MAX_REVIEW` bytes, flattened as `CHANGES_SCRIPT` does.

An archived change's name is its folder without the `YYYY-MM-DD-` prefix and its date that prefix. `parseChangesView(out)` reads it into `ChangesResult`: the worktree's root and one `ChangeEntry` per change (name, folder path, archive date when archived, graph). Nothing the client sends reaches the script but the pane, so no name is checked or quoted from the request.

Alternative: one route per change. Rejected: the tab lists every change of the worktree, and one script reads them all in one SSH round trip.

### D3. The graph model is built on the hub from shared pure functions

Decision: `shared/change-graph.ts` holds:

- `parseTaskGroups(text)`: each `## ` heading starts a group (`## 3b. Title` gives number `3b`; a heading without `<n>.` has no number), with its `<!-- ka-step: N -->` marker when the next non-empty line holds it, its line number, its ticked and unticked checkboxes (the regexes of `CHANGES_SCRIPT`) and its section's text: the lines after the heading up to the next `## `, without the marker line and trimmed of blank lines at both ends, which the details panel renders (D8). Text before the first `## ` belongs to no group. A group without a number and without checkboxes is left out.
- `buildChangeGraph({ artifacts, tasks, review })`, `tasks` being the text of `tasks.md`, read with `parseTaskGroups`: the nodes and edges of the spec. Lane: step 6 is `review`, steps 7–10 and groups without a number are `closing`, the rest `implementation`; artifacts are `plan`. Group state: `done` when all are ticked, `doing` for the first group with an unticked checkbox, `pending` after it, `empty` without checkboxes. Rounds are read only from `review.json` version 1 (the guard style of `reviewState`), each with its source, mode, short commit and date; every finding, `NITPICK` included, each with its path, line, recorded reason, the round that opened it and the one that fixed it; a node per reset and per extension of `budget` (`reason`, `at`, `afterRound`), placed by an edge from its round to it and from it to the next round instead of the direct one; an edge dropped when an end is missing. The step 6 group, when present, gets an edge to the first round, so the rounds sit after it. A round's details sort the findings from those numbers: opened in it (`round`), found fixed in it (`fixedIn`), and still open from earlier rounds (opened before it and fixed after it, or still open).
- `layoutGraph(graph)`: a column per node, the longest path from a node without predecessors (edges always point forward: groups in file order, rounds by `n`, findings between the round that opened them and the one that fixed them); nodes of the same lane and column stack in rows; lanes stack in their fixed order, each as tall as its tallest column. It returns each node's column and row inside its lane and each lane's height in rows; the component turns them into pixels.

The hub sends the built graph (`ChangeGraph`: nodes and edges), not the raw text; the panel lays it out.

Alternative: a layout library. dagre (`@dagrejs/dagre`) ranks and orders nodes to cut crossings, but has no fixed horizontal lanes: it would mix «Plan», «Implementación» and «Revisión» nodes in one rank. elkjs has lane partitioning, but weighs over 1 MB and runs its layout in a worker. Rejected both: the graph is small, already ranked by its lanes and file order, and a longest-path pass gives the layout the lanes need.

### D4. The view is positioned HTML buttons over one SVG of edges

Decision: `web/src/components/ChangeGraph.tsx` renders the tab as a `TabPage` with `fill`: the graph and its details panel (D8). The graph is a scroll container holding a layer sized to the graph at the zoom (its width and height multiplied by the zoom) with an inner layer scaled with `transform: scale()` from its top left: an `<svg aria-hidden="true">` of cubic curves between node boxes, and an absolutely placed `<button>` per node with its accessible name (title and state). A node's tone (its state, or a finding's severity while open) sets its left border and its background: «doing», «blocking» and «open» mix their colour into the background (`color-mix`, 14 %), the done and closed tones take `--mantle` with `--subtext1` text (`--subtext0` falls under 4.5:1 on it in the light theme) instead of a lower opacity, which would drop the text's contrast, and the other tones keep `--base`. On a tinted node the top and foot lines take `--text` and the state chip a border of its colour instead of a fill, and a hovered done node `--text`; the plain chip takes `--text` and the top and foot lines of the other nodes `--subtext1`, as `--subtext1` on `--surface0` and `--subtext0` on `--base` fall under 4.5:1 in the light theme. A hovered node takes `--surface0`, its lines `--text` and its chip an outline of its tone (`--cg-tone`, green for done and closed) instead of a fill. A plan node whose file is missing (`aria-disabled`) is not dimmed: it shows as any pending node and keeps its background under the pointer. Every text of a node so keeps 4.5:1 in both themes, hovered or not. A graph opens scrolled to its right end, where the latest rounds and groups are, level with its rightmost node. When the selected node changes, a layout effect of the graph, run after the details panel is laid out, scrolls the node into the part of the graph that shows: the scroll container's box, less the panel when it lies over the tab (a phone), and within the list of rows; it scrolls the graph first and the list for what the graph cannot. While the panel lies over the tab, the list ends with an empty block as tall as the panel (`50cqh` of the list, whose height is the tab's), so that the list can always scroll a low node above it; on a wide screen the block is gone (`--cg-room: 0`). Each lane has a band at its top holding its name horizontally and without truncation, inside the scaled layer; a scroll listener keeps it at the left edge of the visible part by translating it by `scrollLeft / zoom`, since `position: sticky` inside a scaled layer does not follow the scroll. The scroll container is as tall as the graph at 100 %, at most the tab's height (`100cqh` of the rows' container) minus the padding and the row's head, so an expanded row at the top of the tab fills it and its zoom buttons stay at its bottom; the zoom never changes it, and scales what is inside it. A lane's name is counter-scaled (`scale(1 / zoom)` from its top left) so it keeps its size, and its band is `LANE_HEAD / zoom` graph units tall, so it keeps its height on screen at any zoom. The zoom (0.25 to 2; the buttons step by 0.1, «100 %» sets 1 around the centre, «Ajustar» = tab width over graph width, clamped; the wheel and a pinch are continuous, D9) lives in the state of each graph, so it lasts while the tab is mounted. A node that takes the keyboard focus is scrolled into view with `scrollIntoView({ block: 'nearest', inline: 'nearest' })`, which native scrolling allows. States are text inside the node («Hecho», «En curso»…) plus a theme colour from `:root` custom properties.

Alternative: draw the nodes in the SVG. Rejected: SVG text does not wrap titles, and buttons give focus and keyboard for free.

### D5. A window has one tab «Cambios»

Decision: a `FileScreen` kind `{ kind: 'change'; name: string; at?: number }`; `holds` matches any tab of that kind, as for the explorer, and opening it again replaces its `name` and `at` and its origin, so the tab expands that change and scrolls to it. Each new `at` reads the changes again at once, and only a reading started after it expands and scrolls to the asked change, so a reading of the worktree the pane was on before cannot take it. When a reading's worktree root differs from the previous reading's (the tab opened from a pane of another worktree, or the pane's Claude moved to another worktree), the expanded set, the zooms and the details start over; a reading of the same worktree from another pane keeps them. Its tab is titled «Cambios» with a «☑» icon. `openChange(origin, name)` in `web/src/components/Files.tsx`, beside `openChanges`, opens it through `openInTab`. The header button calls it, and the window's menu (`windowMenu` of `web/src/menus.ts`) has «Cambios de OpenSpec» for a pane with `git`, which calls it with the pane's first active change or none: a finished worktree has no header button, and its archived change is reached from there.

### D6. The tab reads again on show, every 15 s, and when the hub's counts change

Decision: while its tab is the one shown in the open window and the page is visible, the component fetches on show, every 15 s, and when the `ChangeProgress[]` of the origin pane (from `hosts`) serialises differently from the last one seen. A failed fetch keeps the last result and shows the error as a line over the rows. A change that leaves the list takes its row and its expanded state with it; one archived on the branch keeps its row, keyed by its name, expanded or not as it was.

Consequences: a Claude turn that ticks a task reaches the graph about a second after the turn ends, through the scanner's re-read on state change.

### D7. Only the session's worktree, its changes as rows

Context: the owner's review dropped the repository's other worktrees: the tab shows only the worktree of the pane it was opened from.

Decision: the tab renders one row per `ChangeEntry`: a toggle with the change's name, its `ChangeProgress` facts (`changeFacts`, as the list writes them) or «Archivado · <date>», and, expanded, its `GraphCanvas` with its own zoom. The set of expanded names starts with the screen's `name` (or the only change) and gains it again each time the screen's `at` changes, which also scrolls that row into view. `windowsInFolder`, `WorktreeChanges` and the `worktree` parameter are removed with the rows of other worktrees.

### D8. A node's details show in a panel of the tab; only an artifact opens a file

Context: the owner wants a group's tasks, not the whole `tasks.md` in the file viewer.

Decision: tapping a group, a round or a finding sets the tab's selected node; a details panel, inside the tab's `TabPage`, shows it. A group shows its number, title, state and its section's text (D3) through `Markdown` of `web/src/components/Markdown.tsx`, whose sanitising keeps a task list's checkboxes; a finding its facts and a button that calls `openFile(origin, '<root>/<path>', line)`; a round its facts and its findings in three lists (opened, found fixed, still open; D3) as buttons that select them; a budget mark its reason and date. An artifact opens with `openFile` (rendered Markdown) or `openExplorer` (`specs`), with no panel. On a wide tab (container query, from 720 px, as the explorer) the panel is a column at the right of the rows; narrower, it covers the lower half of the tab. Its × button, Escape and the back button close it. The node picked keeps the name of its change: each reading replaces it with the same node of the same change read again, and closes it when the node or the change is gone or the change's row collapses; a failed reading keeps it. Escape closes it from a capture listener with the explorer's guards: only while the tab shows, no drop-down is open and no sheet, dialog, search or «Tareas» layer is over it.

The panel is a layer of the back button with the tab as its owner, like the explorer's preview. That list stops being the explorer's only: `explorerPreviews`, `ExplorerPreview` and `closeExplorerPreview` of `web/src/windowTabs.ts` become `previewLayers`, `PreviewLayer` and `closePreviewLayer`, with every user (`Explorer.tsx`, `backButton.ts`) and the web standards' mention updated in this change, and no alias. `backButton.ts` counts a preview layer only while its owner is open (the dialog, the sheet or the tab shown), so a layer kept by a hidden tab, which keeps its state, has no history entry and never makes `closeTop()` look for an owner that is not on top; and its `popstate` loop stops when `closeTop()` closes nothing, so no other miscount can hang the page.

Alternative: open `tasks.md` at the group's line. Rejected by the owner: it shows the whole raw file.

Consequences: the payload carries each group's section text, bounded by the 256 KB read of `tasks.md`.

### D9. The pinch comes from `@use-gesture/vanilla`; the wheel zooms and a mouse drag pans

Context: pinching has to work on iOS Safari (touch events), Android Chrome (pointer and touch events) and Safari on a Mac trackpad (`gesturestart`/`gesturechange`, not wheel events), and the panel's viewport lets the browser zoom the page. The owner wants the wheel to zoom and a mouse drag to pan, as in a map. A mouse wheel and a trackpad's two-finger scroll both arrive as `wheel` events, which no browser tells apart reliably; the owner chose that both zoom.

Decision: add `@use-gesture/vanilla` (10.3.1, with its only dependency `@use-gesture/core`) to `web`, imported dynamically by the graph view the first time it mounts; a `PinchGesture` on the scroll container gives the scale and the origin from touch and Safari's gesture events. The component handles `wheel` itself (non-passive, `preventDefault`): every wheel event, with or without Ctrl, zooms by `exp(-clamp(deltaY, ±50) / 250)` around the pointer; `deltaX` is ignored. A `pointerdown` of a mouse's main button starts a drag that, past 4 px, pans by setting `scrollLeft`/`scrollTop`, captures the pointer, shows the grabbing cursor and swallows the `click` that ends it, so the node under it is not tapped. A move with the main button no longer held (`buttons & 1` is 0, as after a release outside the graph before the drag captured the pointer) drops the drag without panning. Each zoom step clamps the zoom and moves the scroll so that the graph point under the origin stays under it, as far as the scroll can go: below 100 % the graph is shorter than its fixed box (D4), drawn from the box's top, so there is nothing to scroll and the point moves with the graph. Vertically, the lanes' name bands keep 16 px on screen while the rest scales (D4), so the new offset comes from `zoomOffsetY` of `shared/change-graph.ts`: it finds the lane under the point, keeps its offset inside the band as it is, scales its offset below the band, and adds the bands and scaled lanes above it. One finger keeps native scrolling. The container sets `touch-action: pan-x pan-y`, so the browser pans the graph and never zooms the page from it.

Alternatives: `@panzoom/panzoom`, which pans and zooms with a transform. Rejected: replacing native scrolling loses momentum, scroll bars and keyboard focus scrolling. Telling a mouse from a trackpad by the wheel's deltas. Rejected by the owner: it guesses wrong on smooth-scrolling mice and some trackpads.

Consequences: one small dependency (about 40 KB unpacked) in a chunk only the graph loads; a trackpad's two-finger scroll zooms instead of scrolling, and panning there is a click and drag.

## Risks / Trade-offs

- [A long `tasks.md` or many findings make a wide graph] → zoom and «Ajustar», both-way scroll; `tasks.md` read up to 256 KB.
- [The harness changes `review.json` or its markers] → only version 1 is read, and a missing marker places a group in «Implementación»; groups and artifacts still show.
- [A fix group (`3b`) sits before group 4 by file order, though it happened after the review] → accepted: the graph follows the file's order; the round and finding edges carry the review's own history.
- [A folder name crafted to break the script's lines] → the request carries no name, only the pane; the script skips names with tabs or line breaks, as `CHANGES_SCRIPT` does.
- [A worktree with many archived changes or long `tasks.md` files makes a big reply] → at most 20 active and 10 archived changes, each `tasks.md` read up to 256 KB.
- [Transform scaling blurs text at odd zooms] → an integer-pixel layer size; the buttons step by 0.1.
- [`touch-action: pan-x pan-y` with a pinch library behaves differently between iOS and Android] → checked with phone emulation during the implementation; the owner's check on real phones is listed for the human review.
- [`@use-gesture` has had no release since 2024] → it is stable, has no browser API it depends on that has changed, and the view only uses its pinch; replacing it touches one effect of one component.

## Migration Plan

No data or deployment step: the route and the tab ship with the hub. Rollback is reverting the release.
