# Spec Delta

## MODIFIED Requirements

### Requirement: The panel can turn the titles off for every machine

Ajustes › Claude Code SHALL hold a switch, «Título de las ventanas a partir del primer prompt», on by default, that turns the instruction off on every machine of the hub. A machine the hub has not told it is off, or whose kit has no hub, SHALL keep it on. A kit older than this change SHALL give no instruction, whatever the setting.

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
