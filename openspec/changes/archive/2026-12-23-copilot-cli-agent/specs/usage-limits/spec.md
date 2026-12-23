# Spec Delta

## ADDED Requirements

### Requirement: A pane of another agent marks no Claude account

The usage strip SHALL mark the account in use and offer «Usar aquí» on a Claude Code account only while the open window's pane runs Claude Code or no agent. With a pane of Antigravity or Copilot CLI open, no Claude Code account SHALL stand out, none SHALL fade, and neither the strip nor «Cuentas de Claude» SHALL offer «Usar aquí» for that window's machine.

#### Scenario: A Copilot CLI pane open

- **GIVEN** the Claude Code accounts «work», in use on `dev-box`, and «home», and a window of `dev-box` open whose pane runs Copilot CLI
- **WHEN** the owner looks at the usage strip
- **THEN** both rows look the same and neither offers «Usar aquí»

#### Scenario: A Claude Code pane open

- **GIVEN** the same accounts and a window of `dev-box` open whose pane runs Claude Code
- **WHEN** the owner looks at the usage strip
- **THEN** «work» stands out and «home» offers «Usar aquí», as before

#### Scenario: A shell open

- **GIVEN** the same accounts and a window of `dev-box` open whose pane runs a shell
- **WHEN** the owner looks at the usage strip
- **THEN** «home» offers «Usar aquí», as before
