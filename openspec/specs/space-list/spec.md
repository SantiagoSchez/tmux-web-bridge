# space-list Specification

## Purpose
What the panel's side list shows of the spaces of every machine: one list whatever machine each space runs on, with the machine as a badge, a number per space, the buttons that open and schedule, and what it tells when a machine is out of reach.

## Requirements

### Requirement: The side list shows every machine's spaces together

The side list SHALL show the spaces of every machine as one list under the title «Espacios», in the order of `list-order`, with no heading or grouping by machine. An agent that another one opened SHALL show under that agent's row, as «The agents an orchestrator opened hang from its row» says, and not in its own space. A space with several windows SHALL still fold and unfold on its own.

#### Scenario: Spaces of two machines

- **GIVEN** the order «shop» on «linux-box», «my-app» on «mac», «api» on «linux-box»
- **WHEN** the owner looks at the side list
- **THEN** it shows «shop», «my-app» and «api» in that order under «Espacios», with no machine name between them

### Requirement: A badge names the machine of each space

When the panel has more than one machine, each space SHALL show its machine's name in a badge at the top right corner of its row: the only row of a one-window space, or the header of any other. A space's window rows SHALL NOT carry it, unless hanging from one of another machine. The badge SHALL take no width from the lines under the name and, on a touch screen, SHALL sit above the row's buttons. A long name SHALL be cut with «…» and show whole on hover. With a single machine there SHALL be none.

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

The side list SHALL number the spaces 1…n from top to bottom across every machine. The spaces of a machine the panel does not see SHALL keep their numbers, so the others are not renumbered while it is away. A space whose windows all hang from orchestrators SHALL keep its number, which its rows show. The number SHALL NOT change the one the machine's own tmux gives the space.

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

Wherever the panel lists windows or panes of several spaces (the panes of «Pendientes» in the same state, the results of the search in «Abiertos», the windows view and the jump to the next pane of a state from the usage strip), it SHALL order them by the number of their space in the side list, not by machine.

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

In a window up to 400 px high, the card of a pane SHALL take the one line it takes in the compact list, whatever the view of the list, so that it shows whole in the room «Pendientes» has there. The state of its OpenSpec changes, when it has any, SHALL go under that line, where a scroll may be needed to reach it. A message between agents and the launch of an agent SHALL keep their lines.

#### Scenario: A phone on its side

- **GIVEN** the detailed list, two panes that ask a question and a phone on its side, in a window 300 px high
- **WHEN** the owner looks at «Pendientes», without scrolling
- **THEN** the first card shows whole, in one line, and scrolling shows the second one whole

#### Scenario: A long title and an OpenSpec change

- **GIVEN** the drawer of a phone on its side, in a window 300 px high, with a card whose title does not fit beside its state and whose folder has an active OpenSpec change
- **WHEN** the owner looks at the card
- **THEN** the title is cut with «…» and shares its line with the state, and the change goes under that line

### Requirement: The pending cards fold

Pressing the title of «Pendientes» SHALL fold its cards, leaving only the title, and pressing it again SHALL unfold them. At the right of the title, folded or not, SHALL be the number of cards: the panes that wait, and the messages between agents and the launches of agents to decide. The fold SHALL be kept on each device, starting unfolded, also while nothing is pending. A new card SHALL NOT unfold it.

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

#### Scenario: A launch while folded

- **GIVEN** «Pendientes» folded with 3 cards
- **WHEN** an agent asks to launch another
- **THEN** it stays folded and says 4

### Requirement: The spaces fold

Pressing «Espacios» SHALL fold the spaces of the list, and pressing it again SHALL unfold them. At its right, folded or not, SHALL be the number of spaces of the list, those without a card of their own included. Folded, the buttons of its head, the notices of machines out of reach and the text of an empty list SHALL stay, and the «Máquinas» block SHALL stay at the bottom. The fold SHALL be kept on each device, starting unfolded, and SHALL NOT change which spaces are folded one by one.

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

### Requirement: The agents an orchestrator opened hang from its row

Under the row of a window whose agent opened others, the side list SHALL show a row for each of their windows, on any machine, indented and joined by lines, those of an agent that opened others under it. They SHALL follow the order of the list. A window whose orchestrator's window is not in the list SHALL hang from the nearest agent above that is, or show in its own space when there is none.

