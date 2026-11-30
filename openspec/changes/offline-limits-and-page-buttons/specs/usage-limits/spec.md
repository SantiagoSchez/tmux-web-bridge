# Spec Delta

## ADDED Requirements

### Requirement: A disconnected machine's statusline readings stop counting

When the hub cannot reach a machine for longer than the grace after which it stops showing that machine's sessions (one minute), it SHALL stop using the statusline readings (`RateLimits`) that machine last published: the panel no longer receives them, and neither the usage history nor the automatic switch reads them. Within the grace they SHALL still count. They SHALL count again from the first poll that reaches the machine.

#### Scenario: A short outage

- **GIVEN** machine `bot-box` published a reading under account s1's email
- **WHEN** the hub cannot reach `bot-box` for 30 seconds
- **THEN** the usage strip still shows that reading in s1's row

#### Scenario: The machine is switched off

- **GIVEN** machine `bot-box` published a reading under account s1's email, and no other machine publishes one for s1
- **WHEN** the hub has not reached `bot-box` for more than a minute
- **THEN** the usage strip shows no row built from that reading, and neither the usage history nor the automatic switch reads it

#### Scenario: Another machine keeps publishing

- **GIVEN** machines `bot-box` and `desk-box` both published readings under account s1's email
- **WHEN** the hub has not reached `bot-box` for more than a minute, and still reaches `desk-box`
- **THEN** s1's row shows the reading of `desk-box`

#### Scenario: The machine comes back

- **GIVEN** the hub stopped using the readings of `bot-box` after it was unreachable for more than a minute
- **WHEN** a poll reaches `bot-box` again, and its tmux still keeps a reading under s1's email
- **THEN** that reading counts again for s1's row

#### Scenario: A machine with no tmux server running

- **GIVEN** the hub reaches machine `bot-box`, which has no tmux server running
- **WHEN** the hub polls it
- **THEN** the hub treats it as a reachable machine with no statusline reading, as before this change
