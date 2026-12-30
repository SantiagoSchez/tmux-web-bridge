# Spec Delta

## MODIFIED Requirements

### Requirement: An accepted launch is a task of the board

An accepted launch SHALL enter the board as a task with the origin of an agent, and the queue SHALL launch it by the rules of any other: at once when there is room, or later when its machine is at its limit or the queue is paused. From the queue on, the board SHALL show it in the team of the agent that launched it, as `agent-families` says, and its detail SHALL name that agent. The owner SHALL be able to edit, launch or remove it while it waits in the queue.

#### Scenario: Room on the machine

- **GIVEN** the queue runs and `mac` is below its limit
- **WHEN** a launch on `mac` is accepted
- **THEN** its window opens and its row is in the team of the agent that launched it, at work, with no card of its own in «Trabajando»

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

### Requirement: An older kit launches nothing and keeps working

A machine whose kit has no `launch` SHALL keep listing, sending and replying as before, and its agents SHALL still form families through the windows their messages open. The sentence an agent gets at start SHALL name launching only on a kit that has the command.

#### Scenario: A machine with the kit of an earlier version

- **GIVEN** the hub is up to date and the kit of `mac` is not
- **WHEN** an agent of `mac` sends a message to a window that is not open and it is accepted
- **THEN** the window opens and its agent is in the team of the agent of `mac`
