# Spec Delta

## MODIFIED Requirements

### Requirement: The orchestrator's card shows its agents

The card of an agent that opened others SHALL hold them as its team: a row per agent, under the one that opened it and in the order they were opened, with its mascot, its window, its state and for how long, the progress of its change, its branch and, unless said right above, its machine. An agent in a row SHALL have no card of its own. The detail SHALL show the same rows under «Sus agentes». Pressing a row SHALL open that agent's detail, and pressing the message it carries, its conversation.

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

## ADDED Requirements

### Requirement: A row of a team leaves out the machine of the line above

A row of a team, on the card and under «Sus agentes», SHALL NOT say its machine when its agent is in the same space of the same machine as the one that opened it, and the line of that one says it or leaves it out by this same rule. The card and the head of the detail say theirs; the gap of an agent with a card of its own does not. An agent whose space is not known SHALL say its machine. A row with no machine and no branch SHALL have no line for them.

#### Scenario: An agent in the space of its orchestrator

- **GIVEN** «plan» and «tests», which it opened, in the space «shop» of «linux-box»
- **WHEN** the owner looks at the card of «plan», or at «Sus agentes» in its detail
- **THEN** the row of «tests» says its branch and no machine

#### Scenario: An agent in another space

- **GIVEN** «plan» in the space «shop» of «linux-box», which opened «docs» in the space «api» of «linux-box» and «lint» on «mac»
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «docs» says «linux-box», and the one of «lint», «mac»

#### Scenario: An agent moved to another space

- **GIVEN** «plan» launched «tests» in its space «shop» of «linux-box», and the window of «tests» was moved with tmux to the space «api» of that machine
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «tests» says «linux-box», and it leaves the machine out again once its window is back in «shop»

#### Scenario: An agent opened by one of its agents

- **GIVEN** «plan» on «linux-box», which opened «api» on «mac», which opened «api-tests» in its own space
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «api» says «mac», and the one of «api-tests» says no machine

#### Scenario: Under a gap

- **GIVEN** «plan» opened «api», which waits for the owner on a card of its own, and «api» opened «api-tests» in its own space
- **WHEN** the owner looks at the team of «plan»
- **THEN** the row of «api-tests», under the gap of «api», says its machine

#### Scenario: An agent in the queue

- **GIVEN** «plan» launched «docs» on its own machine, and «docs» is in the queue, with no window yet
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «docs» says its machine

#### Scenario: Neither machine nor branch

- **GIVEN** «tests» in the space of «plan», in a folder with no repository
- **WHEN** the owner looks at the card of «plan»
- **THEN** the row of «tests» ends at its state, with no empty line under it
