# Spec Delta

## Purpose

Lets the owner see, in a window's tab, where an OpenSpec change of that window's repository stands: its artifacts, its task groups, its review rounds and findings, and what the repository's other worktrees are doing in parallel.

## ADDED Requirements

### Requirement: A change's graph opens as a tab of its window

The panel SHALL show the graph of an active OpenSpec change of the folder of the pane a window works on in a tab of that window titled with the change's name. A window SHALL hold one graph tab per change: opening the graph of a change whose tab is open SHALL show that tab.

#### Scenario: Opening a change's graph

- **GIVEN** window «feat/74-estado» of «Local · shop» open, working on a pane whose folder has the change «show-progress»
- **WHEN** the owner opens the graph of «show-progress»
- **THEN** a tab «show-progress» is added after the window's tabs and shows the graph of that change

#### Scenario: Opening it again

- **GIVEN** the same window with the tab «show-progress» open and its terminal shown
- **WHEN** the owner opens the graph of «show-progress» again
- **THEN** no tab is added and the tab «show-progress» shows

#### Scenario: Two changes' graphs

- **GIVEN** the window «shop» with the tab «show-progress» holding that change's graph, and the active change «fix-login» in the same folder
- **WHEN** the owner opens the graph of «fix-login»
- **THEN** a tab «fix-login» is added after «show-progress» and shown

### Requirement: The graph lays a change out in four lanes

The graph SHALL show four lanes in this order: «Plan», «Implementación», «Revisión» and «Cierre». «Plan» SHALL hold the artifacts. A task group of `tasks.md` SHALL go to «Revisión» when its `ka-step` marker is 6, to «Cierre» when it is 7 to 10 or the group has no number, and to «Implementación» otherwise. «Revisión» SHALL also hold the review rounds and findings. Reading `tasks.md` SHALL take a time in proportion to its length, whatever its lines hold.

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

### Requirement: The review lane shows each round and its findings

When the change has a `review.json` of version 1 of at most 64 KB, «Revisión» SHALL show a node per round in its order, titled «Antes del PR» for the source `pre-pr` and «Ronda <n>» otherwise, with its source when it is not a pull request review, and the counts of its findings by severity. It SHALL show a node per finding that is not a `NITPICK`, with its id, severity, title and state («Abierto», «Corregido», «Retirado», «Descartado»). Any other `review.json` SHALL add no round or finding.

#### Scenario: A change in its second round

- **GIVEN** a `review.json` of version 1 with a round 1 of source `pre-pr` and a round 2 of source `review-pr`, the finding «R1-01» (REQUIRED, opened in round 1, fixed in round 2), the finding «R2-01» (SUGGESTION, opened in round 2, open) and the finding «R2-02» (NITPICK)
- **WHEN** the graph shows
- **THEN** «Revisión» shows «Antes del PR», «Ronda 2», «R1-01» reading «Corregido» and «R2-01» reading «Abierto», and no node for «R2-02»

#### Scenario: A registry of another version

- **GIVEN** a change whose `review.json` has `version` 2
- **WHEN** its graph shows
- **THEN** «Revisión» shows the change's step 6 group and no round or finding

### Requirement: Edges follow the order of the work and of the review

The graph SHALL draw an edge from each task group to the next one in the order of `tasks.md`, from each artifact of «Plan» to the next one and from «Tareas» to the first group, from the group of step 6 to the first round, from each round to the next one, from each round to each finding it opened, and from each fixed finding to the round in which it was marked fixed. An edge whose end has no node SHALL be left out.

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

### Requirement: Tapping a finding or a round shows its details

Tapping a finding SHALL show in the details panel its id, severity, state, title, file and line, and the reason recorded when it was closed, with a button that opens its file of the change's repository at its line. Tapping a round SHALL show its source, its mode, its commit, its date and its findings, each of which shows its own details when tapped. A finding's severity SHALL read «Crítico», «Obligatorio», «Sugerencia» or «Pregunta», in its node and in its details.

#### Scenario: A finding's details

