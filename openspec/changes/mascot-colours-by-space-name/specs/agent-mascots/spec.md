# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The hub keeps each space's palette by machine and name`
- TO: `### Requirement: The hub keeps each space's palette by its name`

## MODIFIED Requirements

### Requirement: A space's mascots use its palette

Every mascot the panel draws for a pane, a window or a space SHALL use the palette of the space it belongs to, in the side tree, the tabs, the window view, «Pendientes», the grid, the ⌘K palette, the task board and the hover tips. Spaces with the same name SHALL share one palette, whatever machine they are on. A space whose name has none SHALL use palette 1. The agent selector of a launch, which belongs to no space, SHALL use palette 1.

#### Scenario: One palette everywhere

- **GIVEN** space «web» of `dev-box` with palette 7 and a window whose Claude Code is in state question
- **WHEN** the panel shows that window in the side tree, the tabs, «Pendientes», the grid and the ⌘K palette
- **THEN** Clawd is drawn with palette 7 in each of them

#### Scenario: Both agents of a space

- **GIVEN** space «shop» with a Claude Code window and an Antigravity window, both busy
- **WHEN** the owner chooses palette 3 for «shop»
- **THEN** both mascots change to their version of palette 3

#### Scenario: Another space keeps its own

- **GIVEN** space «web» with palette 7 and space «blog» that never chose one
- **WHEN** the panel lists both spaces
- **THEN** the mascots of «web» use palette 7 and those of «blog» palette 1

#### Scenario: The agent selector

- **GIVEN** the owner opens «Nuevo espacio» on a machine with both agents, from a space with palette 7
- **WHEN** the dialog shows the agent selector
- **THEN** its standing mascots use palette 1

#### Scenario: The mascots turned off

- **GIVEN** the switch «Mascotas de los agentes» turned off on this device and space «web» with palette 7
- **WHEN** the panel shows a window of «web» in state done
- **THEN** it shows ✅, as without palettes

#### Scenario: The same space on two machines

- **GIVEN** space «shop» on `dev-box` and on `mac`, and palette 7 chosen for «shop» on `dev-box`
- **WHEN** the panel lists both machines, and the board shows a team whose agents run in «shop» on each of them
- **THEN** the mascots of «shop» use palette 7 on both machines

#### Scenario: An agent of a team in another project

- **GIVEN** «shop» with palette 7 and «blog» with palette 3, and an agent of «shop» that launched another in «blog», which launched a third in «shop» on another machine
- **WHEN** the board shows their team
- **THEN** the first and the third wear palette 7 and the second palette 3: each wears its own space's, not that of the agent that launched it

### Requirement: The hub keeps each space's palette by its name

The hub SHALL keep each palette in its settings by space name, so a space that comes back with its name keeps it. A space renamed while the hub runs, from the panel or in tmux, also with its machine disconnected, SHALL take its palette to its new name, unless a space of another machine, in reach or not, has that name and a palette: then it SHALL take that one. The spaces that keep the old name SHALL keep their palette. The hub SHALL ignore a palette outside 1–20 or an empty space name.

#### Scenario: After a restart

- **GIVEN** space «web» of `dev-box` with palette 7
- **WHEN** the machine restarts and the space comes back named «web»
- **THEN** its mascots use palette 7

#### Scenario: Renamed from the panel

- **GIVEN** space «web» with palette 7
- **WHEN** the owner renames it to «tienda» from the panel
- **THEN** «tienda» keeps palette 7

#### Scenario: Renamed in tmux

- **GIVEN** space «web» with palette 7 on a machine the hub is connected to
- **WHEN** the owner renames it to «tienda» with tmux's own key
- **THEN** «tienda» keeps palette 7

#### Scenario: Renamed while the machine was disconnected

- **GIVEN** space «web» with palette 7, and the hub running but disconnected from its machine
- **WHEN** the owner renames it to «tienda» in tmux and the machine reconnects
- **THEN** «tienda» keeps palette 7

#### Scenario: Two renames seen at once

