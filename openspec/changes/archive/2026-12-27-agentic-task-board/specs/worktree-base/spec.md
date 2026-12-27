# Spec Delta

## MODIFIED Requirements

### Requirement: Creating a worktree asks for its base branch

Every place that creates a worktree SHALL let the user pick the branch it starts from: the «Nuevo worktree» step of «Nuevo espacio» and «Nueva ventana»; the board's task form, its «Nueva tarea» and the browser extension's task dialog, when «En un worktree nuevo» is checked; and the form of an automation that runs in a new worktree. The choice SHALL list the branches of the target repository's `origin`, read on its machine after fetching from the remote.

#### Scenario: Branches of the target repository

- **GIVEN** a folder whose repository's `origin` has the branches `master`, `release/2.0` and `feature/login`
- **WHEN** the user opens «Nuevo worktree» on that folder
- **THEN** the base branch choice lists `master`, `release/2.0` and `feature/login`

#### Scenario: The list follows the destination

- **GIVEN** the browser extension's task dialog with «En un worktree nuevo» checked
- **WHEN** the user changes the destination to a folder of another repository
- **THEN** the base branch choice lists that repository's branches

#### Scenario: The remote cannot be reached

- **GIVEN** a repository whose remote does not answer
- **WHEN** the base branch choice opens
- **THEN** it lists the remote branches the machine already knows and says it could not refresh them

#### Scenario: Destination outside a repository

- **GIVEN** a destination folder that is not in a git repository
- **WHEN** the user checks «En un worktree nuevo»
- **THEN** the base branch choice says the folder is not a git repository and the task cannot be launched in a worktree

#### Scenario: Repository without remote branches

- **GIVEN** a repository with no `origin`, or whose `origin` has no branches
- **WHEN** the user checks «En un worktree nuevo»
- **THEN** the base branch choice says there is no branch to start from and the task can still be launched in a worktree without a base

#### Scenario: The branch list cannot be read

- **GIVEN** a machine that fails to answer the branch list
- **WHEN** the base branch choice opens
- **THEN** it says the branches could not be read, offers to read them again, and the task can still be launched in a worktree without a base

#### Scenario: A task written by hand

- **GIVEN** «Nueva tarea» on a folder whose repository's `origin` has the branches `master` and `release/2.0`
- **WHEN** the user checks «En un worktree nuevo»
- **THEN** the base branch choice lists `master` and `release/2.0`

### Requirement: The base branch offered first is the last one used, else the project's

The base branch offered first SHALL be the last one used for the same Trello board or the same GitHub repository, in the extension and in the board's explorer (each keeps its own), and for the same folder in «Nuevo worktree» and in «Nueva tarea», which share it. With nothing remembered, or when the remembered branch is no longer on the remote, it SHALL be the project's base: `git.baseBranch` of the repository's harness configuration (`.claude/ka.json`), else the remote's default branch.

#### Scenario: Remembered per Trello board

- **GIVEN** a task added from the extension on a card of board A with base `release/2.0`
- **WHEN** the user opens the extension's dialog on another card of board A
- **THEN** `release/2.0` is the base branch offered first

#### Scenario: Remembered per GitHub repository

- **GIVEN** a task added from the extension on an issue of «acme/shop» with base `release/2.0`
- **WHEN** the user opens the extension's dialog on another issue of «acme/shop»
- **THEN** `release/2.0` is the base branch offered first

#### Scenario: Remembered per board in the explorer

- **GIVEN** a task added from the board's explorer on a card of board A with base `release/2.0`
- **WHEN** the owner chooses another card of board A in the explorer
- **THEN** `release/2.0` is the base branch offered first

#### Scenario: Another board starts from the project's base

- **GIVEN** a project whose `.claude/ka.json` sets `git.baseBranch` to `develop`, and nothing remembered for board B
- **WHEN** the user opens the extension's dialog on a card of board B for that project
- **THEN** `develop` is the base branch offered first

#### Scenario: The old configuration name is not read

- **GIVEN** a project without `.claude/ka.json` whose `.claude/koalarnes.json` sets `git.baseBranch` to `develop`, whose remote's default branch is `main`, and nothing remembered
- **WHEN** the user opens «Nuevo worktree» on it
- **THEN** `main` is the base branch offered first

#### Scenario: Remembered per folder in «Nuevo worktree»

- **GIVEN** a worktree created with «Nuevo worktree» on folder F from `feature/login`
- **WHEN** the user opens «Nuevo worktree» on folder F again on the same device
- **THEN** `feature/login` is the base branch offered first

#### Scenario: Remembered branch gone from the remote

- **GIVEN** a board whose remembered base `release/1.9` was deleted from the remote
- **WHEN** the user opens the dialog on a card of that board
- **THEN** the project's base is offered first

#### Scenario: Project without a harness configuration

- **GIVEN** a repository without `.claude/ka.json` whose remote's default branch is `main`, and nothing remembered
- **WHEN** the user opens «Nuevo worktree» on it
- **THEN** `main` is the base branch offered first

#### Scenario: Shared by «Nuevo worktree» and «Nueva tarea»

- **GIVEN** a worktree created with «Nuevo worktree» on folder F from `feature/login`
- **WHEN** the user opens «Nueva tarea» on folder F on the same device and checks «En un worktree nuevo»
- **THEN** `feature/login` is the base branch offered first
