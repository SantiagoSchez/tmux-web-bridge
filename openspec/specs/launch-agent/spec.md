# launch-agent Specification

## Purpose
Which coding agent each launch starts: the agent selector of the panel's and the extension's launch dialogs, the agent it proposes, the machine's default agent taken from its «Comando al abrir», and the agent kept by stored tasks, automations and scheduled messages.

## Requirements

### Requirement: Each launch dialog offers the agent to start

The launch dialogs SHALL offer the agent to start, Claude Code, Antigravity or Copilot CLI, beside the permissions choice: «Nuevo espacio», «Nueva ventana», the repo step, «Nuevo worktree», «Otra carpeta», «Nueva carpeta», the task form, the automation form, the scheduled message form and the extension's dialog. The launch SHALL start the agent chosen.

#### Scenario: A space with Antigravity

- **GIVEN** «Nuevo espacio» open on `dev-box`, whose «Comando al abrir» is `claude`
- **WHEN** the owner chooses Antigravity and opens folder «shop» without skipping permissions
- **THEN** the hub types `agy --mode auto` into the new space

#### Scenario: A space with Antigravity skipping permissions

- **GIVEN** «Nuevo espacio» open on `dev-box`
- **WHEN** the owner chooses Antigravity, ticks «Saltarse los permisos» and opens folder «shop»
- **THEN** the hub types `agy --dangerously-skip-permissions` into the new space

#### Scenario: A task with Antigravity

- **GIVEN** the task form for folder «api» of `dev-box`
- **WHEN** the owner chooses Antigravity and launches the prompt «arregla el login» without a worktree
- **THEN** the hub runs `agy --mode auto -i` followed by the prompt as one quoted word in a new window of the space of «api»

#### Scenario: A space with Copilot CLI

- **GIVEN** «Nuevo espacio» open on `dev-box`, whose «Comando al abrir» is `claude`
- **WHEN** the owner chooses GitHub Copilot CLI and opens folder «shop» without skipping permissions
- **THEN** the hub types `NODE_OPTIONS=--title=copilot copilot` into the new space

### Requirement: Each agent of the selector shows its mascot

The agent selector of the panel and of the extension's dialog SHALL be a drop-down with one option per agent. Closed, it SHALL show the chosen agent, and each option its own: the mascot the panel draws for that agent beside the name, standing awake: eyes open, with a calm motion of its own, never asleep nor in a state's pose. With «Mascotas de los agentes» off on the device, the panel's options SHALL show only the names. The extension's dialog SHALL always show the mascots.

#### Scenario: Mascots on

- **GIVEN** «Mascotas de los agentes» on
- **WHEN** the owner opens «Nuevo espacio», with Claude Code proposed, and then the selector
- **THEN** the closed selector shows Clawd beside «Claude Code»
- **AND** its list shows Clawd beside «Claude Code», Antigravity's mascot beside «Antigravity» and Copilot CLI's beside «GitHub Copilot CLI»

#### Scenario: Awake, not asleep

- **GIVEN** «Mascotas de los agentes» on
- **WHEN** the owner opens the selector of «Nuevo espacio»
- **THEN** each mascot, in the closed selector and in its list, stands with its eyes open and moves calmly, with no «z» rising and no bubble

#### Scenario: Mascots off

- **GIVEN** «Mascotas de los agentes» off on this device
- **WHEN** the owner opens the selector of «Nuevo espacio»
- **THEN** it offers «Claude Code», «Antigravity» and «GitHub Copilot CLI» without mascots

#### Scenario: Choosing another agent

- **GIVEN** the selector of «Nuevo espacio» open, with Claude Code chosen
- **WHEN** the owner chooses «Antigravity»
- **THEN** the list closes and the selector shows Antigravity's mascot beside «Antigravity»

#### Scenario: The extension's dialog

- **GIVEN** a hub that launches Claude Code, Antigravity and GitHub Copilot CLI
- **WHEN** the owner opens the agent selector of the extension's dialog on a card
- **THEN** its list shows each agent's mascot beside its name, whatever «Mascotas de los agentes» says in the panel

#### Scenario: The forms

- **GIVEN** «Mascotas de los agentes» on
- **WHEN** the owner opens the selector of the task, automation or scheduled message form
- **THEN** it is the same drop-down, with the three agents and their mascots

