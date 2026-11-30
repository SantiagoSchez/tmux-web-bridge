# Spec Delta

## ADDED Requirements

### Requirement: A removed account's earlier statusline readings are not shown

When the owner removes an account from the hub, the hub SHALL drop every statusline reading (`RateLimits`) published under that account's email before the removal: the panel never receives it, and neither the usage history nor the automatic switch reads it. A reading published after the removal SHALL count as any other. Nothing is dropped while an account the hub keeps has that email, and the hub SHALL stop dropping once the account comes back or a week after the removal.

#### Scenario: The removed account leaves the strip

- **GIVEN** a machine's statusline published a reading under account s1's email an hour ago
- **WHEN** the owner removes s1 from the hub
- **THEN** the usage strip shows no row for s1, neither with its alias nor with its email

#### Scenario: A Claude that uses the account again

- **GIVEN** s1 was removed
- **WHEN** a machine's statusline publishes a reading under s1's email after the removal
- **THEN** the usage strip shows that reading in a row for s1's email, as for any account only a statusline knows of

#### Scenario: Another account with the same email

- **GIVEN** the hub keeps account s2, whose email is the same as removed account s1's
- **WHEN** a statusline reading published under that email before the removal is checked
- **THEN** it is not dropped for being s1's

#### Scenario: The account comes back

- **GIVEN** s1 was removed, and a machine still keeps a reading under s1's email published before the removal
- **WHEN** s1 is added to the hub again
- **THEN** that reading counts again for s1's row

#### Scenario: The hub restarts

- **GIVEN** s1 was removed an hour ago
- **WHEN** the hub restarts
- **THEN** the readings under s1's email published before the removal are still dropped

#### Scenario: A week later

- **GIVEN** s1 was removed more than a week ago
- **WHEN** the hub checks the statusline readings
- **THEN** it drops none of them for being s1's
