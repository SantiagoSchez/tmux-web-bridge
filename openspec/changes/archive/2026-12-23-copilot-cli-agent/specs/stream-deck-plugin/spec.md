# Spec Delta

## MODIFIED Requirements

### Requirement: The agent key's default mascot is chosen in its settings

An «Agente esperando» key's settings SHALL offer «Mascota por defecto»: Clawd, Claude Code's mascot, by default, Antigravity's or Copilot CLI's. The key SHALL show that mascot asleep while none of the panes it follows waits or works.

#### Scenario: Antigravity by default

- **GIVEN** an «Agente esperando» key whose default mascot is Antigravity's
- **WHEN** the status lists no pane
- **THEN** the key shows Antigravity's mascot asleep, with its «z», and no count

#### Scenario: A key saved before the setting

- **GIVEN** an «Agente esperando» key whose settings were saved before «Mascota por defecto» existed
- **WHEN** the status lists no pane
- **THEN** the key shows Clawd asleep

#### Scenario: Copilot CLI by default

- **GIVEN** an «Agente esperando» key whose default mascot is Copilot CLI's
- **WHEN** the status lists no pane
- **THEN** the key shows Copilot CLI's mascot asleep and no count
