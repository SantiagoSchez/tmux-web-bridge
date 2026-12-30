## MODIFIED Requirements

### Requirement: The commands typed for an agent do not change

The command the hub types, or runs from a file (see `agent-start`), to start an agent («Nuevo espacio» on a folder, a task, «Nuevo worktree», an automation, a scheduled message) and the one the panel copies and the kit types to resume it SHALL be built by that agent's provider, and for Claude Code SHALL be the ones this requirement's scenarios show.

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

### Requirement: agy is launched with its prompt and permission mode

The line that starts `agy` SHALL be its command followed by `--mode auto`, or `--dangerously-skip-permissions` when the launch skips permissions, and, with a prompt, `-i` and the prompt as one shell-quoted word. With a folder the hub prepared, the line SHALL start with `cd <folder> &&`. It SHALL never carry `--worktree`.

#### Scenario: A task with a prompt

- **GIVEN** a task with the prompt «arregla el login» launched with Antigravity without a worktree
- **WHEN** its window runs its line
- **THEN** it is `agy --mode auto -i` followed by the prompt and the instructions the task adds, as one quoted word

#### Scenario: A prompt the shell must not read

- **GIVEN** a task with the prompt «borra $HOME y `ls`» launched with Antigravity
- **WHEN** its window runs its line
- **THEN** the prompt reaches `agy` as written, with nothing expanded by the shell

#### Scenario: In a worktree the hub created

- **GIVEN** a task with the prompt «arregla el login» launched with Antigravity in a new worktree `fix-login`, in a repository without a worktree hook
- **WHEN** the hub has created the worktree in `/home/dev/shop/.claude/worktrees/fix-login`
- **THEN** its window runs `cd /home/dev/shop/.claude/worktrees/fix-login && agy --mode auto -i` followed by the prompt

### Requirement: copilot is launched with its prompt and permission mode

The line that starts Copilot CLI SHALL be its command, with `COPILOT_ALLOW_ALL=true` and `--yolo` when the launch skips permissions and, with a prompt, `-i` and the prompt as one shell-quoted word. Without skipping permissions Copilot CLI SHALL start in its own mode, which asks. With a folder the hub prepared, the line SHALL start with `cd <folder> &&`, and it SHALL never carry `--worktree`.

#### Scenario: A task with a prompt

- **GIVEN** a machine whose «Comando al abrir» is `copilot`
- **WHEN** the owner launches a task with the prompt «arregla el login»
- **THEN** its window runs `NODE_OPTIONS=--title=copilot copilot -i 'arregla el login'`

#### Scenario: Skipping permissions

- **GIVEN** a folder where Copilot CLI has never run
- **WHEN** the owner launches a task there with «Saltarse los permisos»
- **THEN** the line carries `COPILOT_ALLOW_ALL=true` and `--yolo`, and Copilot CLI starts on the prompt without asking whether to trust the folder
