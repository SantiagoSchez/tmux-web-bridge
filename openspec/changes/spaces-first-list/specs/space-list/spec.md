# Spec Delta

## Purpose

What the panel's side list shows of the spaces of every machine: one list whatever machine each space runs on, with the machine as a badge, a number per space, the buttons that open and schedule, and what it tells when a machine is out of reach.

## ADDED Requirements

### Requirement: The side list shows every machine's spaces together

The side list SHALL show the spaces of every machine as one list under the title «Espacios», in the order of `list-order`, with no heading or grouping by machine. A space with several windows SHALL still fold and unfold on its own.

#### Scenario: Spaces of two machines

- **GIVEN** the order «shop» on «linux-box», «my-app» on «mac», «api» on «linux-box»
- **WHEN** the owner looks at the side list
- **THEN** it shows «shop», «my-app» and «api» in that order under «Espacios», with no machine name between them

### Requirement: A badge names the machine of each space

When the panel has more than one machine, each space SHALL show its machine's name in a badge at the end of its row: the only row of a one-window space, or the header of any other. The rows of a space's windows SHALL NOT carry it. A name too long for the badge SHALL be cut with «…» and show whole on hover, and the badge SHALL keep its place while a long space name is cut. With a single machine there SHALL be no badge.

#### Scenario: A space with one window

- **GIVEN** the machines «linux-box» and «mac», and the one-window space «shop» on «linux-box»
- **WHEN** the side list shows it, detailed or compact
- **THEN** its row ends with the badge «linux-box»

#### Scenario: A space with several windows

- **GIVEN** the machines «linux-box» and «mac», and the space «api» on «linux-box» with two windows
- **WHEN** the side list shows it unfolded
- **THEN** its header carries the badge «linux-box», and its two window rows carry none

#### Scenario: A long space name

- **GIVEN** two machines and a space whose name does not fit beside its badge
- **WHEN** the side list shows it
- **THEN** the name is cut with «…» and the badge shows whole at the end of the row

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

While a machine without connection has its spaces out of the list, the side list SHALL say so above the spaces, with its name and how many spaces do not show, whether the «Máquinas» block is folded or not. Pressing the notice SHALL unfold the block and bring that machine's row into view. A drop so short that its spaces are still listed SHALL show no notice.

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
