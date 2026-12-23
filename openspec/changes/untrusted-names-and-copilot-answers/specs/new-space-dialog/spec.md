# Spec Delta

## ADDED Requirements

### Requirement: Opening a space never runs the folder's name

A space opened on a folder, from the panel or with the kit's shortcuts in tmux, SHALL start in that folder and take its name as text. No part of the folder's path SHALL run as a command.

#### Scenario: A folder named like a tmux command, from the panel

- **GIVEN** the folders of `dev-box` hold one named `x#(touch marca)y`
- **WHEN** the owner opens it from «Nuevo espacio»
- **THEN** a space named `x#(touch marca)y` opens in that folder
- **AND** no file `marca` is made

#### Scenario: A folder whose name ends in a semicolon

- **WHEN** the owner opens a space, from the panel or with the kit's shortcut, on a folder named `semi;`
- **THEN** the space opens in that folder

#### Scenario: The kit's shortcut in a folder with quotes in its name

- **GIVEN** the active pane is in a folder named `it's; touch marca; '`
- **WHEN** the owner presses the kit's shortcut for a new space
- **THEN** the new space starts in that folder
- **AND** no file `marca` is made

#### Scenario: The kit's shortcut in a folder named like a tmux command

- **GIVEN** the active pane is in a folder named `x#(touch marca)y`
- **WHEN** the owner presses the kit's shortcut for a new space, with a name or without one
- **THEN** the new space starts in that folder
- **AND** no file `marca` is made

#### Scenario: A personal shortcut that passes the folder

- **GIVEN** the owner's own `tmux.conf` calls the kit's `tmux-spaces.sh new` with a folder, as earlier kits did
- **WHEN** the owner presses it
- **THEN** the new space starts in that folder

#### Scenario: A folder whose name ends in spaces, beside one without them

- **GIVEN** the folders of `dev-box` hold `end` and another named `end` and two spaces
- **WHEN** the owner opens the second from «Nuevo espacio», with the space of the first open
- **THEN** a new space starts in the second folder, and the first one's space stays as it was

#### Scenario: The kit's shortcut in a folder whose name ends in a new line

- **GIVEN** the active pane is in a folder named `end` and a new line, beside another named `end`
- **WHEN** the owner presses the kit's shortcut for a new space
- **THEN** the new space starts in the folder with the new line

#### Scenario: A subfolder with a TAB in its name

- **GIVEN** an added folder with subfolders that holds `a` and another named `a`, a TAB and `b`
- **WHEN** the owner opens the second from «Nuevo espacio»
- **THEN** a space named `a-b` starts in the second folder

#### Scenario: The kit's shortcut in a folder with a dollar sign

- **GIVEN** a machine with any tmux the kit admits, whose active pane is in a folder named `a$b`
- **WHEN** the owner presses the kit's shortcut for a new space
- **THEN** the new space starts in that folder
