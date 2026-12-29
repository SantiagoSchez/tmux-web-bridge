# browser-extension Specification Delta

## MODIFIED Requirements

### Requirement: The dialog adds a task to the board

The extension's dialog, on a Trello card or a GitHub issue, SHALL add a task to the «Agentes» board instead of launching one. Its form SHALL hold the folder, then the machine, the agent, the prompt, the new worktree with its name and base, and «Saltar permisos», and SHALL offer «A la cola», which adds the task last in the Inbox, and «Ejecutar ya», which launches it at once. It SHALL say where the task went (its place in the queue, or its machine and window) and the warnings of its card or issue.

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

### Requirement: The dialog reports what the hub refuses

A card or an issue that already has a task in Inbox or Doing SHALL be refused with the hub's message. A hub older than the board, which still accepts the extension's token, SHALL be reported as such, and SHALL NOT be taken for a token problem. A read-only token SHALL be reported as one, and SHALL NOT be taken for an older hub.

#### Scenario: An issue already on the board

- **GIVEN** the issue 42 has a task in the Inbox
- **WHEN** the owner presses «A la cola» on it in the extension
- **THEN** the dialog says «El issue ya tiene una tarea en cola», and no task is added

#### Scenario: A hub without the board

- **GIVEN** a hub of a version before the board, which accepts the extension's token
- **WHEN** the owner presses «A la cola» in the dialog
- **THEN** the dialog says the panel is older than the task board and has to be updated, and does not send the owner to the options for another token

#### Scenario: A read-only token

- **GIVEN** the extension set with a read-only token
- **WHEN** the owner presses «A la cola» in the dialog
- **THEN** the dialog says the token is read-only and sends the owner to make a read-write one in «Ajustes › Tokens de acceso», and no task is added
