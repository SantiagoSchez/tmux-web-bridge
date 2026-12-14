# Spec Delta

## ADDED Requirements

### Requirement: The status route gives each connected machine's load

The answer of `GET /api/status` SHALL give, for each connected machine whose load the hub reads, its `load`: the CPU use, the memory use and the main disk's use as whole percentages, and the temperature in whole °C, as the panel shows them under the machine's name. A value the hub does not read, because the panel hides it or the machine cannot give it, SHALL be absent alone. A machine whose load is not shown in the panel SHALL have no `load`.

#### Scenario: A machine with all four values

- **GIVEN** the connected machine `dev-box`, whose load reads CPU 37.4 %, 16 GiB of memory with 4 GiB available, 61.6 °C and a main disk with 450 GB used and 50 GB available
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `dev-box` has the load CPU 37, memory 75, temperature 62 and disk 90

#### Scenario: A value the panel hides

- **GIVEN** the panel shows only the CPU and the memory of the machines' load
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** each connected machine's load has CPU and memory, and no temperature or disk

#### Scenario: A machine without a load

- **GIVEN** the machine `mac` is disconnected, and the panel shows no value of the machines' load
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** no machine of the answer has a load

### Requirement: The status route gives each account's limits

The answer of `GET /api/status` SHALL list every Claude account the hub keeps, in the order of the panel's usage strip, each with its id, alias and plan and, when known, its 5-hour and weekly use as whole percentages with the time each one starts over. Each use SHALL be the one the panel's usage strip shows for that account, from the freshest of the hub's reading and the statuslines' readings it accepts. The answer SHALL NOT carry an account's email.

#### Scenario: A statusline reading fresher than the hub's

- **GIVEN** the account «work», whose 5-hour use the hub read at 40 % ten minutes ago, and a statusline of that account that published 52 % a minute ago
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «work» has a 5-hour use of 52 % with that reading's reset time, and no email

#### Scenario: A window that started over since it was read

- **GIVEN** the account «work», whose 5-hour use was read at 85 % with a reset time that has already passed
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «work» has a 5-hour use of 0 %

#### Scenario: A reading published under the wrong account

- **GIVEN** a statusline that published, under the email of the account «personal», limits the hub knows to be another account's
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «personal» has the use of the hub's own reading, as the panel's usage strip shows it
