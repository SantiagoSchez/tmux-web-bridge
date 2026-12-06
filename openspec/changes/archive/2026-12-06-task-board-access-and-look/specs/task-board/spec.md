# Spec Delta

## MODIFIED Requirements

### Requirement: The «Tareas» mode is a board with Inbox, Doing and Done

The panel SHALL offer a «Tareas» mode, opened from the «Tareas» button of the list's top bar or with its shortcut, that takes the whole screen with a board of three columns: Inbox, Doing and Done. Each column SHALL list its tasks with the title of their card or issue, their origin (Trello or GitHub, with the board or the repository) and their machine. The board SHALL show every device the same tasks, updated as the hub changes them. The mode SHALL have a button that takes the panel back to the list.

#### Scenario: Opening the board

- **GIVEN** the panel shows the list on a computer
- **WHEN** the owner taps the «Tareas» button of the top bar
- **THEN** the board takes the whole screen with the columns Inbox, Doing and Done side by side

#### Scenario: Another device

- **GIVEN** the board open on a phone and on a computer
- **WHEN** a task moves from Inbox to Doing
- **THEN** both devices show it in Doing without reloading

## ADDED Requirements

### Requirement: The board has an animated background

The board SHALL show, behind its columns, a field of stars in the panel's theme colours, in the dark and the light theme alike, that come from a point low on the board toward the owner, in gentle curves, over a faint nebula around that point. The task cards SHALL stay opaque, so their text reads as well as without the background. When the system asks for reduced motion, the stars SHALL stay still, spread over the board.

#### Scenario: The stars move

- **GIVEN** a computer that does not ask for reduced motion
- **WHEN** the owner opens the board
- **THEN** stars come from a point below the columns toward the owner, each along a gentle curve, and the tasks' text reads on their opaque cards

#### Scenario: Reduced motion

- **GIVEN** a computer whose system asks for reduced motion
- **WHEN** the owner opens the board
- **THEN** the stars show still, spread over the board, not gathered at one point
