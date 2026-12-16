# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/208-vista-de-grafo-de-un-cambio-openspec-en-la-ventana` from `master` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read the tests of every module the change touches against the spec deltas and the design, and write one line per module under this task: «tests up to date» or «tests updated/added in this change». Expected: `server/src/change-progress.test.ts` (`CHANGES_SCRIPT` and `parseChanges`, reused unchanged), `server/src/actions.test.ts` (`parseWorktrees`, reused), `server/src/window-tabs.test.ts` (`shared/window-tabs.ts`, unchanged), and `web/src/windowTabs.ts`, `web/src/components/WindowTabs.tsx`, `web/src/components/WindowView.tsx` (no test, the layer has no runner; checked by hand in 3c).
  - `server/src/change-progress.test.ts` (`reviewState`, `changeLine`): tests up to date.
  - `server/src/git.test.ts` (`CHANGES_SCRIPT` and `parseChanges`, run for real through `gitScript`): tests up to date.
  - `server/src/actions.test.ts` (`parseWorktrees`, through `listWorktrees`): tests up to date.
  - `server/src/window-tabs.test.ts` (`shared/window-tabs.ts`): tests up to date.
  - `server/src/change-graph.test.ts`: tests added in this change (3, 3b).
  - `web/src/windowTabs.ts`, `web/src/components/WindowTabs.tsx`, `web/src/components/WindowView.tsx`, `web/src/backButton.ts`, `web/src/components/Explorer.tsx`: no test, the layer has no runner; checked by hand in 3c.

## 3. The graph model in shared

- [x] 3.1 Write the failing tests of `parseTaskGroups` in `server/src/change-graph.test.ts` (design D3): numbered headings with and without `ka-step` markers, a lettered group (`3b`), a heading without a number with and without checkboxes, checkboxes at any indentation and with `X`, text before the first heading, each group's line number, and each group's section text without its marker line and with its notes. Verify they fail for the missing module.
- [x] 3.2 Write the failing tests of `buildChangeGraph`, one per scenario of the requirements «The graph lays a change out in four lanes», «The plan lane shows each artifact present or missing», «Each task group shows its state and its progress», «The review lane shows each round and its findings» and «Edges follow the order of the work and of the review» of the `change-graph` delta, plus each round's source, mode, short commit and date and each finding's path, line and reason, and a `review.json` with malformed fields (a finding without `round`, a round without `n`). Verify they fail.
- [x] 3.3 Write the failing tests of `layoutGraph` (every edge goes to a later column; nodes of one lane and column stack; lanes keep their order and take the height of their tallest column) and of `windowsInFolder` (a pane in the folder, a pane under it, a pane in a sibling folder whose name starts the same, a window with two panes listed once). Verify they fail.
- [x] 3.4 Add the types `ChangeGraph`, `ChangeGraphNode`, `ChangeGraphEdge`, `ChangeGraphResult` and `WorktreeChanges` to `shared/types.ts`, and implement `shared/change-graph.ts`; verify `pnpm --filter server test` passes and see each new test fail when its clause is broken.
- [x] 3.5 Commit the group with `/ka:commit`, with the change's OpenSpec artifacts, once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 3b. The route and its script

- [x] 3b.1 Write the failing tests of `changeGraphScript` and `parseChangeGraph` in `server/src/change-graph.test.ts`, running the script with `/bin/sh` against a temporary `HOME` with real git repositories (an explicit `{ PATH, HOME }` environment, as `git.test.ts` does), design D2: a main checkout and two linked worktrees with `.claude/ka.json`, each with its changes; the asked change read from the pane's worktree with its artifacts, `tasks.md` and `review.json`; the same change read through `worktree=<another worktree>`; a `worktree` that is not one of the repository's (`E`); a change folder that does not exist and a repository without `.claude/ka.json` (`G`); a `skip_specs: true` `.openspec.yaml`; a `review.json` over `MAX_REVIEW`; a worktree path with a quote in it. Verify they fail.
- [x] 3b.2 Implement `server/src/change-graph.ts` (reusing `CHANGES_SCRIPT`, `parseChanges` and `parseWorktrees`; every value quoted with `shQuote`/`shPath`), and the route `GET /api/openspec/change` in `server/src/index.ts` under the git section: host checked, `change` against `^[A-Za-z0-9][A-Za-z0-9._-]*$` and not `archive` (400 otherwise), the pane folder from `paneFolders`, a failed script as a 502 that names the machine. Verify `pnpm --filter server test` passes and see each new test fail when its clause is broken.
- [x] 3b.3 Boot smoke test: start an isolated hub (its own `TMUX_TMPDIR`, a `tmux` wrapper running `-f /dev/null` with `TMUX` and `TMUX_PANE` unset, as the testing standards say), wait for its ready log line, call `GET /api/openspec/change` on a pane of a throwaway repository with a change and check the result, then stop it. Note the result under this task.
  - Result: the hub (own `HOME`, `TMUX_TMPDIR`, a `tmux` wrapper with `-f /dev/null -S <socket>`) logged «escuchando en http://127.0.0.1:7691». `GET /api/openspec/change` on a pane of a throwaway repository with two linked worktrees answered `active` with 27 nodes and 32 edges and the three worktrees (the pane's first, with `fix-login` and `show-progress`); a change named `../x` answered 400, a `worktree=/etc` 404, a change not there `gone`. Hub stopped.
