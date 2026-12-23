# Spec Delta

## MODIFIED Requirements

### Requirement: Each agent of the selector shows its mascot

The agent selector of the panel SHALL be a drop-down with one option per agent. Closed, it SHALL show the chosen agent, and each option of its list its agent: the mascot, the same figure the panel draws for that agent, beside the name, standing awake: eyes open, with a calm motion of its own, never asleep nor in a state's pose. With «Mascotas de los agentes» off on the device, the options SHALL show only the names. The extension's dialog SHALL show only the names.

#### Scenario: Mascots on

- **GIVEN** «Mascotas de los agentes» on
- **WHEN** the owner opens «Nuevo espacio», with Claude Code proposed, and then the selector
- **THEN** the closed selector shows Clawd beside «Claude Code»
- **AND** its list shows Clawd beside «Claude Code», Antigravity's mascot beside «Antigravity» and Copilot CLI's beside «GitHub Copilot CLI»

#### Scenario: Awake, not asleep

- **GIVEN** «Mascotas de los agentes» on
- **WHEN** the owner opens the selector of «Nuevo espacio»
- **THEN** each mascot, in the closed selector and in its list, stands with its eyes open and moves calmly, with no «z» rising and no bubble

#### Scenario: Mascots off

- **GIVEN** «Mascotas de los agentes» off on this device
- **WHEN** the owner opens the selector of «Nuevo espacio»
- **THEN** it offers «Claude Code», «Antigravity» and «GitHub Copilot CLI» without mascots

#### Scenario: Choosing another agent

- **GIVEN** the selector of «Nuevo espacio» open, with Claude Code chosen
- **WHEN** the owner chooses «Antigravity»
- **THEN** the list closes and the selector shows Antigravity's mascot beside «Antigravity»

#### Scenario: The forms

- **GIVEN** «Mascotas de los agentes» on
- **WHEN** the owner opens the selector of the task, automation or scheduled message form
- **THEN** it is the same drop-down, with the three agents and their mascots

### Requirement: The agent selector fits the width of its dialog

The agent selector SHALL show the chosen agent whole when closed, and every agent whole in its list, with its mascot and its full name, inside the width of the screen on one 360 px wide or more, without scrolling sideways. The permissions choice and the dialog's buttons beside it SHALL be whole too.

#### Scenario: «Nueva ventana» on a phone

- **GIVEN** the panel on a phone 360 px wide, with «Mascotas de los agentes» on
- **WHEN** the owner opens «Nueva ventana» and chooses «GitHub Copilot CLI» in the selector
- **THEN** «Claude Code», «Antigravity» and «GitHub Copilot CLI» are whole in the list, and then «GitHub Copilot CLI» and «Saltarse los permisos» in the dialog
- **AND** nothing in the dialog scrolls sideways

#### Scenario: «Nueva ventana» on a computer

- **GIVEN** the panel on a screen 1280 px wide
- **WHEN** the owner opens «Nueva ventana»
- **THEN** the selector and «Saltarse los permisos» are whole in one row, inside the dialog's margins

#### Scenario: The task form on a phone

- **GIVEN** the panel on a phone 360 px wide
- **WHEN** the owner opens the task form and its agent selector
- **THEN** the closed selector and each of the three agents of its list are whole on the screen and at least 44 px high
