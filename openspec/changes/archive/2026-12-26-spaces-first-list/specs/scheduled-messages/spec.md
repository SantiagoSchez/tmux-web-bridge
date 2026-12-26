# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Each machine in the sidebar opens the scheduling form`
- TO: `### Requirement: The list's head opens the scheduling form`

## MODIFIED Requirements

### Requirement: The list's head opens the scheduling form

The side list SHALL have one button, beside the one that opens a new space, that opens the scheduling form. The form SHALL start on the machine of the open window, connected or not; with none open, on the first connected machine, or on the first of all when none is connected. The owner SHALL be able to choose another there.

#### Scenario: The sidebar button

- **GIVEN** the machines «linux-box» and «mac», with a window of «mac» open
- **WHEN** the owner presses the scheduling button in the side list
- **THEN** the form opens with «mac» as its machine

#### Scenario: No window open

- **GIVEN** the machines «linux-box» and «mac», in this order, and no window open
- **WHEN** the owner presses the scheduling button in the side list
- **THEN** the form opens with «linux-box» as its machine

#### Scenario: The machine of the open window without connection

- **GIVEN** the machines «linux-box» and «mac», with a window of «mac» open and «mac» without connection
- **WHEN** the owner presses the scheduling button in the side list
- **THEN** the form opens with «mac» as its machine

#### Scenario: The first machine without connection

- **GIVEN** «linux-box» without connection, listed before the connected «mac», and no window open
- **WHEN** the owner presses the scheduling button in the side list
- **THEN** the form opens with «mac» as its machine
