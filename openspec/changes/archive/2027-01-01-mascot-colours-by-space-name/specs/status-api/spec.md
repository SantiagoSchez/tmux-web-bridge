# Spec Delta

## MODIFIED Requirements

### Requirement: The status route gives each pane's palette

`GET /api/status` SHALL give each listed pane the number of the mascot palette chosen for the name of its space, 1 to 20, and 1 for a name that has none, so a client draws the pane's mascot as the panel does.

#### Scenario: A space with a palette

- **GIVEN** the connected machine `dev-box`, whose space «shop» has palette 7 and holds pane `%12` in state question
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** pane `%12` carries palette 7

#### Scenario: A space that never chose one

- **GIVEN** the connected machine `dev-box`, whose space «blog» holds pane `%20` in state busy, and no palette chosen for «blog» on any machine
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** pane `%20` carries palette 1

#### Scenario: The same space on another machine

- **GIVEN** the connected machines `dev-box` and `mac`, each with a space «shop» that holds a pane in state busy, and palette 7 chosen for «shop» from `dev-box`
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** both panes carry palette 7