### Requirement: The selector proposes the folder's last agent, else the machine's

The selector SHALL propose the agent last launched from this device in the dialog's folder; with no folder yet, the one last launched on that machine; else the machine's default agent. With several machines and no folder, the panel SHALL follow «One agent selector serves several machines» of `new-space-dialog`, and the extension the first connected machine's default. Choosing a folder SHALL move the selector until the owner picks one. Each device, and the extension, SHALL keep its own memory.

#### Scenario: The folder's last agent

- **GIVEN** the owner launched Antigravity in `~/src/api` of `dev-box` from this phone
- **WHEN** the owner opens the repo step of «Nuevo espacio» on `~/src/api` from this phone
- **THEN** the selector proposes Antigravity

#### Scenario: Another device

- **GIVEN** the owner launched Antigravity in `~/src/api` of `dev-box` from this phone, and never launched there from the computer
- **WHEN** the owner opens the repo step on `~/src/api` from the computer
- **THEN** the selector proposes the machine's default agent

#### Scenario: A folder chosen in the task form

- **GIVEN** the task form with Claude Code proposed, and the owner launched Antigravity in folder «api» from this device before
- **WHEN** the owner picks folder «api» in the form, without having touched the selector
- **THEN** the selector moves to Antigravity

#### Scenario: Several machines and no folder chosen

- **GIVEN** «Nuevo espacio» open with `dev-box`, where Claude Code was launched last, and `mac`, where Antigravity was, and a window of `mac` open
- **WHEN** the owner looks at the selector, and then opens the repo step on a folder of `dev-box` where Claude Code was launched last
- **THEN** the selector shows Antigravity first, and Claude Code in the repo step

#### Scenario: A form with no folder chosen

- **GIVEN** `dev-box`, where Claude Code was launched last, and `mac`, where Antigravity was, and a window of `mac` open
- **WHEN** the owner opens the form of a new automation, and then chooses a folder of `dev-box` where Claude Code was launched last
- **THEN** the selector shows Antigravity first, and Claude Code once the folder is chosen

#### Scenario: The extension with no folder chosen

- **GIVEN** the extension's dialog with nothing remembered, and `mac`, the first connected machine, whose «Comando al abrir» is `agy`
- **WHEN** the owner looks at the agent before choosing a folder
- **THEN** it shows Antigravity

### Requirement: A machine's default agent comes from its «Comando al abrir»

A machine's default agent SHALL be the agent its «Comando al abrir» starts (`claude`, `agy` or `copilot`, by name or by path, with or without options), and Claude Code when the command starts none. A launch without an agent SHALL start the machine's default agent. A launch whose agent is the one the machine's command starts SHALL run that command with its options; a launch of another agent SHALL run that agent's default command.

#### Scenario: A machine whose command is agy

- **GIVEN** `dev-box`, whose «Comando al abrir» is `agy`
- **WHEN** a task is launched there without choosing an agent, such as from an extension not yet updated
- **THEN** it starts `agy` with its permission mode and prompt, not `claude`

#### Scenario: The machine's own command keeps its options

- **GIVEN** `dev-box`, whose «Comando al abrir» is `claude --model opus`
- **WHEN** anything is launched there with Claude Code
- **THEN** the window runs `claude --model opus` with the permission mode and the prompt after it

#### Scenario: Another agent than the machine's

- **GIVEN** `dev-box`, whose «Comando al abrir» is `claude --model opus`
- **WHEN** a task is launched there with Antigravity
- **THEN** the window runs `agy --mode auto -i` and the prompt, without `--model opus`

#### Scenario: A command that starts no agent

- **GIVEN** `dev-box`, whose «Comando al abrir» is `nvim`
- **WHEN** a task is launched there without choosing an agent
- **THEN** it starts Claude Code

#### Scenario: A machine whose command is copilot

- **GIVEN** `dev-box`, whose «Comando al abrir» is `copilot`
- **WHEN** a task is launched there without choosing an agent
- **THEN** it starts Copilot CLI with its prompt, not `claude`

### Requirement: A session dialog on a machine without an agent command shows no selector

«Nuevo espacio», «Nueva ventana», the repo step, «Otra carpeta», «Nueva carpeta» and «Temporal» on a machine whose «Comando al abrir» starts no agent (another program, or empty for only the shell) SHALL show no agent selector and SHALL type that command as it is. While «Nuevo espacio» offers several machines, it SHALL show the selector if any of them starts an agent. «Nuevo worktree» and the task, automation and scheduled message forms SHALL always offer the selector.