- [x] 3b.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 3c. The tab and the graph view

- [x] 3c.1 Rename `explorerPreviews`, `ExplorerPreview` and `closeExplorerPreview` of `web/src/windowTabs.ts` to `previewLayers`, `PreviewLayer` and `closePreviewLayer`, updating every user (`git grep -n "xplorerPreview"` in `web` and `docs`), with no alias (design D8). Verify `pnpm --filter web typecheck` passes and the grep finds nothing.
- [x] 3c.2 Add the `FileScreen` kind `change` to `web/src/windowTabs.ts` (`holds` by name), `openChange` to `web/src/components/Files.tsx` and its name, icon and panel to `web/src/components/WindowTabs.tsx` (design D5); audit every consumer of `FileScreen` and `Tab['screen']` (`git grep -n "screen.kind\|FileScreen"` in `web`) and note under this task that each handles the new kind or needs nothing. Verify `pnpm --filter web typecheck` passes.
  - Consumers of `FileScreen` audited: `holds` and `openTab` in `web/src/windowTabs.ts` (a `change` tab matches by name and gets no `at`, like `changes` and `diff`); `label` and `TabContent` in `WindowTabs.tsx` (new branch each); `resolveFileTab`, `setExplorerPath` and the explorer lookup in `windowTabs.ts`, `FileView`, `ExplorerView`, the folder tree in `Files.tsx` and the link opener in `TerminalView.tsx` act only on `file` or `dir` and need nothing; tabs are not persisted, so no stored state carries the kind.
