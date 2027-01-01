# agent-mascots Specification

## Purpose
How the panel tells the agents of its panes apart at a glance: the state of an agent's pane, window or space is drawn as that agent's mascot, animated, in a pose for each state.

## Requirements

### Requirement: The panel draws an agent's state as its mascot

Wherever the panel shows the state icon of a pane, a window or a space as an element of its own, it SHALL draw the states question, attention, done, busy and idle as the mascot of the pane's agent in that state's pose: Clawd for Claude Code, the arch of `agy`'s logo for Antigravity, and the head with goggles `copilot` shows for Copilot CLI. The ssh state SHALL keep its emoji 📡, and a pane in no state SHALL show no mascot. It SHALL make no row, card or line taller than its emoji did.

#### Scenario: A Claude Code pane at work

- **GIVEN** pane `%3` of `dev-box` runs Claude Code in state busy
- **WHEN** the panel lists its window in the side tree
- **THEN** the window's icon is Clawd at work, not 🔨

#### Scenario: An Antigravity pane that finished

- **GIVEN** pane `%4` of `dev-box` runs `agy` in state done
- **WHEN** the panel shows its window in the tabs, the tree and «Pendientes»
- **THEN** each shows Antigravity's mascot in the done pose, not ✅

#### Scenario: An ssh pane

- **GIVEN** pane `%5` of `dev-box` runs an ssh session the kit marks as ssh
- **WHEN** the panel lists its window
- **THEN** the window's icon is 📡, as before

#### Scenario: A compact pending card

- **GIVEN** the owner uses the compact view and pane `%4` of `dev-box`, running `agy`, is in state done
- **WHEN** «Pendientes» lists its card
- **THEN** the card is as tall as it was with the ✅ emoji: its 40 px minimum, not the mascot, sets its height

#### Scenario: A Copilot CLI pane that asks

- **GIVEN** pane `%6` of `dev-box` runs Copilot CLI in state question
- **WHEN** the panel shows its window in the tabs, the tree and «Pendientes»
- **THEN** each shows Copilot CLI's mascot in the question pose, not 🙋

### Requirement: A window and a space show the mascot of their most urgent pane

A window SHALL show the mascot of the agent of its most urgent pane, in that pane's state, and a space the mascot of its most urgent window. Between panes of the same state, the first in tmux's order SHALL decide.

#### Scenario: Two agents in one window

- **GIVEN** window «api» with pane `%1` running Claude Code in state idle and pane `%2` running `agy` in state question
- **WHEN** the panel lists window «api»
- **THEN** its icon is Antigravity's mascot asking

#### Scenario: A space

- **GIVEN** space «shop» with a window whose Claude Code is busy and another whose `agy` is idle
- **WHEN** the panel shows the space's row
- **THEN** its icon is Clawd at work

### Requirement: Each state's pose is told apart without colour

Each agent's mascot SHALL have a pose for each of the five states with a silhouette of its own, told apart without its mark or colours: tilted, scratching its head, under a «?» (question); jumping, arms up, under a «!» (attention); arms in a V under a «✓» (done); hammering an anvil (busy); lying flat under rising «z» (idle). The «?», «!» and «✓» SHALL sit in a bubble of the state's colour; the «z» and half the hammer's sparks take that colour; the body keeps its agent's.

#### Scenario: A question and an attention side by side

- **GIVEN** two `agy` panes, one in state question and one in state attention
- **WHEN** the panel shows both with its colours removed, as a grey-scale capture
- **THEN** the two mascots still differ by their silhouette: one tilts, scratching its head, and the other jumps with its arms up

#### Scenario: A busy mascot carries a hammer

- **GIVEN** a Claude Code pane in state busy and an `agy` pane in state busy
- **WHEN** the panel shows both
- **THEN** each mascot swings a hammer onto an anvil, and sparks fly at each blow

#### Scenario: The mark takes the state's colour

