# Spec Delta

## ADDED Requirements

### Requirement: The first message of a new Copilot CLI session asks it to title its window

On a machine with the kit, the first message of a new Copilot CLI session inside tmux SHALL reach it with the same instruction Claude Code gets, under the same conditions: the window not named by the owner or a task, and the titles not turned off in the panel. A resumed session SHALL get no instruction.

#### Scenario: A new session

- **GIVEN** a window named «shop» by the kit, running Copilot CLI with no message yet, with the setting on
- **WHEN** the owner sends «arregla el login en el móvil»
- **THEN** Copilot CLI receives the instruction to rename its window first, with a summary of 2 to 6 words of at most 30 characters

#### Scenario: A resumed session

- **GIVEN** a window running `copilot --resume=<id>`
- **WHEN** the owner sends a message
- **THEN** Copilot CLI receives no instruction to rename

#### Scenario: A named window

- **GIVEN** a window the owner renamed to «api», running Copilot CLI with no message yet
- **WHEN** the owner sends the first message
- **THEN** Copilot CLI receives no instruction to rename and the window keeps «api»

### Requirement: The kit allows Copilot CLI to rename its window without asking

Inside tmux, the kit's hook SHALL approve, with no permission prompt, exactly the rename command it allows Claude Code, and leave every other command to Copilot CLI's own permissions. The kit SHALL write no permission rule into Copilot CLI's settings.

#### Scenario: The rename command

- **GIVEN** a Copilot CLI session in a tmux pane of a machine with the kit
- **WHEN** it runs `tmux rename-window -t "$TMUX_PANE" 'Login en el móvil'`
- **THEN** the hook approves it, and Copilot CLI asks for no confirmation

#### Scenario: A rename with something else behind

- **GIVEN** a Copilot CLI session in a tmux pane of a machine with the kit
- **WHEN** it runs `tmux rename-window -t "$TMUX_PANE" 'Login' \; run-shell 'touch /tmp/x'`
- **THEN** the hook does not approve it, and Copilot CLI asks the owner
