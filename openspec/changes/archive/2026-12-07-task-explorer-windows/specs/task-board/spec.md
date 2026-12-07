# Spec Delta

## ADDED Requirements

### Requirement: What opens over the board is a window centred on a computer

On a screen 900 px wide or more, every window that opens over the board (the explorer's grid, a board's or a repository's columns, a card or an issue whole, the task form, the form of an Inbox task) SHALL be a card centred on the screen. On a narrower screen each SHALL rise from the bottom and close when dragged down. A window of the explorer opened over another one SHALL dim the one below with its own shade.

#### Scenario: The columns on a computer

- **GIVEN** the board on a screen 1440 px wide
- **WHEN** the owner opens the explorer on the board «Producto»
- **THEN** its columns show in a card centred on the screen, with space above and below it

#### Scenario: A card whole over the columns

- **GIVEN** the columns of «Producto» open on a computer
- **WHEN** the owner opens the card 12 whole
- **THEN** the card 12 shows in a centred card over the columns, and the columns below it are dimmed

#### Scenario: The explorer on a phone

- **GIVEN** the board on a screen 390 px wide
- **WHEN** the owner opens the explorer
- **THEN** its window rises from the bottom of the screen, and dragging it down closes it

### Requirement: Closing a window over the board closes only that one

A tap outside the window on top, Escape or dragging it down SHALL close only that window and show the one below as it was left, as the phone's back button does; over the explorer's bottom window (its grid or its columns) they SHALL close the explorer. Adding a task from the explorer's form SHALL close the whole explorer.

#### Scenario: A tap outside a card whole

- **GIVEN** the card 12 open whole over the columns of «Producto», found by searching «login» with the third list in view
- **WHEN** the owner taps outside the card 12
- **THEN** the card 12 closes, and the columns show with the search «login» and the third list in view

#### Scenario: Escape from the form opened from a card whole

- **GIVEN** the task form of the issue 42, opened with «Crear tarea» from the issue 42 whole
- **WHEN** the owner presses Escape
- **THEN** the form closes and the issue 42 whole shows again

#### Scenario: A tap outside the columns

- **GIVEN** the columns of «Producto» open, with nothing over them
- **WHEN** the owner taps outside them
- **THEN** the explorer closes and the board shows

#### Scenario: Adding the task

- **GIVEN** the task form of the card 12, opened from the card 12 whole
- **WHEN** the owner presses «A la cola»
- **THEN** the whole explorer closes, and the card's task is the last of the Inbox
