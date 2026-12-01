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
