# Spec Delta

## MODIFIED Requirements

### Requirement: Each agent of the selector shows its mascot

The agent selector of the panel and of the extension's dialog SHALL be a drop-down with one option per agent. Closed, it SHALL show the chosen agent, and each option its own: the mascot the panel draws for that agent beside the name, standing awake: eyes open, with a calm motion of its own, never asleep nor in a state's pose. With «Mascotas de los agentes» off on the device, the panel's options SHALL show only the names. The extension's dialog SHALL always show the mascots.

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

#### Scenario: The extension's dialog

- **GIVEN** a hub that launches Claude Code, Antigravity and GitHub Copilot CLI
- **WHEN** the owner opens the agent selector of the extension's dialog on a card
- **THEN** its list shows each agent's mascot beside its name, whatever «Mascotas de los agentes» says in the panel

#### Scenario: The forms

- **GIVEN** «Mascotas de los agentes» on
- **WHEN** the owner opens the selector of the task, automation or scheduled message form
- **THEN** it is the same drop-down, with the three agents and their mascots