#### Scenario: Agents on two machines

- **GIVEN** «plan» in space 1 of «linux-box», which opened «tests» in space 4 of «mac» and «docs» in space 6 of «linux-box»
- **WHEN** the owner looks at the side list
- **THEN** «tests» and «docs» show right under «plan», in that order, joined to it by lines
- **AND** neither shows anywhere else in the list

#### Scenario: An agent opened by one of its agents

- **GIVEN** «plan», which opened «api», which opened «api tests»
- **WHEN** the owner looks at the side list
- **THEN** «api tests» shows under «api», one level further in

#### Scenario: The orchestrator's window closes

- **GIVEN** «plan», which opened «tests», alone in space 4
- **WHEN** the window of «plan» closes
- **THEN** «tests» shows as space 4 in its own place of the list

#### Scenario: The agent in the middle closes

- **GIVEN** «plan», which opened «api», which opened «api tests»
- **WHEN** the window of «api» closes and its card is still on the board
- **THEN** «api tests» hangs from «plan»

#### Scenario: Separating an agent

- **GIVEN** «tests» under «plan»
- **WHEN** the owner chooses «Separar» in the «⋯» menu of its row
- **THEN** «tests» shows in its own space, and its card has no orchestrator

### Requirement: A row that hangs says where it runs

A row that hangs from an orchestrator SHALL show its whole number. If its machine is not that of the agent it hangs from, it SHALL show its badge. If its space is not, it SHALL show its name in the detailed list before its branch or folder, unless that heads the row. It SHALL open its window, show its states and offer its actions as any other. When its space has no card of its own, its «⋯» menu SHALL also hold the entries of the space's menu, but for those that move it.

#### Scenario: An agent on another machine

- **GIVEN** «plan» on «linux-box», and «tests», which it opened in the space «shop» of «mac», number 4, with two windows
- **WHEN** the side list shows it detailed
- **THEN** the row of «tests» reads its number «4.2», the badge «mac», and «shop» before its branch

#### Scenario: Closing the space of an agent that hangs

- **GIVEN** «tests», the only window of its space, under «plan»
- **WHEN** the owner opens its «⋯» menu
- **THEN** it offers to rename and to close its space

#### Scenario: An agent in the space of its orchestrator

- **GIVEN** «linux-box» and «mac», and «tests», which «plan» opened in its own space «shop» of «linux-box»
- **WHEN** the side list shows it, detailed or compact
- **THEN** the row of «tests» has no badge, its name takes that room, and in the detailed list its second line is only its branch, with no «shop» and no «·»

#### Scenario: An agent in another space of the same machine

- **GIVEN** two machines, and «tests», which «plan», of the space «shop», opened in the space «api» of its own machine
- **WHEN** the side list shows it detailed
- **THEN** its row has no badge, and «api» before its branch

#### Scenario: Two spaces with the same name

- **GIVEN** «plan» in the space «shop» of «linux-box», and «tests», which it opened in the space «shop» of «mac»
- **WHEN** the side list shows it detailed
- **THEN** its row has the badge «mac», and «shop» before its branch

#### Scenario: An agent opened by one that hangs

- **GIVEN** «plan» in «shop» of «linux-box», «api», which it opened in «backend» of «mac», and «api-tests», «web» and «docs», which «api» opened in «backend», in «front» of «mac» and in «shop»
- **WHEN** the side list shows them detailed
- **THEN** «api» has the badge «mac», «api-tests» has neither badge nor space, «web» has «front» and no badge, and «docs» has the badge «linux-box» and «shop»

#### Scenario: A single machine

- **GIVEN** the hub with only «linux-box», and «plan», of «shop», which opened «tests» in «shop» and «docs» in «api»
- **WHEN** the side list shows them detailed
- **THEN** neither has a badge, only «docs» has the name of its space

#### Scenario: On a touch screen

- **GIVEN** two machines, a touch screen and «tests» on the machine of the orchestrator it hangs from
- **WHEN** the owner looks at its row
- **THEN** its name takes all the width up to the buttons, and nothing is above them

#### Scenario: The tip of a row that says no space

