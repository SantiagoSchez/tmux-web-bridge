## MODIFIED Requirements

### Requirement: The orchestrator's card shows its agents

The card of an agent that opened others SHALL hold them as its team: a row per agent, under the one that opened it and in the order they were opened, with its mascot, its window, its state and for how long, the progress of its change, its machine and its branch. An agent in a row SHALL have no card of its own. The detail SHALL show the same rows under «Sus agentes». Pressing a row SHALL open that agent's detail, and pressing the message it carries, its conversation.

#### Scenario: Agents on two machines

- **GIVEN** «plan» opened five agents on `linux-box` and `mac`: three work, one asks for permission and one finished
- **WHEN** the owner looks at the card of «plan»
- **THEN** it shows «5 agentes: 1 te espera, 1 ha terminado, 3 trabajando», a row for each one that works and a gap for each of the other two

#### Scenario: An agent opened by one of its agents

- **GIVEN** «plan» opened «api», and «api» opened «api-tests»
- **WHEN** the owner looks at the card of «plan»
- **THEN** it counts two agents, with the row of «api-tests» under the one of «api»

#### Scenario: Opening an agent from the detail

- **GIVEN** the detail of «plan» is open
- **WHEN** the owner presses the row of «tests»
- **THEN** the detail of «tests» opens

#### Scenario: An orchestrator at rest

- **GIVEN** «plan» in «En reposo» opened «tests», which works
- **WHEN** the owner looks at the board
- **THEN** the card of «plan» in «En reposo» has the row of «tests», at work, and «Trabajando» has no card for it

#### Scenario: A row on the card

- **GIVEN** the team of «plan» on its card
- **WHEN** the owner presses the row of «tests»
- **THEN** the detail of «tests» opens, not the one of «plan»

#### Scenario: A queued agent

- **GIVEN** «plan» launched «docs», which waits in the queue in the second place
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «docs» says that it is in the queue, and its place

#### Scenario: A message on a row

- **GIVEN** the row of «tests» shows the last message it received
- **WHEN** the owner presses the message
- **THEN** the conversation of «tests» with its sender opens, and not the detail of «tests»
