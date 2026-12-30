# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
