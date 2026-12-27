# trello-card-launch Specification

## Purpose

What a Claude task launched on a Trello card, from the Chrome extension or from the panel's Trello drawer, gets from that card besides its prompt, so its window is easy to recognise in the panel and in tmux.

## Requirements

### Requirement: The window keeps its launch name until the agent renames it

A card's window SHALL be created with the name it gets today (its worktree's name with feat/ or bug/, or else the card's title) and kept fixed, so that the host kit does not replace the name the agent gives it. The comment left on the card SHALL name the window as it was launched.

#### Scenario: The agent renames the window

- **GIVEN** a task launched on the card #481 in the worktree «feature/481-permitir-reintentar-subidas», its window named «feat/481-permitir-reintentar-subidas»
- **WHEN** the agent runs the rename the instruction gives, with «Reintentar subidas fallidas»
- **THEN** the window is named «Reintentar subidas fallidas» in tmux and in the panel, and keeps that name while Claude works in it

#### Scenario: The comment on the card

- **GIVEN** a task launched on the card #481 in the worktree «feature/481-permitir-reintentar-subidas»
- **WHEN** the hub comments on the card
- **THEN** the comment names the window «feat/481-permitir-reintentar-subidas»

### Requirement: A card the hub cannot read launches without the instruction

The hub SHALL read the card once per launch. When it cannot read it, the task SHALL still launch, with the prompt alone and the window name of the task, and the task SHALL show a warning on the board saying the card could not be read, as it does when the card cannot be moved or commented on.

#### Scenario: Trello does not answer

- **GIVEN** a task on the card #481 while Trello's API answers with an error
- **WHEN** it launches
- **THEN** the task starts with the prompt alone, and the board shows on the task a warning that the card could not be read

### Requirement: Launches without a card do not change

A launch that carries neither a card nor a GitHub issue (a new worktree from «Nuevo espacio» or «Nueva ventana», or a run of an automation) SHALL type the prompt alone into its window, as before this change.

#### Scenario: A launch without a card

- **GIVEN** «Nueva ventana» of «Local · demo» starting Claude in the new worktree «feature/12-tests» with the prompt «revisa los tests»
- **WHEN** it launches
- **THEN** the text typed into the new window is «revisa los tests» alone

### Requirement: A card's board task renames its window after the card

When a task of the «Tareas» board on a Trello card is launched, the text typed into its new window SHALL start with an instruction, in Spanish, for the agent to rename its own tmux window first, with a summary of the card's title without its number, of at most 30 characters. It SHALL quote the title and give the command that renames the agent's window. The task's prompt SHALL follow it, unchanged, after the instruction to mark the task done when the machine's kit has that command.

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

When a card's task is launched, the hub SHALL move the card to the end of its board's Doing list and comment where the task runs. When the task reaches Done, the hub SHALL move the card to its board's Done list («Done», with or without an emoji), unless the card is in it or the task came back from Done on its own. A board without either list, or a move or comment Trello refuses, SHALL leave a warning on the task and change nothing else. Moving a task back to Doing SHALL NOT move its card.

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

#### Scenario: More work on a finished card

- **GIVEN** a task in Done on the card #481, which the owner moved to «👀 Review», and whose agent goes back to work, so the task is in Doing
- **WHEN** the task reaches Done again
- **THEN** the card stays in «👀 Review», and no warning is shown
