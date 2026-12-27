# Spec Delta

## ADDED Requirements

### Requirement: The dialog shows the load of each machine

The extension's dialog SHALL show, for each machine it offers, its tasks in course against its limit, as the hub gives them when the dialog opens. When the chosen machine is at its limit or over it, the dialog SHALL show the count in red and say so in words, and SHALL still let the owner press «A la cola» and «Ejecutar ya». With a hub that does not give those numbers, it SHALL show only the machine's name.

#### Scenario: Choosing a machine

- **GIVEN** «linux-box» with 3 tasks in course and a limit of 10
- **WHEN** the owner opens the dialog on a Trello card
- **THEN** the machine field offers «linux-box · 3/10 en curso»

#### Scenario: Over the limit

- **GIVEN** «linux-box» with 12 tasks in course and a limit of 10, chosen in the dialog
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** «12/10 en curso» was shown in red before, and the task launches

#### Scenario: An older hub

- **GIVEN** a hub that gives no load
- **WHEN** the owner opens the dialog
- **THEN** the machine field offers «linux-box» alone, and nothing says that a number is missing
