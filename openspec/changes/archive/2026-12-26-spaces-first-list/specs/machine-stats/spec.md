# Spec Delta

## MODIFIED Requirements

### Requirement: The list shows a machine's load under its name

For each connected machine with a reading, the line under its name in the «Máquinas» block SHALL show the known values the owner chose to show, in this order and joined by « · »: «CPU n %», «Mem n %», «n °C» and «Disco n %» (the main disk's use), each rounded to a whole number. Under the «Espacios» title, when the list shows a single machine without its name, the line SHALL hold the values alone. A machine with no reading, or not connected, SHALL show no load values.

#### Scenario: A machine with every value

- **GIVEN** the machine «linux-box» with 3 spaces at 23.4 % CPU, 61.2 % memory, 54.3 °C and its main disk at 72.4 %, among several machines
- **WHEN** the side list shows it
- **THEN** under «linux-box» it shows «CPU 23 % · Mem 61 % · 54 °C · Disco 72 %»

#### Scenario: A value left out

- **GIVEN** a Mac without `macmon` with 2 spaces at 12 % CPU, 70 % memory and its data volume at 40 %
- **WHEN** the side list shows it
- **THEN** its line reads «CPU 12 % · Mem 70 % · Disco 40 %»

#### Scenario: A value the owner hid

- **GIVEN** «CPU» unticked and the machine «linux-box» with 3 spaces at 61 % memory, 54 °C and its main disk at 72 %
- **WHEN** the side list shows it
- **THEN** its line reads «Mem 61 % · 54 °C · Disco 72 %»

#### Scenario: A single machine

- **GIVEN** the hub with only the machine «linux-box», shown without its name under «Espacios»
- **WHEN** its reading arrives
- **THEN** its load values show alone under «Espacios»

#### Scenario: A machine without connection

- **GIVEN** the machine «mac» shown as «sin conexión»
- **WHEN** the side list shows it
- **THEN** its line says «sin conexión», with no load values

### Requirement: A tap on the load line shows its detail on a touch screen

On a touch screen, a tap on a machine's load line SHALL show the same detail next to it, without opening anything else. The next tap anywhere SHALL close it.

#### Scenario: A tap on the phone

- **GIVEN** the panel on a phone, with «linux-box» and its load line
- **WHEN** the owner taps the load line
- **THEN** the detail shows next to it and nothing else opens

#### Scenario: A second tap

- **GIVEN** the detail of «linux-box» showing on a phone
- **WHEN** the owner taps anywhere
- **THEN** the detail closes
