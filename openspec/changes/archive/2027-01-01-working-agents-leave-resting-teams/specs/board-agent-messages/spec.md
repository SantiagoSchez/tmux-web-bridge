# Spec Delta

## MODIFIED Requirements

### Requirement: An agent with a message that waits goes to «Te esperan»

An agent in Doing with a message that waits for the owner's decision SHALL be in «Te esperan», though it works, and SHALL count among who waits. Its card SHALL keep the label of its own state. In a team it SHALL leave the gap of an agent that waits, which says that it wants to send a message when it waits for nothing else. It SHALL go back to its place once no message of it waits, unless it waits for another reason.

#### Scenario: An agent at work

- **GIVEN** the agent of «checkout» in «Trabajando», which no rule allows to write to «tests»
- **WHEN** it sends a message to «tests» and goes on working
- **THEN** its card goes to «Te esperan», says «Trabajando» and is blue, and the header counts one more that waits

#### Scenario: An agent of a team

- **GIVEN** «plan», at work, opened «api» and «tests», which work
- **WHEN** a message of «tests» starts to wait
- **THEN** «tests» has a card in «Te esperan», and the team of «plan» shows its gap, which says «quiere enviar un mensaje», and counts «1 te espera, 1 trabajando»

#### Scenario: An orchestrator

- **GIVEN** «plan» in «Trabajando» with «api» at work and «docs» at rest in its team
- **WHEN** a message of «plan» starts to wait
- **THEN** its card goes to «Te esperan» with the row of «docs» and a gap for «api», which has a card in «Trabajando»

#### Scenario: Several messages

- **GIVEN** «checkout» in «Te esperan» with two messages that wait, to «tests» and to «docs»
- **WHEN** the owner accepts the first one
- **THEN** its card stays in «Te esperan» with the second one, and goes back once the owner decides it

#### Scenario: It also asks

- **GIVEN** «checkout» asks a question and has a message that waits
- **WHEN** the owner accepts the message
- **THEN** its card stays in «Te esperan» with the question

#### Scenario: Every device alike

- **GIVEN** the card of «checkout» got to «Te esperan» for a message five minutes ago
- **WHEN** the owner opens the board on another device
- **THEN** the card is in «Te esperan», in the place of five minutes ago
