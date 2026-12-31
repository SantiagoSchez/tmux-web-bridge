# Spec Delta

## MODIFIED Requirements

### Requirement: A window the panel names when it opens it is titled too

A window the hub opens with a name of its own choosing SHALL be marked as holding a generated title from the start, so the first prompt of its new session gives it a title as for a window with no pinned name: the window of an automation run, of a scheduled message, of a worktree opened or created from the panel, and of a «Carpeta temporal» opened in a space. A name typed by the owner for a new window, and the window of a Trello or GitHub task, SHALL NOT be marked.

#### Scenario: An automation run

- **GIVEN** an automation named «Revisión diaria» that launches «revisa los PR abiertos y dime cuáles están bloqueados»
- **WHEN** it runs, and its Claude Code session gets that prompt
- **THEN** the window opens as «Revisión diaria», and Claude receives the instruction to rename it

#### Scenario: A worktree opened from the panel

- **GIVEN** an existing worktree «feat-login» opened from «Nuevo espacio»
- **WHEN** the owner sends the first prompt of its Claude Code session
- **THEN** Claude receives the instruction to rename the window «feat-login»

#### Scenario: A temporary folder in a space

- **GIVEN** a «Carpeta temporal» opened as a window of an open space, named «tmp-a1b2»
- **WHEN** the owner sends the first prompt of its Claude Code session
- **THEN** Claude receives the instruction to rename the window

#### Scenario: A name typed for a new window

- **GIVEN** a window opened with «Nuevo agente» and the name «deploy» typed by the owner
- **WHEN** a Claude Code session in it gets its first prompt
- **THEN** Claude receives no instruction to rename, and the window keeps «deploy»

### Requirement: Renaming by hand makes a generated title the owner's

Renaming a window by hand, from the kit's rename command or from the panel's «Renombrar agente», SHALL make its name the owner's: a later new session in that window SHALL NOT replace it. Clearing the name by hand SHALL give the window back its automatic name, and with it the next new session's title.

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

### Requirement: The panel can turn the titles off for every machine

Ajustes › Claude Code SHALL hold a switch, «Título de los agentes a partir del primer prompt», on by default, that turns the instruction off on every machine of the hub. A machine the hub has not told it is off, or whose kit has no hub, SHALL keep it on. A kit older than this change SHALL give no instruction, whatever the setting.

#### Scenario: Turned off in the panel

- **GIVEN** the switch turned off in Ajustes › Claude Code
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

The list, the window header and the grid SHALL show a generated title as they show a name the kit chose, not with the mark of a name set by hand. «Renombrar agente» SHALL open on a generated title as it opens on an automatic name.

#### Scenario: A generated title in the list

- **GIVEN** a window with the generated title «Login en el móvil»
- **WHEN** the panel shows it in the list
- **THEN** its name does not carry the mark of a pinned name

#### Scenario: Renaming a generated title from the panel

- **GIVEN** a window with the generated title «Login en el móvil»
- **WHEN** the owner opens «Renombrar agente» on it
- **THEN** the field is empty, with the current title as its placeholder
