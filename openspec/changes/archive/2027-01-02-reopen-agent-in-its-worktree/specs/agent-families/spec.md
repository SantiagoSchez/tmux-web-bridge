# agent-families

## MODIFIED Requirements

### Requirement: The team permission covers an orchestrator and the agents it opens

The team permission SHALL accept, on any machine, a launch or a message from the orchestrator that opens a window in a folder the owner added, or opens again an agent that closed in a worktree of that folder's repository, and the messages between the orchestrator and the agents it opened, in both directions. It SHALL NOT cover messages between two agents it opened, messages to an agent it did not open, or what those agents open.

#### Scenario: A report to the orchestrator

- **GIVEN** «plan» has the team permission and opened «tests»
- **WHEN** «tests» sends «plan» a message
- **THEN** it is delivered without asking the owner

#### Scenario: Two agents of the same orchestrator

- **GIVEN** «plan» has the team permission and opened «api» and «tests»
- **WHEN** «api» sends «tests» a message, and no space rule allows it
- **THEN** the message waits for the owner

#### Scenario: An agent it did not open

- **GIVEN** «plan» has the team permission, and the owner opened «docs»
- **WHEN** «plan» sends «docs» a message, and no space rule allows it
- **THEN** the message waits for the owner

#### Scenario: One of its agents opens another

- **GIVEN** «plan» has the team permission and opened «api»
- **WHEN** «api» launches an agent
- **THEN** the launch waits for the owner

#### Scenario: One of its agents closed in a worktree

- **GIVEN** «plan» has the team permission, and «api», which it opened, closed in a worktree of the repository of the added folder `shop`, outside that folder
- **WHEN** «plan» sends «api» a message
- **THEN** it is accepted without asking the owner, and «api» opens again in that worktree
