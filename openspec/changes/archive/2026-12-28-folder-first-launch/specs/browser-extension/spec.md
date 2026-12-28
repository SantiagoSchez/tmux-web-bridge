# Spec Delta

## MODIFIED Requirements

### Requirement: The dialog remembers its choices per repository

The task dialog SHALL remember, per GitHub repository, the folder and the base branch of the last task it added, as it does per Trello board, and offer them when it opens again on an issue of the same repository. It SHALL NOT remember the machine, which it proposes each time by its load.

#### Scenario: Two issues of one repository

- **GIVEN** a task added on the issue 42 of «acme/shop» for the folder «shop» of «linux-box», base «develop», and «shop» also on «mac», which now has less load
- **WHEN** the owner opens the dialog on the issue 7 of «acme/shop»
- **THEN** the dialog offers the folder «shop», the machine «mac» and the base «develop», while origin still has it

### Requirement: The dialog adds a task to the board

The extension's dialog, on a Trello card or a GitHub issue, SHALL add a task to the «Tareas» board instead of launching one. Its form SHALL hold the folder, then the machine, the agent, the prompt, the new worktree with its name and base, and «Saltar permisos», and SHALL offer «A la cola», which adds the task last in the Inbox, and «Ejecutar ya», which launches it at once. It SHALL say where the task went (its place in the queue, or its machine and window) and the warnings of its card or issue.

#### Scenario: To the queue from Trello

- **GIVEN** the dialog open on the card 12 of a Trello board
- **WHEN** the owner presses «A la cola»
- **THEN** the dialog closes and says the task's place in the queue of its machine, and the board shows it last in the Inbox

#### Scenario: Run now from GitHub

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop»
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task launches on «linux-box», the dialog says in which window and that the issue was assigned, and the board shows the task in Doing

#### Scenario: Run now with Antigravity

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop», with Antigravity chosen
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task's window starts `agy`, and its prompt still asks to rename the window after the issue and to mark the task done

### Requirement: The dialog offers the temporary folder

The task dialog SHALL offer «Carpeta temporal» beside the folders when the hub says it accepts tasks in a temporary folder and a machine is connected, and SHALL NOT offer it otherwise. While it is chosen, the dialog SHALL hide the new worktree, its name and its base branch, and SHALL send the task with the temporary folder as its target and no worktree. The dialog SHALL remember the choice per board or repository as it remembers a folder.

#### Scenario: A task to a temporary folder

- **GIVEN** the dialog open on the issue 42 of «acme/shop», with a hub that accepts temporary tasks
- **WHEN** the owner chooses «Carpeta temporal» and presses «A la cola»
- **THEN** the worktree fields are hidden, and the board shows the issue's task in the Inbox with «Carpeta temporal» and no worktree

#### Scenario: A hub without temporary tasks

- **GIVEN** a hub of a version before temporary tasks
- **WHEN** the owner opens the dialog on a Trello card
- **THEN** the folder list holds only the machines' folders, as before

#### Scenario: Remembered per repository

- **GIVEN** a task added from the repository «acme/shop» to a temporary folder of «linux-box»
- **WHEN** the owner opens the dialog on another issue of «acme/shop»
- **THEN** the dialog proposes «Carpeta temporal» and the connected machine with the least load

### Requirement: The dialog shows the load of each machine

The extension's dialog SHALL show, for each machine it offers, its tasks in course against its limit, as the hub gives them when the dialog opens. When the chosen machine is at its limit or over it, the dialog SHALL show the count in red and say so in words, and SHALL still let the owner press «A la cola» and «Ejecutar ya». With a hub that does not give those numbers, it SHALL show only the machine's name.

#### Scenario: Choosing a machine

- **GIVEN** «linux-box» with 3 tasks in course and a limit of 10
- **WHEN** the owner chooses a folder of «linux-box» in the dialog of a Trello card
- **THEN** the machine field offers «linux-box · 3/10 en curso»

#### Scenario: Over the limit

- **GIVEN** «linux-box» with 12 tasks in course and a limit of 10, chosen in the dialog
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** «12/10 en curso» was shown in red before, and the task launches

#### Scenario: An older hub

- **GIVEN** a hub that gives no load
- **WHEN** the owner chooses a folder of «linux-box» in the dialog
- **THEN** the machine field offers «linux-box» alone, and nothing says that a number is missing
