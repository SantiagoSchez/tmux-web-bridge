# terminal-side-scroll Specification

## Purpose
How the owner scrolls sideways what a program shows in the panel's terminal, from a finger, a trackpad or a wheel, so that a table or a code block wider than the terminal can be read whole.

## Requirements

### Requirement: A sideways finger drag scrolls sideways

On a touch device, a sideways drag on the terminal SHALL send the pane one sideways wheel step for each terminal column the finger moves, at the cell where the drag started, when tmux reports the mouse to the terminal. Dragging to the left SHALL show what is further right, and dragging to the right what is further left. The drag SHALL send no click and SHALL leave the on-screen keyboard as it was.

#### Scenario: Reading the last column of a wide table

- **GIVEN** Claude Code in its fullscreen view on a phone, showing a table cut with «…» at the right edge
- **WHEN** the owner drags the table to the left
- **THEN** the table moves with the finger and shows the columns that were cut

#### Scenario: Going back to the first column

- **GIVEN** that table scrolled to its last column
- **WHEN** the owner drags it to the right as far as they dragged it to the left
- **THEN** the table shows its first column again

#### Scenario: Typing with the keyboard up

- **GIVEN** the on-screen keyboard up on the terminal
- **WHEN** the owner drags a table sideways
- **THEN** the table scrolls and the keyboard stays up

#### Scenario: The mouse is off

- **GIVEN** a machine whose tmux has `mouse off`, with a plain shell in the pane
- **WHEN** the owner drags the terminal sideways
- **THEN** nothing is sent to the pane

#### Scenario: The mouse is off in tmux and the program asks for it

- **GIVEN** a machine whose tmux has `mouse off`, with Claude Code showing a wide table
- **WHEN** the owner drags the table to the left
- **THEN** the table scrolls sideways, since tmux passes on the mouse the program asked for

#### Scenario: A drag from the edge of the screen

- **GIVEN** the terminal open on a phone with both drawers closed
- **WHEN** the owner drags from the left edge of the screen to the right
- **THEN** the drawer opens and the pane receives no wheel step

### Requirement: A finger drag keeps its direction

On a touch device, a drag on the terminal SHALL scroll either up and down or sideways, whichever way the finger has moved more when the drag starts, and SHALL keep to it until the finger lifts. A second finger SHALL end the drag, and the terminal SHALL scroll and click nothing until every finger has lifted.

#### Scenario: A sideways drag that drifts down

- **GIVEN** Claude Code showing a wide table
- **WHEN** the owner drags it to the left and the finger drifts down by three rows before it lifts
- **THEN** the table scrolls sideways and the conversation does not move up or down

#### Scenario: A vertical drag that drifts to the side

- **GIVEN** Claude Code showing a wide table
- **WHEN** the owner drags up over it and the finger drifts to the left before it lifts
- **THEN** the conversation scrolls and the table does not move sideways

#### Scenario: A finger left after a pinch

- **GIVEN** Claude Code showing a wide table, with two fingers on it
- **WHEN** the owner lifts one finger and moves the other
- **THEN** neither the table nor the conversation moves, and the pane receives no click

### Requirement: A sideways wheel scrolls sideways on a computer

On a computer, a sideways wheel or trackpad gesture over the terminal, or the wheel with Shift, SHALL send the pane sideways wheel steps at the mouse's cell, one for each terminal column of the gesture, when tmux reports the mouse to the terminal. The gesture SHALL take one direction, whichever way it has moved more when it starts, and SHALL keep to it until it pauses; one that goes up and down SHALL scroll up and down as before.

#### Scenario: Two fingers sideways on a trackpad

- **GIVEN** Claude Code in its fullscreen view on a computer, showing a table cut with «…»
- **WHEN** the owner moves two fingers sideways on the trackpad over the table
- **THEN** the table scrolls sideways and the browser does not go back a page

#### Scenario: A slow sideways gesture that drifts

- **GIVEN** a table cut with «…» under the mouse
- **WHEN** the owner moves two fingers slowly sideways on the trackpad with a slight drift down
- **THEN** the table scrolls one column for each column of the gesture and the conversation does not move

#### Scenario: A mouse wheel with Shift

- **GIVEN** that table and a mouse with one wheel
- **WHEN** the owner turns the wheel down holding Shift over the table
- **THEN** the table shows what is further right

#### Scenario: A mostly vertical gesture

- **GIVEN** that table under the mouse
- **WHEN** the owner scrolls down on the trackpad with a slight drift to the side
- **THEN** the conversation scrolls down and the table does not move sideways
