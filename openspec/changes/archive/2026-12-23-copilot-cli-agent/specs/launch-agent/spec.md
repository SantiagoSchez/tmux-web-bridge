# Spec Delta

## ADDED Requirements

### Requirement: The agent selector fits the width of its dialog

The agent selector SHALL show every agent whole, with its mascot and its full name, inside the width of its dialog on a screen 360 px wide or more, without scrolling sideways. The permissions choice and the dialog's buttons beside it SHALL be whole too.

#### Scenario: «Nueva ventana» on a phone

- **GIVEN** the panel on a phone 360 px wide, with «Mascotas de los agentes» on
- **WHEN** the owner opens «Nueva ventana»
- **THEN** «Claude Code», «Antigravity», «GitHub Copilot CLI» and «Saltarse los permisos» are whole on the screen
- **AND** nothing in the dialog scrolls sideways

#### Scenario: «Nueva ventana» on a computer

- **GIVEN** the panel on a screen 1280 px wide
- **WHEN** the owner opens «Nueva ventana»
- **THEN** the three agents are whole in one row, inside the dialog's margins

#### Scenario: The task form on a phone

- **GIVEN** the panel on a phone 360 px wide
- **WHEN** the owner opens the task form
- **THEN** the three agents of the selector are whole on the screen, each a button at least 44 px high

## MODIFIED Requirements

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
- **THEN** the hub types `agy --mode auto -i` followed by the prompt as one quoted word in a new window of the space of «api»

#### Scenario: A space with Copilot CLI

- **GIVEN** «Nuevo espacio» open on `dev-box`, whose «Comando al abrir» is `claude`
- **WHEN** the owner chooses GitHub Copilot CLI and opens folder «shop» without skipping permissions
- **THEN** the hub types `NODE_OPTIONS=--title=copilot copilot` into the new space

### Requirement: Each agent of the selector shows its mascot

Each option of the agent selector SHALL show its agent's mascot, the same figure the panel draws for that agent, beside its name, standing awake: eyes open, with a calm motion of its own, never asleep nor in a state's pose. With «Mascotas de los agentes» off on the device, the options SHALL show only the names. The extension's dialog SHALL show only the names.

#### Scenario: Mascots on

- **GIVEN** «Mascotas de los agentes» on
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** the selector shows Clawd beside «Claude Code», Antigravity's mascot beside «Antigravity» and Copilot CLI's beside «GitHub Copilot CLI»

#### Scenario: Awake, not asleep

- **GIVEN** «Mascotas de los agentes» on
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** each mascot of the selector stands with its eyes open and moves calmly, with no «z» rising and no bubble

#### Scenario: Mascots off

- **GIVEN** «Mascotas de los agentes» off on this device
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** the selector shows «Claude Code», «Antigravity» and «GitHub Copilot CLI» without mascots

### Requirement: A machine's default agent comes from its «Comando al abrir»

A machine's default agent SHALL be the agent its «Comando al abrir» starts (`claude`, `agy` or `copilot`, by name or by path, with or without options), and Claude Code when the command starts none. A launch without an agent SHALL start the machine's default agent. A launch whose agent is the one the machine's command starts SHALL type that command with its options; a launch of another agent SHALL type that agent's default command.

#### Scenario: A machine whose command is agy

- **GIVEN** `dev-box`, whose «Comando al abrir» is `agy`
- **WHEN** a task is launched there without choosing an agent, such as from an extension not yet updated
- **THEN** it starts `agy` with its permission mode and prompt, not `claude`

#### Scenario: The machine's own command keeps its options

- **GIVEN** `dev-box`, whose «Comando al abrir» is `claude --model opus`
- **WHEN** anything is launched there with Claude Code
- **THEN** the hub types exactly what it typed before this change

#### Scenario: Another agent than the machine's

- **GIVEN** `dev-box`, whose «Comando al abrir» is `claude --model opus`
- **WHEN** a task is launched there with Antigravity
- **THEN** the hub types `agy --mode auto -i` and the prompt, without `--model opus`

#### Scenario: A command that starts no agent

- **GIVEN** `dev-box`, whose «Comando al abrir» is `nvim`
- **WHEN** a task is launched there without choosing an agent
- **THEN** it starts Claude Code

#### Scenario: A machine whose command is copilot

- **GIVEN** `dev-box`, whose «Comando al abrir» is `copilot`
- **WHEN** a task is launched there without choosing an agent
- **THEN** it starts Copilot CLI with its prompt, not `claude`
