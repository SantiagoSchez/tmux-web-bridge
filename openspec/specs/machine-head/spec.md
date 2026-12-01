# machine-head Specification

## Purpose

What a machine's head shows in the side list, and the small line under it: the machine's name with its buttons, then its state (its spaces, connecting or offline), so that the name keeps all the room the sidebar leaves it.

## Requirements

### Requirement: A machine's head holds only its name and its buttons

When the side list shows a machine by its name, its head SHALL hold the fold chevron, the status dot, the name, the count of pending notices while the machine is folded, and its buttons. It SHALL NOT hold the machine's state (its space count, «conectando…», «sin conexión»). A name longer than the room left SHALL still be cut with «…».

#### Scenario: A connected machine with a long name

- **GIVEN** several machines, among them the connected machine «linux-box-with-a-long-name» with 3 spaces
- **WHEN** the side list shows it
- **THEN** its head shows the chevron, the dot, «linux-box-with-a-long-name» and its buttons, and no space count

#### Scenario: A folded machine with pending notices

- **GIVEN** the machine «linux-box» folded, with 2 pending notices
- **WHEN** the side list shows it
- **THEN** its head shows the pending count «2» after the name

### Requirement: The line under the head takes no tap from the head's buttons

The line under a machine's head SHALL NOT take a tap or a click from any of the head's buttons, over the whole of each button. Beside its text, it SHALL NOT take one from the name's button either.

#### Scenario: A tap on the bottom of a button

- **GIVEN** «linux-box» connected, with its line «⧉ 3 · CPU 23 % · Mem 61 %» under its name, where ⧉ is the spaces icon
- **WHEN** the owner taps the bottom edge of its «Nuevo espacio» button
- **THEN** the new space dialog opens for «linux-box», and the load detail does not show

#### Scenario: A tap beside a short line

- **GIVEN** every load value hidden, and «linux-box» connected with the line «⧉ 3»
- **WHEN** the owner taps the bottom of the head, to the right of «⧉ 3» and left of the buttons
- **THEN** «linux-box» folds

### Requirement: The line under the name tells the machine's state

Under the head of a machine shown by its name, the side list SHALL show one small line that starts with its state: when connected, the spaces icon and the number of spaces («⧉ 3»), which a screen reader reads as «N espacios» («1 espacio» for one); «conectando…» while connecting; «sin conexión» when offline. A connected machine with a load reading SHALL go on with the load values after « · ». A connected machine without one SHALL show the space count alone. The line SHALL show whether the machine is folded or not.

#### Scenario: A connected machine with a reading

- **GIVEN** several machines, among them «linux-box» with 3 spaces at 23 % CPU and 61 % memory
- **WHEN** the side list shows it
- **THEN** the line under «linux-box» shows the spaces icon and «3 · CPU 23 % · Mem 61 %», and a screen reader reads «3 espacios · CPU 23 % · Mem 61 %»

#### Scenario: The load turned off

- **GIVEN** every load value hidden, and «linux-box» connected with 3 spaces
- **WHEN** the side list shows it
- **THEN** the line under «linux-box» shows the spaces icon and «3»

#### Scenario: One space

- **GIVEN** «linux-box» connected with one space and no reading yet
- **WHEN** the side list shows it
- **THEN** the line under «linux-box» shows the spaces icon and «1», and a screen reader reads «1 espacio»

#### Scenario: A machine connecting

- **GIVEN** the machine «mac» connecting
- **WHEN** the side list shows it
- **THEN** the line under «mac» reads «conectando…»

#### Scenario: A machine offline

- **GIVEN** the machine «mac» offline
- **WHEN** the side list shows it
- **THEN** the line under «mac» reads «sin conexión»

### Requirement: An offline machine's error shows from its line

When an offline machine has an error, its «sin conexión» SHALL be marked as holding more, SHALL show the error when the mouse rests on it, and SHALL show it as an error notice when tapped on a touch screen. The tap SHALL NOT fold or unfold the machine.

#### Scenario: The mouse rests on «sin conexión»

- **GIVEN** «mac» offline with the error «ssh: connect timed out»
- **WHEN** the mouse rests on its «sin conexión»
- **THEN** the error «ssh: connect timed out» shows

#### Scenario: A tap on a phone

- **GIVEN** the panel on a phone, with «mac» offline with the error «ssh: connect timed out»
- **WHEN** the owner taps its «sin conexión»
- **THEN** an error notice shows «mac: ssh: connect timed out» and the machine stays as it was

### Requirement: The single-machine view keeps its title

When the side list shows a single connected machine without its name, under the title «Espacios», the line under the title SHALL show only the load values, with no space count.

#### Scenario: A single machine with a reading

- **GIVEN** the hub with only the connected machine «linux-box», with 3 spaces at 23 % CPU
- **WHEN** the side list shows it
- **THEN** the line under «Espacios» reads «CPU 23 %»
