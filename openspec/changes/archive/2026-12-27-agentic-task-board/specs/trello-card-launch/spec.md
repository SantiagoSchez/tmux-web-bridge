# Spec Delta

## MODIFIED Requirements

### Requirement: The card follows its task to Doing and to Done

When a card's task is launched, the hub SHALL move the card to the end of its board's Doing list and comment where the task runs. When the task reaches Done, the hub SHALL move the card to its board's Done list («Done», with or without an emoji), unless the card is in it or the task came back from Done on its own. A board without either list, or a move or comment Trello refuses, SHALL leave a warning on the task and change nothing else. Moving a task back to Doing SHALL NOT move its card.

#### Scenario: The task is done

- **GIVEN** a task in Doing on the card #481, which is in the list «🚧 Doing» of a board with a list «✅ Done»
- **WHEN** the task reaches Done
- **THEN** the card is in «✅ Done»

#### Scenario: The work already moved it

- **GIVEN** a task in Doing on a card that the agent's work already moved to «Done»
- **WHEN** the task reaches Done
- **THEN** the card stays where it is, and no warning is shown

#### Scenario: A board without a Done list

- **GIVEN** a task on a card of a board with no list named «Done»
- **WHEN** the task reaches Done
- **THEN** the card stays in its list, and the task shows a warning that the board has no Done list

#### Scenario: More work on a finished card

- **GIVEN** a task in Done on the card #481, which the owner moved to «👀 Review», and whose agent goes back to work, so the task is in Doing
- **WHEN** the task reaches Done again
- **THEN** the card stays in «👀 Review», and no warning is shown
