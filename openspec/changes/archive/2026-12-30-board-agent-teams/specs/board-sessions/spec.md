# Spec Delta

## ADDED Requirements

### Requirement: The row of an agent in a team says the other agents of its window

The row of an agent in a team (`agent-families`) SHALL say, on the card and in the detail, what the section «También en la ventana» of its card would: the name and the state of every other agent of its window, in text and with no mascots. Those agents SHALL NOT take the row out of its team. While the machine does not answer, the row SHALL keep what the panel last knew.

#### Scenario: Another agent beside a launched task in a team

- **GIVEN** «plan» launched «tests», which works in its team, and Antigravity, which the owner opened beside it in the same window
- **WHEN** Antigravity asks a question
- **THEN** «tests» stays a row of «plan», at work, and the row says «También en la ventana: Antigravity, te pregunta»
- **AND** the row of «tests» in the detail of «plan» says it too

#### Scenario: The machine of that window disconnects

- **GIVEN** the row of «tests» that says «También en la ventana: Antigravity, te pregunta»
- **WHEN** its machine stops answering
- **THEN** the row is dimmed and still says it

## MODIFIED Requirements

### Requirement: Every window with an agent is on the board

A window where an agent runs (Claude Code, Antigravity or Copilot CLI) and that no task on the board launched SHALL be one task in Doing, whoever opened it, on every machine of the panel that answers, the windows open before the hub started included. It SHALL have a card, or a row in a team when another agent opened it (`agent-families`). A window with no agent SHALL have neither. While the hub launches a task on a machine, it SHALL add none for that machine's windows, so none is there twice.

#### Scenario: A session opened by hand

- **GIVEN** the board open and no task on «linux-box»
- **WHEN** the owner starts Claude Code in a window of «linux-box» from a terminal
- **THEN** within a few seconds Doing shows a card for that window

#### Scenario: A window with a shell

- **GIVEN** a window of «linux-box» with only a shell
- **WHEN** the owner looks at the board
- **THEN** it has no card, and it gets one when an agent starts in it

#### Scenario: A launched task

- **GIVEN** a task in the Inbox for «linux-box»
- **WHEN** the queue launches it and its agent starts
- **THEN** Doing shows the task, and no second card for its window

#### Scenario: The hub restarts

- **GIVEN** three cards of sessions in Doing
- **WHEN** the hub restarts and the machines answer again
- **THEN** Doing shows the same three cards, each with the time it already had

#### Scenario: A window that another agent's message opened

- **GIVEN** «plan» at rest, with its card in «En reposo»
- **WHEN** a message of «plan» opens the window «tests» and its agent starts to work
- **THEN** «tests» is a row at work in the card of «plan», and «Trabajando» has no card for it

## RENAMED Requirements

- FROM: `### Requirement: Every window with an agent has a card`
- TO: `### Requirement: Every window with an agent is on the board`
