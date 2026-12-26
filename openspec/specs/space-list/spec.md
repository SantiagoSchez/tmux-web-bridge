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

While a machine without connection has its spaces out of the list, the side list SHALL say so at the top of the list of spaces, under «Pendientes» when something is pending, unless the owner closed that notice, with its name and how many spaces do not show, whether the «Máquinas» block is folded or not. Pressing the notice SHALL unfold the block and bring that machine's row into view. A drop so short that its spaces are still listed SHALL show no notice.

#### Scenario: A machine that had spaces

- **GIVEN** the «Máquinas» block folded, and «mac» with two spaces
- **WHEN** «mac» loses its connection and its spaces leave the list
- **THEN** the top of the list of spaces says «mac sin conexión: sus 2 espacios no se ven»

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

### Requirement: The spaces scroll on their own

The spaces, with the notices of machines out of reach above them, SHALL scroll as one list with its own scrollbar, between «Pendientes» and the «Máquinas» block. Scrolling any of the three SHALL NOT move the other two. The list of spaces SHALL take the height the other two leave, at least half of the side list's, or a quarter while «Pendientes» shows. With «Espacios» folded it SHALL need no more than what it still shows, which SHALL scroll in a window too short for it.

#### Scenario: Scrolling the spaces

- **GIVEN** more spaces than fit, two pending cards, and eight machines with the block scrolled to the last one
- **WHEN** the owner scrolls the spaces to the end
- **THEN** the last space shows whole above the «Máquinas» block, which still shows its last machine, and the two pending cards are still in view

#### Scenario: Folding the block

- **GIVEN** more spaces than fit, with the «Máquinas» block unfolded
- **WHEN** the owner folds it
- **THEN** more spaces show in the room it leaves

### Requirement: The pending cards scroll on their own

«Pendientes» SHALL stay in view at the top of the side list while something is pending, wherever the spaces are scrolled. It SHALL grow with its cards up to a third of the side list's height, or three fifths while «Espacios» is folded; with more, the cards SHALL scroll under its title, with their own scrollbar. The card of a pane that has just started waiting SHALL scroll into view inside «Pendientes», and SHALL NOT move the spaces.

#### Scenario: One card

- **GIVEN** a single pending card, shorter than a third of the side list
- **WHEN** the owner looks at the side list
- **THEN** «Pendientes» takes only the height of its title and that card, with nothing to scroll in it

#### Scenario: More cards than fit

- **GIVEN** ten pending cards
- **WHEN** the owner scrolls over them
- **THEN** «Pendientes» takes a third of the side list's height, its cards scroll to the last one, and its title, the spaces and the machines stay where they were

#### Scenario: A new card out of view

- **GIVEN** ten pending cards scrolled to the first one, and the spaces scrolled halfway
- **WHEN** a pane whose card goes last asks a question
- **THEN** «Pendientes» scrolls to that card, and the spaces stay where they were

#### Scenario: The spaces folded

- **GIVEN** ten pending cards, and «Espacios» unfolded
- **WHEN** the owner folds «Espacios»
- **THEN** «Pendientes» grows to three fifths of the side list's height, and «Máquinas» stays at the bottom

#### Scenario: Nothing pending

- **GIVEN** a single pending card
- **WHEN** the owner answers it
- **THEN** «Pendientes» goes away and the spaces take its room

### Requirement: A pending card takes one line in a short window

In a window up to 400 px high, the card of a pane SHALL take the one line it takes in the compact list, whatever the view of the list, so that it shows whole in the room «Pendientes» has there. The state of its OpenSpec changes, when it has any, SHALL go under that line, where a scroll may be needed to reach it. A message between agents SHALL keep its lines.

#### Scenario: A phone on its side

- **GIVEN** the detailed list, two panes that ask a question and a phone on its side, in a window 300 px high
- **WHEN** the owner looks at «Pendientes», without scrolling
- **THEN** the first card shows whole, in one line, and scrolling shows the second one whole

#### Scenario: A long title and an OpenSpec change

- **GIVEN** the drawer of a phone on its side, in a window 300 px high, with a card whose title does not fit beside its state and whose folder has an active OpenSpec change
- **WHEN** the owner looks at the card
- **THEN** the title is cut with «…» and shares its line with the state, and the change goes under that line

### Requirement: The pending cards fold

Pressing the title of «Pendientes» SHALL fold its cards, leaving only the title, and pressing it again SHALL unfold them. At the right of the title, folded or not, SHALL be the number of cards: the panes that wait and the messages between agents to answer. The fold SHALL be kept on each device, starting unfolded, also while nothing is pending. A new card SHALL NOT unfold it.

#### Scenario: Folding the pending cards

- **GIVEN** two panes that wait and a message between agents to answer
- **WHEN** the owner presses «Pendientes»
- **THEN** its cards hide, its title says 3, and the spaces take the room

#### Scenario: A new card while folded

- **GIVEN** «Pendientes» folded with 3 cards
- **WHEN** another pane asks a question
- **THEN** it stays folded and says 4

#### Scenario: Something pending again

- **GIVEN** «Pendientes» folded, and its last card answered, so that it went away
- **WHEN** a pane asks a question and the panel is loaded again
- **THEN** «Pendientes» shows folded and says 1

#### Scenario: A screen reader

- **GIVEN** a screen reader and «Pendientes» folded with 3 cards
- **WHEN** the reader reaches its title
- **THEN** it reads a collapsed button with «Pendientes» and 3

### Requirement: The spaces fold

Pressing «Espacios» SHALL fold the spaces of the list, and pressing it again SHALL unfold them. At its right, folded or not, SHALL be the number of spaces of the list. Folded, the buttons of its head, the notices of machines out of reach and the text of an empty list SHALL stay, and the «Máquinas» block SHALL stay at the bottom. The fold SHALL be kept on each device, starting unfolded, and SHALL NOT change which spaces are folded one by one.
#### Scenario: Folding the spaces

- **GIVEN** twelve spaces of two machines
- **WHEN** the owner presses «Espacios»
- **THEN** no space shows, the title says 12, «Nuevo espacio» and «Programar mensaje» are still beside it, and «Máquinas» stays at the bottom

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
