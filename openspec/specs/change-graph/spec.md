# change-graph Specification

## Purpose

Lets the owner see, in a window's tab, where the OpenSpec changes of the worktree that window works on stand: their artifacts, their task groups, their review rounds and findings, including the changes already archived on that worktree's branch.

## Requirements

### Requirement: A window's changes open in one tab

A window SHALL have at most one tab «Cambios», which lists the changes of the worktree of the pane it was opened from. Opening the graph of a change SHALL show that tab, adding it after the window's tabs when it is not open, with that change's row expanded and in view. While the hub's OpenSpec setting is on, the window's menu SHALL offer «Cambios de OpenSpec», which opens that tab, when its pane is in a git repository.

#### Scenario: Opening a change's graph

- **GIVEN** window «feat/74-estado» of «Local · shop» open, working on a pane whose folder has the change «show-progress»
- **WHEN** the owner opens the graph of «show-progress»
- **THEN** a tab «Cambios» is added after the window's tabs, with the row of «show-progress» expanded and showing its graph

#### Scenario: Opening the tab of a finished worktree

- **GIVEN** window «feat/80-export» working on a worktree whose only change was archived on its branch, so its header has no «☑» button
- **WHEN** the owner chooses «Cambios de OpenSpec» in the window's menu
- **THEN** the tab «Cambios» opens with the archived change's row

#### Scenario: Opening another change of the same window

- **GIVEN** the same window with the tab «Cambios» open, the row of «show-progress» expanded, and the active change «fix-login» in the same folder, its row collapsed
- **WHEN** the owner opens the graph of «fix-login»
- **THEN** no tab is added, the tab «Cambios» shows, and the row of «fix-login» is expanded and in view

#### Scenario: Opening a change from a pane of another worktree

- **GIVEN** a window with two panes, the tab «Cambios» open for the left pane's worktree «feature-74-estado», and the right pane on the worktree «feature-80-export» with the active change «add-export»
- **WHEN** the owner opens the graph of «add-export» from the right pane
- **THEN** the tab «Cambios» lists the changes of «feature-80-export», with the row of «add-export» expanded and in view, and no row or details of «feature-74-estado»

#### Scenario: The pane moves to another worktree

- **GIVEN** the tab «Cambios» open for the pane's worktree «feature-74-estado» and then hidden, and the pane's Claude then working in the worktree «feature-80-export», which has the active change «add-export»
- **WHEN** the owner opens the graph of «add-export» from the window's header
- **THEN** the tab «Cambios» lists the changes of «feature-80-export», with the row of «add-export» expanded and in view

#### Scenario: Opening from another pane of the same worktree

- **GIVEN** the tab «Cambios» open from the left pane, with the row of «show-progress» expanded at 150 %, and the right pane in the same worktree
- **WHEN** the owner opens the graph of «fix-login» from the right pane
- **THEN** the row of «fix-login» is expanded and in view, and the row of «show-progress» stays expanded at 150 %

### Requirement: The tab lists the worktree's active and archived changes

The tab SHALL list, as rows, the active changes of the pane's worktree in alphabetical order, then the changes archived on its branch (an archive folder the branch added since it left the branch it was created from, committed or not) from the newest. An archived row SHALL say «Archivado» and its date. The main checkout on its base branch has no archived row. With no row, the tab SHALL say that the worktree has no OpenSpec change.

#### Scenario: A finished worktree

- **GIVEN** the worktree «feature-74-estado», branched from `master`, whose change «show-progress» was archived as `openspec/changes/archive/2026-12-16-show-progress/` on its branch, and which has no active change
- **WHEN** the owner opens its tab «Cambios»
- **THEN** it shows the row «show-progress» with «Archivado» and «2026-12-16», whose graph can be expanded

#### Scenario: The main checkout

- **GIVEN** a window working on the main checkout on `master`, which holds the archive of every merged change and no active change
- **WHEN** its tab «Cambios» shows
- **THEN** it lists no change and says that the worktree has no OpenSpec change

