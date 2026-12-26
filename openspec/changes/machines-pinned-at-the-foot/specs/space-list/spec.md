## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: The spaces scroll on their own

The spaces, with the notices of machines out of reach above them, SHALL scroll as one list with its own scrollbar, between «Pendientes» and the «Máquinas» block. Scrolling any of the three SHALL NOT move the other two. The list of spaces SHALL take all the height the other two leave, and SHALL keep at least half of the side list's height, or a quarter while «Pendientes» shows.

#### Scenario: Scrolling the spaces

- **GIVEN** more spaces than fit, two pending cards, and eight machines with the block scrolled to the last one
- **WHEN** the owner scrolls the spaces to the end
- **THEN** the last space shows whole above the «Máquinas» block, which still shows its last machine, and the two pending cards are still in view

#### Scenario: Folding the block

- **GIVEN** more spaces than fit, with the «Máquinas» block unfolded
- **WHEN** the owner folds it
- **THEN** more spaces show in the room it leaves

### Requirement: The pending cards scroll on their own

«Pendientes» SHALL stay in view at the top of the side list while something is pending, wherever the spaces are scrolled. It SHALL grow with its cards up to a third of the side list's height; with more, the cards SHALL scroll under its title, with their own scrollbar. The card of a pane that has just started waiting SHALL scroll into view inside «Pendientes», and SHALL NOT move the spaces.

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
