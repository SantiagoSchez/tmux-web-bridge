# trello-card-launch Specification Delta

## MODIFIED Requirements

### Requirement: A card's board task renames its window after the card

When a task of the «Agentes» board on a Trello card is launched, the text typed into its new window SHALL start with an instruction, in Spanish, for the agent to rename its own tmux window first, with a summary of the card's title without its number, of at most 30 characters. It SHALL quote the title and give the command that renames the agent's window. The task's prompt SHALL follow it, unchanged, with no other instruction between them.

#### Scenario: A card's task launched by the queue

- **GIVEN** a task on the card #481 «Permitir reintentar las subidas de vídeo que fallan por timeout» with the prompt «Haz la tarjeta https://trello.com/c/aB3dE6fG», in a new worktree
- **WHEN** the queue launches it
- **THEN** the text typed into the new window starts with the instruction to rename the window with a summary of «Permitir reintentar las subidas de vídeo que fallan por timeout», without a number and of at most 30 characters, and ends with «Haz la tarjeta https://trello.com/c/aB3dE6fG»

#### Scenario: A card's task launched with «Ejecutar ya»

- **GIVEN** the card #485 «Permitir añadir avatares a los alumnos» chosen in the board's explorer
- **WHEN** the owner adds it with «Ejecutar ya»
- **THEN** the text typed into the new window starts with the instruction to rename the window after «Permitir añadir avatares a los alumnos»

#### Scenario: A card's task with the prompt left empty

- **GIVEN** a task on the card #458 «Búsqueda y descarga de certificados» in a new worktree, with the prompt emptied
- **WHEN** it launches
- **THEN** the text typed into the new window is the instruction to rename the window after «Búsqueda y descarga de certificados», alone
