# Spec Delta

## ADDED Requirements

### Requirement: The machines sit in a block at the foot of the list

After the spaces, the side list SHALL hold a «Máquinas» block with one row per machine, in the machines' order. Its title SHALL fold and unfold it, each device SHALL remember which, and it SHALL start unfolded. Folded, it SHALL say how many machines are connected. It SHALL show unless the panel has a single machine and it is connected.

#### Scenario: Folded with every machine connected

- **GIVEN** three connected machines
- **WHEN** the owner folds «Máquinas»
- **THEN** the title reads «Máquinas» and «3 conectadas», and no machine row shows

#### Scenario: Folded with a machine without connection

- **GIVEN** three machines, one of them without connection, and the block folded
- **WHEN** the side list shows it
- **THEN** it says «2 de 3 conectadas»

#### Scenario: Remembered on the device

- **GIVEN** the block folded on a phone
- **WHEN** the owner opens the panel again on that phone
- **THEN** the block is folded there, and as it was on the other devices

#### Scenario: A single machine without connection

- **GIVEN** the hub with only «linux-box», without connection
- **WHEN** the side list shows it
- **THEN** the «Máquinas» block shows with the row of «linux-box»

### Requirement: A machine's row holds its name, its line and its menu

A machine's row of the «Máquinas» block SHALL hold the status dot, the name with the machine's line under it, and one button, «⋯», that opens the machine's menu. That menu SHALL still offer «Nuevo espacio», which opens the dialog with that machine's folders alone. A name longer than the room left SHALL be cut with «…».

#### Scenario: A connected machine with a long name

- **GIVEN** several machines, among them the connected machine «linux-box-with-a-long-name» with 3 spaces
- **WHEN** the side list shows its row
- **THEN** the row shows the dot, the name, cut with «…» if it does not fit, its line and its «⋯», and no space count

#### Scenario: A new space on one machine

- **GIVEN** the connected machines «linux-box» and «mac», both with folders
- **WHEN** the owner opens the «⋯» of «mac» and chooses «Nuevo espacio»
- **THEN** the dialog opens with the folders of «mac» only

### Requirement: The line of a machine's row takes no tap from its menu button

The line under a machine's name SHALL NOT take a tap or a click from the row's «⋯», over the whole of the button.

#### Scenario: A tap on the bottom of a button

- **GIVEN** «linux-box» connected, with its line «CPU 23 % · Mem 61 %» under its name
- **WHEN** the owner taps the bottom edge of its «⋯»
- **THEN** the menu of «linux-box» opens, and the load detail does not show

## MODIFIED Requirements

### Requirement: The line under the name tells the machine's state

In a machine's row, the line under the name SHALL show the load values of a connected machine with a reading; «conectada» for a connected one without; «conectando…» while connecting; and «sin conexión» when offline, followed, from the first minute on, by how long it has been so («sin conexión hace 3 min»). It SHALL show no space count.

#### Scenario: A connected machine with a reading

- **GIVEN** several machines, among them «linux-box» with 3 spaces at 23 % CPU and 61 % memory
- **WHEN** the side list shows it
- **THEN** the line under «linux-box» shows «CPU 23 % · Mem 61 %»

#### Scenario: The load turned off

- **GIVEN** every load value hidden, and «linux-box» connected with 3 spaces
- **WHEN** the side list shows it
- **THEN** the line under «linux-box» reads «conectada»

#### Scenario: One space

- **GIVEN** «linux-box» connected with one space and no reading yet
- **WHEN** the side list shows it
- **THEN** the line under «linux-box» reads «conectada»

#### Scenario: A machine connecting

- **GIVEN** the machine «mac» connecting
- **WHEN** the side list shows it
- **THEN** the line under «mac» reads «conectando…»

#### Scenario: A machine offline

- **GIVEN** the machine «mac», which lost its connection 3 minutes ago
- **WHEN** the side list shows it
- **THEN** the line under «mac» reads «sin conexión hace 3 min»

### Requirement: An offline machine's error shows from its line

When an offline machine has an error, its «sin conexión» SHALL be marked as holding more, SHALL show the error when the mouse rests on it, and SHALL show it as an error notice when tapped on a touch screen.

#### Scenario: The mouse rests on «sin conexión»

- **GIVEN** «mac» offline with the error «ssh: connect timed out»
- **WHEN** the mouse rests on its «sin conexión»
- **THEN** the error «ssh: connect timed out» shows

#### Scenario: A tap on a phone

- **GIVEN** the panel on a phone, with «mac» offline with the error «ssh: connect timed out»
- **WHEN** the owner taps its «sin conexión»
- **THEN** an error notice shows «mac: ssh: connect timed out»

### Requirement: The single-machine view keeps its title

When the panel has a single machine and it is connected, the side list SHALL show no «Máquinas» block: the machine's «⋯» SHALL sit beside «Espacios», after the other two buttons, and the line under the title SHALL show only the load values, or nothing without a reading.

#### Scenario: A single machine with a reading

- **GIVEN** the hub with only the connected machine «linux-box», with 3 spaces at 23 % CPU
- **WHEN** the side list shows it
- **THEN** the line under «Espacios» reads «CPU 23 %», the title row ends with the machine's «⋯», and no «Máquinas» block shows

## REMOVED Requirements

### Requirement: A machine's head holds only its name and its buttons

**Reason**: The spaces are no longer listed under their machine, so there is no head to fold, no count of notices for a folded machine and no «Nuevo espacio» or «Programar mensaje» per machine.
**Migration**: «A machine's row holds its name, its line and its menu» takes its place, in the «Máquinas» block.

### Requirement: The line under the head takes no tap from the head's buttons

**Reason**: The row that replaces the head has a single button, and its name folds nothing.
**Migration**: «The line of a machine's row takes no tap from its menu button» takes its place.
