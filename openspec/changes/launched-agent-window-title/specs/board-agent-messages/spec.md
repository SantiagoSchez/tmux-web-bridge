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

#### Scenario: twb could not start the agent it opened again

- **GIVEN** two windows «tests» ran an agent each, the first closed, and twb opened it again for a message and could not start its agent
- **WHEN** the owner looks at the card of the second
- **THEN** that card does not show the message

## MODIFIED Requirements

### Requirement: A message finds the cards of its two agents

Each end of a message SHALL be the card of the window it names. When no card has it, or its card is done or lost its window and tmux started again, it SHALL be the only card in use on its machine with the same space and window names, unless it may be another agent's, and with none the card it had. An end with no card SHALL still have its name in the message and its part in the conversation. Two agents of one window share its card, where their messages SHALL show with no envelope.

#### Scenario: A sender that is gone

- **GIVEN** the card of «tests» shows a message of «checkout», whose card is no longer on the board
- **WHEN** the owner presses it
- **THEN** the conversation opens with the messages of both, and says that «checkout» is not on the board any more

#### Scenario: A sender with no card

- **GIVEN** a message waits whose sender has no card on the board
- **WHEN** the owner looks at the board
- **THEN** the message is in «Pendientes» only

#### Scenario: A sender in «Hechas»

- **GIVEN** a message of «checkout» waits, and its window closes
- **WHEN** the owner looks at the board
- **THEN** its card is in «Hechas», shows the message with its decisions, and does not count among who waits

#### Scenario: A sender done in its team

- **GIVEN** «tests», of the team of «plan», is done and left a message that waits
- **WHEN** the owner shows the done agents of the team
- **THEN** the row of «tests» shows the message with its decisions

#### Scenario: tmux started again

- **GIVEN** «tests» received a message, and tmux started again on its machine and restored its window
- **WHEN** the board has the new card of «tests», and the old one in «Hechas»
- **THEN** the new card shows the message, and the old one does not

#### Scenario: A sender that comes back with tmux

- **GIVEN** a message of «checkout» waits, and tmux started again on its machine and restored its window
- **WHEN** the board has the new card of «checkout»
- **THEN** the new card goes to «Te esperan» with the message and its decisions, and the old one stays in «Hechas» without it

#### Scenario: A launched agent that comes back with tmux

- **GIVEN** a message of «api», a task launched from twb, waits, and after tmux starts again the hub cannot find the window of the task
- **WHEN** the board has a card for the restored window of «api»
- **THEN** that card has the message and its decisions

#### Scenario: Another window of the same name

- **GIVEN** «tests» received a message and its window closed, with its card in «Hechas»
- **WHEN** the owner opens another window with the same name on the same tmux server
- **THEN** its new card has no message, and the one in «Hechas» keeps its own
