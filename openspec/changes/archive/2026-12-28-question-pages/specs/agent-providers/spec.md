## ADDED Requirements

### Requirement: The kit publishes the questions asked at once

While an agent waits for the answer to several questions asked at once, the host kit SHALL hold them in the pane's option `@agent_questions`: when they were asked and, in order, each one's text, name if any, options, whether it takes several and the answer the agent proposes, if any, with what the agent says of them all. It SHALL remove the option when the agent goes on, ends or leaves the pane. It SHALL leave the option unset for one question and for questions too long for a tmux option.

#### Scenario: Claude Code

- **GIVEN** a pane whose Claude Code asks three questions at once, the second one with several answers
- **WHEN** its hook runs
- **THEN** `@agent_questions` holds the three in order, with their options and the second one marked as taking several

#### Scenario: Antigravity

- **GIVEN** a pane whose `agy` asks two questions at once
- **WHEN** its hook runs
- **THEN** `@agent_questions` holds the two, with no name

#### Scenario: Copilot CLI

- **GIVEN** a pane whose Copilot CLI asks at once for a database, the extras of a report and its name, a text, saying «¿Cómo montamos el informe?»
- **WHEN** its hook runs
- **THEN** `@agent_questions` holds the three in order, the first two with their options as the screen shows them and the third with none, and what it says of them
- **AND** the notice says «¿Cómo montamos el informe?», as that of any question of Copilot CLI

#### Scenario: Copilot CLI proposes an answer

- **GIVEN** a pane whose Copilot CLI asks two questions at once, the first one with its second option as the default
- **WHEN** its hook runs
- **THEN** the first question of `@agent_questions` has that option as the one proposed, and the second has none

#### Scenario: Answered

- **GIVEN** a pane with `@agent_questions`
- **WHEN** the agent gets its answers and goes on
- **THEN** the pane has no `@agent_questions`

#### Scenario: One question

- **GIVEN** a pane whose Claude Code asks one question
- **WHEN** its hook runs
- **THEN** the pane has no `@agent_questions`, and the notice and the state of the pane are those of any question

#### Scenario: Too long

- **GIVEN** questions that take more than tmux admits in an option
- **WHEN** the hook runs
- **THEN** the pane has no `@agent_questions` and shows the question state
