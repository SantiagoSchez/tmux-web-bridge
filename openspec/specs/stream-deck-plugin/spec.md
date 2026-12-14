# stream-deck-plugin Specification

## Purpose

A plugin for the Elgato Stream Deck app that shows on its keys what the hub's status route says (Claude panes waiting, the board's tasks, the accounts' limits, a machine's load) and opens the matching place of the panel on a press.

## Requirements

### Requirement: The plugin's actions are in the twb category

The plugin SHALL offer four key actions under the category «twb» of the Stream Deck app: «Claude esperando», «Tareas», «Límites de Claude» and «Máquina». Each one SHALL be placeable on any number of keys, each key with its own settings.

#### Scenario: Placing two machine keys

- **GIVEN** the plugin is installed
- **WHEN** the owner drags «Máquina» from the category «twb» onto two keys and picks `dev-box` on one and `mac` on the other
- **THEN** each key shows its own machine

### Requirement: The hub's address and token are set once for every key

The hub's address and the read-only status token SHALL be kept in the plugin's global settings, edited from the settings of any of its keys, and used by every key of the plugin. The token field SHALL hide what it holds.

#### Scenario: Setting the hub on one key

- **GIVEN** the plugin has no hub set, and the owner has a «Tareas» key and a «Máquina» key
- **WHEN** the owner opens the settings of the «Tareas» key and enters the hub's address and the status token
- **THEN** both keys show what the hub answers, and the settings of the «Máquina» key show the same address

### Requirement: One request a second feeds every key while one is on screen

The plugin SHALL ask `GET /api/status` at most once a second, whatever the number of its keys, and only while at least one of its keys is on screen. With none on screen, it SHALL ask nothing.

#### Scenario: Six keys on screen

- **GIVEN** six keys of the plugin on the current page of the Stream Deck
- **WHEN** ten seconds go by
- **THEN** the hub receives at most ten requests to `GET /api/status` from the plugin

#### Scenario: Another page

- **GIVEN** the owner moves the Stream Deck to a page with no key of the plugin
- **WHEN** a minute goes by
- **THEN** the hub receives no request from the plugin

### Requirement: The keys say when the hub cannot be read

Every key of the plugin SHALL say why it shows no status instead of looking at rest: «Configura el hub» when no address or token is set, «Token no válido» when the hub answers 401, and «Sin conexión» when the hub has not answered for 5 seconds. The keys SHALL go back to the status at the next good answer.

#### Scenario: A revoked token

- **GIVEN** the owner revokes the status token in Ajustes › Ruta de estado
- **WHEN** the plugin next asks the hub
- **THEN** every key of the plugin shows «Token no válido»

#### Scenario: The hub goes down

- **GIVEN** the keys show the hub's status
- **WHEN** the hub stops answering for 5 seconds
- **THEN** every key of the plugin shows «Sin conexión», and the status comes back at the first answer after the hub returns

#### Scenario: A plugin just installed

- **GIVEN** the plugin has no hub address or token
- **WHEN** the owner places any key of it
- **THEN** the key shows «Configura el hub»

### Requirement: The Claude key shows the panes that wait for the owner

A «Claude esperando» key SHALL count the panes in state question, attention or done, and show the most urgent state's colour and icon (a question mark, a speech bubble or a check mark, for the panel's 🙋, 💬 and ✅), the count and the most urgent pane's window name. With no pane waiting, it SHALL show 0 at rest. Panes at work SHALL NOT count.

#### Scenario: A question and two finished panes

- **GIVEN** the status lists a pane in state question in window «api» and two panes in state done
- **WHEN** a «Claude esperando» key without a filter shows it
- **THEN** the key shows the question's colour and icon, 3 and «api»

#### Scenario: Only panes at work

- **GIVEN** the status lists two panes in state busy and none waiting
- **WHEN** a «Claude esperando» key shows it
- **THEN** the key shows 0 at rest and no window name

### Requirement: The Claude key may follow one machine or one space

A «Claude esperando» key SHALL optionally take a machine, a space or both from its settings, and then count and open only the panes of that machine, of spaces with that name, or of that space of that machine. A filter whose machine no longer exists SHALL leave the key at 0.

#### Scenario: A key for one project

- **GIVEN** a pane in state question in the space «shop» of `dev-box`, and one in state attention in the space «blog» of `mac`
- **WHEN** a «Claude esperando» key filtered by the space «shop» shows the status
- **THEN** the key shows 1, the question's icon and the window of «shop»

### Requirement: A short press opens the most urgent pane

A short press on a «Claude esperando» key SHALL open, in the installed panel app when there is one, the panel link of the most urgent pane it counts. With no pane counted, a press SHALL open nothing and the key SHALL show the Stream Deck's alert mark.

#### Scenario: Opening the question

- **GIVEN** a «Claude esperando» key that counts a pane in state question, link `#/h/dev-box/w/3/p/12`, and one in state done
- **WHEN** the owner presses the key briefly
- **THEN** the panel opens `https://<hub>/#/h/dev-box/w/3/p/12`

