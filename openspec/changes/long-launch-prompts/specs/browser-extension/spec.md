## MODIFIED Requirements

### Requirement: The dialog adds a task to the board

The extension's dialog, on a Trello card or a GitHub issue, SHALL add a task to the «Agentes» board instead of launching one. Its form SHALL hold the folder, then the machine, the agent, the prompt, the new worktree with its name and base, and «Saltar permisos», and SHALL offer «A la cola», which adds the task last in the Inbox, and «Ejecutar ya», which launches it at once. It SHALL say where the task went, or that it is still being launched, and the warnings of its card or issue.

#### Scenario: To the queue from Trello

- **GIVEN** the dialog open on the card 12 of a Trello board
- **WHEN** the owner presses «A la cola»
- **THEN** the dialog closes and says the task's place in the queue of its machine, and the board shows it on top of «En cola»

#### Scenario: Run now from GitHub

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop»
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task launches on «linux-box», the dialog says in which window and that the issue was assigned, and the board shows the task in Doing

#### Scenario: Run now with Antigravity

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop», with Antigravity chosen
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task's window starts `agy`, and its prompt still asks to rename the window after the issue

#### Scenario: Run now on a slow machine

- **GIVEN** the dialog open on a card, for a machine whose shell takes 40 seconds to start
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** within 25 seconds the dialog says that the task is being launched on that machine and that the board will say whether it starts
