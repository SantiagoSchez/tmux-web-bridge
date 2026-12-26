# space-list Specification

## Purpose
What the panel's side list shows of the spaces of every machine: one list whatever machine each space runs on, with the machine as a badge, a number per space, the buttons that open and schedule, and what it tells when a machine is out of reach.

## Requirements

### Requirement: The side list shows every machine's spaces together

The side list SHALL show the spaces of every machine as one list under the title «Espacios», in the order of `list-order`, with no heading or grouping by machine. A space with several windows SHALL still fold and unfold on its own.

#### Scenario: Spaces of two machines

- **GIVEN** the order «shop» on «linux-box», «my-app» on «mac», «api» on «linux-box»
- **WHEN** the owner looks at the side list
- **THEN** it shows «shop», «my-app» and «api» in that order under «Espacios», with no machine name between them

### Requirement: A badge names the machine of each space

When the panel has more than one machine, each space SHALL show its machine's name in a badge at the top right corner of its row: the only row of a one-window space, or the header of any other. The rows of a space's windows SHALL NOT carry it. The badge SHALL take no width from the lines under the name and, on a touch screen, SHALL sit above the row's buttons. A name too long for it SHALL be cut with «…» and show whole on hover. With a single machine there SHALL be no badge.

#### Scenario: A space with one window

- **GIVEN** the machines «linux-box» and «mac», and the one-window space «shop» on «linux-box»
- **WHEN** the side list shows it, detailed or compact
- **THEN** the badge «linux-box» is at the top right corner of its row

#### Scenario: A space with several windows

- **GIVEN** the machines «linux-box» and «mac», and the space «api» on «linux-box» with two windows
- **WHEN** the side list shows it unfolded
- **THEN** its header carries the badge «linux-box», and its two window rows carry none

#### Scenario: A long space name

- **GIVEN** two machines and a space whose name does not fit beside its badge
- **WHEN** the side list shows it
- **THEN** the name is cut with «…» and the badge stays whole at the corner

#### Scenario: On a phone

- **GIVEN** two machines and the detailed list on a touch screen, where each row keeps its buttons in view
- **WHEN** the owner looks at a one-window space
- **THEN** its badge is above the buttons, its name, its folder and its change lines take all the width up to the buttons, and pressing any button does the same as without the badge

#### Scenario: A folded space in a narrow list

- **GIVEN** two machines, a touch screen, the narrowest list and a folded space whose windows are in several states
- **WHEN** the side list shows it
- **THEN** its number of windows and the mark of a connected tmux client show whole, clear of the badge and the buttons; the state icons are cut first

#### Scenario: A single machine

- **GIVEN** the hub with only «linux-box»
- **WHEN** the side list shows its spaces
- **THEN** no space carries a badge

### Requirement: The spaces are numbered down the whole list

The side list SHALL number the spaces 1…n from top to bottom across every machine. The spaces of a machine the panel does not see SHALL keep their numbers, so the others are not renumbered while it is away. The number SHALL NOT change the one the machine's own tmux gives the space.

#### Scenario: Numbers across machines

- **GIVEN** the order «shop» on «linux-box», «my-app» on «mac», «api» on «linux-box»
- **WHEN** the side list shows it
- **THEN** it reads «1 shop», «2 my-app», «3 api», though «api» is the second space of the tmux of «linux-box»

#### Scenario: A machine without connection

- **GIVEN** the list «1 shop» and «3 api» on «linux-box» and «2 my-app» on «mac»
- **WHEN** «mac» loses its connection and its spaces leave the list
- **THEN** the list reads «1 shop», «3 api»

### Requirement: The list's head opens a space and schedules a message

Beside «Espacios», the side list SHALL hold one «Nuevo espacio» button and one «Programar mensaje» button for every machine. «Nuevo espacio» SHALL open the dialog of `new-space-dialog`, and SHALL be disabled while no machine is connected.

#### Scenario: One button for two machines

- **GIVEN** the connected machines «linux-box» and «mac»
- **WHEN** the owner looks at the side list
- **THEN** there is a single «Nuevo espacio» button, and pressing it offers the folders of both

