# Spec Delta

## ADDED Requirements

### Requirement: An agent at work leaves the team of a card that is not in «Trabajando»

An agent of a team whose column is «Trabajando» SHALL have a card of its own there while the card that would hold it is in another column. In its team its row SHALL become a gap that keeps its place and says that it is in «Trabajando». The agents it opened SHALL go with its card, as its team. Its row SHALL come back once the card that holds it is in «Trabajando» too, or once the agent is at rest.

#### Scenario: The orchestrator rests

- **GIVEN** «plan» in «En reposo» opened «api», which works, and «docs», at rest
- **WHEN** the owner looks at the board
- **THEN** «api» has a card in «Trabajando» that says «Del equipo de plan»
- **AND** the card of «plan» counts «2 agentes: 1 trabajando, 1 en reposo», with a gap that says that «api» is in «Trabajando» and the row of «docs»

#### Scenario: The orchestrator waits for the owner

- **GIVEN** «plan» in «Trabajando» with «api» and «tests» at work in its team
- **WHEN** «plan» finishes its turn and nobody has seen it
- **THEN** the card of «plan» is in «Te esperan» with two gaps, and «api» and «tests» have a card each in «Trabajando»

#### Scenario: The orchestrator goes back to work

- **GIVEN** «plan» in «En reposo», and «api», which it opened, with a card in «Trabajando»
- **WHEN** «plan» starts to work
- **THEN** the card of «plan» is in «Trabajando» with the row of «api», which has no card any more

#### Scenario: One that opened others

- **GIVEN** «plan» in «En reposo» opened «api», which works, and «api» opened «api-tests», which works, and «api-docs», at rest
- **WHEN** the owner looks at the board
- **THEN** the card of «api» in «Trabajando» holds the rows of «api-tests» and «api-docs»
- **AND** the card of «plan» has the gap of «api» with nothing under it

#### Scenario: Under an agent at rest

- **GIVEN** «plan» in «En reposo» opened «api», at rest, and «api» opened «api-tests», which works
- **WHEN** the owner looks at the board
- **THEN** «api-tests» has a card in «Trabajando» that says «Del equipo de api»
- **AND** the card of «plan» shows the row of «api» with the gap of «api-tests» under it

#### Scenario: Under an agent that asks

- **GIVEN** «plan» in «En reposo» opened «api», which asks for a permission, and «api» opened «api-tests», which works
- **WHEN** the owner looks at the board
- **THEN** «api» has a card in «Te esperan» and «api-tests» one in «Trabajando», each with its gap in the card of «plan»

#### Scenario: It stops

- **GIVEN** «plan» in «En reposo», and «api», which it opened, with a card in «Trabajando»
- **WHEN** «api» finishes its turn and the owner sees it
- **THEN** its card goes to «Te esperan», and then its row is back in the team of «plan», at rest

#### Scenario: Folded

- **GIVEN** «plan» in «En reposo» with its team folded, and «api», which it opened, at work
- **WHEN** the owner looks at the board
- **THEN** «api» has its card in «Trabajando», and the folded team shows its gap

## MODIFIED Requirements

### Requirement: The orchestrator's card shows its agents

The card of an agent that opened others SHALL hold them as its team: a row per agent, under the one that opened it and in the order they were opened, with its mascot, its window, its state and for how long, the progress of its change, its machine and its branch. An agent in a row SHALL have no card of its own. The detail SHALL show the same rows under «Sus agentes». Pressing a row SHALL open that agent's detail, and pressing the message it carries, its conversation.

#### Scenario: Agents on two machines

- **GIVEN** «plan», at work, opened five agents on `linux-box` and `mac`: three work, one asks for permission and one finished
- **WHEN** the owner looks at the card of «plan»
- **THEN** it shows «5 agentes: 1 te espera, 1 ha terminado, 3 trabajando», a row for each one that works and a gap for each of the other two

#### Scenario: An agent opened by one of its agents

- **GIVEN** «plan», at work, opened «api», and «api» opened «api-tests»
- **WHEN** the owner looks at the card of «plan»
- **THEN** it counts two agents, with the row of «api-tests» under the one of «api»

#### Scenario: Opening an agent from the detail

- **GIVEN** the detail of «plan» is open
- **WHEN** the owner presses the row of «tests»
- **THEN** the detail of «tests» opens

#### Scenario: An orchestrator at rest

- **GIVEN** «plan» in «En reposo» opened «tests», at rest too
- **WHEN** the owner looks at the board
- **THEN** the card of «plan» in «En reposo» has the row of «tests», at rest, and «En reposo» has no card for it

#### Scenario: A row on the card

- **GIVEN** the row of «tests» in the team of «plan», on its card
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

### Requirement: A card names the agent that opened it

