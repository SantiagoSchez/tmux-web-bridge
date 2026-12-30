## MODIFIED Requirements

### Requirement: The launching agent knows what became of its launch

`twb-agent.sh launch` SHALL print the launch's id and whether it waits for the owner, waits in the queue and why, or was launched. `twb-agent.sh status <id>` SHALL print the same, with the new agent's address once it has one. When a launch is rejected, expires, fails or is removed from the queue, the hub SHALL write the launching agent a notice with the reason. When a launch it was told had failed opens its window after all, the hub SHALL write it a notice with the new agent's address.

#### Scenario: Waiting for room

- **GIVEN** «plan» has the team permission and `mac` runs 3 of 3 tasks
- **WHEN** «plan» launches an agent on `mac`
- **THEN** the command prints the id, that it waits in the queue because the machine is at its limit, and that it will start by itself

#### Scenario: Once it runs

- **GIVEN** that launch started in the pane `%7`
- **WHEN** «plan» runs `twb-agent.sh status <id>`
- **THEN** it prints that it was launched and the address `mac:%7`

#### Scenario: A launch that fails

- **GIVEN** an accepted launch whose worktree cannot be created
- **WHEN** the hub tries to launch it
- **THEN** its card shows the error as any failed launch, and the launching agent gets a notice with the reason

#### Scenario: A launch whose agent does not start

- **GIVEN** an accepted launch whose window opened and whose agent did not start
- **WHEN** the hub gives it up
- **THEN** `twb-agent.sh status <id>` says that it was not launched and why, and never that it was launched
- **AND** the launching agent gets a notice with the reason

#### Scenario: The owner retries a failed launch

- **GIVEN** the launching agent got the notice that its launch failed
- **WHEN** the owner presses «Reintentar» on its card and the window opens
- **THEN** the launching agent gets a notice that it was launched, with the new agent's address
