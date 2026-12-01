# Spec Delta

## MODIFIED Requirements

### Requirement: The list shows a machine's load under its name

For each connected machine with a reading, the line the side list shows under its name SHALL go on, after the machine's state and « · », with the known values, in this order and joined by « · »: «CPU n %», «Mem n %» and «n °C», each rounded to a whole number. Under the «Espacios» title, when the list shows a single machine without its name, the line SHALL hold the values alone. A machine with no reading, or not connected, SHALL show no load values.

#### Scenario: A machine with every value

- **GIVEN** the machine «linux-box» with 3 spaces at 23.4 % CPU, 61.2 % memory and 54.3 °C, among several machines
- **WHEN** the side list shows it
- **THEN** under «linux-box» it shows «3 espacios · CPU 23 % · Mem 61 % · 54 °C»

#### Scenario: A value left out

- **GIVEN** a Mac without `macmon` with 2 spaces at 12 % CPU and 70 % memory
- **WHEN** the side list shows it
- **THEN** its line reads «2 espacios · CPU 12 % · Mem 70 %»

#### Scenario: A single machine

- **GIVEN** the hub with only the machine «linux-box», shown without its name under «Espacios»
- **WHEN** its reading arrives
- **THEN** its load values show alone under «Espacios»

#### Scenario: A machine without connection

- **GIVEN** the machine «mac» shown as «sin conexión»
- **WHEN** the side list shows it
- **THEN** its line reads «sin conexión», with no load values

### Requirement: The owner turns the machines' load on or off

The hub's settings SHALL hold whether the machines' load is on, on by default, the same for every device. While it is off, the hub SHALL NOT read any machine's load, every open panel SHALL stop showing every machine's load values and their detail, and a panel that opens SHALL receive no load. When it is turned on, the hub SHALL read each connected machine at once, as if it had just connected.

#### Scenario: The owner turns it off

- **GIVEN** the machines «linux-box» and «mac» shown with their load
- **WHEN** the owner turns «Carga de las máquinas» off in Ajustes › Máquinas
- **THEN** the hub reads neither machine any more, and every open panel stops showing the load values of both, leaving their state alone on the line under each name

#### Scenario: A panel opens while it is off

- **GIVEN** the machines' load turned off
- **WHEN** the owner opens the panel on another device
- **THEN** no machine shows load values, and «Carga de las máquinas» shows off

#### Scenario: A machine connects while it is off

- **GIVEN** the machines' load turned off and the machine «mac» without connection
- **WHEN** «mac» connects
- **THEN** the hub does not read its load

#### Scenario: The owner turns it on again

- **GIVEN** the machines' load turned off and «linux-box» connected
- **WHEN** the owner turns «Carga de las máquinas» on
- **THEN** the hub reads «linux-box» at once and again 1 second later, and its load values show on its line

#### Scenario: A hub from before

- **GIVEN** a hub whose saved settings say nothing about the machines' load
- **WHEN** it starts
- **THEN** the machines' load is on, read every 5 seconds
