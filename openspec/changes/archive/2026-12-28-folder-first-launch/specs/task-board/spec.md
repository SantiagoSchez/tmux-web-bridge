# Spec Delta

## MODIFIED Requirements

### Requirement: The task form offers the temporary folder

The panel's task form SHALL offer «Carpeta temporal» beside the folders, on every connected machine. While it is chosen, the form SHALL hide the new worktree and its base branch. Editing an Inbox task SHALL move it from a folder to the temporary folder and back. The form SHALL remember the temporary folder per board, repository or email account as it remembers a folder.

#### Scenario: Adding a task to a temporary folder

- **GIVEN** the form of the issue 42 of «acme/shop», for «linux-box», with «En un worktree nuevo» checked
- **WHEN** the owner chooses «Carpeta temporal»
- **THEN** the worktree box and its name and base are hidden, and «A la cola» adds the task with the temporary folder and no worktree

#### Scenario: Editing a task into a temporary folder

- **GIVEN** an Inbox task in the folder «shop»
- **WHEN** the owner edits it, chooses «Carpeta temporal» and saves
- **THEN** the task shows «Carpeta temporal», has no worktree, and waits in its place of the Inbox

#### Scenario: Editing a temporary task into a folder

- **GIVEN** an Inbox task in the temporary folder
- **WHEN** the owner edits it, chooses the folder «shop» and saves
- **THEN** the task shows «shop» and launches there

#### Scenario: The form remembers the choice

- **GIVEN** a task added from the repository «acme/shop» to a temporary folder of «linux-box»
- **WHEN** the owner opens the form on another issue of «acme/shop»
- **THEN** the form proposes «Carpeta temporal» and the connected machine with the least load

### Requirement: The owner writes a task by hand

The board's «Añadir» button SHALL open «Nueva tarea»: what to do, the agent, the folder or «Carpeta temporal», the machine, whether it goes in a new worktree with its name and base, and whether it skips permissions, with «A la cola» and «Ejecutar ya». A task with no text SHALL be refused. The form SHALL also have a link that opens the explorer in its place, to bring a Trello card or a GitHub issue.

#### Scenario: To the queue

- **GIVEN** «Nueva tarea» with the text «Quita los avisos del build», Claude Code, the folder «shop» and «linux-box»
- **WHEN** the owner presses «A la cola»
- **THEN** the form closes and the task is the last one of the Inbox

#### Scenario: Without text

- **GIVEN** «Nueva tarea» with «En un worktree nuevo» checked and no text
- **WHEN** the owner looks at «A la cola» and «Ejecutar ya»
- **THEN** neither can be pressed

#### Scenario: In a new worktree

- **GIVEN** «Nueva tarea» with the text «Quita los avisos del build» and a folder of a git repository
- **WHEN** the owner checks «En un worktree nuevo»
- **THEN** the form proposes the name «feature/quita-los-avisos-del-build», which follows the text until the owner changes it by hand

#### Scenario: Without any account

- **GIVEN** a panel with neither a Trello nor a GitHub account
- **WHEN** the owner writes a task by hand
- **THEN** the hub takes it and the queue launches it

#### Scenario: Going to the explorer and back

- **GIVEN** «Nueva tarea» with a text not sent
- **WHEN** the owner opens the explorer from it, closes it without adding anything and presses «Añadir» again
- **THEN** the form shows the text as it was left

### Requirement: «Nueva tarea» remembers where the last one went

On each device, «Nueva tarea» SHALL propose the folder, or the temporary folder, of the last task written by hand there, while a connected machine has it, else the first folder of the list, and the agent as every launch dialog does. The places remembered for Trello boards, GitHub repositories and email accounts SHALL stay apart from it.

#### Scenario: A second task

- **GIVEN** a task written by hand for the folder «shop» of «linux-box», which has less load than the other machines that have it
- **WHEN** the owner opens «Nueva tarea» on the same device
- **THEN** it proposes «shop» and «linux-box»

#### Scenario: The folder is gone

- **GIVEN** a last task written for a folder that was later removed from «Nuevo espacio»
- **WHEN** the owner opens «Nueva tarea»
- **THEN** it proposes the first folder of the list and a machine that has it
