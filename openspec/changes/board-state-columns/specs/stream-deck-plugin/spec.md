# stream-deck-plugin Specification Delta

## MODIFIED Requirements

### Requirement: The tasks key counts the board's open tasks

A «Tareas» key SHALL show how many tasks the «Tareas» board holds in Inbox («En cola») and how many in Doing («En marcha»), each with those words. A press SHALL open the board (`#/tasks`) in the panel.

#### Scenario: Queued and running tasks

- **GIVEN** the status counts 3 tasks in Inbox and 2 in Doing
- **WHEN** a «Tareas» key shows it, and the owner presses it
- **THEN** the key shows «En cola 3» and «En marcha 2», and the panel opens `https://<hub>/#/tasks`

### Requirement: A key leaves its label to the owner's title

The owner's title SHALL be drawn only by the Stream Deck app, as the owner styles it, and shown by default. While a key's title is not blank and «Mostrar título» is on, the key SHALL leave out its own label (the machine's name, «Tareas», a single account's alias, a shortcut's folder) and keep its values. Otherwise the key SHALL show its label.

#### Scenario: A machine key renamed

- **GIVEN** a «Máquina» key set to `dev-box`, connected with CPU 37 and memory 75
- **WHEN** the owner types «Server» in the key's title field, with «Mostrar título» on
- **THEN** the key shows CPU 37 % and memory 75 %, and no longer shows `dev-box`

#### Scenario: A tasks key renamed

- **GIVEN** a «Tareas» key and a status with 3 tasks in Inbox and 2 in Doing
- **WHEN** the owner types «Cola» in the key's title field, with «Mostrar título» on
- **THEN** the key shows «En cola 3» and «En marcha 2», and no longer shows «Tareas»

#### Scenario: The title hidden

- **GIVEN** a «Máquina» key set to `dev-box` with the title «Server»
- **WHEN** the owner turns «Mostrar título» off
- **THEN** the key shows `dev-box` again

#### Scenario: The title cleared

- **GIVEN** a «Máquina» key set to `dev-box` with the title «Server»
- **WHEN** the owner empties the title field
- **THEN** the key shows `dev-box` again

#### Scenario: The title after another page

- **GIVEN** a «Máquina» key set to `dev-box` with the title «Server» shown
- **WHEN** the owner moves the Stream Deck to another page and back
- **THEN** the key still leaves out `dev-box`

#### Scenario: A disconnected machine with a title

- **GIVEN** a «Máquina» key set to `mac` with the title «Laptop» shown
- **WHEN** the status gives `mac` with status `error`
- **THEN** the key is red and shows «Sin conexión», without `mac`
