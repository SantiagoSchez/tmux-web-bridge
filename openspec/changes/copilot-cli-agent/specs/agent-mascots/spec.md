# Spec Delta

## MODIFIED Requirements

### Requirement: The panel draws an agent's state as its mascot

Wherever the panel shows the state icon of a pane, a window or a space as an element of its own, it SHALL draw the states question, attention, done, busy and idle as the mascot of the pane's agent in that state's pose: Clawd for Claude Code, for Antigravity one drawn from the arch logo `agy` shows, and for Copilot CLI one drawn from the head with goggles `copilot` shows. The ssh state SHALL keep its emoji 📡, and a pane in no state SHALL show no icon. It SHALL make no row, card or line taller than its emoji did.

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

### Requirement: The mascots come in 20 numbered palettes

The mascots SHALL come in 20 fixed palettes, numbered 1 to 20, each with a Spanish name. Palette 1 SHALL be the mascots' original colours. Each palette SHALL set Clawd's body and eyes, and Antigravity's arch gradient, from the left foot over the top to the right foot, and eyes. Copilot CLI's head and eyes SHALL take Clawd's body and eye colours of the palette, its own purple in palette 1, and its goggles SHALL keep theirs. Tools, bubbles, shadows, particles and the state colours SHALL stay the same in every palette.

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
