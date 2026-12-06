# work-item-explorer Specification

## Purpose

The «Tareas» board's explorer of work items: the Trello boards and GitHub repositories the panel's accounts reach, their open cards or issues with enough detail to choose one, and the form that turns one into a task.

## Requirements

### Requirement: The explorer lists the boards and repositories the accounts reach

The board SHALL have an «Añadir» button that opens an explorer. The explorer SHALL show the open Trello boards of the panel's Trello account and the GitHub repositories the panel's GitHub token can reach as a grid of tiles, the most recently updated first, grouped by origin. An origin without its account SHALL say that the account is missing and where it is added («Ajustes › Trello» or «Ajustes › GitHub»).

#### Scenario: Both accounts

- **GIVEN** a panel with a Trello account and a GitHub account
- **WHEN** the owner opens the explorer
- **THEN** it shows the Trello boards and the GitHub repositories as tiles, each group under its origin

#### Scenario: Without a GitHub account

- **GIVEN** a panel with a Trello account and no GitHub account
- **WHEN** the owner opens the explorer
- **THEN** it shows the Trello boards, and the GitHub group says the account is missing in «Ajustes › GitHub»

### Requirement: The explorer opens on the last board or repository

The explorer SHALL remember, on each device, the last board or repository opened in it, and «Añadir» SHALL open the explorer directly on it, as two steps of the phone's back button: its cards or issues over the boards and repositories.

#### Scenario: Opening on the last repository

- **GIVEN** the owner last opened «acme/shop» in the explorer on this phone
- **WHEN** the owner taps «Añadir» on the board
- **THEN** the explorer shows the issues of «acme/shop», the phone's back button then shows the boards and repositories, and a second press closes the explorer

### Requirement: The explorer shows each card or issue with its details

Opening a board or a repository SHALL show its open cards or issues as a board of columns: a Trello board's open lists in their order, each with its open cards; a GitHub repository's open issues, without pull requests, in a column per label (its name, alphabetically), an issue with several labels in each of their columns, and a last «Sin etiqueta» column for the issues without any. Each item SHALL show its title, its number, its labels, its assignees or members, the first lines of its description, and when it was last updated. An item that already has a task in Inbox or Doing SHALL say so. A search field SHALL filter the items by title or by number in every column, leaving out the columns with no match.

#### Scenario: A board's lists as columns

- **GIVEN** the board «Producto» with the lists «Ideas», «Por hacer» and «Hecho»
- **WHEN** the owner opens it in the explorer
- **THEN** it shows the columns «Ideas», «Por hacer» and «Hecho» in that order, each with its open cards

#### Scenario: A repository's issues

- **GIVEN** the repository «acme/shop» with the open issues 42 (labels «bug» and «ui»), 7 (no label) and the pull request 43
- **WHEN** the owner opens it in the explorer
- **THEN** it shows the columns «bug», «ui» and «Sin etiqueta», the issue 42 in «bug» and in «ui», the issue 7 in «Sin etiqueta», each with its labels, its assignees, the first lines of its description and its last update, and the pull request 43 in none

#### Scenario: Searching by number

- **GIVEN** a board open in the explorer
- **WHEN** the owner types «#12» in the search
- **THEN** only the card number 12 is shown, in the column of its list, and the other columns are left out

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

### Requirement: The owner can hide boards and repositories on every device

Each tile of the explorer SHALL offer to hide its board or repository. A hidden one SHALL leave its group and show in a folded «Ocultos» section at the end of the explorer, from which it can still be opened and «Mostrar» puts it back in its group. Nothing SHALL be hidden by default. The hub SHALL keep what is hidden, so a change made on one device shows on every device.

#### Scenario: Hiding a repository

- **GIVEN** the explorer open on a phone, with the repository «acme/old» in the GitHub group
- **WHEN** the owner hides «acme/old»
- **THEN** «acme/old» leaves the GitHub group and «Ocultos» counts it, and the explorer on the computer shows it in «Ocultos» too

#### Scenario: Showing it again

- **GIVEN** the repository «acme/old» in «Ocultos»
- **WHEN** the owner unfolds «Ocultos» and presses «Mostrar» on «acme/old»
- **THEN** «acme/old» goes back to the GitHub group, in its place by last update

#### Scenario: A new board

- **GIVEN** the owner has hidden some boards
- **WHEN** a new Trello board appears in the account
- **THEN** the explorer shows it in the Trello group

### Requirement: The board of columns scrolls sideways on a phone

On a phone, the board of columns SHALL scroll sideways with the finger, stopping at the start of a column, with each column narrower than the screen so that the next one shows at the edge. Each column SHALL scroll its own cards or issues up and down. On a wide screen, the columns SHALL show side by side, as many as fit.

#### Scenario: Swiping to the next list

- **GIVEN** the board «Producto» open in the explorer on a phone, showing the column «Ideas»
- **WHEN** the owner swipes left on the columns
- **THEN** the column «Por hacer» comes into view, aligned at the start
