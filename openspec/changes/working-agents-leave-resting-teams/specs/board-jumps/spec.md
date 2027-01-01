# Spec Delta

## MODIFIED Requirements

### Requirement: An agent that leaves its team or goes back to it jumps

When an agent leaves the card of its team for one of its own, or goes back, with the board in view, its mascot SHALL jump between its row and its card as between two columns, with the same limits and exceptions. A press on its row, its gap or its card in «Trabajando», or its menu open, SHALL hold it, the card of its team and the agents between the two where they are. A change of state inside the team, or the move of the card that holds it, SHALL make an agent jump only when it takes it out of the team or back into it.

#### Scenario: It asks

- **GIVEN** the board open on a computer, with «tests» at work in the team of «plan», which works
- **WHEN** «tests» asks a question
- **THEN** its mascot leaps from its row to the top of «Te esperan», where its card opens, and its gap is left in the team

#### Scenario: It is answered

- **GIVEN** the card of «tests» in «Te esperan» and its gap in the team of «plan», which works
- **WHEN** the owner answers and «tests» goes on
- **THEN** its mascot leaps from the card to its row, which shows it at work

#### Scenario: Its team is folded

- **GIVEN** the team of «plan», which works, folded
- **WHEN** «tests» asks a question
- **THEN** its mascot leaps from the line of the team to «Te esperan»

#### Scenario: On a phone

- **GIVEN** the board on a phone on «Trabajando», which shows the card of «plan» with its team
- **WHEN** «tests» asks a question
- **THEN** its mascot jumps from its row to the tab «Te esperan», whose count goes up by one, and the board stays on «Trabajando»

#### Scenario: The orchestrator moves

- **GIVEN** «plan» in «En reposo» with «docs» at rest in its team, and «api», of its team, with a card in «Trabajando»
- **WHEN** «plan» starts to work
- **THEN** the mascot of «plan» jumps to «Trabajando», and that of «api» from its card to its row in the card of «plan»
- **AND** «docs» goes with the card of «plan» and does not jump

#### Scenario: The orchestrator stops

- **GIVEN** «plan» in «Trabajando» with «api» at work and «docs» at rest in its team
- **WHEN** «plan» finishes its turn
- **THEN** the mascot of «plan» jumps to «Te esperan», and that of «api» from its row to its card in «Trabajando»
- **AND** «docs» goes with the card of «plan» and does not jump

#### Scenario: More agents than jumps at once

- **GIVEN** «Mascotas que saltan a la vez» at 2 on this device, and «plan» in «Trabajando» with four agents at work in its team
- **WHEN** «plan» finishes its turn
- **THEN** two mascots jump, and the other agents fade into their cards

#### Scenario: A press on a row

- **GIVEN** the finger of the owner down on the row of «tests»
- **WHEN** «tests» asks a question
- **THEN** its row stays under the finger until it lifts, and the press opens the detail of «tests»

#### Scenario: A press on a card at work

- **GIVEN** the finger of the owner down on the card of «tests» in «Trabajando», with its gap in the card of «plan» in «En reposo»
- **WHEN** «plan» starts to work
- **THEN** both cards stay where they are until the finger lifts, and the press opens the detail of «tests»

#### Scenario: A press on a card whose orchestrator is a row

- **GIVEN** «plan» in «En reposo» with «api» at rest in its team, and the finger of the owner down on the card in «Trabajando» of «apiTests», which «api» opened
- **WHEN** «api» starts to work
- **THEN** the card of «apiTests» stays under the finger until it lifts, and «api» stays in the card of «plan» until then

#### Scenario: A half-written answer in the team

- **GIVEN** the card of «tests» in «Te esperan» with a half-written answer, and its gap in the card of «plan» in «En reposo»
- **WHEN** «plan» starts to work
- **THEN** the card of «plan» goes to «Trabajando», and the one of «tests» stays with the text

#### Scenario: A press on a gap

- **GIVEN** the finger of the owner down on the gap of «tests», which is in «Te esperan»
- **WHEN** «tests» stops waiting
- **THEN** its gap and its card stay until the finger lifts, and the press shows the card of «tests»

#### Scenario: Without movement

- **GIVEN** a device that asks for reduced motion
- **WHEN** «tests» asks a question
- **THEN** its card fades into «Te esperan», and nothing crosses the board

#### Scenario: Separated by the owner

- **GIVEN** «tests» at work in the team of «plan», which works
- **WHEN** the owner chooses «Separar» for it
- **THEN** its mascot leaps from its row to the top of «Trabajando», where its card opens

#### Scenario: A filter

- **GIVEN** the board with two teams
- **WHEN** the owner leaves only one of them
- **THEN** nothing jumps
