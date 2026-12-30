# Spec Delta

## ADDED Requirements

### Requirement: The row of an agent in a team says the other agents of its window

The row of an agent in a team (`agent-families`) SHALL say, on the card and in the detail, what the section «También en la ventana» of its card would: the name and the state of every other agent of its window, in text and with no mascots. Those agents SHALL NOT take the row out of its team. While the machine does not answer, the row SHALL keep what the panel last knew.

#### Scenario: Another agent beside a launched task in a team

- **GIVEN** «plan» launched «tests», which works in its team, and Antigravity, which the owner opened beside it in the same window
- **WHEN** Antigravity asks a question
- **THEN** «tests» stays a row of «plan», at work, and the row says «También en la ventana: Antigravity, te pregunta»
- **AND** the row of «tests» in the detail of «plan» says it too

#### Scenario: The machine of that window disconnects

- **GIVEN** the row of «tests» that says «También en la ventana: Antigravity, te pregunta»
- **WHEN** its machine stops answering
- **THEN** the row is dimmed and still says it
