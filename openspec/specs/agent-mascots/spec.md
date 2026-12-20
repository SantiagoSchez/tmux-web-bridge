# agent-mascots Specification

## Purpose
How the panel tells the agents of its panes apart at a glance: the state of an agent's pane, window or space is drawn as that agent's mascot, animated, in a pose for each state.

## Requirements

### Requirement: The panel draws an agent's state as its mascot

Wherever the panel shows the state icon of a pane, a window or a space as an element of its own, it SHALL draw the states question, attention, done, busy and idle as the mascot of the pane's agent in that state's pose: Clawd for Claude Code, and for Antigravity one drawn from the arch logo `agy` shows. The ssh state SHALL keep its emoji 📡, and a pane in no state SHALL show no icon. It SHALL make no row, card or line taller than its emoji did.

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

In the side tree, a window's row and a one-window space's row SHALL show their number in a small translucent square floating over the top-left corner of the mascot, which starts the row behind it in a square box, rounded like the item's corner and clear of its edge and of the current window's bar, covering none of the mascot's marks, without making the row taller. A space's header SHALL show its number in a square of the same size.

#### Scenario: A window row of a busy Claude Code

- **GIVEN** space «shop» with windows 1 and 2, and window 2 runs Claude Code in state busy
- **WHEN** the owner looks at the side tree
- **THEN** window 2's row starts with Claude Code's mascot, in a square box, and «2» shows in a small translucent square floating over the mascot's top-left corner, the mascot showing through it

#### Scenario: A one-window space

- **GIVEN** space 3 «api» with a single window whose `agy` is idle
- **WHEN** the owner looks at the side tree
- **THEN** the space's row shows «3» in a small square at its top-left corner, and Antigravity's mascot asleep beside the name

#### Scenario: A two-digit number

- **GIVEN** window 12 of a space runs Claude Code in state attention
- **WHEN** the owner looks at the side tree, normal or compact
- **THEN** the square with «12» covers part of the mascot's top-left corner but not the bubble of its «!», at the mascot's top right

#### Scenario: A space's header

- **GIVEN** space 2 «shop» with windows 1 and 2
- **WHEN** the owner looks at the side tree
- **THEN** the space's header shows «2» in a square the size of its windows' squares

#### Scenario: The current window

- **GIVEN** the owner has window 1 open, so its row carries the current window's bar on its left edge
- **WHEN** the owner looks at the side tree
- **THEN** the square with «1» sits clear of the bar and of the row's rounded edge

#### Scenario: A throwaway window

- **GIVEN** window 4 is a throwaway window, drawn with a dashed outline inside its row
- **WHEN** the owner looks at the side tree
- **THEN** the square with «4» shows above the outline, which crosses none of its digits

### Requirement: The mascot moves on screen and stays still when motion is reduced

The mascot SHALL loop through its pose while it is on screen, with no request to the hub and no work while the page is hidden, faster and wider the more urgent its state: question and attention quick and large, busy at a steady beat, done and idle slow and nearly still. When the browser asks for reduced motion, it SHALL show one frame of the pose, still.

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
