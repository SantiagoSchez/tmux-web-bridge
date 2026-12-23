# Spec Delta

## ADDED Requirements

### Requirement: A drop-down whose options carry a drawing opens the panel's list everywhere

A drop-down whose options carry a drawing (the agent selector with «Mascotas de los agentes» on) SHALL open the panel's own list on a touch screen too, with each drawing beside its option's text, each option at least 44 px high, and SHALL show the chosen option's drawing when closed. On a phone, the back button SHALL close only the open list. With no drawing to show, it SHALL follow the rule of every other drop-down.

#### Scenario: The agent selector on a phone

- **GIVEN** «Nuevo espacio» open on a phone, with «Mascotas de los agentes» on
- **WHEN** the owner taps the agent selector
- **THEN** the panel's own list opens with each agent's mascot beside its name, each option at least 44 px high
- **AND** a tap on one chooses it and closes the list

#### Scenario: A tap outside on a phone

- **GIVEN** the list of the agent selector open on a phone, with Claude Code chosen
- **WHEN** the owner taps a folder of the dialog, outside the list
- **THEN** the list closes, Claude Code is still chosen, and no folder opens

#### Scenario: The back button with the list open

- **GIVEN** the list of the agent selector open in «Nuevo espacio» on a phone
- **WHEN** the owner presses the phone's back button
- **THEN** the list closes without choosing and the dialog stays open
- **AND** a second press closes the dialog

#### Scenario: Without mascots on a phone

- **GIVEN** «Mascotas de los agentes» off on the phone
- **WHEN** the owner taps the agent selector
- **THEN** the phone's own picker opens with the three names

## MODIFIED Requirements

### Requirement: Every drop-down of the panel follows this capability

Every drop-down of the panel SHALL be one of these: the machine and folder of the task form and of every form built on the same launch fields, «Rama base», the folder machine of Ajustes › Carpetas, the address of Ajustes › Máquinas, the key of a keybar button, the automations' hours, the changes view's base branch and the agent selector, as well as any drop-down added later.

#### Scenario: Ajustes › Carpetas

- **GIVEN** Ajustes › Carpetas open on a computer with a mouse
- **WHEN** the owner clicks the machine drop-down
- **THEN** the panel's own list opens with the machines and their number of folders

#### Scenario: The agent selector with a mouse

- **GIVEN** «Nuevo espacio» open on a computer with a mouse
- **WHEN** the owner clicks the agent selector
- **THEN** the panel's own list opens with the three agents and the chosen one marked

### Requirement: On a touch screen a drop-down opens the system's picker

On a device whose main pointer is a finger (a phone, a tablet), every drop-down of the panel SHALL open the system's own picker, with the same options, the same chosen one and the same effect as the panel's list. The one exception SHALL be a drop-down whose options carry a drawing, which the system's picker cannot show.

#### Scenario: On a phone

- **GIVEN** the task form open on a phone
- **WHEN** the owner taps the folder drop-down
- **THEN** the phone's own picker opens with the machine's folders