- [x] 3c.3 Implement `web/src/components/ChangeGraph.tsx` (the graph body, the zoom buttons, the sticky lane names, the keyboard focus scrolled into view, the rows of the other worktrees and changes with their windows and the expandable nested graph) and its styles in `web/src/styles.css`, from `:root` custom properties only (design D4, D6, D7). Verify `pnpm --filter web typecheck` passes.
- [x] 3c.4 Add the details panel (design D8): a group's section rendered with `Markdown`, a finding's facts with its button to open the file at its line, a round's facts with its findings, an artifact opened with `openFile` or `openExplorer`; beside the graph from 720 px and over its lower half below; closed by ×, Escape and the back button through `previewLayers` with the tab as owner. Verify `pnpm --filter web typecheck` passes.
- [x] 3c.5 Add `@use-gesture/vanilla` to `web` with `pnpm --filter web add @use-gesture/vanilla`, import it dynamically in the graph view, and implement the pinch (design D9): `touch-action: pan-x pan-y` on the scroll container, the zoom clamped to 25 %–200 % and the scroll moved so the pinch's origin stays in place. Verify `pnpm --filter web typecheck` passes and `pnpm --filter web build` puts the library in a chunk apart from the entry one.
- [x] 3c.6 Make the header's change buttons of `web/src/components/WindowView.tsx` call `openChange` instead of `openFile`. Verify `pnpm --filter web typecheck` passes.
- [x] 3c.7 Check by hand in a browser against an isolated hub (its own `TMUX_TMPDIR`, a tmux with `-f /dev/null`, every call with `-S <socket>`), wide and phone-sized, on a throwaway repository with `.claude/ka.json`, two worktrees and changes in each: every scenario of the `change-graph` and `change-progress` deltas, the keyboard on the nodes, the back button with the details panel open and from a file opened from it, the pinch with Chrome's touch emulation and Ctrl+wheel on a wide viewport, the explorer's preview still closing with the back button after the rename, and the graph updating after ticking a task in the change's `tasks.md`. Note the result under this task, and add the pinch on a real iPhone and Android phone and on a Mac trackpad to what the owner checks in step 9. Note the result under this task.
  - Checked 2026-12-16 against an isolated hub and vite, in headless Chrome at 1400×900 and as an iPhone 14, on a throwaway repository with two worktrees and three changes: the ☑ button opens the graph tab on the group «En curso»; «Ajustar», − and + zoom between 25 % and 200 %; the lanes' names stay at the left while scrolling sideways; a group shows only its tasks, with their checkboxes; a round lists its findings, and tapping one shows it; «Abrir el fichero» and the artifacts open their files, «Specs» the explorer; Escape, × and the back button close the details, beside the graph on the wide viewport and over its lower half on the phone; back from a file opened from the details returns to the graph with the details still open; the explorer's preview still closes with back; nodes are buttons with their state in their accessible name; the collapsed lane of the other worktree expands to its own graph, and its window opens from its chip; ticking a task updated the graph in 2 s, and archiving the change showed «ya no es un cambio activo» in 4 s.
  - Pinch: with touch emulation over CDP (`Input.dispatchTouchEvent`), two fingers zoomed from 100 % to 200 % without zooming the page (`visualViewport.scale` 1), and one finger scrolled with the zoom unchanged; Ctrl+wheel zooms about 18 % a notch and keeps the point under the pointer in place, the wheel alone scrolls.
  - Fixed while checking: the graph opened scrolled to its left edge, with the lanes of the groups in progress out of view, so it now opens on the group «En curso» (a sentence and a scenario added to «The graph scrolls and zooms with buttons»); the lanes' names left with the scroll (`.cg-sizer` was only as wide as the box); a finding picked from a round's details did not show; a mouse wheel notch doubled the zoom.
  - For the owner in step 9: the pinch on a real iPhone and Android phone and on a Mac trackpad (Safari's gesture events), which headless Chrome cannot reproduce.
- [x] 3c.8 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3d. Fixes of the adversarial review

- [x] 3d.1 Read a heading of `tasks.md` with a regular expression without nested quantifiers in `shared/change-graph.ts` (R1-02), with a test in `server/src/change-graph.test.ts` of a heading with 100 000 spaces against a `tasks.md` of the same length with short lines; see it fail with the current expression first.
- [x] 3d.2 Give `windowsInFolder` the list of worktrees and leave out the panes of a worktree nested inside the folder (R1-04, design D7), with a test of a linked worktree under the main checkout; see it fail first. Pass the worktrees from `ChangeGraph.tsx`.
- [x] 3d.3 In `web/src/backButton.ts`, count a preview layer only while its owner is open and stop the `popstate` loop when `closeTop()` closes nothing (R1-01, design D8); in `ChangeGraph.tsx`, give the Escape listener the explorer's guards (R1-03).
- [x] 3d.4 Check by hand against the isolated hub: the details open, the terminal shown, back twice, then the graph's tab with the details still open; Escape with «Ajustes» over the details; the explorer's preview still closing with back. Note the result under this task.
  - Checked 2026-12-16 against the isolated hub, in headless Chrome as an iPhone 14 and at 1400×900, entering the window from the list: with the details of a group open and the terminal shown, two presses of back did what they do with the details closed (the list, then the window) and the page kept responding; the graph's tab, shown again, still had the details open, counted again as a layer, and back closed them, leaving the graph; with «Ajustes» over the details, Escape closed «Ajustes» and the details stayed, and a second Escape closed them; the explorer's preview, opened from «Specs», still closed with back.
- [x] 3d.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3e. Fixes of the pull request's first review

- [x] 3e.1 Key the node picked by its graph, and have an expanded row report each reading (`onResult`) and its collapse, so the details follow a new reading and close when their node, their graph or the change goes (R2-01, design D8).
- [x] 3e.2 Write a finding's severity in Spanish in its node, its accessible name and its details («Crítico», «Obligatorio», «Sugerencia», «Pregunta») (R2-03).
- [x] 3e.3 Check the harness configuration in `changeGraphScript` through `CONFIG_FILE` of `harness-config.ts` (R2-02, design D2); verify the script tests still pass.
- [x] 3e.4 Check by hand against the isolated hub: the details of a group of an expanded row, then a task of it ticked; the row collapsed with its details open; the change of the row archived; a finding's severity in Spanish. Note the result under this task.
  - Checked 2026-12-16 against the isolated hub at 1400×900: the details of group 3 of «add-export», expanded under its row, went from «1 de 2» to «Hecho, 2 de 2» with the second box ticked 12 s after the task was ticked, as the node did; collapsing the row closed its details; archiving «add-export» removed its row and closed its details 6 s later; a finding reads «R1-01 · Obligatorio» in its node, its accessible name and its details.
- [x] 3e.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3f. The README catches up

- [x] 3f.1 In `README.md`, replace «abre su `tasks.md`» of «Cómo va cada cambio de OpenSpec» with the change's graph (lanes, details, zoom and pinch, the repository's other worktrees) (R1-05).
- [x] 3f.2 Bring the rest of `README.md` up to date with the code: «Abrir carpeta» of the viewer, of a folder's tab and of each row of «Archivos»; the «..» row, entering a folder by its name and «Volver a la carpeta del proyecto» in «Archivos»; one-window spaces named after their window and «Espacios de una ventana en una fila»; `stream-deck-plugin/` in the folders table; every `scripts/test-*.sh` in «Desarrollo». Check each sentence against the code it describes.
- [x] 3f.3 Commit the group with `/ka:commit`.

