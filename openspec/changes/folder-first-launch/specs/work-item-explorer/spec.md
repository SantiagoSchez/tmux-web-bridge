# Spec Delta

## MODIFIED Requirements

### Requirement: Choosing an item opens the task form

Choosing a card or an issue SHALL open the task form, with the folder, then the machine, the prompt from the template of «Ajustes › Trello» or «Ajustes › GitHub», the new worktree option with its name and base branch, and «Saltarse los permisos», and the actions «A la cola» and «Ejecutar ya». The form SHALL remember the last folder and base branch per Trello board and per GitHub repository, and not the machine. On a computer, the form SHALL be no wider than the grid of boards and repositories.

#### Scenario: A card added to the queue

- **GIVEN** the card 12 «Arreglar el login» of the board «Producto»
- **WHEN** the owner chooses it, picks the folder «shop» and «linux-box», and presses «A la cola»
- **THEN** the card's task is the last of the Inbox, and the next card of «Producto» opens the form with «shop» and, of the machines that have it, the one with the least load

#### Scenario: The form on a computer

- **GIVEN** the explorer open on a computer's wide screen
- **WHEN** the owner chooses an issue
- **THEN** the form is as wide as the grid of boards and repositories, not the whole screen
