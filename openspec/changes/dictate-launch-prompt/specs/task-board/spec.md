## MODIFIED Requirements

### Requirement: Closing a window over the board closes only that one

A tap outside the window on top, Escape or dragging it down SHALL close only that window and show the one below as it was left, as the phone's back button does; over the explorer's bottom window (its grid or its columns) they SHALL close the explorer. Adding a task from the explorer's form SHALL close the whole explorer. Escape with no window over the board SHALL close the conversation of two agents and, with none open, the detail of a task. An Escape a dictation takes SHALL close nothing.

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

#### Scenario: Escape with a window over the detail

- **GIVEN** the detail of an Inbox task open on a computer, and its form open over the board
- **WHEN** the owner presses Escape twice
- **THEN** the first press closes the form, and the second the detail

#### Scenario: Escape with a conversation over the detail

- **GIVEN** the detail of a task open on a computer, and a conversation opened from it
- **WHEN** the owner presses Escape twice
- **THEN** the first press closes the conversation, and the second the detail

#### Scenario: Escape while the form's prompt is dictated

- **GIVEN** the detail of an Inbox task open on a computer, and its form open over the board with a dictation recording
- **WHEN** the owner presses Escape twice
- **THEN** the first press discards the dictation and leaves the form open, and the second closes the form and leaves the detail
