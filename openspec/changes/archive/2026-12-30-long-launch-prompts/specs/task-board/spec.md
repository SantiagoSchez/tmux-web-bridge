## MODIFIED Requirements

### Requirement: A task's stage and its agent's state decide its column

A task in the Inbox SHALL be in «En cola», one in Done in «Hechas», and one in Doing in the column of its agent's state: «Trabajando» while it works or asks nothing any more, «Te esperan» while it waits for the owner, and «En reposo» otherwise. A task that could not launch SHALL be in «Te esperan». A task whose machine stops answering SHALL stay in the column it was in, or be in «En reposo» when the panel does not know which.

#### Scenario: An agent at work

- **GIVEN** a task in Doing whose agent works
- **WHEN** the owner looks at the board
- **THEN** its card is in «Trabajando»

#### Scenario: A finished turn

- **GIVEN** a task in «Trabajando»
- **WHEN** its agent finishes its turn and nobody is looking at its window
- **THEN** its card goes to «Te esperan», and to «En reposo» once the owner opens its window or its detail

#### Scenario: An agent that has done nothing yet

- **GIVEN** a session whose agent has just started, with no turn yet
- **WHEN** the owner looks at the board
- **THEN** its card is in «En reposo»

#### Scenario: A launch under way

- **GIVEN** a task of the queue
- **WHEN** the hub is launching it
- **THEN** its card stays in «En cola» and says that it is launching, until its agent runs

#### Scenario: A machine that stops answering

- **GIVEN** a task in «Trabajando» on «linux-box»
- **WHEN** «linux-box» stops answering
- **THEN** its card stays in «Trabajando» and says that «linux-box» is not connected

#### Scenario: Opening the panel with a machine down

- **GIVEN** a task in Doing on «linux-box», which does not answer, and no column remembered for its card
- **WHEN** the owner opens the panel
- **THEN** its card is in «En reposo» and says that «linux-box» is not connected