- **GIVEN** «tests», in the space «shop» of the orchestrator it hangs from
- **WHEN** the owner hovers its row
- **THEN** the tip says «shop» and, with more than one machine, its machine

### Requirement: A space keeps only the windows that do not hang

The card of a space SHALL show its windows that hang from no other, and end with one line per orchestrator of another space whose team holds some of its other windows, saying how many and the number and window of that orchestrator, the one at the top of the team. A space with no window left for its card SHALL have none. Its place in the list's order SHALL NOT change, and its card SHALL come back there when one of its windows stops hanging.

#### Scenario: A space with some windows in a team

- **GIVEN** the space «shop», number 4, with the windows «logs», «tests» and «docs», the last two opened by «plan», in space 2 with number «2.3»
- **WHEN** the owner looks at the side list
- **THEN** the card of «shop» shows «logs» and the line «2 más con 2.3 plan»

#### Scenario: Two orchestrators in one space

- **GIVEN** «shop» with «logs», «tests» and «docs», and space 2 with the orchestrators «plan» («2.1»), which opened «tests», and «audit» («2.2»), which opened «docs»
- **WHEN** the owner looks at the card of «shop»
- **THEN** it ends with two lines, «1 más con 2.1 plan» and «1 más con 2.2 audit»

#### Scenario: Agents in the orchestrator's own space

- **GIVEN** the space «shop», with «plan» and two agents it opened in that same space
- **WHEN** the owner looks at its card
- **THEN** the two hang from «plan», and no line counts them

#### Scenario: Every window of a space in a team

- **GIVEN** the list «1 plan», «2 shop» and «3 docs», the only window of «shop» opened by «plan»
- **WHEN** the owner looks at the side list
- **THEN** it shows the cards «1 plan», with «2» under it, and «3 docs», and the title «Espacios» says 3

#### Scenario: A new window in that space

- **GIVEN** the space «shop», with no card because its only window hangs from «plan»
- **WHEN** the owner opens a second window in it
- **THEN** the card of «shop» shows in its place with the new window

### Requirement: A line folds an orchestrator's team

Under the row of an orchestrator that hangs from none, a line SHALL say how many of the agents below, at any level, are in each state: waiting for the owner, finished, working, at rest. An orchestrator that hangs SHALL have no line of its own. Pressing it SHALL fold the rows; the line SHALL then say how many agents there are, with the mascot of each agent and state shown. A new agent SHALL NOT unfold them. The fold SHALL be kept on each device, starting unfolded.

#### Scenario: The states of a team

- **GIVEN** «plan» with three agents: one asks a question, one has finished and one works
- **WHEN** the owner looks at its line
- **THEN** it reads «1 te espera, 1 ha terminado, 1 trabajando»

#### Scenario: Folding a team

- **GIVEN** that same team
- **WHEN** the owner presses the line
- **THEN** its rows hide and the line says «3 agentes», with a mascot that asks among those at its right

#### Scenario: Loading the panel again

- **GIVEN** a team folded on the phone
- **WHEN** the owner loads the panel again on the phone, and opens it on the computer
- **THEN** it is folded on the phone and unfolded on the computer

#### Scenario: The space of the orchestrator is folded

- **GIVEN** «plan», in a space with several windows, and one of its agents in another space asks a question
- **WHEN** the owner folds the space of «plan»
- **THEN** its team hides with it, and the header shows a mascot that asks

### Requirement: A window shows its whole number

The row of a window SHALL show the number of its space and its own joined by a point, as «2.3», in the card of its space and under an orchestrator. A one-window space shown as a single row SHALL show only the number of its space.

#### Scenario: The windows of a space

- **GIVEN** the space number 2, with the windows 1, 2 and 3 of tmux
- **WHEN** the side list shows it unfolded
- **THEN** its rows read «2.1», «2.2» and «2.3»

#### Scenario: A space with one window

- **GIVEN** the space number 8, with one window, shown as a single row
- **WHEN** the side list shows it
- **THEN** its row reads «8»

#### Scenario: The space moves

- **GIVEN** the space number 2, with the window «2.1»
- **WHEN** the owner moves that space to the third place
- **THEN** its row reads «3.1»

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
