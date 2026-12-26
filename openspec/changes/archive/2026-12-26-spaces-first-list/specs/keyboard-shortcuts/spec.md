# Spec Delta

## MODIFIED Requirements

### Requirement: The number shortcuts stay fixed

The families Ctrl+1…9 (window N of the space), Ctrl+Shift+1…9 (space N) and Ctrl+Shift+Alt+1…9 (machine N) SHALL keep their keys, and the settings SHALL list them without a way to change them. Space N SHALL be the one with that number in the side list, on any machine, and machine N the one in that place of «Máquinas». A number whose space does not show SHALL open nothing.

#### Scenario: Listed, fixed

- **GIVEN** the «Atajos» section open
- **WHEN** the owner looks at the row of Ctrl+1…9
- **THEN** it shows its keys and has no «Cambiar» button

#### Scenario: A space of another machine

- **GIVEN** the list «1 shop» on «linux-box» and «2 my-app» on «mac», with «shop» open
- **WHEN** the owner presses Ctrl+Shift+2
- **THEN** «my-app» opens

#### Scenario: The number of a space out of reach

- **GIVEN** the list «1 shop», «3 api», since the space numbered 2 is on a machine without connection
- **WHEN** the owner presses Ctrl+Shift+2 and then Ctrl+Shift+3
- **THEN** the first opens nothing and the second opens «api»
