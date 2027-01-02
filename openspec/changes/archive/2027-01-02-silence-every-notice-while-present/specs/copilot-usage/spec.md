# Spec Delta

## MODIFIED Requirements

### Requirement: A Copilot warning nobody received is sent later

A warning SHALL count as sent once a browser accepted it. While notifications are muted, in the quiet schedule or accepted by no browser, the hub SHALL try again at each later reading, with the furthest threshold reached then.

#### Scenario: Reached during the quiet schedule

- **GIVEN** the quiet schedule is on and `octo-dev` reaches 90 %
- **WHEN** the schedule ends and the hub reads `octo-dev` again, at 93 %
- **THEN** a push says that `octo-dev` used 90 % of the month, and none was sent before

#### Scenario: A push service that never answers

- **GIVEN** `octo-dev` reaches 90 % and the push service takes the connection and never answers
- **WHEN** the time limit of the push passes
- **THEN** the hub gives the push up as not accepted, and goes on reading the accounts every 10 minutes

#### Scenario: The month ends first

- **GIVEN** a warning of `octo-dev` was held back and the month's reset passes before any new reading
- **WHEN** the hub reads other machines
- **THEN** it sends no warning about the month that ended

#### Scenario: Reached with the app in view

- **GIVEN** the owner works at a computer with the app in view and notifications on, and has them on in a phone too
- **WHEN** `octo-dev` reaches 90 %
- **THEN** one push goes to the computer and none to the phone
- **AND** later readings below the next threshold send nothing
