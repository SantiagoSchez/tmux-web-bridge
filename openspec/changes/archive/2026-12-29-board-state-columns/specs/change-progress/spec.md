# change-progress Specification Delta

## MODIFIED Requirements

### Requirement: A task's card shows the same lines

The card of a task in Doing on the «Agentes» board, and its detail, SHALL show the same lines as the list row for the active changes of the folder of the task's pane. On the card, a line SHALL leave out the pull request when the card has a link to that number, and SHALL read the change's name when nothing else is left of it. A task with no window, or whose window the hub cannot find, SHALL show none.

#### Scenario: A task with a change under way

- **GIVEN** a task in Doing whose pane is in a worktree with one active change, with 7 of 23 tasks ticked and pull request 74, which the hub has not found on GitHub
- **WHEN** the owner looks at the board
- **THEN** its card shows «☑ 7/23 (30 %) · PR #74»

#### Scenario: Its pull request has a link

- **GIVEN** the same task, now with the link «PR #74»
- **WHEN** the owner looks at the board
- **THEN** its card shows «☑ 7/23 (30 %)» and the link, and its detail shows «☑ 7/23 (30 %) · PR #74»

#### Scenario: A task in the Inbox

- **GIVEN** a task in the Inbox for a folder with an active change
- **WHEN** the owner looks at the board
- **THEN** its card shows no line of that change
