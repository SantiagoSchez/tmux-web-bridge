# space-list delta

## ADDED Requirements

### Requirement: The list of spaces follows the open window

When a window opens, from any place that opens one, or the list appears with one open, the list of spaces SHALL scroll just enough to show its row whole, without moving «Pendientes» nor «Máquinas». It SHALL then stay where the owner scrolls it, also when another pane of that window shows, until a window opens again. With the system's reduced motion it SHALL move with no animation.

#### Scenario: A window out of sight

- **GIVEN** more spaces than fit, scrolled to the first one
- **WHEN** the owner opens the last space with its shortcut
- **THEN** the list scrolls until its row shows whole, and «Pendientes» and «Máquinas» stay where they were

#### Scenario: A row already in sight

- **GIVEN** more spaces than fit, scrolled halfway
- **WHEN** the owner clicks a row that shows whole
- **THEN** its window opens and the list does not move

#### Scenario: Loading the panel at a window

- **GIVEN** more spaces than fit, and the address of a window of the last one
- **WHEN** the owner loads the panel
- **THEN** the row of that window shows whole

#### Scenario: Unfolding the side column

- **GIVEN** the side column folded, and a window open whose row is far down the list
- **WHEN** the owner unfolds the column
- **THEN** the row of that window shows whole

#### Scenario: The owner scrolls away

- **GIVEN** a window open and the list scrolled by hand until its row is out of sight
- **WHEN** an agent of another space changes state
- **THEN** the list stays where the owner left it

#### Scenario: Another window opened while the list moves

- **GIVEN** the list still moving to a window far down
- **WHEN** the owner opens another whose row shows at that moment
- **THEN** the list ends with the row of the second one whole

#### Scenario: Back from a window that is gone

- **GIVEN** a window open, then the address of one that no longer exists, and the list scrolled by hand
- **WHEN** the owner opens the first window again
- **THEN** its row shows whole

#### Scenario: The same window opened again

- **GIVEN** a window open, the list scrolled by hand until its row is out of sight, and then the view of every window
- **WHEN** the owner opens that same window from the view
- **THEN** its row shows whole

### Requirement: Following the open window unfolds nothing

For an open window inside a folded space, the list of spaces SHALL scroll to the header of that space, and for one inside a folded team, to the line of that team. With «Espacios» folded it SHALL NOT move. None of them SHALL unfold for this: only a number shortcut unfolds.

#### Scenario: A folded space

- **GIVEN** the space «api», folded and out of sight
- **WHEN** one of its windows opens from the search
- **THEN** the list scrolls to the header of «api», which stays folded

#### Scenario: A folded team

- **GIVEN** «plan» with its team folded and out of sight, and «tests» in that team
- **WHEN** the window of «tests» opens from the search
- **THEN** the list scrolls to the line of that team, which stays folded

#### Scenario: The spaces folded

- **GIVEN** «Espacios» folded
- **WHEN** the owner opens a window with its shortcut
- **THEN** «Espacios» stays folded and the list does not move

### Requirement: A number shortcut unfolds what holds the window

When a number shortcut (of a window, a space or a machine) opens a window or stays on the open one, the list SHALL unfold the space of that window and the spaces and teams that hold its row, so that the row shows whole. They SHALL stay unfolded, and the other spaces and teams SHALL stay as they were. «Espacios» folded as a whole SHALL stay folded.

#### Scenario: A folded space

- **GIVEN** the spaces «api» and «docs», both with several windows, folded and out of sight
- **WHEN** the owner goes to «api» with its shortcut
- **THEN** «api» unfolds, the row of the window that opens shows whole, and «docs» stays folded

#### Scenario: A window in a folded team of another space

- **GIVEN** «review», a window of the space 3 «docs» that hangs from an orchestrator of space 1, with that team, the space 1 and «docs» folded
- **WHEN** the owner presses the shortcut of space 3 and «review» opens
- **THEN** the space 1, the team and «docs» unfold, and the row of «review» shows whole

#### Scenario: The open window's space folded by hand

- **GIVEN** a window of «api» open, and «api» folded afterwards
- **WHEN** the owner presses the shortcut of that same window
- **THEN** «api» unfolds and the row shows whole
