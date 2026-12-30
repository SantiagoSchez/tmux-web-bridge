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
- **THEN** the hub runs `agy --mode auto -i` followed by the prompt as one quoted word in a new window of the space of «api»

#### Scenario: A space with Copilot CLI

- **GIVEN** «Nuevo espacio» open on `dev-box`, whose «Comando al abrir» is `claude`
- **WHEN** the owner chooses GitHub Copilot CLI and opens folder «shop» without skipping permissions
- **THEN** the hub types `NODE_OPTIONS=--title=copilot copilot` into the new space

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
