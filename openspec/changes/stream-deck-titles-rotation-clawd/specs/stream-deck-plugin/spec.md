## MODIFIED Requirements

### Requirement: The plugin's actions are in the twb category

The plugin SHALL offer five key actions under the category «twb» of the Stream Deck app: «Claude esperando», «Tareas», «Límites de Claude», «Máquina» and «Clawd». Each one SHALL be placeable on any number of keys, each key with its own settings.

#### Scenario: Placing two machine keys

- **GIVEN** the plugin is installed
- **WHEN** the owner drags «Máquina» from the category «twb» onto two keys and picks `dev-box` on one and `mac` on the other
- **THEN** each key shows its own machine

#### Scenario: Placing a Clawd key

- **GIVEN** the plugin is installed
- **WHEN** the owner opens the category «twb»
- **THEN** it offers «Clawd» beside the other four actions

## ADDED Requirements

### Requirement: A key draws the owner's title in place of its label

When the owner types a title in the Stream Deck app's title field of a key, the key SHALL draw it in place of its own label: the machine's name on «Máquina», «Tareas» on «Tareas», the account's alias on «Límites de Claude» set to one account. «Claude esperando» SHALL draw it above its count, and «Clawd» below the creature. An empty title SHALL leave the key's own label.

#### Scenario: A machine key renamed

- **GIVEN** a «Máquina» key set to `dev-box`, connected with CPU 37 and memory 75
- **WHEN** the owner types «Server» in the key's title field
- **THEN** the key shows «Server», CPU 37 % and memory 75 %, and no longer shows `dev-box`

#### Scenario: A tasks key renamed

- **GIVEN** a «Tareas» key and a status with 3 tasks in Inbox and 2 in Doing
- **WHEN** the owner types «Cola» in the key's title field
- **THEN** the key shows «Cola», Inbox 3 and Doing 2

#### Scenario: A title on the Claude key

- **GIVEN** a «Claude esperando» key counting one pane in state question in window «api»
- **WHEN** the owner types «Shop» in the key's title field
- **THEN** the key shows the question's colour, «Shop» above the count 1 and «api» below it, every line inside the key

#### Scenario: The title after another page

- **GIVEN** a «Máquina» key set to `dev-box` with the title «Server»
- **WHEN** the owner moves the Stream Deck to another page and back
- **THEN** the key shows «Server» again

#### Scenario: The title cleared

- **GIVEN** a «Máquina» key set to `dev-box` with the title «Server»
- **WHEN** the owner empties the title field
- **THEN** the key shows `dev-box` again

#### Scenario: A disconnected machine keeps the title

- **GIVEN** a «Máquina» key set to `mac` with the title «Laptop»
- **WHEN** the status gives `mac` with status `error`
- **THEN** the key is red and shows «Laptop» and «Sin conexión»

### Requirement: The limits key can show every account in turn

A «Límites de Claude» key set to «Todas» SHALL show the accounts of the hub's answer one at a time, in the hub's order, each by its alias and with its two uses, moving to the next every 5 seconds and back to the first after the last. Its title SHALL NOT replace the alias. With no account in the answer, it SHALL show «Sin cuentas». A press SHALL open the panel.

#### Scenario: Every account offered

- **GIVEN** the hub's latest answer lists the accounts «work» and «personal»
- **WHEN** the owner opens the settings of a «Límites de Claude» key
- **THEN** the account list offers «Todas», «work» and «personal»

#### Scenario: Two accounts in turn

- **GIVEN** a «Límites de Claude» key set to «Todas», and a status with the accounts «work» and «personal»
- **WHEN** the key shows it for 12 seconds
- **THEN** it shows «work» with its uses, then «personal» with its uses, then «work» again

#### Scenario: An account added while rotating

- **GIVEN** a «Límites de Claude» key set to «Todas» that shows «work», the hub's only account
- **WHEN** the hub's answer adds the account «personal»
- **THEN** the key shows «personal» at one of its next turns

#### Scenario: No account

- **GIVEN** a «Límites de Claude» key set to «Todas», and a status with an empty list of accounts
- **WHEN** the key shows it
- **THEN** the key shows «Sin cuentas»

### Requirement: The Clawd key follows what the panes do

A «Clawd» key SHALL show Clawd, Claude Code's mascot, animated while the key is on screen: calling when a pane is in state question, attention or done; at work when none waits and a pane is busy; asleep otherwise. It SHALL say why it cannot read the hub as the other keys do, and SHALL ask the hub nothing beyond the plugin's one request a second. A press SHALL open the panel.

#### Scenario: A pane at work

- **GIVEN** the status lists a pane in state busy and none waiting
- **WHEN** a «Clawd» key shows it
- **THEN** the key shows Clawd at work, and its image changes over time

#### Scenario: A pane waits

- **GIVEN** the status lists a pane in state busy and one in state question
- **WHEN** a «Clawd» key shows it
- **THEN** the key shows Clawd calling

#### Scenario: Nothing runs

- **GIVEN** the status lists no pane
- **WHEN** a «Clawd» key shows it
- **THEN** the key shows Clawd asleep

#### Scenario: The hub goes down

- **GIVEN** a «Clawd» key showing the hub's status
- **WHEN** the hub stops answering for 5 seconds
- **THEN** the key shows «Sin conexión»

#### Scenario: A press

- **GIVEN** a «Clawd» key and the hub set up
- **WHEN** the owner presses it
- **THEN** the panel opens `https://<hub>/#/`

### Requirement: The keys can open the panel through the web+twb protocol

The plugin's global settings SHALL offer «Abrir en», «Navegador» by default or «App instalada». With «Navegador», a press SHALL open the hub's address and the link with the default browser. With «App instalada», it SHALL have the operating system open the link as `web+twb://panel/` followed by the link, so that it reaches the installed panel app whatever browser is the default. When the operating system cannot open it, the key SHALL show the Stream Deck's alert mark.

#### Scenario: The default

- **GIVEN** the plugin's settings saved before «Abrir en» existed
- **WHEN** the owner presses a «Tareas» key
- **THEN** the default browser opens `https://<hub>/#/tasks`

#### Scenario: Opening in the installed app

- **GIVEN** «Abrir en» set to «App instalada»
- **WHEN** the owner presses a «Claude esperando» key whose most urgent pane links to `#/h/dev-box/w/3/p/12`
- **THEN** the operating system is asked to open `web+twb://panel/#/h/dev-box/w/3/p/12`, not the default browser

#### Scenario: No app takes the link

- **GIVEN** «Abrir en» set to «App instalada», on a Mac where no app is registered for `web+twb`
- **WHEN** the owner presses a «Tareas» key
- **THEN** the key shows the alert mark