The detail of an agent that another one opened, and its card while it has one, SHALL show the window of its orchestrator: the card as «Del equipo de» while its gap is on the board and as «Abierto por» otherwise, and the detail as «Abierto por». A screen reader SHALL hear those words and the name.

#### Scenario: A child that works

- **GIVEN** «plan», in «En reposo», opened «tests», which works
- **WHEN** the owner looks at the board and opens the detail of «tests»
- **THEN** its card in «Trabajando» says «Del equipo de plan», and its detail says «Abierto por plan»

#### Scenario: A child that asks

- **GIVEN** «plan», in «En reposo», opened «tests», which asks a question
- **WHEN** the owner looks at the board
- **THEN** the card of «tests» is in «Te esperan» and says «Del equipo de plan»

#### Scenario: A grandchild

- **GIVEN** «plan» opened «api», and «api» opened «api-tests», which finished its turn
- **WHEN** the owner looks at the card of «api-tests»
- **THEN** it names «api»

### Requirement: Agents on a disconnected machine stay in the family

While the machine of an agent does not answer, its row SHALL be dimmed and say «sin conexión» instead of its state, and the summary SHALL count it so. With the team folded, its mascot SHALL be dimmed, and no other one by that machine. `twb-agent.sh list` SHALL print, for each agent the caller opened that is still on the board, that the caller opened it, and SHALL include as `unreachable` the ones whose machine does not answer and whose card is not in «Hechas».

#### Scenario: A machine that sleeps

- **GIVEN** «plan», at work, opened «tests» on `mac` and «api» on `linux-box`, both working
- **WHEN** `mac` stops answering
- **THEN** the card of «plan» shows «2 agentes: 1 trabajando, 1 sin conexión», with the row of «tests» dimmed and saying «sin conexión»

#### Scenario: A folded team

- **GIVEN** the team of «plan», at work on `linux-box`, folded, with «review» at work on `mac`
- **WHEN** `linux-box` stops answering
- **THEN** the card of «plan» is dimmed, and the mascot of «review» is not

#### Scenario: The orchestrator asks

- **GIVEN** the same family with `mac` not answering
- **WHEN** the agent in «plan» runs `twb-agent.sh list`
- **THEN** «api» is marked as opened by it, and «tests» shows as opened by it and `unreachable`

### Requirement: An agent that waits for the owner leaves its team

An agent of a team whose column is «Te esperan» SHALL have a card of its own there, as SHALL one that is not done while the card that would hold it is in «Hechas», in the column of its state. In its team its row SHALL become a gap that keeps its place and says its name, the column where it is and, in «Te esperan», why. The agents it opened SHALL stay under the gap, except in «Hechas», where they SHALL go with its card. When the reason ends, its row SHALL come back.

#### Scenario: It asks

- **GIVEN** «plan», at work, opened «api», «tests» and «docs», which work
- **WHEN** «tests» asks a question
- **THEN** «tests» has a card in «Te esperan» with the question
- **AND** the team of «plan» shows, between «api» and «docs», a gap that says that «tests» is in «Te esperan» and asks

#### Scenario: It finishes a turn

- **GIVEN** «tests» at work in the team of «plan»
- **WHEN** it finishes its turn and nobody has seen it
- **THEN** it has a card in «Te esperan», and its gap says that it has finished
- **AND** once the turn counts as seen, its row is back in the team, at rest

#### Scenario: One that opened others

- **GIVEN** «plan», at work, opened «api», and «api» opened «api-tests», which works
- **WHEN** «api» asks for a permission
- **THEN** the card of «api» is in «Te esperan» without a team
- **AND** «api-tests» stays in the team of «plan», under the gap of «api»

#### Scenario: A launch that fails

- **GIVEN** a queued agent of the team of «plan»
- **WHEN** its launch fails
- **THEN** it has a card in «Te esperan» with the reason and «Reintentar», and its gap says that it could not launch

#### Scenario: The orchestrator waits too

- **GIVEN** «plan» in «Te esperan» with its turn finished, and «tests», which it opened, with a card in «Trabajando»
- **WHEN** «tests» asks a question
- **THEN** both have a card in «Te esperan», and the gap of «tests» in the one of «plan» says that it asks

### Requirement: The agents already done are hidden in the team until asked

The rows of the agents of a team that are done SHALL be behind a button that says how many there are, unless their orchestrator is in «Hechas» too. One that is done with agents below it that are not SHALL stay in view.

#### Scenario: Two are done

- **GIVEN** the team of an orchestrator at work, with three agents at work and two done
- **WHEN** the owner looks at it
- **THEN** it shows three rows and «Ver 2 hechos», which shows the other two when pressed

#### Scenario: A done one with agents at work

- **GIVEN** «plan», at work, opened «api», and «api» opened «api-tests», which works
- **WHEN** the window of «api» closes
- **THEN** the team of «plan» shows «api», as done, with «api-tests» under it
