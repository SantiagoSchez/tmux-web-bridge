# work-item-explorer Specification

## Purpose

The «Tareas» board's explorer of work items: the Trello boards and GitHub repositories the panel's accounts reach, their open cards or issues with enough detail to choose one, and the form that turns one into a task.

## Requirements

### Requirement: The explorer lists the boards and repositories the accounts reach

The board SHALL have an «Añadir» button that opens an explorer. The explorer SHALL list the open Trello boards of the panel's Trello account and the GitHub repositories the panel's GitHub token can reach, the most recently updated first, grouped by origin. An origin without its account SHALL say that the account is missing and where it is added («Ajustes › Trello» or «Ajustes › GitHub»).

#### Scenario: Both accounts

- **GIVEN** a panel with a Trello account and a GitHub account
- **WHEN** the owner opens the explorer
- **THEN** it lists the Trello boards and the GitHub repositories, each group under its origin

#### Scenario: Without a GitHub account

- **GIVEN** a panel with a Trello account and no GitHub account
- **WHEN** the owner opens the explorer
- **THEN** it lists the Trello boards, and the GitHub group says the account is missing in «Ajustes › GitHub»

### Requirement: The explorer opens on the last board or repository

The explorer SHALL remember, on each device, the last board or repository opened in it, and «Añadir» SHALL open the explorer directly on it, as two steps of the phone's back button: its cards or issues over the boards and repositories.

#### Scenario: Opening on the last repository

- **GIVEN** the owner last opened «acme/shop» in the explorer on this phone
- **WHEN** the owner taps «Añadir» on the board
- **THEN** the explorer shows the issues of «acme/shop», the phone's back button then shows the boards and repositories, and a second press closes the explorer

### Requirement: The explorer shows each card or issue with its details

Opening a board SHALL list its open cards by list; opening a repository SHALL list its open issues, without pull requests. Each item SHALL show its title, its number, its labels, its assignees or members, the first lines of its description, and when it was last updated. An item that already has a task in Inbox or Doing SHALL say so. A search field SHALL filter the items by title or by number.

#### Scenario: A repository's issues

- **GIVEN** the repository «acme/shop» with the open issues 42 and 7 and the pull request 43
- **WHEN** the owner opens it in the explorer
- **THEN** it lists the issues 42 and 7, each with its labels, its assignees, the first lines of its description and its last update, and not the pull request 43

#### Scenario: Searching by number

- **GIVEN** a board open in the explorer
- **WHEN** the owner types «#12» in the search
- **THEN** only the card number 12 is listed

#### Scenario: An item already on the board

- **GIVEN** the issue 42 has a task in Doing
- **WHEN** the owner opens its repository
- **THEN** the issue 42 says it is in Doing, and it cannot be added again

### Requirement: Choosing an item opens the task form

Choosing a card or an issue SHALL open the task form, with the machine and the folder (each machine's folders of «Nuevo espacio»; a machine that is not connected cannot be chosen), the prompt from the template of «Ajustes › Trello» or «Ajustes › GitHub», the new worktree option with its name and base branch, and «Saltarse los permisos», and the actions «A la cola» and «Ejecutar ya». The form SHALL remember the last machine, folder and base branch per Trello board and per GitHub repository.

#### Scenario: A card added to the queue

- **GIVEN** the card 12 «Arreglar el login» of the board «Producto»
- **WHEN** the owner chooses it, picks «linux-box» and the folder «shop», and presses «A la cola»
- **THEN** the card's task is the last of the Inbox, and the next card of «Producto» opens the form with «linux-box» and «shop»