### Requirement: A change's row expands and collapses its graph

Each row SHALL show the change's name and the facts the list shows for it («7/23 (30 %) · PR #74 · ronda 2/3 · 1 bloqueante»). Tapping a row SHALL expand its graph under it, or collapse it. When the tab opens, only the row of the change it was opened for SHALL be expanded, or the only row when there is one.

#### Scenario: Two changes in the worktree

- **GIVEN** the tab «Cambios» opened for «show-progress», in a worktree that also has «fix-login»
- **WHEN** the owner taps the row of «fix-login»
- **THEN** the graph of «fix-login» shows under its row, and the graph of «show-progress» stays expanded

### Requirement: The graph lays a change out in four lanes

The graph SHALL show four lanes in this order: «Plan», «Implementación», «Revisión» and «Cierre». «Plan» SHALL hold the artifacts. A task group of `tasks.md` SHALL go to «Revisión» when its `ka-step` marker is 6, to «Cierre» when it is 7 to 10 or the group has no number, and to «Implementación» otherwise. «Revisión» SHALL also hold the review rounds, the budget's marks and the findings. Reading `tasks.md` SHALL take a time in proportion to its length, whatever its lines hold.

#### Scenario: The groups of a change

- **GIVEN** a change whose `tasks.md` has the groups «1. Create the branch» (`ka-step: 1`), «2. Review the existing tests» (`ka-step: 2`), «3. The graph» (no marker), «3b. Fixes of the adversarial review» (no marker), «4. Run tests» (`ka-step: 4`), «6. Review loop» (`ka-step: 6`) and «9. Human review» (`ka-step: 9`)
- **WHEN** its graph shows
- **THEN** «Implementación» holds groups 1, 2, 3, 3b and 4, «Revisión» holds group 6, and «Cierre» holds group 9

#### Scenario: An untracked section with checkboxes

- **GIVEN** a change whose `tasks.md` ends with a section «Workflow follow-up» holding two checkboxes
- **WHEN** its graph shows
- **THEN** «Cierre» holds a group «Workflow follow-up» after the numbered ones

#### Scenario: A heading with a long run of spaces

- **GIVEN** a change whose `tasks.md` holds a heading «## a», 100 000 spaces and «b»
- **WHEN** its graph shows
- **THEN** it shows as soon as the graph of a `tasks.md` of the same length with short lines does, with a group «a» followed by the spaces and «b» as its title

### Requirement: The plan lane shows each artifact present or missing

«Plan» SHALL show the nodes «Propuesta», «Diseño», «Specs» and «Tareas», each marked «Hecho» when its file exists in the change's folder (for «Specs», at least one `specs/<capability>/spec.md`, with the number of capabilities) and «Pendiente» otherwise. When the change's `.openspec.yaml` sets `skip_specs: true`, «Specs» SHALL read «No aplica».

#### Scenario: A change with a proposal and two spec deltas

- **GIVEN** the change «show-progress» with `proposal.md`, `specs/change-progress/spec.md`, `specs/window-tabs/spec.md` and no `design.md` or `tasks.md`
- **WHEN** its graph shows
- **THEN** «Propuesta» reads «Hecho», «Specs» reads «Hecho» with «2 capacidades», and «Diseño» and «Tareas» read «Pendiente»

#### Scenario: A change that skips specs

- **GIVEN** a change whose `.openspec.yaml` holds `skip_specs: true` and has no `specs/` folder
- **WHEN** its graph shows
- **THEN** «Specs» reads «No aplica»

### Requirement: Each task group shows its state and its progress

A task group's node SHALL show its number, its title and its ticked checkboxes over all of them («3/5»), counted as the list counts a change's tasks. Its state SHALL be «Hecho» when every checkbox is ticked, «En curso» for the first group in the order of `tasks.md` with an unticked checkbox, and «Pendiente» for the later ones. A group with no checkbox SHALL show «Sin tareas» and no state. The state SHALL be written as text, not told by colour alone.