- **GIVEN** space «web» with palette 7 and space «blog» with palette 3
- **WHEN** the hub sees, in one reading of the machine, «blog» renamed to «notas» and «web» to «blog», or «web» and «blog» swapping names
- **THEN** each space keeps its own palette: «blog» has 7 and «notas» 3, or after the swap «blog» has 7 and «web» 3, whatever order tmux lists them in

#### Scenario: Renamed while another machine has the old name

- **GIVEN** space «web» on `dev-box` and on `mac`, with palette 7
- **WHEN** the owner renames the one of `dev-box` to «tienda»
- **THEN** «tienda» has palette 7, and the «web» of `mac` keeps it

#### Scenario: Renamed to a name another machine has

- **GIVEN** space «web» of `dev-box` with palette 7 and space «tienda» of `mac` with palette 3
- **WHEN** the owner renames «web» to «tienda» on `dev-box`
- **THEN** both «tienda» have palette 3; with no palette chosen for the one of `mac`, both would have 7

#### Scenario: Renamed to a name of a machine that is off

- **GIVEN** space «tienda» of `mac` with palette 3, and `mac` off since before the hub restarted
- **WHEN** the owner renames space «web» of `dev-box`, with palette 7 or with none, to «tienda»
- **THEN** both «tienda» have palette 3

#### Scenario: Renamed while another machine restores its spaces

- **GIVEN** space «tienda» of `mac` with palette 3, and `mac` just restarted and connected, with «tienda» not restored yet
- **WHEN** the owner renames space «web» of `dev-box` to «tienda»
- **THEN** both «tienda» have palette 3

#### Scenario: A machine leaves the hub

- **GIVEN** space «web» on `dev-box` and on `mac`, with palette 7 chosen on `dev-box`
- **WHEN** the owner removes `dev-box` from the hub
- **THEN** the «web» of `mac` keeps palette 7

#### Scenario: Back to the original

- **GIVEN** space «web» with palette 7
- **WHEN** the owner chooses palette 1 for it
- **THEN** its mascots use the original colours and the hub keeps no palette for «web»

#### Scenario: An invalid choice

- **GIVEN** a message asking for palette 21 for space «web», or for a space with an empty name
- **WHEN** it reaches the hub
- **THEN** the hub changes no setting and no device sees a change

## ADDED Requirements

### Requirement: A palette is chosen for every machine at once

Choosing a palette in «Colores de las mascotas» SHALL apply it to the spaces of that name on every machine. When the panel shows several machines, the dialog SHALL say so under its title.

#### Scenario: Chosen from either machine

- **GIVEN** space «web» on `dev-box` and on `mac`
- **WHEN** the owner chooses palette 7 from the menu of the one of `dev-box`, and later palette 1 from that of `mac`
- **THEN** both wear palette 7 after the first choice, and the original colours after the second

#### Scenario: What the dialog says

- **GIVEN** a panel that shows several machines, and another that shows one
- **WHEN** the owner opens «Colores de las mascotas» for space «web» in each
- **THEN** the first dialog says «web · en todas las máquinas» under its title, and the second only «web»

### Requirement: The palettes chosen by machine pass to the names

A hub updated from a version that kept the palettes by machine and space name SHALL keep every palette chosen, now for its name. When two machines had different palettes for the same name, it SHALL keep that of the machine whose palettes changed last, counting a machine whose id is a whole number as changed before the others.

#### Scenario: One machine had chosen

- **GIVEN** settings of the earlier version with palette 7 for «shop» on `dev-box` and none for the «shop» of `mac`
- **WHEN** the updated hub starts
- **THEN** «shop» has palette 7 on both

#### Scenario: Two machines had chosen differently

- **GIVEN** settings of the earlier version with palette 7 for «shop» on `dev-box` and palette 3 for it on `mac`, the last one chosen
- **WHEN** the updated hub starts
- **THEN** «shop» has palette 3 on both

#### Scenario: Chosen again after the update

- **GIVEN** a hub already updated where the owner then chose palette 12 for «shop»
- **WHEN** it restarts
- **THEN** «shop» has palette 12, whatever the earlier version had