#### Scenario: Nothing waits

- **GIVEN** a «Claude esperando» key at 0
- **WHEN** the owner presses it
- **THEN** nothing opens and the key shows the alert mark

### Requirement: A long press opens the next pane in turn

Holding a «Claude esperando» key for half a second or more SHALL open the pane after the one that key last opened, in the order of urgency, and the first one again after the last. When the pane last opened no longer waits, it SHALL open the most urgent one. A short press SHALL start the turn again from the most urgent.

#### Scenario: Going through three panes

- **GIVEN** a «Claude esperando» key that counts the panes A, B and C, in that order of urgency
- **WHEN** the owner presses it briefly, then holds it three times
- **THEN** the panel opens A, then B, then C, then A again

### Requirement: The tasks key counts the board's open tasks

A «Tareas» key SHALL show how many tasks the «Tareas» board holds in Inbox and how many in Doing, each with its column's name. A press SHALL open the board (`#/tasks`) in the panel.

#### Scenario: Queued and running tasks

- **GIVEN** the status counts 3 tasks in Inbox and 2 in Doing
- **WHEN** a «Tareas» key shows it, and the owner presses it
- **THEN** the key shows Inbox 3 and Doing 2, and the panel opens `https://<hub>/#/tasks`

### Requirement: The limits key shows one account's use

A «Límites de Claude» key SHALL show the 5-hour and the weekly use of the account chosen in its settings, by its alias, each coloured green below 60 %, amber from 60 % and red from 80 %, as the panel's usage strip does. A use the hub does not know SHALL show «—»; an account the hub no longer keeps SHALL show «Sin cuenta». A press SHALL open the panel.

#### Scenario: An account near its limit

- **GIVEN** the status gives the account «work» a 5-hour use of 83 % and a weekly use of 41 %
- **WHEN** a «Límites de Claude» key set to «work» shows it
- **THEN** the key shows «work», 5 h 83 % in red and the week 41 % in green

#### Scenario: A removed account

- **GIVEN** a «Límites de Claude» key set to an account the hub no longer keeps
- **WHEN** it shows the status
- **THEN** the key shows «Sin cuenta»

### Requirement: The machine key shows one machine's state and load

A «Máquina» key SHALL show the name of the machine chosen in its settings and, while it is connected, one or two values chosen among CPU, memory, temperature and disk, one above the other (CPU and memory unless the owner chooses otherwise), a value above the panel's threshold set apart. A disconnected machine SHALL turn the key red with «Sin conexión»; a value the status does not give SHALL show «—». A press SHALL open the panel.

#### Scenario: A connected machine with the default values

- **GIVEN** the status gives `dev-box` connected with CPU 37 and memory 75
- **WHEN** a «Máquina» key set to `dev-box` with its default values shows it
- **THEN** the key shows `dev-box`, CPU 37 % and memory 75 %, one above the other

#### Scenario: A machine that went down

- **GIVEN** the status gives `mac` with status `error`
- **WHEN** a «Máquina» key set to `mac` shows it
- **THEN** the key is red and shows `mac` and «Sin conexión»

#### Scenario: A value the hub does not read

- **GIVEN** a «Máquina» key set to show the temperature, and the status gives `dev-box` a load without temperature
- **WHEN** the key shows it
- **THEN** the key shows «—» for the temperature

### Requirement: The keys keep working with an older hub

The keys SHALL show the answer of a hub older than the plugin, which lacks fields the plugin reads: a use or a value it does not give SHALL show «—», the limits key included, and a key SHALL NOT stop the other keys of the plugin from updating.

#### Scenario: An older hub

- **GIVEN** a hub whose status answer gives neither accounts nor any machine's load
- **WHEN** a «Límites de Claude» key set to an account and a «Máquina» key show it, answer after answer
- **THEN** the limits key shows «—» for both uses, the machine key shows «—» for its values, and both keep showing each new answer

### Requirement: A key's settings offer what the hub has

The settings of a key SHALL offer to pick its machine, space or account among those of the hub's latest answer, and SHALL keep showing a saved choice the hub no longer has.

#### Scenario: Picking the machine

- **GIVEN** the hub's latest answer lists the machines `dev-box` and `mac`
- **WHEN** the owner opens the settings of a «Máquina» key
- **THEN** the machine list offers `dev-box` and `mac`

### Requirement: The plugin is released with the hub

Every GitHub release of the hub SHALL carry the plugin as `twb-stream-deck-vX.Y.Z.streamDeckPlugin`, whose version is the release's, installed by opening that file with the Stream Deck app.

#### Scenario: A release

- **GIVEN** the release tag `v1.44.0` is pushed
- **WHEN** the release workflow finishes
- **THEN** the release `v1.44.0` holds `twb-stream-deck-v1.44.0.streamDeckPlugin`, and the plugin it installs reports version 1.44.0
