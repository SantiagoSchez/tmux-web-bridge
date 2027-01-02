## MODIFIED Requirements

### Requirement: Each launch dialog offers the agent to start

The launch dialogs SHALL offer the agent to start, Claude Code, Antigravity or Copilot CLI, beside the permissions choice: «Nuevo espacio», «Nuevo agente», the repo step, «Nuevo worktree», «Otra carpeta», «Nueva carpeta», the task form, the automation form and the extension's dialog. The launch SHALL start the agent chosen.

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
- **WHEN** the owner opens the selector of the task or automation form
- **THEN** it is the same drop-down, with the three agents and their mascots

### Requirement: A session dialog on a machine without an agent command shows no selector

«Nuevo espacio», «Nuevo agente», the repo step, «Otra carpeta», «Nueva carpeta» and «Temporal» on a machine whose «Comando al abrir» starts no agent (another program, or empty for only the shell) SHALL show no agent selector and SHALL type that command as it is. While «Nuevo espacio» offers several machines, it SHALL show the selector if any of them starts an agent. «Nuevo worktree» and the task and automation forms SHALL always offer the selector.

#### Scenario: A machine that opens nvim

- **GIVEN** `dev-box`, whose «Comando al abrir» is `nvim`
- **WHEN** the owner opens «Nuevo espacio» and opens folder «shop»
- **THEN** the dialog shows no agent selector and the hub types `nvim`

#### Scenario: Several machines, one of them without an agent

- **GIVEN** «Nuevo espacio» open with `dev-box`, whose «Comando al abrir» is `nvim`, and `mac`, whose command is `claude`
- **WHEN** the owner opens folder «shop» of `dev-box`, which is not a git repository
- **THEN** the dialog shows the agent selector, and the hub types `nvim`

### Requirement: An unknown agent is refused

A launch, a task or an automation that names an agent the hub does not know SHALL be refused with a message that says so, and nothing SHALL be launched or saved.

#### Scenario: A typo in the agent

- **GIVEN** a request to add a task with agent `gemini`
- **WHEN** the hub receives it
- **THEN** it answers 400 with a message that the agent is not known, and the board is unchanged

### Requirement: Stored launches keep their agent

A task of the «Agentes» board and an automation SHALL keep the agent they were saved with and launch it every time. One saved without an agent, before this change, SHALL launch Claude Code. The list of automations SHALL show each entry's agent.

#### Scenario: An automation with Antigravity

- **GIVEN** an automation saved with Antigravity
- **WHEN** its time arrives, or the owner runs it by hand
- **THEN** it launches `agy`

#### Scenario: An automation saved before this change

- **GIVEN** an automation saved before this change, on a machine whose «Comando al abrir» is now `agy`
- **WHEN** it runs
- **THEN** it launches Claude Code, as it did before

#### Scenario: Editing keeps the agent

- **GIVEN** an automation saved with Antigravity
- **WHEN** the owner opens it to edit
- **THEN** the form shows Antigravity chosen

### Requirement: The launch texts do not assume Claude

The texts of the launch dialogs and settings that speak of the launched agent SHALL say «el agente» or name the agent chosen, not «Claude»: the title of the repo step, the permissions tooltip, «Temporal» and the empty window or space, «Recargar agente», and the help of Ajustes › Carpetas, Trello, GitHub and Extensión and of the tab «Automatizaciones». Texts about what only Claude Code has (its accounts, its limits, its settings) SHALL keep naming it.

#### Scenario: The repo step

- **GIVEN** «Nuevo espacio» on a machine with folder «shop», a git repository
- **WHEN** the owner chooses «shop»
- **THEN** the step asks where the agent starts, not where Claude starts

#### Scenario: The reload entry

- **GIVEN** a window open in the panel
- **WHEN** the owner opens its menu
- **THEN** the reload entry speaks of the shell's configuration and the agent, not of Claude
