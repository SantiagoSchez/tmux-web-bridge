# stream-deck-plugin Specification

## Purpose

A plugin for the Elgato Stream Deck app that shows on its keys what the hub's status route says (agent panes waiting, the board's tasks, the accounts' limits, a machine's load) and opens the matching place of the panel on a press.

## Requirements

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

- **GIVEN** the owner revokes the plugin's token in Ajustes › Tokens de acceso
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

### Requirement: The agent key shows the panes that wait for the owner

An «Agente esperando» key SHALL show an agent's mascot as the panel draws it, at its pose's tempo while on screen, with no request beyond the poll. While panes wait (question, attention or done), it SHALL show the most urgent pane's agent in that pane's state pose, over that state's colour, with their count in a badge at its top left and that pane's window name. Otherwise it SHALL show the first busy pane's agent at work, or its default mascot asleep, with no count and no window name.

#### Scenario: A question and two finished panes

- **GIVEN** the status lists a pane of Claude Code in state question in window «api» and two panes in state done
- **WHEN** an «Agente esperando» key without a filter shows it
- **THEN** the key shows the question's colour, Clawd in the question pose with its «?» in a bubble of the key's ink, 3 in the badge at the top left, clear of the bubble, and «api»

#### Scenario: An Antigravity pane asks for attention

- **GIVEN** the status lists a pane of Antigravity in state attention in window «web» and a pane of Claude Code in state done
- **WHEN** an «Agente esperando» key without a filter shows it
- **THEN** the key shows the attention's colour, Antigravity's mascot in the attention pose with its «!», 2 in the badge and «web»

#### Scenario: Only panes at work

- **GIVEN** the status lists two panes in state busy, the first of Antigravity, and none waiting
- **WHEN** an «Agente esperando» key shows it
- **THEN** the key shows, over the resting background, Antigravity's mascot at work with its hammer, half its sparks in the busy state's colour, no count and no window name, and its image changes over time

#### Scenario: A calling key moves faster than a sleeping one

- **GIVEN** one «Agente esperando» key shows a pane in state attention and another shows its default mascot asleep
- **WHEN** the owner watches both for a few seconds
- **THEN** the first goes through its four frames in about half a second, as the panel's calling mascot does, and the second in about four

#### Scenario: Nothing runs

- **GIVEN** the status lists no pane
- **WHEN** an «Agente esperando» key whose default mascot is Clawd shows it
- **THEN** the key shows Clawd asleep, with its «z» in the idle state's colour, and no count

### Requirement: The agent key may follow one machine or one space

An «Agente esperando» key SHALL optionally take a machine, a space or both from its settings, and then count, open and follow only the panes of that machine, of spaces with that name, or of that space of that machine. A filter whose machine no longer exists SHALL leave the key with nothing waiting.

#### Scenario: A key for one project

- **GIVEN** a pane in state question in the space «shop» of `dev-box`, and one in state attention in the space «blog» of `mac`
- **WHEN** an «Agente esperando» key filtered by the space «shop» shows the status
- **THEN** the key shows the question's colour, 1 in the badge and the window of «shop»

#### Scenario: Work elsewhere

- **GIVEN** a pane in state busy in the space «blog» and none in the space «shop»
- **WHEN** an «Agente esperando» key filtered by the space «shop» shows the status
- **THEN** the key shows its default mascot asleep

### Requirement: A short press opens the most urgent pane

A short press on an «Agente esperando» key SHALL open, in the installed panel app when there is one, the panel link of the most urgent pane it counts. With no pane counted, a press SHALL open nothing and the key SHALL show the Stream Deck's alert mark.

#### Scenario: Opening the question

- **GIVEN** an «Agente esperando» key that counts a pane in state question, link `#/h/dev-box/w/3/p/12`, and one in state done
- **WHEN** the owner presses the key briefly
- **THEN** the panel opens `https://<hub>/#/h/dev-box/w/3/p/12`

#### Scenario: Nothing waits

- **GIVEN** an «Agente esperando» key at 0
- **WHEN** the owner presses it
- **THEN** nothing opens and the key shows the alert mark

### Requirement: A long press opens the next pane in turn

Holding an «Agente esperando» key for half a second or more SHALL open the pane after the one that key last opened, in the order of urgency, and the first one again after the last. When the pane last opened no longer waits, it SHALL open the most urgent one. A short press SHALL start the turn again from the most urgent.

