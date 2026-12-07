# Spec Delta

## Purpose

How a tmux window running Claude Code gets a short title from the first prompt of its session, so the list says what each window is doing, without ever replacing a name the owner or a task gave it.

## ADDED Requirements

### Requirement: The first prompt of a new session asks Claude to title its window

On a machine with the kit, the first prompt of a Claude Code session that started or was cleared inside tmux SHALL reach Claude with an instruction, in English, to rename its own window before anything else, with the command that does it, and then do what the prompt asks. The title SHALL be a summary of the prompt of 2 to 6 words, in the prompt's language, of at most 30 characters, cut at a whole word.

#### Scenario: A new session's first prompt

- **GIVEN** a window named «shop» by the kit, running a Claude Code session that has just started, with the setting on
- **WHEN** the owner sends «arregla el login en el móvil, que no guarda la sesión»
- **THEN** Claude receives the instruction to rename its window first, with a summary of 2 to 6 words in Spanish of at most 30 characters
- **AND** the window is marked as holding a generated title

#### Scenario: Only the first prompt carries the instruction

- **GIVEN** a session whose first prompt already carried the instruction
- **WHEN** the owner sends a second prompt
- **THEN** Claude receives no instruction to rename

#### Scenario: A session outside tmux

- **GIVEN** a Claude Code session started in a terminal outside tmux
- **WHEN** the owner sends its first prompt
- **THEN** Claude receives no instruction to rename

### Requirement: A resumed or compacted session gets no new title

A session that was resumed or compacted SHALL NOT receive the instruction on its next prompt. A prompt that is only a command, a single word starting with `/` and nothing after it, SHALL NOT count as the first prompt: the instruction goes with the next prompt that is not one.

#### Scenario: A resumed session

- **GIVEN** a session resumed with `claude --resume`
- **WHEN** the owner sends a prompt
- **THEN** Claude receives no instruction to rename

#### Scenario: A compacted session

- **GIVEN** a session that has been compacted
- **WHEN** the owner sends a prompt
- **THEN** Claude receives no instruction to rename

#### Scenario: A lone command first

- **GIVEN** a session that has just started
- **WHEN** the owner sends `/model`, and then «revisa los tests del parser»
- **THEN** `/model` carries no instruction, and «revisa los tests del parser» carries it

#### Scenario: A command with text is a prompt

- **GIVEN** a session that has just started
- **WHEN** the owner sends `/review revisa el parser`
- **THEN** Claude receives the instruction to rename

### Requirement: A name the owner or a task gave is never replaced

The instruction SHALL be given only for a window whose name is not pinned, or whose pinned name is a generated title. A name set by hand, and the launch name of a Trello or GitHub task, SHALL never get the instruction.

#### Scenario: A name set by hand

- **GIVEN** a window renamed by hand to «deploy»
- **WHEN** a new Claude Code session in it gets its first prompt
- **THEN** Claude receives no instruction to rename, and the window keeps «deploy»

#### Scenario: A task launched from GitHub

- **GIVEN** a window launched by the board for the issue 42, named «feat/42-arreglar-login-movil»
- **WHEN** its Claude Code session gets its first prompt
- **THEN** the kit adds no instruction to rename

### Requirement: Renaming by hand makes a generated title the owner's

Renaming a window by hand, from the kit's rename command or from the panel's «Renombrar ventana», SHALL make its name the owner's: a later new session in that window SHALL NOT replace it. Clearing the name by hand SHALL give the window back its automatic name, and with it the next new session's title.

#### Scenario: A generated title renamed by hand

- **GIVEN** a window with the generated title «Login en el móvil»
- **WHEN** the owner renames it to «login» and later runs `/clear` and sends a prompt
- **THEN** Claude receives no instruction to rename, and the window keeps «login»

#### Scenario: A generated title after tmux is restored

- **GIVEN** a window with the generated title «Login en el móvil», saved and restored with tmux-resurrect
- **WHEN** the owner runs `/clear` in it and sends a prompt
- **THEN** Claude receives the instruction to rename the window again

