# work-item-explorer Specification Delta

## ADDED Requirements

### Requirement: An item of the explorer says it has a task

An item of the explorer whose card or issue already has a task SHALL say «Ya en cola» while the task is in the Inbox and «Ya en marcha» while it is in Doing, and SHALL NOT be added again.

#### Scenario: A queued issue

- **GIVEN** the issue 42 has a task in the Inbox
- **WHEN** the owner opens its repository in the explorer
- **THEN** the issue 42 says «Ya en cola», and it cannot be added again

### Requirement: The explorer's search filters every column

The search field of the explorer SHALL filter the items by title or by number in every column, leaving out the columns with no match.

#### Scenario: Searching by title

- **GIVEN** a board open in the explorer
- **WHEN** the owner types «login» in the search
- **THEN** only the cards with «login» in their title are shown, each in the column of its list

## MODIFIED Requirements

### Requirement: The explorer shows each card or issue with its details

Opening a board or a repository SHALL show its open cards or issues as a board of columns: a Trello board's open lists in their order, or a GitHub repository's open issues, without pull requests, in a column per label, alphabetically, with an issue in the column of each of its labels and a last «Sin etiqueta» column. Each item SHALL show its title, its number, its labels, its assignees or members, the first lines of its description, and when it was last updated.

#### Scenario: A board's lists as columns

- **GIVEN** the board «Producto» with the lists «Ideas», «Por hacer» and «Hecho»
- **WHEN** the owner opens it in the explorer
- **THEN** it shows the columns «Ideas», «Por hacer» and «Hecho» in that order, each with its open cards

#### Scenario: A repository's issues

- **GIVEN** the repository «acme/shop» with the open issues 42 (labels «bug» and «ui»), 7 (no label) and the pull request 43
- **WHEN** the owner opens it in the explorer
- **THEN** it shows the columns «bug», «ui» and «Sin etiqueta», the issue 42 in «bug» and in «ui», the issue 7 in «Sin etiqueta», each with its labels, its assignees, the first lines of its description and its last update, and the pull request 43 in none

#### Scenario: Searching by number

- **GIVEN** a board open in the explorer
- **WHEN** the owner types «#12» in the search
- **THEN** only the card number 12 is shown, in the column of its list, and the other columns are left out

#### Scenario: An item already on the board

- **GIVEN** the issue 42 has a task in Doing
- **WHEN** the owner opens its repository
- **THEN** the issue 42 says «Ya en marcha», and it cannot be added again
