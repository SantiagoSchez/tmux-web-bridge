# Spec Delta

## ADDED Requirements

### Requirement: An agent that leaves its team or goes back to it jumps

When an agent leaves the card of its team for one of its own, or goes back, with the board in view, its mascot SHALL jump between its row and its card as between two columns, with the same limits and exceptions. A press on its row or its gap SHALL hold it, and the card of its team, where they are. A change of state inside the team, or the move of the card that holds it, SHALL make no agent of the team jump by itself.

#### Scenario: It asks

- **GIVEN** the board open on a computer, with «tests» at work in the team of «plan»
- **WHEN** «tests» asks a question
- **THEN** its mascot leaps from its row to the top of «Te esperan», where its card opens, and its gap is left in the team

#### Scenario: It is answered

- **GIVEN** the card of «tests» in «Te esperan» and its gap in the team of «plan»
- **WHEN** the owner answers and «tests» goes on
- **THEN** its mascot leaps from the card to its row, which shows it at work

#### Scenario: Its team is folded

- **GIVEN** the team of «plan» folded
- **WHEN** «tests» asks a question
- **THEN** its mascot leaps from the line of the team to «Te esperan»

#### Scenario: On a phone

- **GIVEN** the board on a phone on «En reposo», which shows the card of «plan» with its team
- **WHEN** «tests» asks a question
- **THEN** its mascot jumps from its row to the tab «Te esperan», whose count goes up by one, and the board stays on «En reposo»

#### Scenario: The orchestrator moves

- **GIVEN** «plan» in «En reposo» with two agents at work in its team
- **WHEN** «plan» starts to work
- **THEN** only the mascot of «plan» jumps, and its team goes with its card

#### Scenario: A press on a row

- **GIVEN** the finger of the owner down on the row of «tests»
- **WHEN** «tests» asks a question
- **THEN** its row stays under the finger until it lifts, and the press opens the detail of «tests»

#### Scenario: A press on a gap

- **GIVEN** the finger of the owner down on the gap of «tests», which is in «Te esperan»
- **WHEN** «tests» stops waiting
- **THEN** its gap and its card stay until the finger lifts, and the press shows the card of «tests»

#### Scenario: Without movement

- **GIVEN** a device that asks for reduced motion
- **WHEN** «tests» asks a question
- **THEN** its card fades into «Te esperan», and nothing crosses the board

#### Scenario: Separated by the owner

- **GIVEN** «tests» at work in the team of «plan»
- **WHEN** the owner chooses «Separar» for it
- **THEN** its mascot leaps from its row to the top of «Trabajando», where its card opens

#### Scenario: A filter

- **GIVEN** the board with two teams
- **WHEN** the owner leaves only one of them
- **THEN** nothing jumps

## MODIFIED Requirements

### Requirement: The mascot jumps to the new column

When a card changes column with the board in view, its mascot SHALL leap in an arc from its card to its place in the new column, and the card SHALL open around it when it lands. The old card SHALL fade as the mascot leaves, and the cards that make room SHALL slide to their new places. The counts of the columns SHALL change when it lands. No column SHALL scroll by itself.

#### Scenario: An agent asks

- **GIVEN** the board open on a computer, with a task in «Trabajando»
- **WHEN** its agent asks a question
- **THEN** its mascot leaps from «Trabajando» to the top of «Te esperan», where its card opens with the question

#### Scenario: Its place is out of view

- **GIVEN** «En reposo» scrolled down, and a task whose place there is above what is seen
- **WHEN** the task goes to «En reposo»
- **THEN** its mascot lands at the top edge of the column, whose scroll does not change

#### Scenario: Opening the board

- **GIVEN** tasks that changed state while the panel showed the list, or while its tab was hidden
- **WHEN** the owner opens the board
- **THEN** every card is already in its column, and nothing jumps
