# Spec Delta

## ADDED Requirements

### Requirement: Another agent of the same name is not an end of the message

The card of a window that was open beside the one a message names, on the same tmux server, is another agent's, and SHALL never be the card of that end, whatever their names. After tmux starts again, no card SHALL be the one of that end by its names when another agent of those names was open beside it.

#### Scenario: Another agent of the same name with no card for the sender

- **GIVEN** two windows «tests» ran an agent each, a message of the first waits, and the first closed and its card was removed from the board
- **WHEN** the owner looks at the board
- **THEN** the card of the second does not show the message, which is in «Pendientes»

#### Scenario: tmux started again with two agents of the same name

- **GIVEN** two windows «tests» ran an agent each, the first received a message, and tmux started again and brought back one «tests»
- **WHEN** the board has the card of the restored window
- **THEN** that card does not show the message