## 3g. The owner's review: one tab «Cambios» of the session's worktree

- [x] 3g.1 Update the tests of `server/src/change-graph.test.ts` first and see them fail: every finding becomes a node (a `NITPICK` reads «Detalle»), a reset and an extension of `budget` become nodes between their round and the next with the edges of the spec, the finding nodes carry the rounds that opened and fixed them; the script tests read the active changes and those archived on the branch (committed, staged and untracked; none on the base branch), with their dates; `windowsInFolder`'s tests go with it.
- [x] 3g.2 In `shared/`: the node kinds and fields of D3, `ChangesResult` and `ChangeEntry` in place of `ChangeGraphResult` and `WorktreeChanges`, the reserved band of each lane, and `windowsInFolder` removed.
- [x] 3g.3 In `server/`: export `BRANCH_BASE_SCRIPT` from `files.ts` and use it in `baseScript`; write `changesScript` and `parseChangesView` (design D2); replace the route with `GET /api/openspec/changes?host&window&pane`.
- [x] 3g.4 In `web/`: the `change` screen held by kind with `at` (D5), the tab «Cambios», the rows of the worktree's changes with their facts or «Archivado» and their expanded set (D7), the details keyed by change name (D8) with a round's three lists and a mark's reason, the lane names whole in their band, «100 %», the wheel zooming and the mouse drag panning (D9), «Cambios de OpenSpec» in the window's menu (D5); `OtherLanes` and `NestedGraph` removed.
- [x] 3g.5 Check by hand against the isolated hub: the tab opened from two changes' «☑», the archived change of a finished worktree, the main checkout's empty tab, nitpicks and the reset node with their details, a round's three lists, the lane names at 25 %, «100 %», the wheel zooming around the pointer, a mouse drag panning without opening the node, the details following a tick and closing when their row collapses. Note the result under this task.
  - Result: in a 1280×860 headless Chromium against the isolated hub, both «☑» of window feat-74 opened the one tab «Cambios», the second expanding its row too; the finished worktree's menu entry «Cambios de OpenSpec» showed «add-export Archivado · 2026-12-16» with its graph; the main checkout's tab read «Este worktree no tiene cambios de OpenSpec.». The review lane of this change's own registry held its nitpicks («Detalle») and both resets; round 3's details listed «Abiertos en esta ronda» R3-01, «Corregidos en esta ronda» R2-01, R2-02 and R2-03, «Seguían abiertos» R1-05; a reset's details gave its round, date and reason. The lane names stayed whole and followed the horizontal scroll; «Ajustar» went to 25 % and «100 %» back. A wheel event zoomed to 122 % (the tool's own `mouse wheel` reaches no page, so it was dispatched on the graph); a mouse drag of 100 px panned exactly 100 px, from the background and from a node, and opened no details, while a 2 px press opened the node. Ticking a task updated its row to «2/2 (100 %)» in 12 s and the open group's details to «4 de 6 tareas» in 3 s; collapsing the row closed them.
- [x] 3g.6 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3h. Fixes of the first round of the new budget

- [x] 3h.1 Key `OpenSpecChanges` in `TabContent` by the origin's host and pane, so reopening «Cambios» from a pane of another worktree mounts it anew and expands the asked change (R6-01, design D5, scenario «Opening a change from a pane of another worktree»).
- [x] 3h.2 Drop the mouse drag on a move with the main button no longer held, so a release outside the graph leaves no drag armed (R6-02, design D9, scenario «Releasing the button outside the graph»).
- [x] 3h.3 Remove the old scope's JSDoc left on the `change` kind of `web/src/windowTabs.ts` (R6-03), and fix the web standards' line saying `change-graph.ts` tests the windows open in another worktree (R6-04).
- [x] 3h.4 Shorten the MODIFIED requirement of `change-progress` under 500 characters, so `ka pr-check` passes.
- [x] 3h.5 Check both fixes by hand against the isolated hub: a window with panes on two worktrees, «Cambios» opened from one and then a change opened from the other; a press, a release outside the graph and a move back over it. Note the result under this task.
  - Result: in a headless Chromium against the isolated hub, window feat-74 had pane A on «feature-74-estado» and pane B on «feature-80-export» with the active change «add-import». «Cambios» opened from A listed «fix-login» and «show-progress»; with B active, its header's «☑» for «add-import» showed the same single tab «Cambios», now titled «feature-80-export», listing «add-import» expanded and in view and «add-export» archived, with nothing of «feature-74-estado». At 200 %, a press 2 px inside the graph's left edge, a 3 px move out and a release there, then a hover 200 px back over the graph left the scroll at 890,241; with the check removed the same steps panned it to 690,211 with «panning» set, and with it restored the next click on a group opened «1. Import».