- **GIVEN** a Claude Code pane in state done and another in state busy
- **WHEN** the panel shows both
- **THEN** the done mascot's check mark sits in a green bubble and half the busy mascot's sparks are the busy yellow, and both bodies stay Clawd's orange

#### Scenario: Every state of one agent at the smallest size

- **GIVEN** five `agy` panes, one in each state, in the compact side tree
- **WHEN** the owner looks at their five mascots, in grey scale
- **THEN** each has a different silhouette: tilted, jumping, arms in a V, hammering and lying flat

### Requirement: The side tree's window rows put the number in a corner

The side tree's rows of windows and one-window spaces SHALL show their number over the top-left corner of the mascot, which starts the row behind it in a square box, clear of the item's edge and of the current window's bar, covering none of the mascot's marks, without making the row taller. A lone number SHALL sit in a small translucent square rounded like the item's corner; a window's whole number («2.1»), in a wider, nearly opaque label. A space's header SHALL show a lone number's square.

#### Scenario: A window row of a busy Claude Code

- **GIVEN** space 1 «shop» with windows 1 and 2, and window 2 runs Claude Code in state busy
- **WHEN** the owner looks at the side tree
- **THEN** window 2's row starts with Claude Code's mascot, in a square box, and «1.2» shows in a nearly opaque label over the mascot's top-left corner

#### Scenario: A one-window space

- **GIVEN** space 3 «api» with a single window whose `agy` is idle
- **WHEN** the owner looks at the side tree
- **THEN** the space's row shows «3» in a small translucent square at its top-left corner, and Antigravity's mascot asleep beside the name

#### Scenario: A two-digit number

- **GIVEN** window 10 of space 12 runs Claude Code in state attention
- **WHEN** the owner looks at the side tree, normal or compact
- **THEN** the label with «12.10» covers part of the top of the mascot but not the bubble of its «!», at the mascot's top right

#### Scenario: A space's header

- **GIVEN** space 2 «shop» with windows 1 and 2
- **WHEN** the owner looks at the side tree
- **THEN** the space's header shows «2» in a square the size of the one a one-window space's row shows

#### Scenario: The current window

- **GIVEN** the owner has window 1 of space 2 open, so its row carries the current window's bar on its left edge
- **WHEN** the owner looks at the side tree
- **THEN** the label with «2.1» sits clear of the bar and of the row's rounded edge

#### Scenario: A throwaway window

- **GIVEN** window 4 of space 2 is a throwaway window, drawn with a dashed outline inside its row
- **WHEN** the owner looks at the side tree
- **THEN** the label with «2.4» shows above the outline, which crosses none of its digits

### Requirement: The mascot moves on screen and stays still when motion is reduced

The mascot SHALL loop through its pose while it is on screen, with no request to the hub and no work while the page is hidden, faster and wider the more urgent its state: question and attention quick and large, busy at a steady beat, done and idle slow and nearly still. When the browser asks for reduced motion, it SHALL show one frame of the pose, still. So SHALL the «Agentes» board for a task in the Inbox or in Done and for a window with no agent state.

#### Scenario: A busy pane on screen

- **GIVEN** a Claude Code pane in state busy listed in the side tree
- **WHEN** the owner watches the tree for a second
- **THEN** Clawd's frame changes, and the panel sends nothing to the hub for it

#### Scenario: An urgent state moves more

- **GIVEN** a Claude Code pane in state attention and another in state idle
- **WHEN** the owner watches the tree for a few seconds
- **THEN** the calling Clawd jumps several times while the sleeping one only breathes

#### Scenario: The particles keep coming

- **GIVEN** the panel as the hub serves it, with a Claude Code pane in state idle
- **WHEN** the owner watches the tree for a minute
- **THEN** «z»s keep rising above the sleeping Clawd for the whole minute, not only in the first seconds

#### Scenario: A sleeping mascot does not distract

