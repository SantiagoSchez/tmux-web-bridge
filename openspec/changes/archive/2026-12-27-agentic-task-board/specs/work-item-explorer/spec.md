# Spec Delta

## MODIFIED Requirements

### Requirement: The explorer lists the boards and repositories the accounts reach

The explorer SHALL show the open Trello boards of the panel's Trello account and the GitHub repositories the panel's GitHub token can reach as a grid of tiles, the most recently updated first, grouped by origin. A tile SHALL show the whole name, breaking it only between words or after «/», «-», «.» or «_». An origin without its account SHALL say that the account is missing and where it is added («Ajustes › Trello» or «Ajustes › GitHub»).

#### Scenario: Both accounts

- **GIVEN** a panel with a Trello account and a GitHub account
- **WHEN** the owner opens the explorer
- **THEN** it shows the Trello boards and the GitHub repositories as tiles, each group under its origin

#### Scenario: Without a GitHub account

- **GIVEN** a panel with a Trello account and no GitHub account
- **WHEN** the owner opens the explorer
- **THEN** it shows the Trello boards, and the GitHub group says the account is missing in «Ajustes › GitHub»

#### Scenario: A long repository name

- **GIVEN** the repository «acme/tmux-web-bridge» and a tile narrower than its name
- **WHEN** the owner opens the explorer
- **THEN** the tile shows «acme/», «tmux-», «web-» and «bridge» on as many lines as they need, never a word cut in two

### Requirement: The explorer opens on the last board or repository

The explorer SHALL remember, on each device, the last board or repository opened in it, and the link of «Nueva tarea» SHALL open the explorer directly on it, as two steps of the phone's back button: its cards or issues over the boards and repositories.

#### Scenario: Opening on the last repository

- **GIVEN** the owner last opened «acme/shop» in the explorer on this phone
- **WHEN** the owner taps «Añadir» on the board and then the link that brings a card or an issue
- **THEN** the explorer shows the issues of «acme/shop», the phone's back button then shows the boards and repositories, and a second press closes the explorer and shows the board

## ADDED Requirements

### Requirement: The explorer opens from «Nueva tarea»

The board's form «Nueva tarea» SHALL have a link that opens the explorer in the place of the form. The board SHALL have no other button for it.

#### Scenario: Bringing a card

- **GIVEN** the board on a computer
- **WHEN** the owner presses «Añadir» and then the link that brings a card or an issue
- **THEN** the explorer opens and the form is no longer on the screen
