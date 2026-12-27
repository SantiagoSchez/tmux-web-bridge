# Spec Delta

## MODIFIED Requirements

### Requirement: With a mouse a drop-down opens the panel's own list

On a device with a mouse, every drop-down of the panel SHALL open, when clicked, a list drawn by the panel in the style of the «⋯» menus, with its options and the chosen one marked, and SHALL never open the system's list. Choosing an option SHALL close the list and set it. A click outside the list SHALL close it without changing anything. When the drop-down's value matches none of its options, the closed drop-down SHALL show no option and its list SHALL mark none, as the system's picker does.

#### Scenario: The machine of a task

- **GIVEN** the task form open on a computer with a mouse, with the machines «mac» and «linux-box»
- **WHEN** the owner clicks the machine drop-down and then «linux-box»
- **THEN** the panel's own list opens with «mac» marked, closes on the click, and the form's machine is «linux-box»

#### Scenario: Closing without choosing

- **GIVEN** a drop-down's list open on a computer, with «mac» chosen
- **WHEN** the owner clicks outside the list
- **THEN** the list closes and «mac» is still chosen

#### Scenario: A machine removed since

- **GIVEN** an automation saved for the machine «viejo», removed since, open for editing on a computer with a mouse, with the machines «mac» and «linux-box»
- **WHEN** the owner looks at its machine drop-down and opens it
- **THEN** the drop-down shows «viejo (sin conexión)», its list marks it, and the automation keeps «viejo» until the owner picks another machine

### Requirement: On a touch screen a drop-down opens the system's picker

On a device whose main pointer is a finger (a phone, a tablet), every drop-down of the panel SHALL open the system's own picker, with the same options, the same chosen one and the same effect as the panel's list. The one exception SHALL be a drop-down whose options carry a drawing, which the system's picker cannot show.

#### Scenario: On a phone

- **GIVEN** the task form open on a phone
- **WHEN** the owner taps the folder drop-down
- **THEN** the phone's own picker opens with the folders of every connected machine
