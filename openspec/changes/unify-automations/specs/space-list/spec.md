## RENAMED Requirements

- FROM: `### Requirement: The list's head opens a space and schedules a message`
- TO: `### Requirement: The list's head opens a space`

## MODIFIED Requirements

### Requirement: The list's head opens a space

Beside «Espacios», the side list SHALL hold one «Nuevo espacio» button for every machine. «Nuevo espacio» SHALL open the dialog of `new-space-dialog`, and SHALL be disabled while no machine is connected.

#### Scenario: One button for two machines

- **GIVEN** the connected machines «linux-box» and «mac»
- **WHEN** the owner looks at the side list
- **THEN** there is a single «Nuevo espacio» button, and pressing it offers the folders of both

#### Scenario: No machine connected

- **GIVEN** every machine without connection
- **WHEN** the owner looks at the head of the list
- **THEN** «Nuevo espacio» is disabled

### Requirement: The spaces fold

Pressing «Espacios» SHALL fold the spaces of the list, and pressing it again SHALL unfold them. At its right, folded or not, SHALL be the number of spaces of the list, those without a card of their own included. Folded, the buttons of its head, the notices of machines out of reach and the text of an empty list SHALL stay, and the «Máquinas» block SHALL stay at the bottom. The fold SHALL be kept on each device, starting unfolded, and SHALL NOT change which spaces are folded one by one.

#### Scenario: Folding the spaces

- **GIVEN** twelve spaces of two machines
- **WHEN** the owner presses «Espacios»
- **THEN** no space shows, the title says 12, «Nuevo espacio» is still beside it, and «Máquinas» stays at the bottom

#### Scenario: A single machine with its load line

- **GIVEN** a single machine, whose load line shows close under «Espacios»
- **WHEN** the owner taps the title, at any height of its letters or above them
- **THEN** the spaces fold, and only a tap on the load line shows the detail of the load

#### Scenario: The notice of a machine while folded

- **GIVEN** «Espacios» folded
- **WHEN** «mac» loses its connection and its spaces leave the list
- **THEN** the notice about «mac» shows, and the number no longer counts its spaces

#### Scenario: Unfolding again

- **GIVEN** the space «web» folded on its own, and «Espacios» folded
- **WHEN** the owner unfolds «Espacios»
- **THEN** the spaces show as they were, with «web» still folded

#### Scenario: Loading the panel again

- **GIVEN** «Espacios» folded on the phone
- **WHEN** the owner loads the panel again on the phone, and opens it on the computer
- **THEN** it is folded on the phone and unfolded on the computer
