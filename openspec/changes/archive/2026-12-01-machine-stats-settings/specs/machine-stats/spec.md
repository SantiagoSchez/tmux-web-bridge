## RENAMED Requirements

- FROM: `### Requirement: The hub reads each connected machine's load every 5 seconds`
- TO: `### Requirement: The hub reads each connected machine's load at the chosen interval`

## MODIFIED Requirements

### Requirement: The hub reads each connected machine's load at the chosen interval

While the machines' load is on and a machine is connected, the hub SHALL read its load at the interval of the hub's settings (5 seconds unless the owner chose another) and send it to every open panel as a `MachineStats`. The first reading after the machine connects SHALL be followed by another one 1 second later, so that the CPU use is known without waiting a whole interval. A machine that is not connected SHALL NOT be read.

#### Scenario: A connected machine

- **GIVEN** the machine «linux-box» connected to the hub, with the interval at 5 seconds
- **WHEN** 5 seconds pass after its last reading
- **THEN** the hub reads its load again and every open panel receives the new reading

#### Scenario: A longer interval

- **GIVEN** the machine «linux-box» connected to the hub, with the interval at 30 seconds
- **WHEN** 5 seconds pass after its last reading
- **THEN** the hub does not read it yet, and reads it once 30 seconds have passed

#### Scenario: A machine connects

- **GIVEN** the machine «linux-box» that has just connected
- **WHEN** the hub takes its first reading
- **THEN** it takes a second one 1 second later, and the panels receive the CPU use from that second reading

#### Scenario: A machine disconnects

- **GIVEN** the machine «mac» shown with its load
- **WHEN** the hub loses its connection to it
- **THEN** the hub stops reading it and every open panel stops showing its load

### Requirement: A value the machine cannot give is left out alone

Each value of a reading (CPU use, memory, temperature, cores, processes) that the machine cannot give SHALL be left out without dropping the others. A reading that fails as a whole (an error or more than its time limit) SHALL leave the last reading shown, and the load SHALL stop showing once no reading has succeeded for 30 seconds or for two intervals, whichever is longer.

#### Scenario: A container without sensors

- **GIVEN** a Linux container that exposes no CPU sensor
- **WHEN** its reading arrives
- **THEN** it carries the CPU use, the memory, the cores and the processes, and no temperature

#### Scenario: One reading times out

- **GIVEN** the machine «linux-box» shown with «CPU 23 %»
- **WHEN** its next reading takes longer than its time limit
- **THEN** «CPU 23 %» keeps showing, and the machine keeps working in the panel

#### Scenario: Readings fail for 30 seconds

- **GIVEN** the machine «linux-box», connected, read every 5 seconds, whose readings keep failing
- **WHEN** 30 seconds pass since its last successful reading
- **THEN** the panels stop showing its load

#### Scenario: One reading fails with a 60 second interval

- **GIVEN** the machine «linux-box», connected, read every 60 seconds
- **WHEN** the reading 60 seconds after its last successful one fails
- **THEN** its load keeps showing, and stops showing only when the reading 120 seconds after that last success fails too

## ADDED Requirements

### Requirement: The owner turns the machines' load on or off

The hub's settings SHALL hold whether the machines' load is on, on by default, the same for every device. While it is off, the hub SHALL NOT read any machine's load, every open panel SHALL stop showing every load line and its detail, and a panel that opens SHALL receive no load. When it is turned on, the hub SHALL read each connected machine at once, as if it had just connected.

#### Scenario: The owner turns it off

- **GIVEN** the machines «linux-box» and «mac» shown with their load
- **WHEN** the owner turns «Carga de las máquinas» off in Ajustes › Máquinas
- **THEN** the hub reads neither machine any more, and every open panel stops showing both load lines

#### Scenario: A panel opens while it is off

- **GIVEN** the machines' load turned off
- **WHEN** the owner opens the panel on another device
- **THEN** no machine shows a load line, and «Carga de las máquinas» shows off

#### Scenario: A machine connects while it is off

- **GIVEN** the machines' load turned off and the machine «mac» without connection
- **WHEN** «mac» connects
- **THEN** the hub does not read its load

#### Scenario: The owner turns it on again

- **GIVEN** the machines' load turned off and «linux-box» connected
- **WHEN** the owner turns «Carga de las máquinas» on
- **THEN** the hub reads «linux-box» at once and again 1 second later, and its load line shows

#### Scenario: A hub from before

- **GIVEN** a hub whose saved settings say nothing about the machines' load
- **WHEN** it starts
- **THEN** the machines' load is on, read every 5 seconds

### Requirement: The owner chooses how often the load is read

The hub's settings SHALL hold the reading interval, one of 2, 5, 10, 30 or 60 seconds, 5 by default, the same for every device; any other value SHALL be ignored. Ajustes › Máquinas SHALL offer the five intervals while the machines' load is on.

#### Scenario: A value not offered

- **GIVEN** the interval at 5 seconds
- **WHEN** a device sends an interval of 7 seconds
- **THEN** the interval stays at 5 seconds

#### Scenario: The choice hides while the load is off

- **GIVEN** the machines' load turned off
- **WHEN** the owner opens Ajustes › Máquinas
- **THEN** «Carga de las máquinas» shows off and «Cada cuánto se lee» does not show

### Requirement: A new interval applies to the reading already waiting

When the interval changes, the reading already waiting SHALL become due the new interval after the end of the last reading, or at once when that moment has passed. The second reading 1 second after a machine connects SHALL keep its second, and a reading under way SHALL be followed by the next one at the new interval.

#### Scenario: A shorter interval

- **GIVEN** «linux-box» read every 60 seconds, its last reading ended 10 seconds ago
- **WHEN** the owner chooses 2 seconds
- **THEN** the hub reads it at once, and every 2 seconds after that reading

#### Scenario: A longer interval

- **GIVEN** «linux-box» read every 5 seconds, its last reading ended 1 second ago
- **WHEN** the owner chooses 30 seconds
- **THEN** the hub reads it 29 seconds later, not 4

#### Scenario: A new interval right after a machine connects

- **GIVEN** «linux-box» that has just connected, its first reading done and the second one due 1 second later
- **WHEN** the owner chooses 30 seconds
- **THEN** the hub still takes the second reading 1 second after the first, and the next one 30 seconds after that

#### Scenario: A new interval while a reading runs

- **GIVEN** «linux-box» read every 5 seconds, with a reading under way
- **WHEN** the owner chooses 30 seconds and that reading then ends
- **THEN** the hub reads it again 30 seconds later, not 5
