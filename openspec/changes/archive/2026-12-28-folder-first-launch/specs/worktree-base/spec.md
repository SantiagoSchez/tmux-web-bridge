# Spec Delta

## MODIFIED Requirements

### Requirement: The base branch offered first is the last one used, else the project's

The base branch offered first SHALL be the last one used for the same Trello board or GitHub repository, in the extension and in the board's explorer (each keeps its own), and for the same folder in «Nuevo worktree» and «Nueva tarea», which share it; with none, «Nueva tarea» SHALL take that folder's on another machine. With nothing remembered, or once the branch is gone from the remote, it SHALL be the project's base: `git.baseBranch` of `.claude/ka.json`, else the remote's default branch.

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

#### Scenario: Remembered for the folder on another machine

- **GIVEN** `develop` remembered on this device for the folder «shop» of «linux-box», and nothing for «shop» of «mac»
- **WHEN** «Nueva tarea» proposes «shop» on «mac» and the owner checks «En un worktree nuevo»
- **THEN** `develop` is the base branch offered first, while the origin of «shop» on «mac» has it

## ADDED Requirements

### Requirement: An edited base branch belongs to its folder

Editing an Inbox task, an automation or a scheduled message SHALL keep its saved base branch while its folder stays chosen, on any of the folder's machines, also when origin no longer has the branch (the form says so) or the branches cannot be read. With another folder chosen, the saved branch SHALL stay only when that folder's origin has it; else the form SHALL propose the project's base.

#### Scenario: Moved to another repository

- **GIVEN** an automation for «shop» in a new worktree from `release/2.0`, and a folder «api» whose origin has only `main`
- **WHEN** the owner edits it, chooses «api» and saves
- **THEN** the form showed «Base del proyecto (main)», without `release/2.0`, and the automation is saved with no base branch

#### Scenario: The branch is gone from its own origin

- **GIVEN** an Inbox task for «shop» in a new worktree from `release/1.9`, which was deleted from origin
- **WHEN** the owner edits its prompt and saves
- **THEN** the form showed «release/1.9 (ya no está en origin)», and the task keeps `release/1.9`

#### Scenario: The branches of another folder cannot be read

- **GIVEN** a scheduled message for «shop» in a new worktree from `release/2.0`, and a folder «api» whose branches cannot be read
- **WHEN** the owner edits it, chooses «api» and saves
- **THEN** the message is saved with no base branch

#### Scenario: Back to its folder

- **GIVEN** an automation for «shop» in a new worktree from `release/2.0`, which origin has
- **WHEN** the owner edits it, chooses «api» and then «shop» again
- **THEN** the form shows `release/2.0` again
