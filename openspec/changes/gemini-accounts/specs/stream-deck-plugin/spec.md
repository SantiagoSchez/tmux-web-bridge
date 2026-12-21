## MODIFIED Requirements

### Requirement: The plugin's actions are in the twb category

The plugin SHALL offer five key actions under the category «twb» of the Stream Deck app: «Agente esperando», «Tareas», «Límites de las cuentas», «Máquina» and «Atajo». Each one SHALL be placeable on any number of keys, each key with its own settings. A key placed while the first action was called «Claude esperando» SHALL go on working, with its settings, as an «Agente esperando» key, and one placed while the limits action was called «Límites de Claude», as a «Límites de las cuentas» key.

#### Scenario: Placing two machine keys

- **GIVEN** the plugin is installed
- **WHEN** the owner drags «Máquina» from the category «twb» onto two keys and picks `dev-box` on one and `mac` on the other
- **THEN** each key shows its own machine

#### Scenario: Placing a shortcut key

- **GIVEN** the plugin is installed
- **WHEN** the owner opens the category «twb»
- **THEN** it offers «Atajo» beside the other four actions

#### Scenario: A key placed before the rename

- **GIVEN** a «Claude esperando» key filtered by the space «shop», placed before the plugin was updated
- **WHEN** the updated plugin shows it
- **THEN** it is an «Agente esperando» key that still follows only «shop»

#### Scenario: A limits key placed before the rename

- **GIVEN** a «Límites de Claude» key set to «work», placed before the plugin was updated
- **WHEN** the updated plugin shows it
- **THEN** it is a «Límites de las cuentas» key that still shows «work»

### Requirement: The keys keep working with an older hub

The keys SHALL show the answer of a hub older than the plugin, which lacks fields the plugin reads: a use or a value it does not give SHALL show «—», the limits key included, a pane that does not name its agent SHALL count as Claude Code's, an account that does not name its agent SHALL count as a Claude Code account, and a key SHALL NOT stop the other keys of the plugin from updating.

#### Scenario: An older hub

- **GIVEN** a hub whose status answer gives neither accounts nor any machine's load
- **WHEN** a «Límites de las cuentas» key set to an account and a «Máquina» key show it, answer after answer
- **THEN** the limits key shows «—» for both uses, the machine key shows «—» for its values, and both keep showing each new answer

#### Scenario: A hub that does not name the agent

- **GIVEN** a hub whose status panes carry no agent, one of them in state question
- **WHEN** an «Agente esperando» key shows it
- **THEN** the key shows Clawd in the question pose

#### Scenario: A hub whose accounts do not name their agent

- **GIVEN** a hub whose status accounts carry no agent, among them «work»
- **WHEN** the owner opens the settings of a «Límites de las cuentas» key
- **THEN** the account list offers «work», with no «(Gemini)» mark

### Requirement: The limits key shows one account's use

A «Límites de las cuentas» key SHALL show the 5-hour and the weekly use of the account chosen in its settings, by its alias (left out while the owner's title is shown), each coloured green below 60 %, amber from 60 % and red from 80 %, as the panel's usage strip does. A Gemini account SHALL show its Gemini buckets. A use the hub does not know SHALL show «—»; an account the hub no longer keeps SHALL show «Sin cuenta». A press SHALL open the panel.

#### Scenario: An account near its limit

- **GIVEN** the status gives the account «work» a 5-hour use of 83 % and a weekly use of 41 %
- **WHEN** a «Límites de las cuentas» key set to «work» shows it
- **THEN** the key shows «work», 5 h 83 % in red and the week 41 % in green

#### Scenario: A removed account

- **GIVEN** a «Límites de las cuentas» key set to an account the hub no longer keeps
- **WHEN** it shows the status
- **THEN** the key shows «Sin cuenta»

#### Scenario: A press on one account

- **GIVEN** a «Límites de las cuentas» key set to «work»
- **WHEN** the owner presses it
- **THEN** the panel opens

#### Scenario: A Gemini account

- **GIVEN** the status gives the Gemini account «personal» a 5-hour use of 91 % and a weekly use of 40 %
- **WHEN** a «Límites de las cuentas» key set to «personal» shows it
- **THEN** the key shows «personal», 5 h 91 % in red and the week 40 % in green

### Requirement: The limits key can show every account in turn

A «Límites de las cuentas» key set to «Todas» SHALL show the hub's accounts one at a time, in the hub's order, each by its alias (which the owner's title does not remove) and its two uses, moving on every 5 seconds and back to the first after the last. Its account list SHALL mark each Gemini account's alias with «(Gemini)». A press SHALL move it to the next account at once, for 5 seconds, without opening the panel, or show the alert mark when there is none. With no account, it SHALL show «Sin cuentas».

#### Scenario: Every account offered

- **GIVEN** the hub's latest answer lists the accounts «work» and «personal»
- **WHEN** the owner opens the settings of a «Límites de las cuentas» key
- **THEN** the account list offers «Todas», «work» and «personal»

#### Scenario: A Gemini account offered

- **GIVEN** the hub's latest answer lists the Claude Code account «work» and the Gemini account «personal»
- **WHEN** the owner opens the settings of a «Límites de las cuentas» key
- **THEN** the account list offers «Todas», «work» and «personal (Gemini)»

#### Scenario: Two accounts in turn

- **GIVEN** a «Límites de las cuentas» key set to «Todas», and a status with the accounts «work» and «personal»
- **WHEN** the key shows it for 12 seconds
- **THEN** it shows «work» with its uses, then «personal» with its uses, then «work» again

#### Scenario: A press moves to the next account

- **GIVEN** a «Límites de las cuentas» key set to «Todas» that shows «work», of the accounts «work» and «personal»
- **WHEN** the owner presses it
- **THEN** the key shows «personal» at once, nothing opens, and it shows «work» again 5 seconds later

#### Scenario: An account added while rotating

- **GIVEN** a «Límites de las cuentas» key set to «Todas» that shows «work», the hub's only account
- **WHEN** the hub's answer adds the account «personal»
- **THEN** the key shows «personal» at one of its next turns

#### Scenario: No account

- **GIVEN** a «Límites de las cuentas» key set to «Todas», and a status with an empty list of accounts
- **WHEN** the key shows it, and the owner presses it
- **THEN** the key shows «Sin cuentas», and the press shows the alert mark