- [x] 3h.6 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3i. Fixes of the second round of the new budget

- [x] 3i.1 In `OpenSpecChanges`, read the changes again on each new `at`, and expand and scroll to the asked change only with a reading started after it; when a reading's worktree root differs from the previous one, start the expanded set, the zooms and the details over; remove the key by host and pane from `TabContent` (R6-01, R7-01, design D5, scenarios «The pane moves to another worktree» and «Opening from another pane of the same worktree»).
- [x] 3i.2 Check by hand against the isolated hub: two panes of one window on two worktrees, «Cambios» opened from each in turn; two panes on the same worktree, a row expanded and zoomed, then another change opened from the other pane; a pane moved by `cd` to another worktree while «Cambios» is hidden, then its «☑». Note the result under this task.
  - Result: in a headless Chromium against the isolated hub, window feat-74 had pane A on «feature-74-estado», pane B on «feature-80-export» and pane C on «feature-74-estado». Opened from A, then B, then A, the one tab «Cambios» listed each pane's worktree with the asked change expanded and in view, each row with its facts («add-import 1/3 (33 %)»). This showed that the facts kept reading the first pane once the view was no longer remounted: they now come from a computed made again for each origin. With «show-progress» at 150 % and the details of group 1 open from A, opening «fix-login» from C expanded it in view and kept «show-progress» at 150 % and the details. With the tab hidden, pane A moved by `cd` to «feature-80-export»; its «☑» for «add-import» then showed the tab on «feature-80-export» with «add-import» expanded and in view. With the guard on the reading's number removed, the same steps left «add-import» collapsed; restored, it expanded.
- [x] 3i.3 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3j. The owner's trial: a graph fills the tab

- [x] 3j.1 Make an expanded graph's box as tall as the tab below its row's head, or the graph's height when shorter, instead of 68 % of the tab (design D4, scenario «A tall graph fills the tab»).
- [x] 3j.2 Check by hand against the isolated hub, on a computer and on a phone-sized window: a tall graph's box reaches the tab's bottom with its zoom buttons in view, a short one keeps its own height. Note the result under this task.
  - Result: in a headless Chromium against the isolated hub, at 1280×860 the row of «show-progress» at the top of the tab ran from 167 to 848 px in a rows' area ending at 860 (its 12 px padding), its graph's box from 216 to 839 px with the zoom buttons' bottom at 831, for a graph 992 px tall; the short graph of «fix-login» kept its own height (482 px for 465 of content). At 390×844, where the row's head takes two lines, the row ran from 167 to 832 px in an area ending at 844 and the box from 230 to 823 px, the zoom buttons at 815.
- [x] 3j.3 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3k. Fix of the round that reviewed the owner's trial

- [x] 3k.1 Correct the web standards' line on the graph's pinch, which still says the wheel alone scrolls and `PinchGesture` takes Ctrl with the wheel: every wheel event zooms through the component's own handler and `PinchGesture` runs with `pinchOnWheel: false` (R9-01, design D9); commit with `/ka:commit` once `ka docs-check` passes.

## 3l. The owner's trial: the zoom inside a box of fixed size

- [x] 3l.1 Give an expanded graph's box the graph's height at 100 % (capped by the tab), whatever the zoom; counter-scale each lane's name and make its band `LANE_HEAD / zoom` graph units tall, so the name keeps its size and its band its height on screen (design D4, requirement «The zoom works inside a box of fixed size»).
- [x] 3l.2 Check by hand against the isolated hub: the box's height at 100 %, 25 % and 200 %, a short graph and a tall one, and the lane names' size and place at each zoom. Note the result under this task.
  - Result: in a headless Chromium at 1280×860 against the isolated hub, with «fix-login» (short) and «show-progress» (tall) expanded, the boxes stayed 482 and 623 px tall at 100 %, after «Ajustar» (47 % and 25 %) and at 200 %; every lane name stayed 15 px tall with the same width («IMPLEMENTACIÓN» 113 px), and the lane «Implementación» measured 116, 41 and 216 px at 100 %, 25 % and 200 %, its name's band 16 px at each.