#### Scenario: A machine that opens nvim

- **GIVEN** `dev-box`, whose «Comando al abrir» is `nvim`
- **WHEN** the owner opens «Nuevo espacio» and opens folder «shop»
- **THEN** the dialog shows no agent selector and the hub types `nvim`

#### Scenario: Several machines, one of them without an agent

- **GIVEN** «Nuevo espacio» open with `dev-box`, whose «Comando al abrir» is `nvim`, and `mac`, whose command is `claude`
- **WHEN** the owner opens folder «shop» of `dev-box`, which is not a git repository
- **THEN** the dialog shows the agent selector, and the hub types `nvim`

### Requirement: An unknown agent is refused

A launch, a task, an automation or a scheduled message that names an agent the hub does not know SHALL be refused with a message that says so, and nothing SHALL be launched or saved.

#### Scenario: A typo in the agent

- **GIVEN** a request to add a task with agent `gemini`
- **WHEN** the hub receives it
- **THEN** it answers 400 with a message that the agent is not known, and the board is unchanged

### Requirement: Stored launches keep their agent

A task of the «Agentes» board, an automation and a scheduled message SHALL keep the agent they were saved with and launch it every time. One saved without an agent, before this change, SHALL launch Claude Code. The automation and scheduled message lists SHALL show each entry's agent.

#### Scenario: An automation with Antigravity

- **GIVEN** an automation saved with Antigravity
- **WHEN** its time arrives, or the owner runs it by hand
- **THEN** it launches `agy`

#### Scenario: An automation saved before this change

- **GIVEN** an automation saved before this change, on a machine whose «Comando al abrir» is now `agy`
- **WHEN** it runs
- **THEN** it launches Claude Code, as it did before

#### Scenario: Editing keeps the agent

- **GIVEN** a scheduled message saved with Antigravity
- **WHEN** the owner opens it to edit
- **THEN** the form shows Antigravity chosen

### Requirement: The launch texts do not assume Claude

The texts of the launch dialogs and settings that speak of the launched agent SHALL say «el agente» or name the agent chosen, not «Claude»: the title of the repo step, the permissions tooltip, «Temporal» and the empty window or space, «Recargar ventana», and the help of Ajustes › Carpetas, Automatizaciones, Trello, GitHub and Extensión. Texts about what only Claude Code has (its accounts, its limits, its settings) SHALL keep naming it.

#### Scenario: The repo step

- **GIVEN** «Nuevo espacio» on a machine with folder «shop», a git repository
- **WHEN** the owner chooses «shop»
- **THEN** the step asks where the agent starts, not where Claude starts

#### Scenario: The reload entry

- **GIVEN** a window open in the panel
- **WHEN** the owner opens its menu
- **THEN** the reload entry speaks of the shell's configuration and the agent, not of Claude

### Requirement: The agent selector fits the width of its dialog

The agent selector SHALL show the chosen agent whole when closed, and every agent whole in its list, with its mascot and its full name, inside the width of the screen on one 360 px wide or more, without scrolling sideways. The permissions choice and the dialog's buttons beside it SHALL be whole too.

#### Scenario: «Nueva ventana» on a phone

- **GIVEN** the panel on a phone 360 px wide, with «Mascotas de los agentes» on
- **WHEN** the owner opens «Nueva ventana» and chooses «GitHub Copilot CLI» in the selector
- **THEN** «Claude Code», «Antigravity» and «GitHub Copilot CLI» are whole in the list, and then «GitHub Copilot CLI» and «Saltarse los permisos» in the dialog
- **AND** nothing in the dialog scrolls sideways

#### Scenario: «Nueva ventana» on a computer

- **GIVEN** the panel on a screen 1280 px wide
- **WHEN** the owner opens «Nueva ventana»
- **THEN** the selector, and «Saltarse los permisos» under it, are whole inside the dialog's margins

#### Scenario: The task form on a phone

- **GIVEN** the panel on a phone 360 px wide
- **WHEN** the owner opens the task form and its agent selector
- **THEN** the closed selector and each of the three agents of its list are whole on the screen and at least 44 px high