- **GIVEN** the finding «R1-02» (REQUIRED, fixed in round 2) of `web/src/components/Tree.tsx`, line 370, with a reason recorded
- **WHEN** the owner taps it
- **THEN** the details panel shows «R1-02», «Obligatorio», «Corregido», its title, `web/src/components/Tree.tsx:370` and the reason

#### Scenario: Opening a finding's file

- **GIVEN** the details of «R1-02» showing
- **WHEN** the owner presses its button to open the file
- **THEN** `web/src/components/Tree.tsx` of the change's repository opens in a tab of the window at line 370

#### Scenario: A round's details

- **GIVEN** round 2 of source `review-pr`, mode `full`, commit `73ed315`, with the findings «R2-01» (SUGGESTION), «R2-03» (REQUIRED) and «R2-02» (NITPICK)
- **WHEN** the owner taps it
- **THEN** the details panel shows «Ronda 2», its mode, `73ed315`, its date, «R2-01» and «R2-03», and not «R2-02»

### Requirement: The details panel stays inside the graph's tab

The details panel SHALL show beside the graph on a wide screen and over its lower part on a phone, follow each new reading of their graph, and close when their node or graph goes. Tapping another node SHALL replace them. The close button, Escape (with nothing over the tab) and the back button SHALL close them, leaving the graph as it was, before back closes the tab; while the tab is hidden, back SHALL act as without them.

#### Scenario: Back on a phone

- **GIVEN** the graph of «show-progress» on a phone with the details of group 3 showing
- **WHEN** the owner presses the phone's back button
- **THEN** the details panel closes and the graph tab stays, scrolled and zoomed as it was

#### Scenario: Back from the terminal with the details open

- **GIVEN** the graph of «show-progress» on a phone with the details of group 3 showing, and then the window's terminal shown
- **WHEN** the owner presses the phone's back button twice
- **THEN** each press does what it does with no graph open, and the graph's tab, shown again, still shows the details of group 3

#### Scenario: A parallel change's details stay current

- **GIVEN** the graph of «add-export» expanded under its row, with the details of its group 3 at «2/5» showing
- **WHEN** a task of that group is ticked and the graphs are read again
- **THEN** the node and the details of group 3 both show «3/5» and the new tick

#### Scenario: The details close when their graph goes

- **GIVEN** the details of a node of «add-export», expanded under its row, showing
- **WHEN** the owner collapses «add-export», or «add-export» is archived
- **THEN** the details panel closes

#### Scenario: Escape with the settings open

- **GIVEN** the graph of «show-progress» on a computer with the details of group 3 showing, and «Ajustes» opened over it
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

The graph SHALL scroll in both directions when it does not fit the tab and keep each lane's name in view while it scrolls sideways. Buttons SHALL zoom out, zoom in and fit the whole graph to the tab's width, between 25 % and 200 %, with the zoom shown as a percentage; a graph wider than the tab at 25 % SHALL fit at 25 % and scroll sideways. The zoom SHALL last while the tab is open. The graph SHALL open scrolled to the group «En curso», or to its last node when no group is.

#### Scenario: Fitting a wide graph on a computer

- **GIVEN** the graph of a change with twelve groups open on a computer, in a tab 1100 px wide
- **WHEN** the owner presses «Ajustar»
- **THEN** the whole graph fits the tab's width and the zoom shows its percentage

#### Scenario: Fitting a wide graph on a phone

- **GIVEN** the graph of a change with twelve groups open on a phone
- **WHEN** the owner presses «Ajustar»
- **THEN** the zoom shows 25 % and the graph's start shows, the rest reachable by scrolling sideways

#### Scenario: Opening a change half done

- **GIVEN** a change whose ninth group is «En curso»
- **WHEN** the owner opens its graph
- **THEN** the ninth group's node shows in the graph's visible part

### Requirement: A pinch zooms the graph around the fingers

On a touch screen, a two-finger pinch on the graph SHALL zoom it, keeping the point between the fingers in place, within the limits of the buttons, without zooming the page. On a computer, a trackpad pinch, or the wheel with Ctrl held, SHALL do the same around the pointer. One finger, and the wheel alone, SHALL scroll the graph.

#### Scenario: Pinching on a phone

