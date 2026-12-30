# Spec Delta

## MODIFIED Requirements

### Requirement: Each launch dialog offers the agent to start

The launch dialogs SHALL offer the agent to start, Claude Code, Antigravity or Copilot CLI, beside the permissions choice: «Nuevo espacio», «Nuevo agente», the repo step, «Nuevo worktree», «Otra carpeta», «Nueva carpeta», the task form, the automation form, the scheduled message form and the extension's dialog. The launch SHALL start the agent chosen.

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

### Requirement: A session dialog on a machine without an agent command shows no selector

«Nuevo espacio», «Nuevo agente», the repo step, «Otra carpeta», «Nueva carpeta» and «Temporal» on a machine whose «Comando al abrir» starts no agent (another program, or empty for only the shell) SHALL show no agent selector and SHALL type that command as it is. While «Nuevo espacio» offers several machines, it SHALL show the selector if any of them starts an agent. «Nuevo worktree» and the task, automation and scheduled message forms SHALL always offer the selector.

#### Scenario: A machine that opens nvim

- **GIVEN** `dev-box`, whose «Comando al abrir» is `nvim`
- **WHEN** the owner opens «Nuevo espacio» and opens folder «shop»
- **THEN** the dialog shows no agent selector and the hub types `nvim`

#### Scenario: Several machines, one of them without an agent

- **GIVEN** «Nuevo espacio» open with `dev-box`, whose «Comando al abrir» is `nvim`, and `mac`, whose command is `claude`
- **WHEN** the owner opens folder «shop» of `dev-box`, which is not a git repository
- **THEN** the dialog shows the agent selector, and the hub types `nvim`

### Requirement: The launch texts do not assume Claude

The texts of the launch dialogs and settings that speak of the launched agent SHALL say «el agente» or name the agent chosen, not «Claude»: the title of the repo step, the permissions tooltip, «Temporal» and the empty window or space, «Recargar agente», and the help of Ajustes › Carpetas, Automatizaciones, Trello, GitHub and Extensión. Texts about what only Claude Code has (its accounts, its limits, its settings) SHALL keep naming it.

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

#### Scenario: «Nuevo agente» on a phone

- **GIVEN** the panel on a phone 360 px wide, with «Mascotas de los agentes» on
- **WHEN** the owner opens «Nuevo agente» and chooses «GitHub Copilot CLI» in the selector
- **THEN** «Claude Code», «Antigravity» and «GitHub Copilot CLI» are whole in the list, and then «GitHub Copilot CLI» and «Saltarse los permisos» in the dialog
- **AND** nothing in the dialog scrolls sideways

#### Scenario: «Nuevo agente» on a computer

- **GIVEN** the panel on a screen 1280 px wide
- **WHEN** the owner opens «Nuevo agente»
- **THEN** the selector, and «Saltarse los permisos» under it, are whole inside the dialog's margins

#### Scenario: The task form on a phone

- **GIVEN** the panel on a phone 360 px wide
- **WHEN** the owner opens the task form and its agent selector
- **THEN** the closed selector and each of the three agents of its list are whole on the screen and at least 44 px high