#### Scenario: A change halfway

- **GIVEN** a change whose groups 1 and 2 have every checkbox ticked, group 3 has 2 of 5 ticked and group 4 has none of 2
- **WHEN** its graph shows
- **THEN** groups 1 and 2 read «Hecho», group 3 reads «En curso» with «2/5», and group 4 reads «Pendiente» with «0/2»

#### Scenario: An unticked task left behind

- **GIVEN** a change whose group 2 has 1 of 2 ticked and whose groups 3 and 4 have every checkbox ticked
- **WHEN** its graph shows
- **THEN** group 2 reads «En curso», and groups 3 and 4 read «Hecho»

### Requirement: The review lane shows each round, the budget's marks and every finding

With a `review.json` of version 1 of at most 64 KB, «Revisión» SHALL show a node per round in its order («Antes del PR» for `pre-pr`, else «Ronda <n>», with its source when not a pull request review and its findings' counts by severity), a node per budget reset («Presupuesto reiniciado») and extension («Ronda extra») after its round, and a node per finding with its id, severity, title and state («Abierto», «Corregido», «Retirado», «Descartado»). Any other `review.json` SHALL add none.

#### Scenario: A change in its second round

- **GIVEN** a `review.json` of version 1 with a round 1 of source `pre-pr` and a round 2 of source `review-pr`, the finding «R1-01» (REQUIRED, opened in round 1, fixed in round 2), the finding «R2-01» (SUGGESTION, opened in round 2, open) and the finding «R2-02» (NITPICK, open)
- **WHEN** the graph shows
- **THEN** «Revisión» shows «Antes del PR», «Ronda 2», «R1-01» reading «Corregido», «R2-01» reading «Abierto» and «R2-02» reading «Detalle» and «Abierto»

#### Scenario: A budget reset

- **GIVEN** a `review.json` of version 1 with rounds 3 and 4 and a reset with `afterRound` 3 and a reason
- **WHEN** the graph shows
- **THEN** a node «Presupuesto reiniciado» sits between round 3 and round 4

#### Scenario: A registry of another version

- **GIVEN** a change whose `review.json` has `version` 2
- **WHEN** its graph shows
- **THEN** «Revisión» shows the change's step 6 group and no round, mark or finding

### Requirement: Edges follow the order of the work and of the review

The graph SHALL draw an edge from each task group to the next one in the order of `tasks.md`, from each artifact of «Plan» to the next one and from «Tareas» to the first group, from the group of step 6 to the first round, from each round to the next one through the budget's marks after it, from each round to each finding it opened, and from each fixed finding to the round in which it was marked fixed. An edge whose end has no node SHALL be left out.

#### Scenario: A finding fixed in a later round

- **GIVEN** the finding «R1-01» opened in round 1 and fixed in round 2
- **WHEN** the graph shows
- **THEN** an edge goes from round 1 to «R1-01» and another from «R1-01» to round 2

#### Scenario: A finding fixed in a round the registry does not list

- **GIVEN** a finding whose fixed round is not among the rounds of `review.json`
- **WHEN** the graph shows
- **THEN** it shows the finding with an edge from the round that opened it and no edge after it

### Requirement: Tapping a task group shows only its tasks

Tapping a task group SHALL show, in a details panel of the graph's tab, only that group's section of `tasks.md`: its number, title and state, and each of its tasks with the notes under it, rendered as Markdown with ticked and unticked checkboxes, without the heading's `ka-step` marker. It SHALL NOT open the whole `tasks.md`.

#### Scenario: A group's tasks

- **GIVEN** the graph of «show-progress», whose group «3. The graph» holds the tasks «3.1» ticked, with the note «- Result: ok» under it, and «3.2» unticked
- **WHEN** the owner taps that group
- **THEN** the details panel shows «3. The graph» as «En curso», «3.1» with a ticked checkbox and its note, and «3.2» with an unticked one, and nothing of the other groups

#### Scenario: Inline formatting in a task

- **GIVEN** a task «Run `pnpm test`; verify it **passes**»
- **WHEN** its group's details show
- **THEN** `pnpm test` shows as code and «passes» in bold, not as the raw Markdown

### Requirement: Tapping a finding, a round or a mark shows its details

A finding's details SHALL show its id, severity, state, title, file and line, and the reason it was closed with, with a button that opens its file at its line. A round's SHALL show its source, mode, commit and date and, as buttons to their details, the findings it opened, those it found fixed and those still open from earlier rounds. A mark's SHALL show its reason and date. A severity SHALL read «Crítico», «Obligatorio», «Sugerencia», «Pregunta» or «Detalle».

#### Scenario: A finding's details

- **GIVEN** the finding «R1-02» (REQUIRED, fixed in round 2) of `web/src/components/Tree.tsx`, line 370, with a reason recorded
- **WHEN** the owner taps it
- **THEN** the details panel shows «R1-02», «Obligatorio», «Corregido», its title, `web/src/components/Tree.tsx:370` and the reason

#### Scenario: Opening a finding's file

- **GIVEN** the details of «R1-02» showing
- **WHEN** the owner presses its button to open the file
- **THEN** `web/src/components/Tree.tsx` of the change's repository opens in a tab of the window at line 370

#### Scenario: A round's details

- **GIVEN** round 3 of source `review-pr`, mode `incremental`, commit `09a0b6e`, which opened «R3-01» (NITPICK), found fixed «R2-01», and after which «R1-05» (SUGGESTION, opened in round 1) was still open until round 4
- **WHEN** the owner taps it
- **THEN** the details panel shows «Ronda 3», its mode, `09a0b6e` and its date, «R3-01» among the findings it opened, «R2-01» among those it found fixed, and «R1-05» among those still open

#### Scenario: A reset's details

- **GIVEN** the node «Presupuesto reiniciado» of a reset whose reason is «The owner asked to fix the README in this pull request»
- **WHEN** the owner taps it
- **THEN** the details panel shows that reason and the reset's date

### Requirement: The details panel stays inside the graph's tab

The details panel SHALL show beside the graphs on a wide screen and over their lower part on a phone, follow each new reading of its change, and close when its node, its change or its row's graph goes. Tapping another node SHALL replace its content. The close button, Escape (with nothing over the tab) and the back button SHALL close it, leaving the graphs as they were, before back closes the tab; while the tab is hidden, back SHALL act as without it.

#### Scenario: Back on a phone

- **GIVEN** the tab «Cambios» on a phone with the details of group 3 of «show-progress» showing
- **WHEN** the owner presses the phone's back button
- **THEN** the details panel closes and the tab stays, scrolled and zoomed as it was

#### Scenario: Back from the terminal with the details open

- **GIVEN** the tab «Cambios» on a phone with the details of group 3 showing, and then the window's terminal shown
- **WHEN** the owner presses the phone's back button twice
- **THEN** each press does what it does with no tab «Cambios» open, and the tab, shown again, still shows the details of group 3

#### Scenario: The details stay current

- **GIVEN** the details of group 3 of «add-export» at «2/5» showing
- **WHEN** a task of that group is ticked and the changes are read again
- **THEN** the node and the details of group 3 both show «3/5» and the new tick

#### Scenario: The details close when their graph goes

- **GIVEN** the details of a node of «fix-login» showing
- **WHEN** the owner collapses the row of «fix-login»
- **THEN** the details panel closes

#### Scenario: Escape with the settings open

- **GIVEN** the tab «Cambios» on a computer with the details of group 3 showing, and «Ajustes» opened over it
- **WHEN** the owner presses Escape
- **THEN** «Ajustes» closes and the details of group 3 still show

### Requirement: Tapping an artifact opens it

Tapping «Propuesta», «Diseño» or «Tareas» when its file exists SHALL open it in a tab of the window, rendered as Markdown; tapping «Specs» when it exists SHALL open the change's `specs` folder in the explorer. A missing artifact SHALL open nothing.

#### Scenario: Opening the design

- **GIVEN** the graph of «show-progress», which has `design.md`
- **WHEN** the owner taps «Diseño»
- **THEN** a tab «design.md» opens with `openspec/changes/show-progress/design.md` rendered as Markdown

### Requirement: Every node works with the keyboard

Every node SHALL be reachable with Tab, pressable with Enter and Space, and carry an accessible name with its title and its state. A node reached with the keyboard outside the visible part of the graph SHALL scroll into view.

#### Scenario: Moving through the nodes

- **GIVEN** the graph of «show-progress» open on a computer
- **WHEN** the owner presses Tab until group 3 has the focus and then Enter
- **THEN** group 3 shows in view with the focus and its tasks show in the details panel

### Requirement: The graph scrolls and zooms with buttons

A graph SHALL scroll both ways when it does not fit, each lane's name whole and in view while it scrolls sideways. Buttons SHALL zoom out, zoom in, set 100 % and fit the graph to the width, from 25 % to 200 %, showing the zoom, in a row of their own above the graph that covers no part of it; a graph wider than the tab at 25 % SHALL fit at 25 % and scroll sideways. The zoom SHALL last while the tab is open.

#### Scenario: Fitting a wide graph on a computer

- **GIVEN** the graph of a change with twelve groups open on a computer, in a tab 1100 px wide
- **WHEN** the owner presses «Ajustar»
- **THEN** the whole graph fits the tab's width and the zoom shows its percentage

#### Scenario: Fitting a wide graph on a phone

- **GIVEN** the graph of a change with twelve groups open on a phone
- **WHEN** the owner presses «Ajustar»
- **THEN** the zoom shows 25 % and the graph's start shows, the rest reachable by scrolling sideways

#### Scenario: Back to 100 %

- **GIVEN** a graph zoomed to 40 %
- **WHEN** the owner presses «100 %»
- **THEN** the zoom shows 100 %

#### Scenario: Lane names at a small zoom

- **GIVEN** a graph at 25 % whose lane «Implementación» holds one row of groups
- **WHEN** the owner scrolls it sideways
- **THEN** «Implementación» shows whole, with no «…», at the left of its lane

#### Scenario: The buttons cover no node

- **GIVEN** a graph at 100 % taller and wider than its box, on a phone or on a computer
- **WHEN** the owner scrolls it to its bottom right end
- **THEN** its last nodes show whole and can be tapped, with the zoom buttons above the graph

#### Scenario: The buttons beside an open node

- **GIVEN** a graph that fills the tab on a phone
- **WHEN** the owner taps a node and its details open over the tab's lower half
- **THEN** the zoom buttons stay in view above the graph

### Requirement: The zoom works inside a box of fixed size

An expanded graph's box SHALL be as tall as the graph at 100 %, at most as tall as the tab below its row's head and its zoom buttons, and SHALL keep that size at any zoom. The zoom SHALL scale the nodes, the edges and the lanes inside the box, and each lane's name SHALL keep its size.

#### Scenario: A tall graph fills the tab

- **GIVEN** the tab «Cambios» with the row of «show-progress» expanded at the top of the tab, its graph at 100 % taller than the tab
- **WHEN** the tab shows
- **THEN** the graph's box reaches the bottom of the tab, with its zoom buttons in view, and its lower part is reached by scrolling the graph

#### Scenario: Zooming out keeps the box

- **GIVEN** the graph of «show-progress» expanded at 100 %, its box 640 px tall
- **WHEN** the owner presses «Ajustar» and the zoom goes to 25 %
- **THEN** the box stays 640 px tall, the lanes and their nodes shrink inside it, and each lane's name keeps its size

#### Scenario: Zooming in keeps the lane names

- **GIVEN** the same graph at 100 %
- **WHEN** the owner zooms it to 200 %
- **THEN** the nodes and the lanes double, the box keeps its height, and each lane's name keeps its size at the left of its lane

### Requirement: A node's background tells its state

A node «En curso» SHALL have a background tinted with its state's colour, a pending one a node's plain background, and a done one a sunken background with greyed text. Every text of a node SHALL keep 4.5:1 against its background, hovered or not. An open finding SHALL be tinted red when it blocks and yellow otherwise, and a fixed or withdrawn one shown as done. Rounds and budget marks SHALL keep the plain background. The state SHALL still show in words on each node.

#### Scenario: Telling groups apart at a glance

- **GIVEN** the graph of «show-progress», with groups 1 and 2 «Hecho», group 3 «En curso» and group 4 «Pendiente»
- **WHEN** the owner looks at the lane «Implementación»
- **THEN** group 3 shows on a tinted background, group 4 on the plain one, and groups 1 and 2 sunken with greyed text, each still reading its state

#### Scenario: Findings by state

- **GIVEN** round 3 with R3-01 «Obligatorio» open, R3-02 «Sugerencia» open and R2-01 fixed
- **WHEN** the owner looks at the lane «Revisión»
- **THEN** R3-01 shows tinted red, R3-02 tinted yellow and R2-01 sunken with greyed text

#### Scenario: Legible when hovered and when it cannot open

- **GIVEN** the light theme, the plan of a change without `design.md` and its group 1 «Hecho»
- **WHEN** the owner moves the pointer over group 1 and over «Diseño»
- **THEN** every text of group 1, its chip included, keeps 4.5:1 against its hovered background, and «Diseño» reads «Pendiente» as legibly as any pending node and does not change under the pointer

### Requirement: The graph opens at its end and keeps the tapped node in view

An expanded graph SHALL open scrolled to its right end, level with its rightmost node, where the latest work shows. When tapping a node opens the details panel or changes what it shows, the graph and the tab SHALL scroll so that the node stays in view, beside the panel on a wide screen and above it on a phone.

#### Scenario: Opening a graph wider than the tab

- **GIVEN** «show-progress», whose graph at 100 % is wider than the tab
- **WHEN** the owner expands its row
- **THEN** the graph shows scrolled to its right end, with its last nodes in view

#### Scenario: Tapping a node at the right edge on a computer

- **GIVEN** the graph scrolled to its right end on a computer, round 3 at its right edge
- **WHEN** the owner taps round 3 and the details panel opens beside the graph, narrowing it
- **THEN** the graph scrolls sideways so that round 3 stays in view

#### Scenario: Tapping a low node on a phone

- **GIVEN** the graph on a phone, group 3 in the lower half of the screen
- **WHEN** the owner taps group 3 and the details panel covers the lower part of the tab
- **THEN** the graph or the tab scrolls so that group 3 shows above the panel

#### Scenario: Tapping a low node of a graph that fits the tab

- **GIVEN** a phone, «fix-login» the only change expanded, its whole graph in view and its group «Cierre» in the lower half of the screen
- **WHEN** the owner taps that group and the details panel covers the lower part of the tab
- **THEN** the tab scrolls, with room left below its rows, so that the group shows above the panel

### Requirement: The wheel and a pinch zoom, a drag pans

The mouse wheel, a trackpad's two-finger scroll or pinch, and a two-finger pinch on a touch screen SHALL zoom the graph around the pointer or the fingers, within the buttons' limits, without zooming the page or scrolling it. Dragging the graph with the mouse button held SHALL pan it, and a drag SHALL NOT tap the node it started on. One finger on a touch screen SHALL scroll it.

#### Scenario: Pinching on a phone

- **GIVEN** the graph of «show-progress» at 100 % on a phone, with group 3 between the owner's fingers
- **WHEN** the owner spreads two fingers on the graph
- **THEN** the graph zooms in, group 3 stays between the fingers, the zoom's percentage follows, and the page itself does not zoom

#### Scenario: Zooming with the wheel

- **GIVEN** the graph at 100 % on a computer, the pointer over round 2
- **WHEN** the owner turns the wheel back, with no key held
- **THEN** the graph zooms in around round 2, and neither the page nor the browser's zoom changes

#### Scenario: Zooming far keeps the point under the pointer

- **GIVEN** the graph at 100 % on a computer, the pointer over round 2 in the lane «Revisión», below the bands of the lanes «Plan» and «Implementación»
- **WHEN** the owner turns the wheel until the zoom reaches 200 %, and back to 110 %
- **THEN** round 2 is still under the pointer at each step

#### Scenario: Panning with the mouse

- **GIVEN** the graph at 150 % on a computer
- **WHEN** the owner presses the mouse button on group 3 and drags to the left
- **THEN** the graph scrolls to the right with the pointer, and the details of group 3 do not open

#### Scenario: Releasing the button outside the graph

- **GIVEN** the graph on a computer
- **WHEN** the owner presses the mouse button on the graph, moves out of it by less than 4 px and releases the button there, then moves the pointer back over the graph with no button held
- **THEN** the graph does not scroll, and the owner's next click on a node opens it

#### Scenario: Scrolling with one finger

- **GIVEN** the graph zoomed to 150 % on a phone
- **WHEN** the owner drags one finger sideways
- **THEN** the graph scrolls sideways and its zoom stays at 150 %

### Requirement: The tab stays current while it shows

While the tab shows and the page is visible, the panel SHALL read the changes again every 15 seconds and as soon as the progress or review state the hub reports for the pane changes. A failed reading SHALL keep the last rows and say that they could not be read. A change archived on the branch SHALL stay, as archived; a change neither active nor archived on the branch SHALL leave the list.

#### Scenario: Claude ticks a task

- **GIVEN** the graph of «show-progress» showing group 3 at «2/5», and the list's line «☑ 7/23 (30 %)» for that change
- **WHEN** the change's Claude ticks a task of group 3 and the list's line becomes «☑ 8/23 (34 %)»
- **THEN** the graph shows group 3 at «3/5» without waiting for the next 15-second reading

#### Scenario: The change is archived

- **GIVEN** the tab «Cambios» with the graph of «show-progress» expanded, in a worktree branched from `master`
- **WHEN** the change is archived on the branch
- **THEN** its row says «Archivado» with the date and its graph stays expanded

### Requirement: The changes' tab exists only while OpenSpec is on

While the hub's OpenSpec setting is off, the window menu SHALL NOT offer «Cambios de OpenSpec», every tab «Cambios» open in the panel SHALL close, as closing it by hand does, and the hub SHALL refuse to read a pane's changes for the tab with a 409 that says OpenSpec is off.

#### Scenario: Turning OpenSpec off with the tab open

- **GIVEN** window «feat/74-estado» showing its tab «Cambios», opened from its terminal
- **WHEN** the owner turns «Mostrar OpenSpec» off on another device
- **THEN** the tab «Cambios» closes and the window shows its terminal

#### Scenario: The window menu while OpenSpec is off

- **GIVEN** «Mostrar OpenSpec» off and window «feat/80-export», whose pane is in a git repository
- **WHEN** the owner opens its ··· menu
- **THEN** the menu has no «Cambios de OpenSpec»

#### Scenario: A reading asked while OpenSpec is off

- **GIVEN** «Mostrar OpenSpec» off
- **WHEN** the hub is asked for the changes of a pane's worktree for the tab
- **THEN** it answers 409 with «OpenSpec está desactivado en Ajustes» and runs nothing on the machine
