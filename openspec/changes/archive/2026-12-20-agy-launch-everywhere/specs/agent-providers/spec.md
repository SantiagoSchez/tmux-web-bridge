# Spec Delta

## ADDED Requirements

### Requirement: agy is launched with its prompt and permission mode

The line the hub types to start `agy` SHALL be its command followed by `--mode auto`, or `--dangerously-skip-permissions` when the launch skips permissions, and, with a prompt, `-i` and the prompt as one shell-quoted word. With a folder the hub prepared, the line SHALL start with `cd <folder> &&`. It SHALL never carry `--worktree`.

#### Scenario: A task with a prompt

- **GIVEN** a task with the prompt «arregla el login» launched with Antigravity without a worktree
- **WHEN** the hub types its line
- **THEN** it types `agy --mode auto -i` followed by the prompt and the instructions the task adds, as one quoted word

#### Scenario: A prompt the shell must not read

- **GIVEN** a task with the prompt «borra $HOME y `ls`» launched with Antigravity
- **WHEN** the hub types its line
- **THEN** the prompt reaches `agy` as written, with nothing expanded by the shell

#### Scenario: In a worktree the hub created

- **GIVEN** a task with the prompt «arregla el login» launched with Antigravity in a new worktree `fix-login`, in a repository without a worktree hook
- **WHEN** the hub has created the worktree in `/home/dev/shop/.claude/worktrees/fix-login`
- **THEN** it types `cd /home/dev/shop/.claude/worktrees/fix-login && agy --mode auto -i` followed by the prompt

### Requirement: A command that starts agy is Antigravity's

A typed command whose program is `agy`, by name or by path, with or without options, SHALL count as starting Antigravity, and the hub SHALL add the permission mode and the prompt to it as it does to `claude`.

#### Scenario: A machine command with options

- **GIVEN** `dev-box`, whose «Comando al abrir» is `/usr/local/bin/agy --model fast`
- **WHEN** the owner opens folder «shop» from «Nuevo espacio» without skipping permissions
- **THEN** the hub types `/usr/local/bin/agy --model fast --mode auto`

#### Scenario: A command that only contains agy

- **GIVEN** `dev-box`, whose «Comando al abrir» is `agyfetch`
- **WHEN** the owner opens folder «shop» from «Nuevo espacio»
- **THEN** the hub types `agyfetch` as it is

## MODIFIED Requirements

### Requirement: agy is resumed with its conversation

The command the panel copies when it closes an `agy` pane, the one it reopens when it reloads the window, and the one the kit types when tmux-resurrect restores the pane SHALL resume the pane's conversation in its folder: `cd <folder> && agy --conversation <id>`, or `cd <folder> && agy -c` when the hub has no conversation id. Reloading the window SHALL add the permission mode the owner chose, `--mode auto` or `--dangerously-skip-permissions`, as it does for Claude Code.

#### Scenario: Closing an agy window

- **GIVEN** pane `%4` of `dev-box` runs `agy` in `/home/dev/shop` with conversation `abc-123`
- **WHEN** the owner closes the window from the panel
- **THEN** the panel copies `cd /home/dev/shop && agy --conversation abc-123`

#### Scenario: Without a conversation id

- **GIVEN** pane `%4` of `dev-box` runs `agy` in `/home/dev/shop` and the hub has no conversation id for it
- **WHEN** the owner closes the window from the panel
- **THEN** the panel copies `cd /home/dev/shop && agy -c`

#### Scenario: Reloading an agy window

- **GIVEN** pane `%4` of `dev-box` runs `agy` with conversation `abc-123`
- **WHEN** the owner reloads the window from the panel without skipping permissions
- **THEN** the pane is reopened with `agy --mode auto --conversation abc-123` in its folder

#### Scenario: Reloading an agy window skipping permissions

- **GIVEN** pane `%4` of `dev-box` runs `agy` with conversation `abc-123`
- **WHEN** the owner reloads the window from the panel with «Saltarse los permisos» ticked
- **THEN** the pane is reopened with `agy --dangerously-skip-permissions --conversation abc-123` in its folder

#### Scenario: The reload dialog offers the permissions for agy

- **GIVEN** window «api» holds an `agy` pane and no Claude Code pane
- **WHEN** the owner asks the panel to reload window «api»
- **THEN** the dialog offers «Saltarse los permisos»

#### Scenario: tmux-resurrect

- **GIVEN** pane 0 of window 1 of «shop» runs `agy` with conversation `abc-123`, and tmux-resurrect saves
- **WHEN** tmux-resurrect restores the spaces
- **THEN** that pane gets `agy --conversation abc-123` typed, in the conversation's folder