#### Scenario: No machine connected

- **GIVEN** every machine without connection
- **WHEN** the owner looks at the head of the list
- **THEN** «Nuevo espacio» is disabled and «Programar mensaje» is not

### Requirement: A machine out of reach is told at the top of the list

While a machine without connection has its spaces out of the list, the side list SHALL say so above the spaces, unless the owner closed that notice, with its name and how many spaces do not show, whether the «Máquinas» block is folded or not. Pressing the notice SHALL unfold the block and bring that machine's row into view. A drop so short that its spaces are still listed SHALL show no notice.

#### Scenario: A machine that had spaces

- **GIVEN** the «Máquinas» block folded, and «mac» with two spaces
- **WHEN** «mac» loses its connection and its spaces leave the list
- **THEN** the top of the list says «mac sin conexión: sus 2 espacios no se ven»

#### Scenario: One space

- **GIVEN** «mac» without connection, with one space in the order
- **WHEN** the side list shows the notice
- **THEN** it says «mac sin conexión: su espacio no se ve»

#### Scenario: A machine with no known space

- **GIVEN** «mac» without connection since the hub started, with no space in the order
- **WHEN** the side list shows the notice
- **THEN** it says «mac sin conexión»

#### Scenario: Pressing the notice

- **GIVEN** the notice about «mac» with the «Máquinas» block folded
- **WHEN** the owner presses it
- **THEN** the block unfolds and the row of «mac» is in view

#### Scenario: The machine comes back

- **GIVEN** the notice about «mac»
- **WHEN** «mac» connects again
- **THEN** the notice goes away and its spaces show in their places

### Requirement: The notice of a machine out of reach can be closed

The notice SHALL hold a button «Cerrar aviso» that takes it away on every device. The hub SHALL remember it, also across a restart of its own, until the machine connects again: the next time that machine is lost, the notice SHALL show. Closing the notice of one machine SHALL leave the others' in place, and the row of the «Máquinas» block SHALL still say that the machine has no connection.

#### Scenario: Closing it

- **GIVEN** the notices about «mac» and «dev-box», both without connection
- **WHEN** the owner closes the one about «mac» on the phone
- **THEN** it goes away on the phone and on the computer, the one about «dev-box» stays, the «Máquinas» block does not unfold, and its row of «mac» says «sin conexión»

#### Scenario: The panel or the hub starts again

- **GIVEN** the notice about «mac» closed and «mac» still without connection
- **WHEN** the owner reloads the panel, or the hub restarts
- **THEN** the notice does not come back

#### Scenario: The machine comes back and is lost again

- **GIVEN** the notice about «mac» closed
- **WHEN** «mac» connects, with no panel open, and later loses its connection until its spaces leave the list
- **THEN** the notice about «mac» shows again

### Requirement: An empty list offers a new space

With at least one machine connected and no space to show, the side list SHALL say «No hay ningún espacio abierto.» with a «Nuevo espacio» button that does what the one of the head does. With no machine configured it SHALL say «No hay máquinas configuradas.».

#### Scenario: Every space closed

- **GIVEN** two connected machines with no space open
- **WHEN** the owner looks at the side list
- **THEN** it says once «No hay ningún espacio abierto.», with one «Nuevo espacio» button

### Requirement: What follows the list follows its order

Wherever the panel lists windows or panes of several spaces (the panes of «Pendientes» in the same state, the results of the search in «Ventanas», the windows view and the jump to the next pane of a state from the usage strip), it SHALL order them by the number of their space in the side list, not by machine.

#### Scenario: The windows view

- **GIVEN** the list «1 shop» on «linux-box», «2 my-app» on «mac», «3 api» on «linux-box»
- **WHEN** the owner opens the windows view
- **THEN** the windows of «shop» come first, then those of «my-app», then those of «api»

#### Scenario: Two agents that ask

- **GIVEN** the same list, with an agent asking in «api» and another in «my-app»
- **WHEN** the owner looks at «Pendientes»
- **THEN** the card of «my-app» comes before the card of «api»
