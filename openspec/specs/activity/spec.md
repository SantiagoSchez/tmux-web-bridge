# activity Specification

## Purpose
Defines how «Actividad», the panel's record of what happened on every machine, groups repeated events in one row and how that row is read, opened and expanded.

## Requirements

### Requirement: Equal events in a row show as one row

«Actividad» SHALL show as one row the events that are equal and follow each other in the list the owner sees, within one day and after its filter. Questions, permission requests and finished turns SHALL be equal when they have the same kind and the same pane of the same machine. Skipped runs and errors SHALL be equal when they have the same kind, machine, source and name. Any other event between two equal ones SHALL split them.

#### Scenario: One Claude asks four times

- **GIVEN** a Claude asked for permission four times in one window at 10:02, 10:05, 10:11 and 10:20, with no other event between them
- **WHEN** the owner opens «Actividad»
- **THEN** one 💬 row shows `×4` and `10:02–10:20`

#### Scenario: Two windows

- **GIVEN** two permission requests in a row, from two different windows
- **WHEN** the owner opens «Actividad»
- **THEN** two rows show, neither with a count

#### Scenario: Another event in the middle

- **GIVEN** two skips of the same automation, with a finished turn of another window between them
- **WHEN** the owner looks at «Todo» and then at «Tareas»
- **THEN** «Todo» shows three rows, and «Tareas» one row with `×2`

#### Scenario: Yesterday and today

- **GIVEN** an automation skipped at 23:30 yesterday and at 00:30 today, with nothing between them
- **WHEN** the owner opens «Actividad»
- **THEN** each skip shows under its own day, as a row with no count

#### Scenario: Finished turns that took different times

- **GIVEN** a Claude finished twice in a row in one window, after 3 minutes and after 12
- **WHEN** the owner opens «Actividad»
- **THEN** one ✅ row shows `×2`

### Requirement: Some events are never grouped

Launches, account events, messages between agents and worktree deletions SHALL each keep a row of their own, however many follow each other.

#### Scenario: Two launches in a row

- **GIVEN** two tasks launched one after the other in the same space
- **WHEN** the owner opens «Actividad»
- **THEN** two rows show, and each opens its own window

### Requirement: A group shows its newest event, its count and its time range

A group's row SHALL show the icon and the title of its newest event, `×N` and the time from its oldest event to its newest one, with the full dates on hover. Its text SHALL be the newest event's when all of them say the same, else the generic text of their kind. A row of one event SHALL look as it did before groups, with no count.

#### Scenario: Texts that differ

- **GIVEN** a group of two finished turns, «Terminó tras 3 min» and «Terminó tras 12 min»
- **WHEN** the owner looks at its row
- **THEN** it says «Terminó», with `×2` and the time range

#### Scenario: One event

- **GIVEN** a single question in a window
- **WHEN** the owner looks at its row
- **THEN** it shows its time and its text, with no `×1`

### Requirement: A group opens its window and expands apart

Tapping a group's row SHALL open the window of its newest event. A separate button of the row, which says whether the group is expanded, SHALL show or hide each event with its time and its text, and each one SHALL open its own window. An expanded group SHALL stay expanded when another equal event arrives.

#### Scenario: Opening the window

- **GIVEN** a group of four permission requests of one window
- **WHEN** the owner taps its row
- **THEN** that window opens

#### Scenario: Expanding

- **GIVEN** the same group
- **WHEN** the owner taps its expand button
- **THEN** its four events show with their times, and no window opens

#### Scenario: Another equal event arrives

- **GIVEN** the same group, expanded, with «Actividad» open
- **WHEN** the same window asks for permission again
- **THEN** the row says `×5`, its range ends at the new event, and the group is still expanded with five events