- **GIVEN** a Claude Code pane in state idle listed in the side tree
- **WHEN** the owner watches it for a few seconds
- **THEN** two small «z» are seen together most of the time, one above the other, never more than two, and none touches Clawd's head

#### Scenario: Two «z» on the Stream Deck key

- **GIVEN** the «Agente esperando» key showing an idle agent's mascot
- **WHEN** it steps through its four frames
- **THEN** whenever it shows two «z», a clear pixel separates them, also at a corner, so they never read as one

#### Scenario: The sparks fly at the blow after a live change

- **GIVEN** a Claude Code pane in state idle listed in the side tree
- **WHEN** it starts working while the owner watches, with no reload
- **THEN** its sparks fly only as the hammer strikes the anvil, never while the hammer is in the air

#### Scenario: Reduced motion

- **GIVEN** a browser whose system asks for reduced motion
- **WHEN** the panel shows a busy Claude Code pane
- **THEN** Clawd shows one frame of its working pose and does not move

#### Scenario: Only the tasks at work move on the board

- **GIVEN** a board with a task in the Inbox, one in Doing whose agent works and one in Done
- **WHEN** the owner watches it for a few seconds
- **THEN** only the mascot of the one in Doing moves

### Requirement: The mascot names its agent and state for assistive technology

Each mascot SHALL be exposed as one image whose accessible name holds the agent's name and the state's, such as «Claude Code: trabajando» or «Antigravity: pregunta», where the emoji it replaces carried only the state.

#### Scenario: A screen reader on the tree

- **GIVEN** a screen reader and an `agy` pane in state attention
- **WHEN** the reader reaches its window's row in the tree
- **THEN** it reads «Antigravity: pide atención» for the icon

### Requirement: A state with no known agent shows Clawd

A pane in an agent state whose agent the hub cannot tell (no kit mark and no agent process) SHALL show Clawd, as a kit that predates the agent mark only ran Claude Code's hooks.

#### Scenario: A pane of an older kit

- **GIVEN** a machine on a kit that marks no agent, and a pane in state done running a shell
- **WHEN** the panel lists its window
- **THEN** its icon is Clawd in the done pose

### Requirement: Places that cannot draw a mascot keep the emojis

tmux's status bar, the system notifications, the page's title and favicon, and text the panel writes as a label SHALL keep the state emojis.

#### Scenario: tmux's bar and a notification

- **GIVEN** an `agy` pane that turns to state question
- **WHEN** tmux redraws its status bar and the hub sends the push notification
- **THEN** the bar shows 🙋 for the window and the notification keeps its emoji, as for Claude Code

### Requirement: The mascots can be turned off on a device

Settings SHALL offer, among the settings of the device, the switch «Mascotas de los agentes», on by default. Turned off on a device, the panel there SHALL draw each state as its emoji wherever it draws a mascot (🙋 question, 💬 attention, ✅ done, 🔨 busy, 🤖 idle), with the same accessible name, and the side tree's window number SHALL float over the emoji's top-left corner as it does over the mascot. Other devices and the Stream Deck's keys SHALL keep their mascots.

#### Scenario: On by default

- **GIVEN** a device that never changed the switch
- **WHEN** the side tree shows a window of Claude Code at work
- **THEN** it shows Clawd at work, with its hammer

#### Scenario: Turned off

- **GIVEN** the switch «Mascotas de los agentes» turned off on this device
- **WHEN** the side tree shows window 2 of Antigravity, which has finished
- **THEN** it shows ✅ in place of the mascot, named «Antigravity: terminado», with «2» floating over the emoji's top-left corner, and the row is as tall as with the mascot

#### Scenario: Another device

- **GIVEN** the switch turned off on the phone
- **WHEN** the computer shows the same window
- **THEN** the computer shows the mascot

### Requirement: The mascots come in 20 numbered palettes

