# Spec Delta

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
- **THEN** «tests» has a card in «Trabajando», and the card of «plan» has its gap
