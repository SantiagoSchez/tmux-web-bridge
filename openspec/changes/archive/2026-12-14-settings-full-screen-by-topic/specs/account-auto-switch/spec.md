# Spec Delta

## MODIFIED Requirements

### Requirement: The owner turns the automatic switch on per machine

The panel SHALL offer, in Ajustes › Claude Code, one switch per machine for the automatic account switch, off for every machine until the owner turns it on, and the same for every device. The hub SHALL never switch on its own a machine whose switch is off. A machine removed from the hub SHALL lose its switch.

#### Scenario: A machine with the switch off

- **GIVEN** `linux-box` with the automatic switch off, on account s1 at 99 % of its 5-hour limit, and account s2 spare at 10 %
- **WHEN** the hub reads s1's usage
- **THEN** `linux-box` stays on s1

#### Scenario: Turning it on from another device

- **GIVEN** the owner turns on the automatic switch of `linux-box` from the phone
- **WHEN** the panel is opened on the computer
- **THEN** Ajustes › Claude Code shows the switch of `linux-box` on

#### Scenario: A removed machine

- **GIVEN** `linux-box` with the automatic switch on
- **WHEN** the owner removes `linux-box` and later adds a machine with the same id
- **THEN** the new machine's automatic switch is off

### Requirement: Two thresholds, the same for every machine

The hub SHALL keep two thresholds, one for the 5-hour limit and one for the weekly limit, each a whole percentage from 1 to 100, 90 and 95 by default, editable in Ajustes › Claude Code and the same for every machine and device. A value outside that range or that is not a whole number SHALL be refused, keeping the previous one.

#### Scenario: Default thresholds

- **GIVEN** a hub where the owner never changed the thresholds
- **WHEN** the owner opens Ajustes › Claude Code
- **THEN** it shows 90 % for the 5-hour limit and 95 % for the weekly one

#### Scenario: A threshold out of range

- **GIVEN** the 5-hour threshold at 90 %
- **WHEN** the panel sends 150, 0 or a value that is not a whole number for it
- **THEN** the hub keeps 90 %

#### Scenario: The thresholds survive a restart

- **GIVEN** the owner set the weekly threshold to 80 %
- **WHEN** the hub restarts
- **THEN** the weekly threshold is still 80 %
