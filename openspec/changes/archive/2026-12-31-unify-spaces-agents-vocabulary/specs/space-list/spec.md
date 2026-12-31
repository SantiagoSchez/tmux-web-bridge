# Spec Delta

## MODIFIED Requirements

### Requirement: What follows the list follows its order

Wherever the panel lists windows or panes of several spaces (the panes of «Pendientes» in the same state, the results of the search in «Abiertos», the windows view and the jump to the next pane of a state from the usage strip), it SHALL order them by the number of their space in the side list, not by machine.

#### Scenario: The windows view

- **GIVEN** the list «1 shop» on «linux-box», «2 my-app» on «mac», «3 api» on «linux-box»
- **WHEN** the owner opens the windows view
- **THEN** the windows of «shop» come first, then those of «my-app», then those of «api»

#### Scenario: Two agents that ask

- **GIVEN** the same list, with an agent asking in «api» and another in «my-app»
- **WHEN** the owner looks at «Pendientes»
- **THEN** the card of «my-app» comes before the card of «api»
