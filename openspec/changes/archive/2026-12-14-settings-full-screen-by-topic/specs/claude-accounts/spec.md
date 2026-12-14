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

### Requirement: The removed account's login is not adopted again

While a machine's move off a removed account is pending, the hub SHALL NOT adopt its login of that account, told by the account its files name, and SHALL show the machine with no account. Once nothing is pending for the machine, a new login there with that account SHALL be adopted as any other. The account coming back, from the panel or through a new login on any machine, SHALL cancel every pending move off it.

#### Scenario: The old login seen again

- **GIVEN** s1 was removed while in use on `mac`, which is not connected
- **WHEN** `mac` connects and the hub reads its s1 login before moving it
- **THEN** s1 does not reappear in the panel

#### Scenario: A machine whose files name another account

- **GIVEN** `mac`'s `~/.claude.json` names account s3 while its login is s1's, which the hub keeps under s1, and s1 was removed while `mac` was not connected
- **WHEN** `mac` connects and the hub reads its login before moving it
- **THEN** s1 does not reappear in the panel, neither then nor once the hub has asked Anthropic whose the login is

#### Scenario: A new /login with the removed account

- **GIVEN** s1 was removed and `linux-box` was moved to s2
- **WHEN** the owner later runs `/login` on `linux-box` with s1 and the hub looks at it
- **THEN** s1 appears in the panel again, in use on `linux-box`

#### Scenario: The account added again from the panel

- **GIVEN** `mac`'s move off removed account s1 is pending
- **WHEN** the owner adds s1 again from Ajustes › Claude Code
- **THEN** nothing is pending for `mac`, and when it connects the hub shows it on s1

#### Scenario: The account comes back through another machine

- **GIVEN** s1 was removed; `linux-box` was moved to s2, and `mac`'s move off s1 is pending
- **WHEN** the owner runs `/login` on `linux-box` with s1, the hub looks at it, and `mac` connects afterwards
- **THEN** s1 is in the panel again, nothing is pending for `mac`, and the hub shows `mac` on s1
