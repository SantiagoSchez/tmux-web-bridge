# Spec Delta

## ADDED Requirements

### Requirement: The changes are known only while OpenSpec is on

While the hub's OpenSpec setting («Ajustes › OpenSpec») is off, the hub SHALL NOT read any repository's `openspec/changes/` and the panel SHALL know no active change of any pane: no list or «Pendientes» line, no header button, no change in a window's details and no «Propuesta de <change>» entry. Turning it on SHALL read the panes' folders again at once.

#### Scenario: Turning OpenSpec off

- **GIVEN** window «feat/74-estado» of «Local · shop» in the detailed list, its line «☑ 7/23 (30 %) · PR #74», its header button «☑ 7/23 (30 %)» and its menu entry «Propuesta de show-progress»
- **WHEN** the owner turns «Mostrar OpenSpec» off
- **THEN** on every device the line, the button and the menu entry go, and the window's row still shows its worktree

#### Scenario: Nothing is read while it is off

- **GIVEN** «Mostrar OpenSpec» off and a pane in a repository with `.claude/ka.json` and the folder `openspec/changes/show-progress/`
- **WHEN** the hub reads the worktree and branch of that pane's folder
- **THEN** the script it runs on the machine reads nothing under `openspec/` and the pane carries no change

#### Scenario: Turning OpenSpec off while a machine does not answer

- **GIVEN** window «feat/74-estado» of «Local · shop» showing «☑ 7/23 (30 %)», and its machine not answering for 10 seconds, so the list still shows its windows
- **WHEN** the owner turns «Mostrar OpenSpec» off
- **THEN** the window's line and header button go at once, and the window stays in the list

#### Scenario: Turning OpenSpec on again

- **GIVEN** «Mostrar OpenSpec» off and a pane whose folder has the change «show-progress» at 7 of 23 tasks
- **WHEN** the owner turns it on
- **THEN** the window shows «☑ 7/23 (30 %)» again without waiting for the next 15-second reading

## MODIFIED Requirements

### Requirement: The active changes of a harness repository are found

While the hub's OpenSpec setting is on, for a pane whose folder is inside a git repository whose top folder has a harness configuration (`.claude/ka.json`), the panel SHALL know the active OpenSpec changes of that top folder, up to 20: each folder under `openspec/changes/` except `archive/`, in name order. A folder whose name holds a tab or a line break SHALL be left out. A repository without a harness configuration SHALL have none.

#### Scenario: A worktree with one change

- **GIVEN** a pane in the worktree «feature-74-estado» of the repository «shop», which has `.claude/ka.json` and the folders `openspec/changes/show-progress/` and `openspec/changes/archive/`
- **WHEN** the panel reads that pane's folder
- **THEN** it knows one active change, «show-progress»

#### Scenario: Several changes in one worktree

- **GIVEN** a pane in a repository with `.claude/ka.json` and the folders `openspec/changes/fix-login/` and `openspec/changes/add-export/`
- **WHEN** the panel reads that pane's folder
- **THEN** it knows two active changes, «add-export» first and «fix-login» second

#### Scenario: A repository without a harness configuration

- **GIVEN** a pane in a repository with `openspec/changes/add-export/` and no `.claude/ka.json`
- **WHEN** the panel reads that pane's folder
- **THEN** it knows no active change

#### Scenario: A repository with only the old configuration name

- **GIVEN** a pane in a repository with `openspec/changes/add-export/` and `.claude/koalarnes.json` but no `.claude/ka.json`
- **WHEN** the panel reads that pane's folder
- **THEN** it knows no active change

### Requirement: The changes are read apart from the poll and after each state change

While the hub's OpenSpec setting is on, the panel SHALL read the changes of the panes' folders together with their worktree and branch, apart from the poll of the windows, again at most every 15 seconds, and again as soon as a pane of the machine changes state. Reading them SHALL NOT run git commands beyond the ones that find each folder's repository.

#### Scenario: Claude finishes after ticking tasks

- **GIVEN** a window showing «☑ 6/23 (26 %)» for the change «show-progress», whose Claude ticks the seventh task and finishes
- **WHEN** the panel sees that pane change from 🔨 to ✅
- **THEN** it reads that folder again and the window shows «☑ 7/23 (30 %)» without waiting for the next 15-second reading
