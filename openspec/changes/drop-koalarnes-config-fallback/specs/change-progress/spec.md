## MODIFIED Requirements

### Requirement: The active changes of a harness repository are found

For a pane whose folder is inside a git repository whose top folder has a harness configuration (`.claude/ka.json`), the panel SHALL know the active OpenSpec changes of that top folder, up to 20: each folder under `openspec/changes/` except `archive/`, in name order. A folder whose name holds a tab or a line break SHALL be left out. A repository without a harness configuration SHALL have none.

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