#### Scenario: Going through three panes

- **GIVEN** an «Agente esperando» key that counts the panes A, B and C, in that order of urgency
- **WHEN** the owner presses it briefly, then holds it three times
- **THEN** the panel opens A, then B, then C, then A again

### Requirement: The tasks key counts the board's open tasks

An «Agentes» key SHALL show how many tasks the «Agentes» board holds in Inbox («En cola») and how many in Doing («En marcha»), each with those words. A press SHALL open the board (`#/tasks`) in the panel.

#### Scenario: Queued and running tasks

- **GIVEN** the status counts 3 tasks in Inbox and 2 in Doing
- **WHEN** an «Agentes» key shows it, and the owner presses it
- **THEN** the key shows «En cola 3» and «En marcha 2», and the panel opens `https://<hub>/#/tasks`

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

### Requirement: The machine key shows one machine's state and load

A «Máquina» key SHALL show the name of the machine chosen in its settings (left out while the owner's title is shown) and, while it is connected, one or two values chosen among CPU, memory, temperature and disk, one above the other (CPU and memory unless the owner chooses otherwise), a value above the panel's threshold set apart. A disconnected machine SHALL turn the key red with «Sin conexión»; a value the status does not give SHALL show «—».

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

### Requirement: The shortcut key opens a folder's space

An «Atajo» key SHALL take a machine and one of its folders of «Nuevo espacio» from its settings, told apart from the same path added with subfolders, with a subfolder's name for a folder with subfolders, and SHALL show the folder's name and the machine's. A press SHALL open the panel link of that folder, which opens its space; while the machine is not connected or the folder is not among its folders, the key SHALL say so and a press SHALL show the alert mark.

#### Scenario: Picking the folder

- **GIVEN** the hub's latest answer gives `dev-box` the folders «shop» (`~/shop`) and «blog» (`~/blog`)
- **WHEN** the owner picks `dev-box` in the settings of an «Atajo» key
- **THEN** the folder list offers «shop» and «blog»

#### Scenario: A press opens the folder

- **GIVEN** an «Atajo» key set to `dev-box` and `~/shop`, and `dev-box` connected
- **WHEN** the owner presses it
- **THEN** the key shows «shop» and `dev-box`, and the panel opens `https://<hub>/#/h/dev-box/open?folder=~%2Fshop`

#### Scenario: A subfolder

- **GIVEN** an «Atajo» key set to `dev-box`, the folder with subfolders `~/work` and the subfolder «api»
- **WHEN** the owner presses it
- **THEN** the key shows «api», and the panel opens the link of `~/work` with the subfolder «api»

#### Scenario: A machine that went down

- **GIVEN** an «Atajo» key set to `mac` and `~/shop`, and `mac` with status `error`
- **WHEN** the owner presses it
- **THEN** the key is red and says «Sin conexión», and the press shows the alert mark

#### Scenario: A folder added twice

- **GIVEN** `dev-box` has `~/work` both on its own and as a folder with subfolders
- **WHEN** the owner picks «work (subcarpetas)» in an «Atajo» key and writes the subfolder «api»
- **THEN** the key shows «api», and a press opens the link of `~/work` with the subfolder «api»; a key that picks «work» shows «work» and opens `~/work` itself

#### Scenario: A subfolder name the panel would refuse

- **GIVEN** an «Atajo» key set to `dev-box`, the folder with subfolders `~/work` and the subfolder «api/v2»
- **WHEN** the key shows the status, and the owner presses it
- **THEN** the key says «Subcarpeta no válida», and the press shows the alert mark

#### Scenario: A folder removed from the machine

- **GIVEN** an «Atajo» key set to `dev-box` and `~/old`, which is no longer among the folders of `dev-box`
- **WHEN** the key shows the status, and the owner presses it
- **THEN** the key says «Sin carpeta», and the press shows the alert mark

### Requirement: A press on the machine key opens its first window

A press on a «Máquina» key SHALL open the first window of the machine's first space, in the panel's order, as the hub's status gives it, and the panel's home when the hub gives no such window.

#### Scenario: A press opens the machine

- **GIVEN** the status gives `dev-box` the link `#/h/dev-box/w/1` of its first window
- **WHEN** the owner presses a «Máquina» key set to `dev-box`
- **THEN** the panel opens `https://<hub>/#/h/dev-box/w/1`

#### Scenario: A press with no window to open

- **GIVEN** the status gives `mac` with status `error`, and so no link
- **WHEN** the owner presses a «Máquina» key set to `mac`
- **THEN** the panel opens `https://<hub>/#/`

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

### Requirement: The limits key can show every account in turn

A «Límites de las cuentas» key set to «Todas» SHALL show the hub's accounts one at a time, in the hub's order, each by its alias, which the owner's title does not remove, and its two uses, moving on every 5 seconds and back to the first after the last. Its account list SHALL mark a Gemini account's alias with «(Gemini)». A press SHALL show the next account for 5 seconds, without opening the panel, or show the alert mark when there is none. With no account, it SHALL show «Sin cuentas».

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

### Requirement: The agent key's default mascot is chosen in its settings

An «Agente esperando» key's settings SHALL offer «Mascota por defecto»: Clawd, Claude Code's mascot, by default, Antigravity's or Copilot CLI's. The key SHALL show that mascot asleep while none of the panes it follows waits or works.

#### Scenario: Antigravity by default

- **GIVEN** an «Agente esperando» key whose default mascot is Antigravity's
- **WHEN** the status lists no pane
- **THEN** the key shows Antigravity's mascot asleep, with its «z», and no count

#### Scenario: A key saved before the setting

- **GIVEN** an «Agente esperando» key whose settings were saved before «Mascota por defecto» existed
- **WHEN** the status lists no pane
- **THEN** the key shows Clawd asleep

#### Scenario: Copilot CLI by default

- **GIVEN** an «Agente esperando» key whose default mascot is Copilot CLI's
- **WHEN** the status lists no pane
- **THEN** the key shows Copilot CLI's mascot asleep and no count

### Requirement: Every frame of the agent key lasts as on the panel

Each of the four frames an «Agente esperando» key shows SHALL last a quarter of its pose's tempo, evenly and in order, as on the panel: the key SHALL be drawn again when its frame changes, and sent to the Stream Deck app only when its image changes.

#### Scenario: Every frame of the key lasts as long as on the panel

- **GIVEN** an «Agente esperando» key shows Antigravity at work, whose pose takes 640 ms for its four frames
- **WHEN** the owner watches it for a few cycles
- **THEN** the key shows each frame for 160 ms, give or take the timer's delay, in order, none skipped or repeated, as the panel's mascot at work does

#### Scenario: Two keys in different poses keep their own pace

- **GIVEN** one «Agente esperando» key shows a pane in state question, whose pose takes 720 ms, and another shows a pane at work, whose pose takes 640 ms
- **WHEN** both are on screen
- **THEN** each changes its frame every quarter of its own pose's tempo, and a key is sent to the app only when its image changes

#### Scenario: No timer once the keys are gone

- **GIVEN** the only «Agente esperando» key on screen is removed from the Stream Deck
- **WHEN** time passes
- **THEN** the plugin draws nothing more for it and keeps no timer running

### Requirement: The agent key draws a pane's mascot in its space's palette

An «Agente esperando» key SHALL draw the mascot of the pane it shows, waiting or at work, in the palette the hub gives for that pane, as the panel draws it. It SHALL draw its default mascot asleep in palette 1, and a pane for which the hub gives no palette, as an older hub does, in palette 1.

#### Scenario: A waiting pane of a space with a palette

- **GIVEN** the status lists a pane of Claude Code in state question with palette 12
- **WHEN** an «Agente esperando» key shows it
- **THEN** the key shows Clawd in the question pose with palette 12, over the question's colour

#### Scenario: A pane at work

- **GIVEN** the status lists only a pane of Antigravity in state busy with palette 3
- **WHEN** an «Agente esperando» key shows it
- **THEN** the key shows Antigravity's mascot at work with palette 3

#### Scenario: The default mascot asleep

- **GIVEN** the status lists no pane
- **WHEN** an «Agente esperando» key whose default mascot is Clawd shows it
- **THEN** the key shows Clawd asleep with palette 1

#### Scenario: An older hub

- **GIVEN** a hub whose status panes carry no palette, one of them in state attention
- **WHEN** an «Agente esperando» key shows it
- **THEN** the key shows the pane's mascot in the attention pose with palette 1
