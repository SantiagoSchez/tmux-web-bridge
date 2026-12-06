# Spec Delta

## REMOVED Requirements

### Requirement: A card's task renames its window after the card

**Reason**: A card's task is no longer launched from the extension or the panel's Trello drawer, which is removed: it is a task of the «Tareas» board, launched by the queue or with «Ejecutar ya».

**Migration**: «A card's board task renames its window after the card» keeps the same instruction for the board's tasks, with the instruction to mark the task done before the prompt.

## MODIFIED Requirements

### Requirement: A card the hub cannot read launches without the instruction

The hub SHALL read the card once per launch. When it cannot read it, the task SHALL still launch, with the prompt alone and the window name of the task, and the task SHALL show a warning on the board saying the card could not be read, as it does when the card cannot be moved or commented on.

#### Scenario: Trello does not answer

- **GIVEN** a task on the card #481 while Trello's API answers with an error
- **WHEN** it launches
- **THEN** the task starts with the prompt alone, and the board shows on the task a warning that the card could not be read

## ADDED Requirements

### Requirement: A card's board task renames its window after the card

When a task of the «Tareas» board on a Trello card is launched, by the queue or with «Ejecutar ya», the text typed into its new window SHALL start with an instruction, in Spanish, for the agent to rename its own tmux window before anything else, with a summary of the card's title, without the card's number, of at most 30 characters. The instruction SHALL quote the card's title and give the command that renames the window the agent runs in. The task's prompt SHALL follow it, after the instruction to mark the task done when the machine's kit has that command, unchanged.

#### Scenario: A card's task launched by the queue

- **GIVEN** a task on the card #481 «Permitir reintentar las subidas de vídeo que fallan por timeout» with the prompt «Haz la tarjeta https://trello.com/c/aB3dE6fG», in a new worktree
- **WHEN** the queue launches it
- **THEN** the text typed into the new window starts with the instruction to rename the window with a summary of «Permitir reintentar las subidas de vídeo que fallan por timeout», without a number and of at most 30 characters, and ends with «Haz la tarjeta https://trello.com/c/aB3dE6fG»

#### Scenario: A card's task launched with «Ejecutar ya»

- **GIVEN** the card #485 «Permitir añadir avatares a los alumnos» chosen in the board's explorer
- **WHEN** the owner adds it with «Ejecutar ya»
- **THEN** the text typed into the new window starts with the instruction to rename the window after «Permitir añadir avatares a los alumnos»

#### Scenario: A card's task with the prompt left empty

- **GIVEN** a task on the card #458 «Búsqueda y descarga de certificados» in a new worktree, with the prompt emptied, on a machine whose kit has no command to mark a task done
- **WHEN** it launches
- **THEN** the text typed into the new window is the instruction to rename the window after «Búsqueda y descarga de certificados», alone

### Requirement: The card follows its task to Doing and to Done

When a card's task is launched, the hub SHALL move the card to the end of its board's Doing list and comment on it where the task runs, as a launch does. When the task reaches Done, the hub SHALL move the card to its board's Done list (the list named «Done», with an emoji or without), unless the card is already in it. A board without a Doing or a Done list, or a move or a comment Trello refuses, SHALL leave a warning on the task and change nothing else. Moving a task back from Done to Doing SHALL NOT move its card.

#### Scenario: The task is done

- **GIVEN** a task in Doing on the card #481, which is in the list «🚧 Doing» of a board with a list «✅ Done»
- **WHEN** the task reaches Done
- **THEN** the card is in «✅ Done»

#### Scenario: The work already moved it

- **GIVEN** a task in Doing on a card that the agent's work already moved to «Done»
- **WHEN** the task reaches Done
- **THEN** the card stays where it is, and no warning is shown

#### Scenario: A board without a Done list

- **GIVEN** a task on a card of a board with no list named «Done»
- **WHEN** the task reaches Done
- **THEN** the card stays in its list, and the task shows a warning that the board has no Done list