- **GIVEN** the graph of «show-progress» at 100 % on a phone, with group 3 between the owner's fingers
- **WHEN** the owner spreads two fingers on the graph
- **THEN** the graph zooms in, group 3 stays between the fingers, the zoom's percentage follows, and the page itself does not zoom

#### Scenario: Zooming with Ctrl and the wheel

- **GIVEN** the graph at 100 % on a computer, the pointer over round 2
- **WHEN** the owner turns the wheel back with Ctrl held
- **THEN** the graph zooms in around round 2 and the browser's own zoom does not change

#### Scenario: Scrolling with one finger

- **GIVEN** the graph zoomed to 150 % on a phone
- **WHEN** the owner drags one finger sideways
- **THEN** the graph scrolls sideways and its zoom stays at 150 %

### Requirement: The graph stays current while it shows

While a graph tab shows and the page is visible, the panel SHALL read the graph again every 15 seconds and as soon as the progress or review state the hub reports for that change changes. A failed reading SHALL keep the last graph and say that it could not be read. When the change is no longer active (archived or removed), the tab SHALL say so instead of the graph.

#### Scenario: Claude ticks a task

- **GIVEN** the graph of «show-progress» showing group 3 at «2/5», and the list's line «☑ 7/23 (30 %)» for that change
- **WHEN** the change's Claude ticks a task of group 3 and the list's line becomes «☑ 8/23 (34 %)»
- **THEN** the graph shows group 3 at «3/5» without waiting for the next 15-second reading

#### Scenario: The change is archived

- **GIVEN** the graph of «show-progress» open
- **WHEN** the change is archived and its folder leaves `openspec/changes/`
- **THEN** the tab says that «show-progress» is no longer an active change

### Requirement: The other worktrees and changes show as collapsed lanes

Under the graph, the panel SHALL list as collapsed rows the repository's other worktrees, its main checkout among them, and the other active changes of the window's own worktree. A worktree's row SHALL show its name, its branch, each active change with the list's facts for it, or that it has none, and the windows working in it with their state: a window shows only in the row of the innermost worktree holding its pane's folder.

#### Scenario: Two worktrees in parallel

- **GIVEN** the graph of «show-progress» in the worktree «feature-74-estado» of «shop», whose repository also has the main checkout on `master` with no active change and the worktree «feature-80-export» on `feature/80-export` with the change «add-export» at 3 of 10 tasks and pull request 81, in which window «feat/80-export» of «Local · shop» works and has finished
- **WHEN** the graph shows
- **THEN** a row «shop · master» says it has no active change, and a row «feature-80-export · feature/80-export» shows «add-export», «3/10 (30 %) · PR #81» and the window «feat/80-export» as finished

#### Scenario: A worktree inside the main checkout

- **GIVEN** the graph of «add-export» in the worktree «feature-80-export», whose repository's main checkout is «/srv/shop» and has the linked worktree «/srv/shop/.claude/worktrees/fix» in which window «fix» works
- **WHEN** the graph shows
- **THEN** the window «fix» shows in the row of «fix» and not in the row of «shop»

#### Scenario: Another change of the same worktree

- **GIVEN** the graph of «show-progress» in a worktree that also has the active change «fix-login»
- **WHEN** the graph shows
- **THEN** a row of that worktree lists «fix-login» with its facts

### Requirement: A collapsed lane opens its window or expands its graph

Tapping a window of a collapsed row SHALL open that window. Tapping a change of a collapsed row SHALL expand that change's graph in place, read from its worktree, whose nodes show their details and open their files as in the window's own change; tapping it again SHALL collapse it. A worktree that is no longer one of the repository's SHALL show an error and nothing else.

#### Scenario: Expanding a parallel change

- **GIVEN** the graph of «show-progress» with the collapsed row of «feature-80-export» listing «add-export»
- **WHEN** the owner taps «add-export»
- **THEN** the graph of «add-export» shows under that row, and tapping its group 3 shows the tasks of that group of «add-export» in the worktree «feature-80-export»

#### Scenario: Going to the window of a parallel worktree

- **GIVEN** the same row showing the window «feat/80-export»
- **WHEN** the owner taps that window
- **THEN** the panel opens window «feat/80-export»
