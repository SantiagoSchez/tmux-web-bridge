# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: A new account is added from Ajustes › Máquinas`
- TO: `### Requirement: A new account is added from Ajustes › Claude Code`

## MODIFIED Requirements

### Requirement: A new account is added from Ajustes › Claude Code

The «Cambio automático de cuenta» section of Ajustes › Claude Code SHALL have a button «Añadir una cuenta de Claude» that opens the Claude login dialog for no particular account. A login of an account the hub does not know SHALL add that account, with a row of its own in the limits strip; a login of a known account SHALL be kept as one more spare login of it.

#### Scenario: Adding a new account

- **GIVEN** the hub knows accounts s1 and s2
- **WHEN** the owner chooses «Añadir una cuenta de Claude» in Ajustes › Claude Code and completes the Claude login with account s3
- **THEN** the panel says that account s3 was added, the strip shows a row for s3 with `·1`, and no machine changes account

#### Scenario: Logging in with a known account from Ajustes

- **GIVEN** the hub knows account s2, with no spare login
- **WHEN** the owner chooses «Añadir una cuenta de Claude» and completes the Claude login with s2
- **THEN** the panel says that a session of s2 was kept, not that an account was added, the strip still has a single row for s2, and that row shows `·1`

#### Scenario: A row for an account only a statusline knows

- **GIVEN** a machine's statusline publishes the limits of an account the hub keeps no login of
- **WHEN** the owner taps that account's name in the strip
- **THEN** the panel opens the Claude login dialog for no particular account