#### Scenario: A generated title after a clear

- **GIVEN** a window with the generated title «Login en el móvil», not renamed by hand
- **WHEN** the owner runs `/clear` and sends «ahora revisa el registro»
- **THEN** Claude receives the instruction to rename the window again

### Requirement: A missed rename is not asked again

When Claude does not rename its window after the instruction, the window SHALL keep the name it had, and the session SHALL NOT receive the instruction again. A rename that fails SHALL NOT stop Claude from doing what the prompt asked.

#### Scenario: Claude does not rename

- **GIVEN** a window named «shop» whose session got the instruction on its first prompt
- **WHEN** Claude answers without renaming, and the owner sends another prompt
- **THEN** the window is still named «shop», and the second prompt carries no instruction

### Requirement: The panel can turn the titles off for every machine

Ajustes › Máquinas SHALL hold a switch, «Título de las ventanas a partir del primer prompt», on by default, that turns the instruction off on every machine of the hub. A machine the hub has not told it is off, or whose kit has no hub, SHALL keep it on. A kit older than this change SHALL give no instruction, whatever the setting.

#### Scenario: Turned off in the panel

- **GIVEN** the switch turned off in Ajustes › Máquinas
- **WHEN** a new session on any connected machine gets its first prompt
- **THEN** Claude receives no instruction to rename

#### Scenario: A machine whose tmux restarted

- **GIVEN** the switch turned off and a machine whose tmux server restarted
- **WHEN** the hub reads the machine again
- **THEN** the machine has the titles off again before long, without the owner doing anything

#### Scenario: Turned back on

- **GIVEN** the switch turned off, then on again
- **WHEN** a new session gets its first prompt
- **THEN** Claude receives the instruction to rename

### Requirement: The panel does not show a generated title as a pinned name

The list, the window header and the grid SHALL show a generated title as they show a name the kit chose, not with the mark of a name set by hand. «Renombrar ventana» SHALL open on a generated title as it opens on an automatic name.

#### Scenario: A generated title in the list

- **GIVEN** a window with the generated title «Login en el móvil»
- **WHEN** the panel shows it in the list
- **THEN** its name does not carry the mark of a pinned name

#### Scenario: Renaming a generated title from the panel

- **GIVEN** a window with the generated title «Login en el móvil»
- **WHEN** the owner opens «Renombrar ventana» on it
- **THEN** the field is empty, with the current title as its placeholder

### Requirement: The kit allows Claude to rename its window without asking

Installing or updating the kit SHALL add the rule `Bash(tmux rename-window:*)` to the allowed permissions of the machine's Claude Code settings when it is not there, so the rename asks for no permission. It SHALL not add it twice, and SHALL not add it again once the owner took out a rule the kit added. Uninstalling the kit SHALL remove the rule only when the kit added it.

#### Scenario: A machine without the rule

- **GIVEN** a machine whose Claude Code settings have no `Bash(tmux rename-window:*)` rule
- **WHEN** the kit is installed
- **THEN** the settings allow `Bash(tmux rename-window:*)`, once, with the other rules as they were

#### Scenario: Installing again

- **GIVEN** a machine where the kit added the rule
- **WHEN** the kit is installed again
- **THEN** the settings file is not rewritten

#### Scenario: A rule the owner had already

- **GIVEN** a machine whose settings allowed `Bash(tmux rename-window:*)` before the kit
- **WHEN** the kit is installed and later uninstalled
- **THEN** the rule is still there

#### Scenario: A rule the kit added

- **GIVEN** a machine where the kit added the rule
- **WHEN** the kit is uninstalled
- **THEN** the rule is gone, and every other rule is as it was

#### Scenario: A rule the owner took out

- **GIVEN** a machine where the kit added the rule and the owner then removed it
- **WHEN** the kit is updated
- **THEN** the rule is not added again

#### Scenario: Claude Code settings left alone

- **GIVEN** a kit installed with `--skip-claude`
- **WHEN** it runs
- **THEN** the Claude Code settings are not touched, the rule included