- [x] 3l.3 Run `/ka:update-features change-graph-view` for the new requirement, then `ka features-check --strict`.
- [x] 3l.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3m. Fix of the round that reviewed the fixed box

- [x] 3m.1 Write the failing tests of `zoomOffsetY(lanes, band, from, to, y)` in `server/src/change-graph.test.ts`: a point inside a lane below its band, one in a lower lane, one inside a band, a round trip from 25 % to 200 % and back, and a point below the last lane; see them fail.
- [x] 3m.2 Implement `zoomOffsetY` in `shared/change-graph.ts` and use it in `zoomAt` for the vertical scroll, with each lane's height at 100 % without its band from one helper that the layout and the box height share (R11-01, R11-02; design D9, scenario «Zooming far keeps the point under the pointer»).
- [x] 3m.3 Check by hand against the isolated hub: a node under the pointer at 100 % stays under it after zooming to 200 % with wheel events, and back.
  - Result: in a headless Chromium at 1280×860, round 2 of «show-progress» under the pointer: wheel events from 100 % to 122, 149, 182 and 200 % left it 0 to 2 px from the pointer, and back to 164, 134 and 110 % 0 to 1 px; at 90 % the scroll reached 0 and it moved 25 px, as below 100 % the graph is shorter than its box. Starting at 25 % it moved down while the graph still fitted in the box (77 px by 56 %), and from there the zoom kept the point then under the pointer. Note the result under this task.
- [x] 3m.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3n. The owner's trial: where the graph opens, the tapped node in view

- [x] 3n.1 Open an expanded graph scrolled to its right end, level with its rightmost node (requirement «The graph opens at its end and keeps the tapped node in view», design D4).
- [x] 3n.2 When the selected node changes, scroll it into the visible part of its graph, beside the details panel on a wide screen and above it on a phone, scrolling the graph first and the list of rows for the rest.
- [x] 3n.3 Check by hand against the isolated hub, on a computer and on a phone: the opening position, a node at the right edge tapped on a computer and a low node tapped on a phone. Note the result under this task.
  - Result: in a headless Chromium against the isolated hub, «show-progress» opened scrolled to its right end at 1280×860 (9594 of 9594 px), 1900×900 (8974 of 8974) and 390×844 (9824 of 9824). At 1900×900 the panel opened beside the graph and R11-01, tapped at its right edge (x 1512), scrolled to x 1153, inside the narrowed graph; at 1280×860, where the tab is under 720 px wide, and at 390×844 the panel covered the lower part, and the node tapped (R11-01 at y 551, R11-02 at y 652) moved up above it (y 498 and 489).
- [x] 3n.4 Run `/ka:update-features change-graph-view` for the new requirement, then `ka features-check --strict`.
- [x] 3n.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3o. Fix of the round that reviewed the opening and the tapped node

- [x] 3o.1 Drop the sentence of the zoom requirement and the scenario «Opening a change half done» that open the graph on the group «En curso», and the same sentence of `docs/FEATURES.md` (R12-01).
- [x] 3o.2 While the details panel lies over the tab, end the list of rows with an empty block as tall as the panel, so that a low node of a graph that fits the tab can scroll above it; none on a wide screen (R12-02, design D4, scenario «Tapping a low node of a graph that fits the tab»). Move the doc comment of `Details` back above it (R12-03).
- [x] 3o.3 Check by hand against the isolated hub on a phone, with «fix-login» the only change expanded: tap its lowest node and see it above the panel; on a wide screen, no block below the rows. Note the result under this task.
  - Result: in a headless Chromium at 390×844, with «fix-login» given the groups 9 and 10 in the test hub and the only change expanded, neither the list nor the graph could scroll (0 and 0 px of range); group 9, tapped with its bottom at y 667, below the panel's top at 501, moved to y 490 as the list scrolled 177 px into the 333 px block. At 1900×900 the panel showed beside the graphs and the block measured 0 px, its −12 px margin taking back the list's gap.
- [x] 3o.4 Commit the group with `/ka:commit` once `ka features-check --strict`, `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3p. The owner's trial: a node's background tells its state

- [x] 3p.1 Give each node tone its background in `web/src/styles.css`: «doing», «blocking» and «open» tinted with their colour, «done» and «closed» sunken with greyed text, the rest plain (requirement «A node's background tells its state», design D4).
- [x] 3p.2 Check by hand against the isolated hub: the backgrounds of done, doing and pending groups and of open and fixed findings, and the contrast of the greyed text against the sunken background (at least 4.5:1). Note the result under this task.
  - Result: in a headless Chromium at 1280×860 against the isolated hub, with R12-01 reopened as «Obligatorio» and R12-02 as an open «Sugerencia» in the test copy, the computed backgrounds were, in the dark theme, `#292c3c` for done and closed nodes with `#b5bfe2` text, a peach, red and yellow tint for doing, blocking and open ones, and `#303446` for pending nodes, rounds and marks; in the light theme, `#e6e9ef` with `#5c5f77` text for done and closed, and the same tints over `#eff1f5`. The greyed text measures 7.58:1 (dark) and 5.14:1 (light) on its background, and the plain text 5.6:1 or more on each tint; `--subtext0` would have given 4.06:1 in the light theme.
