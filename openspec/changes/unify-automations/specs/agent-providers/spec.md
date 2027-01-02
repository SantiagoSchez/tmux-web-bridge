## MODIFIED Requirements

### Requirement: The commands typed for an agent do not change

The command the hub types, or runs from a file (see `agent-start`), to start an agent («Nuevo espacio» on a folder, a task, «Nuevo worktree», an automation) and the one the panel copies and the kit types to resume it SHALL be built by that agent's provider, and for Claude Code SHALL be the ones this requirement's scenarios show.

#### Scenario: A space opened from a folder

- **GIVEN** machine `dev-box`, whose command for its folders is `claude`
- **WHEN** the owner opens «shop» from «Nuevo espacio» without skipping permissions
- **THEN** the hub types `claude --permission-mode auto` into the new space

#### Scenario: A task in a new worktree

- **GIVEN** machine `dev-box`, whose command for its folders is `claude`
- **WHEN** a task with the prompt «arregla el login» is launched skipping permissions in a new worktree `fix-login`
- **THEN** the window runs `claude --dangerously-skip-permissions --worktree fix-login` followed by the prompt as one quoted word, holding the instructions it adds today and «arregla el login», as before

#### Scenario: A command that is not an agent

- **GIVEN** machine `dev-box`, whose command for its folders is `nvim`
- **WHEN** the owner opens «shop» from «Nuevo espacio»
- **THEN** the hub types `nvim` as it is, and a task launched on `dev-box` runs `claude` with its flags instead

#### Scenario: Resuming a session

- **GIVEN** pane `%3` of `dev-box` runs Claude Code in `/home/dev/shop` with session `abc-123`
- **WHEN** the owner closes the window from the panel
- **THEN** the panel copies `cd /home/dev/shop && claude --resume abc-123`

#### Scenario: Resuming without a session id

- **GIVEN** pane `%3` of `dev-box` runs Claude Code in `/home/dev/shop` and the hub has no session id for it
- **WHEN** the owner closes the window from the panel
- **THEN** the panel copies `cd /home/dev/shop && claude --continue`