The mascots SHALL come in 20 fixed palettes, numbered 1 to 20, each with a Spanish name. Palette 1 SHALL be the mascots' original colours. Each palette SHALL set Clawd's body and eyes, and Antigravity's arch gradient, from left foot to right foot, and eyes. Copilot CLI's head and eyes SHALL take Clawd's body and eye colours of the palette, its own purple in palette 1, and its goggles SHALL keep theirs. Tools, bubbles, shadows, particles and the state colours SHALL stay the same in every palette.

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
- **WHEN** any of the mascots is drawn in any pose of any state
- **THEN** its eyes contrast with the body around them, the light eyes of palettes 9 «Medianoche», 10 «Carbón» and 16 «Cereza» included

#### Scenario: Copilot CLI's head follows the palette

- **GIVEN** a space with palette 2, «Fuego»
- **WHEN** the panel shows a Copilot CLI pane of it in state busy
- **THEN** the head has the red of Clawd's body in that palette, and the goggles keep their colours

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

### Requirement: The space menu chooses its mascots' palette

The menu of a space, and the window menu of a space shown as one window, SHALL offer «Colores de las mascotas», with a line icon like the other entries', not an emoji. It SHALL open a dialog with the 20 palettes, each with its number, its name and every agent's mascot drawn in it, the current one marked as selected. The mascots of a palette SHALL stay inside its box. Choosing one SHALL apply it and close the dialog, and every device showing the space SHALL see it without reloading.

#### Scenario: Choosing a palette

- **GIVEN** space «web» of `dev-box` with palette 1
- **WHEN** the owner opens its menu, taps «Colores de las mascotas» and chooses «Limón»
- **THEN** the dialog closes and the mascots of «web» use palette 7

#### Scenario: The mascots fit in their boxes

- **GIVEN** the dialog on a computer, on a tablet or on a phone 320 px wide
- **WHEN** the owner looks at the palettes
- **THEN** the three mascots of each palette show whole inside its box, and none covers another palette's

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

### Requirement: A window with no agent shows the icon of a terminal

A window in no state where no agent runs SHALL show a still icon of a terminal, named «Terminal», where the panel draws a window's mascot: its row in the side list, a one-window space's included, the window search, the header of the open window and the windows view. The icon SHALL be the same in every palette, with the mascots turned off and whatever its panes run, and SHALL make no row, tile or header taller than a mascot does. A window whose agent has no state yet SHALL show no icon.

#### Scenario: A window with a shell in the side list

- **GIVEN** space 2 «shop» with window 1 running Claude Code and window 2 with only a shell
- **WHEN** the owner looks at the side list, normal or compact
- **THEN** the row of window 2 shows the icon of a terminal in the box of the mascots, with «2.2» over its top-left corner, and is as tall as with a mascot

#### Scenario: A one-window space with a shell

- **GIVEN** space 3 «logs» with a single window, which runs `tail`
- **WHEN** the owner looks at the side list
- **THEN** its row shows the icon of a terminal, with «3» over its corner

#### Scenario: The other places of a window

- **GIVEN** a window with only a shell
- **WHEN** the owner opens it, looks for it in the window search or looks at the windows view
- **THEN** its header, its line and its tile show the icon of a terminal

#### Scenario: An agent starts and ends

- **GIVEN** a window with only a shell, whose row shows the icon of a terminal
- **WHEN** Claude Code starts in it and its session begins, and later the owner closes Claude Code
- **THEN** the row shows Clawd asleep meanwhile, and the icon of a terminal again afterwards

#### Scenario: The mascots turned off

- **GIVEN** the switch «Mascotas de los agentes» turned off on the device
- **WHEN** the side list shows a window with only a shell
- **THEN** it shows the icon of a terminal, and no emoji

#### Scenario: An ssh window and an agent that nobody knows

- **GIVEN** a window in state ssh, and one with a shell in state done whose agent the hub cannot tell
- **WHEN** the side list shows them
- **THEN** the first shows 📡 and the second Clawd in the done pose, and neither the icon of a terminal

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
