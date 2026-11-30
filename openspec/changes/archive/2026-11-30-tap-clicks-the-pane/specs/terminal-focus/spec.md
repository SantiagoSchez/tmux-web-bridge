# Spec Delta

## MODIFIED Requirements

### Requirement: Opening a window leaves the on-screen keyboard as it was on a touch device

On a touch device, opening a window SHALL NOT bring up the on-screen keyboard; a tap on the terminal brings it up only while the pane shows its live end. When the owner has scrolled up to read, a tap SHALL NOT bring up the keyboard.

#### Scenario: Opening a window on the phone

- **GIVEN** the panel on a phone with the on-screen keyboard hidden
- **WHEN** the owner taps window 2 «shell» of «Local · demo» in the list
- **THEN** the panel shows that window and the on-screen keyboard stays hidden

#### Scenario: Tapping the terminal at its live end

- **GIVEN** the panel on a phone with the on-screen keyboard hidden and the pane at its live end
- **WHEN** the owner taps the terminal
- **THEN** the on-screen keyboard comes up

#### Scenario: Tapping the terminal while reading back

- **GIVEN** the panel on a phone with the on-screen keyboard hidden and the pane scrolled up
- **WHEN** the owner taps the terminal
- **THEN** the on-screen keyboard stays hidden
