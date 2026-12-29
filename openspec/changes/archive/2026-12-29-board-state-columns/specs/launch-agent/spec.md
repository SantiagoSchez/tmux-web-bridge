## MODIFIED Requirements

### Requirement: Stored launches keep their agent

A task of the «Agentes» board, an automation and a scheduled message SHALL keep the agent they were saved with and launch it every time. One saved without an agent, before this change, SHALL launch Claude Code. The automation and scheduled message lists SHALL show each entry's agent.

#### Scenario: An automation with Antigravity

- **GIVEN** an automation saved with Antigravity
- **WHEN** its time arrives, or the owner runs it by hand
- **THEN** it launches `agy`

#### Scenario: An automation saved before this change

- **GIVEN** an automation saved before this change, on a machine whose «Comando al abrir» is now `agy`
- **WHEN** it runs
- **THEN** it launches Claude Code, as it did before

#### Scenario: Editing keeps the agent

- **GIVEN** a scheduled message saved with Antigravity
- **WHEN** the owner opens it to edit
- **THEN** the form shows Antigravity chosen
