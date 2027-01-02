## MODIFIED Requirements

### Requirement: A window the panel names when it opens it is titled too

A window the hub opens with a name of its own choosing SHALL be marked as holding a generated title from the start, so the first prompt of its new session gives it a title as for a window with no pinned name: the window of an automation run, of a worktree opened or created from the panel, and of a «Carpeta temporal» opened in a space. A name typed by the owner for a new window, and the window of a Trello or GitHub task, SHALL NOT be marked.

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
