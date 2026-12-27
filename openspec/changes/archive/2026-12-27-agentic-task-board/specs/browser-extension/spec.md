# Spec Delta

## ADDED Requirements

### Requirement: The dialog shows the load of each machine

The extension's dialog SHALL show, for each machine it offers, its tasks in course against its limit, as the hub gives them when the dialog opens. When the chosen machine is at its limit or over it, the dialog SHALL show the count in red and say so in words, and SHALL still let the owner press «A la cola» and «Ejecutar ya». With a hub that does not give those numbers, it SHALL show only the machine's name.

#### Scenario: Choosing a machine

- **GIVEN** «linux-box» with 3 tasks in course and a limit of 10
- **WHEN** the owner opens the dialog on a Trello card
- **THEN** the machine field offers «linux-box · 3/10 en curso»

#### Scenario: Over the limit

- **GIVEN** «linux-box» with 12 tasks in course and a limit of 10, chosen in the dialog
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** «12/10 en curso» was shown in red before, and the task launches

#### Scenario: An older hub

- **GIVEN** a hub that gives no load
- **WHEN** the owner opens the dialog
- **THEN** the machine field offers «linux-box» alone, and nothing says that a number is missing

## MODIFIED Requirements

### Requirement: The dialog adds a task to the board

The extension's dialog, on a Trello card or a GitHub issue, SHALL add a task to the «Tareas» board instead of launching one. Its form SHALL hold the machine, the folder, the agent, the prompt, the new worktree with its name and base, and «Saltar permisos», and SHALL offer «A la cola», which adds the task last in the Inbox, and «Ejecutar ya», which launches it at once. It SHALL say where the task went (its place in the queue, or its machine and window) and the warnings of its card or issue.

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
