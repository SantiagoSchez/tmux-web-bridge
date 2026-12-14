# Spec Delta

## MODIFIED Requirements

### Requirement: The owner chooses how often the load is read

The hub's settings SHALL hold the reading interval, one of 2, 5, 10, 30 or 60 seconds, 5 by default, the same for every device; any other value SHALL be ignored. Ajustes › Apariencia SHALL offer the five intervals while at least one of the load's values shows.

#### Scenario: A value not offered

- **GIVEN** the interval at 5 seconds
- **WHEN** a device sends an interval of 7 seconds
- **THEN** the interval stays at 5 seconds

#### Scenario: The choice hides while the load is off

- **GIVEN** the four values unticked
- **WHEN** the owner opens Ajustes › Apariencia
- **THEN** «Cada cuánto se lee» does not show

### Requirement: The owner chooses which of the load's values show

The hub's settings SHALL hold which of the load's values show: CPU, memory, temperature and disk, all four by default, the same for every device. A saved value that is not a yes or a no for one of them SHALL leave that one as it was. Ajustes › Apariencia SHALL offer the four as the checkboxes «CPU», «Memoria», «Temperatura» and «Disco»; there SHALL be no other switch for the load.

#### Scenario: The owner hides the temperature

- **GIVEN** the machine «linux-box» shown as «⧉ 3 · CPU 23 % · Mem 61 % · 54 °C · Disco 72 %», where ⧉ is the spaces icon
- **WHEN** the owner unticks «Temperatura» in Ajustes › Apariencia
- **THEN** every open panel shows «⧉ 3 · CPU 23 % · Mem 61 % · Disco 72 %»

#### Scenario: A hub from before

- **GIVEN** a hub whose saved settings say nothing about which values show, nor about the machines' load
- **WHEN** it starts
- **THEN** the CPU, the memory, the temperature and the disk show, read every 5 seconds

#### Scenario: A hub from before with the load turned off

- **GIVEN** a hub whose saved settings had the machines' load turned off and say nothing about which values show
- **WHEN** it starts
- **THEN** the four checkboxes are unticked and the hub reads no machine's load

#### Scenario: A panel opens with every value hidden

- **GIVEN** the four values unticked
- **WHEN** the owner opens the panel on another device
- **THEN** no machine shows load values, and the four checkboxes show unticked
