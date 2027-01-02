# task-board Specification Delta

## MODIFIED Requirements

### Requirement: A finished turn is marked as read from its card

Only the card of a task that waits because of a finished turn the owner has not seen SHALL have the button «Marcar como leída», a green double tick with no text, which opens nothing. A press SHALL count as seen, on every device, every finished turn the card waits for: that of the task's agent and, for a session, those of all the agents of its window. When that cannot be done, the panel SHALL say so and the card SHALL stay as it was.

#### Scenario: A press on the button

- **GIVEN** a task in «Te esperan» with «Turno terminado», which the header and «Pendientes» count
- **WHEN** the owner presses «Marcar como leída» on its card
- **THEN** no detail opens, neither the header nor «Pendientes» counts it any more, and its card goes to «En reposo» without the button, on any device

#### Scenario: The name of the button

- **GIVEN** a card with «Marcar como leída»
- **WHEN** the owner rests the mouse on its double tick, or reaches it with a screen reader
- **THEN** the panel says «Marcar como leída»

#### Scenario: A session with two finished agents

- **GIVEN** the card of a session whose two agents finished their turn
- **WHEN** the owner presses «Marcar como leída»
- **THEN** both turns count as seen and the card goes to «En reposo»

#### Scenario: A launched task with another agent in its window

- **GIVEN** a launched task whose agent finished its turn, with another finished agent in its window
- **WHEN** the owner presses «Marcar como leída»
- **THEN** only the turn of the task's agent counts as seen

#### Scenario: An agent that asks

- **GIVEN** the card of a session with an agent that asks a question and another that finished its turn
- **WHEN** the owner looks at the card
- **THEN** it has the question and no «Marcar como leída»

#### Scenario: The machine stops answering

- **GIVEN** a card with «Marcar como leída» whose machine has just lost its connection
- **WHEN** the owner presses the button before the card is dimmed
- **THEN** a notice says that the turn could not be marked, and the turn still waits once the machine answers again

#### Scenario: The agent works again meanwhile

- **GIVEN** a card with «Marcar como leída» whose agent has just started another turn
- **WHEN** the owner presses the button before the card changes
- **THEN** nothing changes in the agent's window and the card goes to «Trabajando»

#### Scenario: With a message to decide

- **GIVEN** a card with «Turno terminado» and a message to decide
- **WHEN** the owner presses «Marcar como leída»
- **THEN** the turn counts as seen, and the card stays in «Te esperan» with the message and without the button

#### Scenario: A machine that takes long to mark it

- **GIVEN** a card with «Marcar como leída» whose machine is so loaded that it takes two seconds to mark the turn
- **WHEN** the owner presses the button
- **THEN** the card goes to «En reposo» as soon as the machine has marked it, without waiting for the hub's next reading
