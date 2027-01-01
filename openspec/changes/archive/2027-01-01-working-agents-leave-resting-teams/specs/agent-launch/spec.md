# Spec Delta

## MODIFIED Requirements

### Requirement: An accepted launch is a task of the board

An accepted launch SHALL enter the board as a task with the origin of an agent, and the queue SHALL launch it by the rules of any other: at once when there is room, or later when its machine is at its limit or the queue is paused. From the queue on, the board SHALL show it in the team of the agent that launched it, as `agent-families` says, and its detail SHALL name that agent. The owner SHALL be able to edit, launch or remove it while it waits in the queue.

#### Scenario: Room on the machine

- **GIVEN** the queue runs, `mac` is below its limit and the agent that asks for the launch works
- **WHEN** a launch on `mac` is accepted
- **THEN** its window opens and its row is in the team of the agent that launched it, at work, with no card of its own in «Trabajando»

#### Scenario: The agent that launched it rests

- **GIVEN** «plan» asked for a launch on `mac`, which is below its limit, and is in «En reposo»
- **WHEN** the launch is accepted and its agent starts to work
- **THEN** it has a card in «Trabajando», and the card of «plan» has its gap

#### Scenario: The machine is at its limit

- **GIVEN** `mac` runs 3 of 3 tasks
- **WHEN** a launch on `mac` is accepted
- **THEN** its row in that team says that it is in the queue, its place and the reason, and it launches by itself when a task of `mac` ends

#### Scenario: The owner removes it from the queue

- **GIVEN** a launch waits in the queue
- **WHEN** the owner presses its row and chooses «Quitar» in its detail
- **THEN** nothing opens, and the agent that launched it gets a notice that the owner removed it

#### Scenario: Its folder is gone and its space is open

- **GIVEN** an accepted launch in `shop`, whose folder is no longer on the machine, while the space `shop` is still open there
- **WHEN** the queue launches it
- **THEN** nothing opens, its card shows that the folder is not on the machine, and the launching agent gets a notice with the reason
