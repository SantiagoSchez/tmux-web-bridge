## ADDED Requirements

### Requirement: The status route gives each pane's palette

`GET /api/status` SHALL give each listed pane the number of its space's mascot palette, 1 to 20, and 1 for a space that never chose one, so a client draws the pane's mascot as the panel does.

#### Scenario: A space with a palette

- **GIVEN** the connected machine `dev-box`, whose space «shop» has palette 7 and holds pane `%12` in state question
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** pane `%12` carries palette 7

#### Scenario: A space that never chose one

- **GIVEN** the connected machine `dev-box`, whose space «blog» never chose a palette and holds pane `%20` in state busy
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** pane `%20` carries palette 1
