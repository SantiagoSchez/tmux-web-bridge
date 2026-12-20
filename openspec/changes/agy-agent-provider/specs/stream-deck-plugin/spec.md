## RENAMED Requirements

- FROM: `### Requirement: The Claude key shows the panes that wait for the owner`
- TO: `### Requirement: The agent key shows the panes that wait for the owner`
- FROM: `### Requirement: The Claude key may follow one machine or one space`
- TO: `### Requirement: The agent key may follow one machine or one space`

## ADDED Requirements

### Requirement: The agent key's default mascot is chosen in its settings

An «Agente esperando» key's settings SHALL offer «Mascota por defecto»: Clawd, Claude Code's mascot, by default, or Antigravity's. The key SHALL show that mascot asleep while none of the panes it follows waits or works.

#### Scenario: Antigravity by default

- **GIVEN** an «Agente esperando» key whose default mascot is Antigravity's
- **WHEN** the status lists no pane
- **THEN** the key shows Antigravity's mascot asleep, with its «z», and no count

#### Scenario: A key saved before the setting

- **GIVEN** an «Agente esperando» key whose settings were saved before «Mascota por defecto» existed
- **WHEN** the status lists no pane
- **THEN** the key shows Clawd asleep

## MODIFIED Requirements

### Requirement: The plugin's actions are in the twb category

The plugin SHALL offer five key actions under the category «twb» of the Stream Deck app: «Agente esperando», «Tareas», «Límites de Claude», «Máquina» and «Atajo». Each one SHALL be placeable on any number of keys, each key with its own settings. A key placed while the first action was called «Claude esperando» SHALL go on working, with its settings, as an «Agente esperando» key.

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

### Requirement: The agent key shows the panes that wait for the owner

An «Agente esperando» key SHALL show an agent's mascot as the panel draws it, animated while on screen at its pose's tempo, with no request beyond the plugin's one a second. While panes wait (question, attention or done), it SHALL show the most urgent pane's agent in that pane's state pose, over that state's colour, with their count in a badge at its top left and that pane's window name. Otherwise it SHALL show the first busy pane's agent at work, or its default mascot asleep, with no count and no window name.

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

### Requirement: The keys keep working with an older hub

The keys SHALL show the answer of a hub older than the plugin, which lacks fields the plugin reads: a use or a value it does not give SHALL show «—», the limits key included, a pane that does not name its agent SHALL count as Claude Code's, and a key SHALL NOT stop the other keys of the plugin from updating.

#### Scenario: An older hub

- **GIVEN** a hub whose status answer gives neither accounts nor any machine's load
- **WHEN** a «Límites de Claude» key set to an account and a «Máquina» key show it, answer after answer
- **THEN** the limits key shows «—» for both uses, the machine key shows «—» for its values, and both keep showing each new answer

#### Scenario: A hub that does not name the agent

- **GIVEN** a hub whose status panes carry no agent, one of them in state question
- **WHEN** an «Agente esperando» key shows it
- **THEN** the key shows Clawd in the question pose

### Requirement: The keys can open the panel through the web+twb protocol

The plugin's global settings SHALL offer «Abrir en», «Navegador» by default or «App instalada». With «Navegador», a press SHALL open the hub's address and the link with the default browser. With «App instalada», it SHALL have the operating system open the link as `web+twb://panel/` followed by the link, so that it reaches the installed panel app whatever browser is the default. When the operating system cannot open it, the key SHALL show the Stream Deck's alert mark.

#### Scenario: The default

- **GIVEN** the plugin's settings saved before «Abrir en» existed
- **WHEN** the owner presses a «Tareas» key
- **THEN** the default browser opens `https://<hub>/#/tasks`

#### Scenario: Opening in the installed app

- **GIVEN** «Abrir en» set to «App instalada»
- **WHEN** the owner presses an «Agente esperando» key whose most urgent pane links to `#/h/dev-box/w/3/p/12`
- **THEN** the operating system is asked to open `web+twb://panel/#/h/dev-box/w/3/p/12`, not the default browser

#### Scenario: No app takes the link

- **GIVEN** «Abrir en» set to «App instalada», on a Mac where no app is registered for `web+twb`
- **WHEN** the owner presses a «Tareas» key
- **THEN** the key shows the alert mark
