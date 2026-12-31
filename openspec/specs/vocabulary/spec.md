# vocabulary Specification

## Purpose
The words twb uses, in its panel, its notices, its kit and what it tells agents, for tmux sessions and tmux windows, so that the owner and every agent call the same thing by the same name.

## Requirements

### Requirement: The panel calls a tmux window by what runs in it

Every text of twb for the owner SHALL call a tmux session «espacio», a tmux window with an agent in any of its panes «agente», and one with none «terminal». A text about windows in general, which names none, MAY say «agente» alone. The names of actions, confirmations and accessible names SHALL follow what runs in the window when they are shown. Texts about a browser window, a dialog, a usage limit's window or a sign-in session SHALL keep their own words.

#### Scenario: The menu of a window with an agent

- **GIVEN** the window «tests» runs Claude Code
- **WHEN** the owner opens its menu
- **THEN** it offers «Renombrar agente», «Recargar agente» and «Cerrar agente», and closing it asks «¿Cerrar el agente «tests»?»

#### Scenario: The menu of a window with a shell

- **GIVEN** the window «logs» runs only a shell
- **WHEN** the owner opens its menu
- **THEN** it offers «Renombrar terminal», «Recargar terminal» and «Cerrar terminal», and closing it asks «¿Cerrar el terminal «logs»?»

#### Scenario: The agent exits

- **GIVEN** the window «tests» ran an agent that exited and left its shell
- **WHEN** the owner opens its menu
- **THEN** it offers «Cerrar terminal»

#### Scenario: A split window

- **GIVEN** a window with an agent in one pane and a shell in another
- **WHEN** the owner opens its menu
- **THEN** it offers «Cerrar agente», and closing only a pane is still «Cerrar panel»

#### Scenario: Windows in general

- **GIVEN** no window is open in the panel
- **WHEN** the owner looks at the empty screen
- **THEN** it says «Elige un agente a la izquierda», though the list holds agents and terminals

### Requirement: Counts tell agents from terminals

Where the panel says in words how many windows a space or a machine has, it SHALL count the windows with an agent as «agentes» and the others as «terminales», and SHALL leave out the kind of which there is none. A number with no word beside it, as a folded space's, SHALL count all its windows.

#### Scenario: Closing a space with both

- **GIVEN** the space «shop» has two windows with an agent and one with a shell
- **WHEN** the owner chooses «Cerrar espacio»
- **THEN** the confirmation says that its «2 agentes y 1 terminal» will close

#### Scenario: Closing a space with one agent

- **GIVEN** the space «api» has one window, with an agent
- **WHEN** the owner chooses «Cerrar espacio»
- **THEN** the confirmation says «1 agente» and names no terminal

#### Scenario: A folded space

- **GIVEN** the space «shop» has two windows with an agent and one with a shell
- **WHEN** the owner folds it in the list
- **THEN** its header shows «3», with no word beside it

### Requirement: Agents read the same words in English

Everything twb tells an agent SHALL call a tmux session a `space`, the window of an agent an `agent`, by its window's name, and a window with no agent a `terminal`: the lines marked `[twb]`, the errors of a message or a launch, and the help, the output and the skills of the kit. Texts about tmux itself, as a tmux command or the instruction to rename a tmux window, SHALL keep tmux's words.

#### Scenario: The help of the command

- **WHEN** an agent runs `twb-agent.sh help`
- **THEN** the forms of `send` and `launch` name their arguments as space and agent, and no line calls a space a session

#### Scenario: The notice of a finished turn

- **GIVEN** «plan» launched «tests», in the space «api» of `mac`
- **WHEN** the turn of «tests» finishes and the hub writes the notice to «plan»
- **THEN** the notice names the agent "tests" and the space "api"

#### Scenario: A message to a terminal

- **GIVEN** the window «logs» of the space «api» runs only a shell
- **WHEN** an agent sends it a message by its name
- **THEN** the error says that «logs» is a terminal and runs no agent

### Requirement: The words change and the exchanged fields do not

The names of the fields the kit, the hub, the panel, the extension and the Stream Deck plugin exchange, and the values they store, SHALL stay as they were, so that a kit, an extension or a plugin of another version keeps working with the hub.

#### Scenario: A kit older than the hub

- **GIVEN** a machine whose kit sends `{ machine, session, window }` as a receiver
- **WHEN** one of its agents sends a message by name
- **THEN** the hub takes it and delivers it to that agent

#### Scenario: A kit newer than the hub

- **GIVEN** a hub older than the kit of `mac`
- **WHEN** an agent of `mac` runs `twb-agent.sh list` or `send mac 'api' 'tests'`
- **THEN** the command reads the hub's answer and prints it in the new words
