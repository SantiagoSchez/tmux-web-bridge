# stream-deck-plugin Specification Delta

## MODIFIED Requirements

### Requirement: The plugin's actions are in the twb category

The plugin SHALL offer five key actions under the category «twb» of the Stream Deck app: «Agente esperando», «Agentes», «Límites de las cuentas», «Máquina» and «Atajo». Each one SHALL be placeable on any number of keys, each key with its own settings. A key placed while the first action was called «Claude esperando» SHALL go on working, with its settings, as an «Agente esperando» key, and one placed while the limits action was called «Límites de Claude», as a «Límites de las cuentas» key.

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

### Requirement: The hub's address and token are set once for every key

The hub's address and an access token of «Ajustes › Tokens de acceso» (a read-only one is enough) SHALL be kept in the plugin's global settings, edited from the settings of any of its keys, and used by every key of the plugin. The token field SHALL hide what it holds, and the hint under it SHALL say where the token is made.

#### Scenario: Setting the hub on one key

- **GIVEN** the plugin has no hub set, and the owner has an «Agentes» key and a «Máquina» key
- **WHEN** the owner opens the settings of the «Agentes» key and enters the hub's address and the status token
- **THEN** both keys show what the hub answers, and the settings of the «Máquina» key show the same address

#### Scenario: Where the token is made

- **WHEN** the owner opens the settings of any key of the plugin
- **THEN** the hint says the token is made in the panel, in «Ajustes › Tokens de acceso», and that a read-only one is enough

### Requirement: The hub's settings survive a reinstall of the plugin

The plugin SHALL keep the hub's address, the status token and «Abrir en» in a file of the owner's application data folder, readable only by the owner, each time they change. When it starts with neither an address nor a token in its global settings and the file holds them, it SHALL take them from the file and put them back in its global settings.

#### Scenario: Reinstalling the plugin

- **GIVEN** the owner set the hub's address, the token and «Abrir en: App instalada», then uninstalled the plugin
- **WHEN** the owner installs it again and places an «Agentes» key
- **THEN** the key shows what the hub answers, and its settings page shows the same address and «App instalada»

#### Scenario: Changing the hub

- **GIVEN** the plugin set to one hub, with the file holding it
- **WHEN** the owner enters another address in a key's settings and reinstalls the plugin
- **THEN** the plugin uses the new address

#### Scenario: Forgetting the hub

- **GIVEN** the plugin set to a hub
- **WHEN** the owner empties the address and the token, and reinstalls the plugin
- **THEN** the keys ask for the hub

### Requirement: The keys can open the panel through the web+twb protocol

The plugin's global settings SHALL offer «Abrir en», «Navegador» by default or «App instalada». With «Navegador», a press SHALL open the hub's address and the link with the default browser. With «App instalada», it SHALL have the operating system open the link as `web+twb://panel/` followed by the link, so that it reaches the installed panel app whatever browser is the default. When the operating system cannot open it, the key SHALL show the Stream Deck's alert mark.

#### Scenario: The default

- **GIVEN** the plugin's settings saved before «Abrir en» existed
- **WHEN** the owner presses an «Agentes» key
- **THEN** the default browser opens `https://<hub>/#/tasks`

#### Scenario: Opening in the installed app

- **GIVEN** «Abrir en» set to «App instalada»
- **WHEN** the owner presses an «Agente esperando» key whose most urgent pane links to `#/h/dev-box/w/3/p/12`
- **THEN** the operating system is asked to open `web+twb://panel/#/h/dev-box/w/3/p/12`, not the default browser

#### Scenario: No app takes the link

- **GIVEN** «Abrir en» set to «App instalada», on a Mac where no app is registered for `web+twb`
- **WHEN** the owner presses an «Agentes» key
- **THEN** the key shows the alert mark

### Requirement: The tasks key counts the board's open tasks

An «Agentes» key SHALL show how many tasks the «Agentes» board holds in Inbox («En cola») and how many in Doing («En marcha»), each with those words. A press SHALL open the board (`#/tasks`) in the panel.

#### Scenario: Queued and running tasks

- **GIVEN** the status counts 3 tasks in Inbox and 2 in Doing
- **WHEN** an «Agentes» key shows it, and the owner presses it
- **THEN** the key shows «En cola 3» and «En marcha 2», and the panel opens `https://<hub>/#/tasks`

### Requirement: A key leaves its label to the owner's title

The owner's title SHALL be drawn only by the Stream Deck app, as the owner styles it, and shown by default. While a key's title is not blank and «Mostrar título» is on, the key SHALL leave out its own label (the machine's name, «Agentes», a single account's alias, a shortcut's folder) and keep its values. Otherwise the key SHALL show its label.

#### Scenario: A machine key renamed

- **GIVEN** a «Máquina» key set to `dev-box`, connected with CPU 37 and memory 75
- **WHEN** the owner types «Server» in the key's title field, with «Mostrar título» on
- **THEN** the key shows CPU 37 % and memory 75 %, and no longer shows `dev-box`

#### Scenario: A tasks key renamed

- **GIVEN** an «Agentes» key and a status with 3 tasks in Inbox and 2 in Doing
- **WHEN** the owner types «Cola» in the key's title field, with «Mostrar título» on
- **THEN** the key shows «En cola 3» and «En marcha 2», and no longer shows «Agentes»

#### Scenario: The title hidden

- **GIVEN** a «Máquina» key set to `dev-box` with the title «Server»
- **WHEN** the owner turns «Mostrar título» off
- **THEN** the key shows `dev-box` again

#### Scenario: The title cleared

- **GIVEN** a «Máquina» key set to `dev-box` with the title «Server»
- **WHEN** the owner empties the title field
- **THEN** the key shows `dev-box` again

#### Scenario: The title after another page

- **GIVEN** a «Máquina» key set to `dev-box` with the title «Server» shown
- **WHEN** the owner moves the Stream Deck to another page and back
- **THEN** the key still leaves out `dev-box`

#### Scenario: A disconnected machine with a title

- **GIVEN** a «Máquina» key set to `mac` with the title «Laptop» shown
- **WHEN** the status gives `mac` with status `error`
- **THEN** the key is red and shows «Sin conexión», without `mac`
