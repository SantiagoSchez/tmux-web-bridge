# Spec Delta

## MODIFIED Requirements

### Requirement: The kit allows Claude to rename its window without asking

Inside tmux, the kit's `PreToolUse` hook SHALL allow, with no prompt, a Bash call whose whole command is `tmux rename-window -t "$TMUX_PANE" '<title>'`: the title one argument in single quotes, of 1 to 100 characters, holding no single quote, `;`, backslash, `#` or control character. Every other command, a rename followed by others included, SHALL be left to Claude Code's permission rules, unless another kit rule decides it. The kit SHALL write no permission rule into Claude Code's settings.

#### Scenario: The rename the instruction asks for

- **GIVEN** a Claude Code session in a tmux pane of a machine with the kit
- **WHEN** Claude runs `tmux rename-window -t "$TMUX_PANE" 'Login en el móvil'`
- **THEN** the hook allows it, and Claude Code asks for no permission

#### Scenario: A rename chained with another tmux command

- **GIVEN** a Claude Code session in a tmux pane of a machine with the kit
- **WHEN** Claude runs `tmux rename-window -t "$TMUX_PANE" 'Login' \; run-shell 'touch /tmp/x'`
- **THEN** the hook does not allow it, and Claude Code's permission rules decide as usual

#### Scenario: A title that could end a tmux command

- **GIVEN** a Claude Code session in a tmux pane of a machine with the kit
- **WHEN** Claude runs `tmux rename-window -t "$TMUX_PANE" 'Login;'`
- **THEN** the hook does not allow it

#### Scenario: Any other command

- **GIVEN** a Claude Code session in a tmux pane of a machine with the kit
- **WHEN** Claude runs `git status`, or renames another window with `tmux rename-window -t 2 'x'`
- **THEN** the hook does not allow it

#### Scenario: No rule in Claude Code's settings

- **GIVEN** a machine whose Claude Code settings have no rule for `tmux rename-window`
- **WHEN** the kit is installed, updated or uninstalled
- **THEN** the settings still have no such rule, and every other rule is as it was

### Requirement: The kit allows agy to rename its window without asking

Inside tmux, the kit's `PreToolUse` hook of `agy` SHALL approve, with no permission prompt, exactly the rename command it allows Claude Code, and leave every other command to `agy`'s own permissions, unless the kit allows or refuses it for another reason. The kit SHALL write no permission rule into `agy`'s settings.

#### Scenario: The rename the instruction asks for

- **GIVEN** an `agy` conversation in a tmux pane of a machine with the kit
- **WHEN** `agy` runs `tmux rename-window -t "$TMUX_PANE" 'Login en el móvil'`
- **THEN** the hook approves it, and `agy` asks for no confirmation

#### Scenario: A rename chained with another tmux command

- **GIVEN** an `agy` conversation in a tmux pane of a machine with the kit
- **WHEN** `agy` runs `tmux rename-window -t "$TMUX_PANE" 'Login' \; run-shell 'touch /tmp/x'`
- **THEN** the hook does not approve it, and `agy` asks the owner

#### Scenario: Any other tool, whichever jq the machine has

- **GIVEN** an `agy` conversation in a tmux pane of a machine with the kit and `jq` 1.6
- **WHEN** `agy` runs `rm -rf build`, or uses a tool that is no command
- **THEN** the hook does not approve it, and `agy` asks the owner

### Requirement: The kit allows Copilot CLI to rename its window without asking

Inside tmux, the kit's hook SHALL approve, with no permission prompt, exactly the rename command it allows Claude Code, and leave every other command to Copilot CLI's own permissions, unless the kit allows or refuses it for another reason. The kit SHALL write no permission rule into Copilot CLI's settings.

#### Scenario: The rename command

- **GIVEN** a Copilot CLI session in a tmux pane of a machine with the kit
- **WHEN** it runs `tmux rename-window -t "$TMUX_PANE" 'Login en el móvil'`
- **THEN** the hook approves it, and Copilot CLI asks for no confirmation

#### Scenario: A rename with something else behind

- **GIVEN** a Copilot CLI session in a tmux pane of a machine with the kit
- **WHEN** it runs `tmux rename-window -t "$TMUX_PANE" 'Login' \; run-shell 'touch /tmp/x'`
- **THEN** the hook does not approve it, and Copilot CLI asks the owner

#### Scenario: A rename and an agent opened around twb

- **GIVEN** Copilot CLI runs on a machine where the kit has its token for agents
- **WHEN** it asks to run `tmux rename-window -t "$TMUX_PANE" 'tests' && tmux new-window claude`
- **THEN** the hook does not approve it as a rename, and refuses it as an agent opened around twb
