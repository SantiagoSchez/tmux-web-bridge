## ADDED Requirements

### Requirement: The mascots come in 20 numbered palettes

The mascots SHALL come in 20 fixed palettes, numbered 1 to 20, each with a Spanish name. Palette 1 SHALL be the mascots' original colours. Each palette SHALL set Clawd's body and eyes, and Antigravity's arch gradient, from the left foot over the top to the right foot, and eyes. Tools, bubbles, shadows, particles and the state colours SHALL stay the same in every palette.

#### Scenario: Palette 1 is today's

- **GIVEN** a space with palette 1
- **WHEN** the panel shows a Claude Code pane and an Antigravity pane of it in state busy
- **THEN** both mascots have the colours they had before palettes existed

#### Scenario: A palette recolours the body, not the tools

- **GIVEN** a space with palette 2, «Fuego»
- **WHEN** the panel shows a Claude Code pane of it in state busy
- **THEN** Clawd's body is red, and the hammer and the anvil keep their colours

#### Scenario: Antigravity's arch follows the palette's gradient

- **GIVEN** a space with palette 3, «Océano»
- **WHEN** the panel shows an Antigravity pane of it in state idle
- **THEN** the arch runs from light cyan at the left foot to deep blue at the right foot

#### Scenario: The eyes stay visible on every body

- **GIVEN** each of the 20 palettes
- **WHEN** either mascot is drawn in any pose of any state
- **THEN** its eyes contrast with the body around them, the light eyes of palettes 9 «Medianoche», 10 «Carbón» and 16 «Cereza» included

### Requirement: A space's mascots use its palette

Every mascot the panel draws for a pane, a window or a space SHALL use the palette of the space it belongs to, in the side tree, the tabs, the window view, «Pendientes», the grid, the ⌘K palette, the task board and the hover tips. A space that never chose one SHALL use palette 1. The agent selector of a launch, which belongs to no space, SHALL use palette 1.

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

### Requirement: The space menu chooses its mascots' palette

The menu of a space, and the window menu of a space shown as one window, SHALL offer «Colores de las mascotas». It SHALL open a dialog with the 20 palettes, each with its number, its name and both mascots drawn in it, the current one marked as selected. Choosing one SHALL apply it and close the dialog, and every device showing the space SHALL see it without reloading.

#### Scenario: Choosing a palette

- **GIVEN** space «web» of `dev-box` with palette 1
- **WHEN** the owner opens its menu, taps «Colores de las mascotas» and chooses «Limón»
- **THEN** the dialog closes and the mascots of «web» use palette 7

#### Scenario: Another device sees it

- **GIVEN** two devices showing space «web»
- **WHEN** the owner chooses palette 12 on the first
- **THEN** the second shows the mascots of «web» with palette 12 without reloading

#### Scenario: A one-window space

- **GIVEN** a space with one window, shown as one window
- **WHEN** the owner opens that window's menu
- **THEN** it offers «Colores de las mascotas» next to «Renombrar espacio»

#### Scenario: A screen reader in the dialog

- **GIVEN** a screen reader and space «web» with palette 7
- **WHEN** the reader goes through the dialog's palettes
- **THEN** it reads each as «Paleta <n>: <name>», such as «Paleta 7: Limón», and that one as selected

### Requirement: The hub keeps each space's palette by machine and name

The hub SHALL keep each space's palette in its settings, by machine and space name, so a space that comes back with its name after the machine restarts keeps it. A space renamed while the hub runs, from the panel or in tmux, SHALL keep its palette, also when the machine was disconnected at the time and the hub sees the new name once it reconnects. The hub SHALL ignore a palette outside 1–20, an unknown machine or an empty space name.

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

#### Scenario: Back to the original

- **GIVEN** space «web» with palette 7
- **WHEN** the owner chooses palette 1 for it
- **THEN** its mascots use the original colours and the hub keeps no palette for «web»

#### Scenario: An invalid choice

- **GIVEN** a message asking for palette 21 for space «web», or for a machine the hub does not know, or for a space with an empty name
- **WHEN** it reaches the hub
- **THEN** the hub changes no setting and no device sees a change
