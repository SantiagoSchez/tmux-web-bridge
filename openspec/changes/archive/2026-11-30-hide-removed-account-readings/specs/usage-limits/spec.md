# Spec Delta

## ADDED Requirements

### Requirement: A removed account's statusline readings are not shown

When the owner removes an account from the hub, the hub SHALL drop every statusline reading (`RateLimits`) published under that account's email, whenever it was published: the panel never receives it, and neither the usage history nor the automatic switch reads it. Nothing is dropped while an account the hub keeps has that email, and the hub SHALL stop dropping once the account comes back, added from the panel or adopted from a machine.

#### Scenario: The removed account leaves the strip

- **GIVEN** a machine's statusline published a reading under account s1's email an hour ago
- **WHEN** the owner removes s1 from the hub
- **THEN** the usage strip shows no row for s1, neither with its alias nor with its email

#### Scenario: A machine still leaving the account

- **GIVEN** s1 was removed, and a machine still on it has not been moved off it yet
- **WHEN** its statusline publishes a reading under s1's email
- **THEN** the usage strip shows no row for s1, neither then nor after the machine is moved off it

#### Scenario: A Claude Code the hub does not look at

- **GIVEN** s1 was removed, and a Claude Code in a config folder of a machine that the hub does not look at is still logged in with it
- **WHEN** its statusline publishes a reading under s1's email
- **THEN** the usage strip shows no row for s1 until s1 is added to the hub again

#### Scenario: Another account with the same email

- **GIVEN** the hub keeps account s2, whose email is the same as removed account s1's
- **WHEN** a statusline reading published under that email is checked
- **THEN** it is not dropped for being s1's

#### Scenario: The account comes back

- **GIVEN** s1 was removed, and a machine still keeps a reading under s1's email
- **WHEN** s1 is added to the hub again
- **THEN** that reading counts again for s1's row

#### Scenario: The hub restarts

- **GIVEN** s1 was removed
- **WHEN** the hub restarts
- **THEN** the readings under s1's email are still dropped

#### Scenario: Long after the removal

- **GIVEN** s1 was removed more than a week ago, and a machine that has not run Claude Code since still keeps a reading under s1's email
- **WHEN** the hub checks the statusline readings
- **THEN** it still drops that reading
