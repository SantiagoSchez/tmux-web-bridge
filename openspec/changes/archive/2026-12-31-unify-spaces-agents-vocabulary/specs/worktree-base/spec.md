# Spec Delta

## MODIFIED Requirements

### Requirement: Creating a worktree asks for its base branch

Every place that creates a worktree SHALL let the user pick the branch it starts from: the «Nuevo worktree» step of «Nuevo espacio» and «Nuevo agente»; the board's task form, its «Nueva tarea» and the browser extension's task dialog, when «En un worktree nuevo» is checked; and the form of an automation that runs in a new worktree. The choice SHALL list the branches of the target repository's `origin`, read on its machine after fetching from the remote.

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
