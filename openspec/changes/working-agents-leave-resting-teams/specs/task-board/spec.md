# Spec Delta

## MODIFIED Requirements

### Requirement: An empty column says when its agents are in a team

A column with no card SHALL say so, and SHALL say instead how many agents in its state are in the teams of the board when there are any.

#### Scenario: A team at rest

- **GIVEN** «plan» in «Trabajando», whose three agents are at rest, and no other agent at rest
- **WHEN** the owner looks at «En reposo»
- **THEN** it has no card, its count is 0 and it says that three agents are at rest in their teams

#### Scenario: A team at work

- **GIVEN** «plan» in «En reposo», whose three agents work, and no other agent at work
- **WHEN** the owner looks at «Trabajando»
- **THEN** it has three cards and its count is 3
- **AND** the header says that three work

#### Scenario: Nobody at work

- **GIVEN** a board where no agent works
- **WHEN** the owner looks at «Trabajando»
- **THEN** it says that nobody is working now