- [x] 3p.3 Run `/ka:update-features change-graph-view` for the new requirement, then `ka features-check --strict`.
- [x] 3p.4 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3q. Fix of the round that reviewed the node backgrounds

- [x] 3q.1 On tinted nodes, set the top and foot lines to `--text` and give the state chip a border of its colour instead of a fill; on a hovered done or closed node, set the text to `--text` (R13-01, design D4, requirement «A node's background tells its state»). Reword «the graph's plain background» as a node's plain background in the spec and the catalogue (R13-02).
- [x] 3q.2 Measure in both themes the contrast of every text of a doing, blocking, open, done and closed node (its chip, its top and foot lines, its title), hovered or not, against its background: at least 4.5:1. Note the result under this task.
  - Result: measured in a headless Chromium against the isolated hub from the computed colours, the lowest text of each tone: dark theme done 5.47, doing 6.23, pending 6.19, round and mark 6.75, closed 6.19 (hovered 6.19), blocking 6.51, open 5.85; light theme done 4.97, doing 5.81, pending 5.17, round and mark 5.53, closed 5.14 (hovered 5.17), blocking 5.59, open 5.91. The first measure in the light theme found the plain chip at 4.05 and the top line of rounds and marks at 4.37, from before this change; the plain chip now takes `--text` and the top and foot lines `--subtext1`.
- [x] 3q.3 Commit the group with `/ka:commit` once `ka features-check --strict`, `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 3r. Fix of the round that reviewed the contrast of the nodes

- [x] 3r.1 On a hovered node, set the top and foot lines to `--text` and the chip to an outline of its tone (`--cg-tone`, green for done and closed); drop the 0.7 opacity of a plan node whose file is missing and keep its background under the pointer (R15-01, R15-02, design D4, scenario «Legible when hovered and when it cannot open»).
- [x] 3r.2 Measure in both themes, hovered and not, the lowest contrast of every tone's texts, the plan nodes without a file included: at least 4.5:1. Note the result under this task.
  - Result: measured in a headless Chromium against the isolated hub from the computed colours, with «Diseño» missing from the test copy: not hovered, the lowest text of each tone stayed as in 3q.2 (dark 5.47 to 6.75, light 4.97 to 5.91) and «Diseño» measured 6.19 (dark) and 5.17 (light) at opacity 1; hovered one at a time, every tone measured 6.19 (dark) and 5.17 (light), its lowest text the top line or the outlined chip, and «Diseño» kept `--base` under the pointer.
- [x] 3r.3 Commit the group with `/ka:commit` once `ka features-check --strict`, `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 4. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 4.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck`; verify they pass.
- [x] 4.2 Run `ka features-check`, `ka docs-check` and `pnpm boundaries`; verify they pass, and report any that `ka scope` says does not apply.
  - 2026-12-16: `ka scope` says all three apply; `ka features-check` passes (16 sections pending for step 7), `ka docs-check` finds no dead reference, `pnpm boundaries` finds no violation (323 modules) and warns, as on `master`, that dependency-cruiser does not support TypeScript 7.0.
- [x] 4.3 After group 3g, run every command of 4.1 and 4.2 again; verify they pass.

## 5. Documentation and changelog
<!-- ka-step: 5 -->

- [x] 5.1 Run `/ka:update-docs`: the new route and its result type, the new dependency `@use-gesture/vanilla` in the web standards' Stack, the renamed `previewLayers` in the web standards' explorer convention, the server standards' sentence that a tab's on-demand reading of a folder is a route like `/api/git/stat` (design D1), and `change-graph.ts` in the web standards' list of `shared/` modules tested from `server`.
- [x] 5.2 Add the changelog entry with `/ka:changelog` (a flow visible to the owner and a new API route), referring to Issue #208.
- [x] 5.3 Commit the group with `/ka:commit` once `ka docs-check` passes.
- [x] 5.4 After group 3g, bring `README.md`, the server and web standards (the route `GET /api/openspec/changes`, `openChange` and the tab «Cambios», `BRANCH_BASE_SCRIPT`) and the changelog entry up to the new scope with `/ka:update-docs` and `/ka:changelog`, then commit with `/ka:commit` once `ka docs-check` passes.

## 6. Review loop
<!-- ka-step: 6 -->

- [x] 6.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - 2026-12-16: every requirement and scenario of both deltas maps to code; the tasks left are the workflow's own. Fixed: «The graph scrolls and zooms with buttons» asked a twelve-group graph to fit a phone's width, which the 25 % floor does not allow, so «Ajustar» now fits down to 25 % and scrolls beyond (the scenario moved to a computer, and one for the phone added); an expanded parallel graph kept its old nodes beside the error once its worktree left the repository, and now shows the error alone; `ChangeGraph.tsx` imports `ComponentChildren` instead of using the global type.
- [x] 6.2 Run `/ka:adversarial-review change-graph-view`: it applies because the change has a spec delta. Record it with `ka review-rounds record <file> --source pre-pr`, triage its suggestions with `ka-evaluator` and `ka review-rounds triage`, ask its QUESTION findings, and fix its blockers and the suggestions routed to `fix` through the artifacts, `/opsx:apply`, `/opsx:verify` and `/ka:commit`.
  - 2026-12-16: round `pre-pr` recorded on e273f04 with four REQUIRED findings, one SUGGESTION, one QUESTION and one NITPICK. The owner answered R1-06 that a round's details keep leaving the nitpicks out, so the scenario changed (escalated, fixed in 3d). R1-01 to R1-04 and R1-06 fixed in group 3d, with a scenario each in the spec delta, `/opsx:verify` run again; R1-05 (the README's line on the ☑ button) triaged as a follow-up; R1-07 (the text of task 3b.2) fixed in the task.
- [x] 6.3 Open the pull request with `/ka:commit --pr`.
- [x] 6.4 Run `/ka:review-pr` in rounds as the bounded review loop says, triaging each round's suggestions, until `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered.
- [x] 6.5 After group 3g, run `/opsx:verify` and fix what it reports through the artifacts.
- [x] 6.6 Run `/ka:review-pr` in rounds of the budget the scope change reset, as the bounded review loop says, until `ka review-rounds gate` passes and the follow-ups have been offered.

## 7. Feature catalogue
<!-- ka-step: 7 -->

- [x] 7.1 Run `/ka:update-features change-graph-view`: the sections of the requirements of `change-graph`, and that of the modified requirement of `change-progress`.
- [x] 7.2 Run `ka features-check --strict`; verify the exit code is 0.
- [x] 7.3 Commit it with `/ka:commit`.
- [x] 7.4 After group 3g, run `/ka:update-features change-graph-view` again (the removed requirements' sections go, the new ones come), `ka features-check --strict`, and commit with `/ka:commit`.

## 8. E2E pipeline
<!-- ka-step: 8 -->

- [x] 8.1 The project has no E2E suite; this step does not apply.

## 9. Human review
<!-- ka-step: 9 -->

- [x] 9.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies).
  - at e0d4247: deployed on the owner's hub by the `deploy` run 49853893472 (success); the hub ran v1.46.0 before the trial.
  - at 189ae79: deployed again after the owner's review was fixed, `deploy` run 49866405412 (success); the hub ran v1.46.0 before the trial.
  - at b1e7216: deployed again after the fix of the owner's trial (the graph fills the tab), `deploy` run 49869290327 (success); the hub ran v1.46.0 before the trial.
  - at e48b3c7: deployed again after the fixes of the owner's second trial (the zoom inside a fixed box, the graph opening at its end, the tapped node in view), `deploy` run 49874549768 (success); the hub ran v1.46.0 before the trial.
  - at 2d8bf6b: deployed again with the node backgrounds by state, `deploy` run 49879320034 (success); the hub ran v1.46.0 before the trial.
- [x] 9.2 Ask the owner, with `AskUserQuestion`, who reviews the pull request, naming any before-human-review action that failed; wait for the approval or record that the owner takes it as good.
  - The owner reviewed it on the hub through five branch deploys; their findings were fixed in groups 3j to 3r, each reviewed in a round outside the budget. At fddcf7f the owner approved it in the chat.

## 10. features-check before the archive
<!-- ka-step: 10 -->

- [x] 10.1 Run `ka features-check --strict`; verify the exit code is 0.

## Workflow follow-up

- Run `/opsx:archive`, then `ka pr-check --archived`, and commit the archive moves with `/ka:commit`.
- Merge the pull request with `--squash` once the platform shows the last pushed commit, then run the harness feedback and the post-merge actions.
- Offer the comment on Issue #208 and the removal of the worktree.
