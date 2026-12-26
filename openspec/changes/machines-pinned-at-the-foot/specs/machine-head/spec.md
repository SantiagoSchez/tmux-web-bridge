## MODIFIED Requirements

### Requirement: The machines sit in a block at the foot of the list

At the bottom of the side list, under the spaces, there SHALL be a «Máquinas» block with one row per machine, in the machines' order. The block SHALL stay in view wherever the list of spaces is scrolled, and at the bottom also when the spaces do not fill the height, with only the hub's version under it. Its title SHALL fold and unfold it, each device SHALL remember which, and it SHALL start unfolded. Folded, it SHALL say how many machines are connected. It SHALL show unless the panel has a single machine and it is connected.

#### Scenario: More spaces than fit

- **GIVEN** three machines and more spaces than fit on the screen
- **WHEN** the owner opens the side list, without scrolling
- **THEN** the «Máquinas» block shows whole at the bottom, with the hub's version under it

#### Scenario: Few spaces

- **GIVEN** three machines and a single space
- **WHEN** the owner looks at the side list
- **THEN** the «Máquinas» block is at the bottom of the side list, not right under the space

#### Scenario: Folded with every machine connected

- **GIVEN** three connected machines
- **WHEN** the owner folds «Máquinas»
- **THEN** the title reads «Máquinas» and «3 conectadas», and no machine row shows

#### Scenario: Folded with a machine without connection

- **GIVEN** three machines, one of them without connection, and the block folded
- **WHEN** the side list shows it
- **THEN** it says «2 de 3 conectadas»

#### Scenario: Remembered on the device

- **GIVEN** the block folded on a phone
- **WHEN** the owner opens the panel again on that phone
- **THEN** the block is folded there, and as it was on the other devices

#### Scenario: A single machine without connection

- **GIVEN** the hub with only «linux-box», without connection
- **WHEN** the side list shows it
- **THEN** the «Máquinas» block shows with the row of «linux-box»

## ADDED Requirements

### Requirement: The block shows five machines at most

Unfolded, the «Máquinas» block SHALL grow upwards to show its machines, up to five at once; with more, its rows SHALL scroll inside the block, under its title, without moving the list of spaces. When the side list is too short for the five, the block SHALL show fewer and scroll, so that the spaces keep the room that `space-list` gives them.

#### Scenario: Three machines

- **GIVEN** three machines and the block folded
- **WHEN** the owner unfolds it
- **THEN** the block grows upwards to show the three rows, with nothing to scroll in it

#### Scenario: Eight machines

- **GIVEN** eight machines on a screen with room for five
- **WHEN** the owner unfolds the block
- **THEN** it shows the first five rows, and scrolling over them reaches the other three while its title and the list of spaces stay where they were

#### Scenario: A phone on its side

- **GIVEN** eight machines, nothing pending and a phone on its side, with the block unfolded
- **WHEN** the owner looks at the side list
- **THEN** the spaces keep at least half of the height, and the block shows the rows that fit and scrolls to the rest
