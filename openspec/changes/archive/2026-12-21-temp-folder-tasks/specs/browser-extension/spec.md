# Spec Delta

## ADDED Requirements

### Requirement: The dialog offers the temporary folder

The task dialog SHALL offer «Carpeta temporal» beside the folders of the chosen machine when the hub says it accepts tasks in a temporary folder, and SHALL NOT offer it otherwise. While it is chosen, the dialog SHALL hide the new worktree, its name and its base branch, and SHALL send the task with the temporary folder as its target and no worktree. The dialog SHALL remember the choice per board or repository as it remembers a folder.

#### Scenario: A task to a temporary folder

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», with a hub that accepts temporary tasks
- **WHEN** the owner chooses «Carpeta temporal» and presses «A la cola»
- **THEN** the worktree fields are hidden, and the board shows the issue's task in the Inbox with «Carpeta temporal» and no worktree

#### Scenario: A hub without temporary tasks

- **GIVEN** a hub of a version before temporary tasks
- **WHEN** the owner opens the dialog on a Trello card
- **THEN** the folder list holds only the machine's folders, as before

#### Scenario: Remembered per repository

- **GIVEN** a task added from the repository «acme/shop» to a temporary folder of «linux-box»
- **WHEN** the owner opens the dialog on another issue of «acme/shop»
- **THEN** the dialog proposes «linux-box» and «Carpeta temporal»
