# board-jumps Specification

## Purpose
How a card changes column on the «Agentes» board: the jump of its mascot and the trail it leaves, what a phone shows, when a change waits, and what replaces the movement when it is not wanted or cannot be seen.

## Requirements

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

### Requirement: The jump leaves a trail

The mascot SHALL leave a trail of pixels behind it, from where it jumps and along its arc: in the colour of its body with the palette of its space, or in the colours of its arch for Antigravity; thicker near the mascot and loose at its end. The trail SHALL go out from its start after the mascot lands, and nothing of it SHALL stay on the board.

#### Scenario: Claude Code's trail

- **GIVEN** a task of Claude Code in a space whose palette is green
- **WHEN** its mascot jumps
- **THEN** the trail is green

#### Scenario: Antigravity's trail

- **GIVEN** a task of Antigravity
- **WHEN** its mascot jumps
- **THEN** the trail shows the colours of its arch side by side

### Requirement: On a phone the mascot jumps to the tab

On a phone, where one column is seen at a time, the mascot of a task that leaves the column in view SHALL jump with its trail to the tab of the new one, which SHALL mark the landing. A task that comes to the column in view SHALL jump from the tab of the old one to its place. A change between two columns out of view SHALL only change their counts. The column in view SHALL NOT change by itself.

#### Scenario: A finished turn

- **GIVEN** the board on a phone on «Trabajando», with two tasks
- **WHEN** the agent of one of them finishes its turn
- **THEN** its mascot jumps to the «Te esperan» tab, whose count goes up by one, and the board stays on «Trabajando»

#### Scenario: A change elsewhere

- **GIVEN** the board on a phone on «En cola»
- **WHEN** a task goes from «Trabajando» to «Te esperan»
- **THEN** the two tabs change their counts, and nothing jumps

### Requirement: A card in use, or a passing state, does not jump

A change of state that is undone in less than a second SHALL move no card. A card with an answer half written or ticked, a page answered of questions still asked, its menu open or a press under way SHALL stay in its column, showing its new state, until that is over; a text left in the detail SHALL NOT hold it. A task that reaches «Hechas», or leaves it, SHALL move without that wait. A card that had the keyboard's focus SHALL keep it in its new column.

#### Scenario: A state that lasts an instant

- **GIVEN** a task in «Te esperan» whose agent gets an answer
- **WHEN** the agent works for half a second and asks again
- **THEN** the card stays in «Te esperan» and shows the new question

#### Scenario: A half-written answer

- **GIVEN** a card in «Te esperan» with text in «Otra respuesta…»
- **WHEN** its agent's question is answered from the terminal
- **THEN** the card stays in «Te esperan» with the text until the owner sends it or empties it

#### Scenario: A text in a page of several questions

- **GIVEN** a card in «Te esperan» whose agent asks two questions at once, with a text written in the first page and nothing sent
- **WHEN** the questions are answered from the terminal and the agent goes on working
- **THEN** the card stays in «Te esperan» with the text until the owner sends it or empties it

#### Scenario: An option marked in a page of several questions

- **GIVEN** a card in «Te esperan» whose agent asks two questions at once, with an option marked in the first page, no text and nothing sent
- **WHEN** the questions are answered from the terminal and the agent goes on working
- **THEN** the option goes with its question and the card moves to «Trabajando» once the change has lasted a second

#### Scenario: A text left in the detail

- **GIVEN** a task in «En reposo» with a text not sent in the box of its detail, which is closed
- **WHEN** its agent asks a question
- **THEN** its card goes to «Te esperan», and the text is still in the box of the detail

#### Scenario: The only one that waits is held

- **GIVEN** a card in «Trabajando» with its menu open, and nobody in «Te esperan»
- **WHEN** its agent asks a question
- **THEN** the card stays in «Trabajando» with «Te pregunta» until the menu closes, and «Te esperan» does not say that nobody waits

#### Scenario: A press that ends in the browser's menu

- **GIVEN** a card in «Trabajando» on which the owner has opened the browser's menu with the mouse and closed it without choosing
- **WHEN** its agent asks a question
- **THEN** the card goes to «Te esperan» with no further press on the page

#### Scenario: Marked as done

- **GIVEN** a card in «En reposo»
- **WHEN** the owner chooses «Marcar como hecha» in its menu
- **THEN** its card goes to «Hechas» as soon as the hub has marked it, with no second of wait

#### Scenario: With the keyboard

- **GIVEN** the focus on an option of a card in «Te esperan»
- **WHEN** the owner presses it with Enter and the card goes to «Trabajando»
- **THEN** the focus is on that card in «Trabajando»

### Requirement: Without movement a card fades into its column

With the system's reduced motion, or with the mascots turned off on the device, a card SHALL leave its column and appear in the new one with a fade, with no jump, no trail and no slide. So SHALL the tasks beyond the number of jumps at once of the device.

#### Scenario: Reduced motion

- **GIVEN** a device that asks for reduced motion
- **WHEN** a task goes from «Trabajando» to «Te esperan»
- **THEN** its card fades out of the first and into the second, and nothing crosses the board

#### Scenario: A machine that comes back

- **GIVEN** six jumps at once on the device, and ten tasks in «En reposo» on «linux-box», which was not answering
- **WHEN** it answers and the ten agents work
- **THEN** six mascots jump, the other four cards fade, and the ten end in «Trabajando»

### Requirement: The owner chooses how many mascots jump at once

«Ajustes › Apariencia» SHALL offer, among the settings of the device, «Mascotas que saltan a la vez», a whole number from 0 to 50 that starts at 6. With 0 no mascot SHALL jump, and every card SHALL change column with a fade. The same number SHALL limit the envelopes that fly at once (`board-agent-messages`), counted apart. Any other value SHALL be refused, keeping the one there was. With «Mascotas de los agentes» off, the setting SHALL be disabled.

#### Scenario: More at once

- **GIVEN** «Mascotas que saltan a la vez» at 12 on this device
- **WHEN** ten tasks change column at once
- **THEN** the ten mascots jump

#### Scenario: None

- **GIVEN** «Mascotas que saltan a la vez» at 0 on this device
- **WHEN** a task goes from «Trabajando» to «Te esperan»
- **THEN** its card fades out of the first and into the second, on this device only

#### Scenario: A value that is not valid

- **GIVEN** «Mascotas que saltan a la vez» at 6
- **WHEN** the owner writes 80 and leaves the field
- **THEN** the panel says which values it takes, and the field is at 6 again

#### Scenario: More envelopes than the number

- **GIVEN** «Mascotas que saltan a la vez» at 2 on this device
- **WHEN** a rule lets three messages through at once, each to another agent
- **THEN** two envelopes fly, and the three messages show at their receivers

### Requirement: An agent that leaves its team or goes back to it jumps

When an agent leaves the card of its team for one of its own, or goes back, with the board in view, its mascot SHALL jump between its row and its card as between two columns, with the same limits and exceptions. A press on its row, its gap or its card in «Trabajando», or its menu open, SHALL hold it, the card of its team and the agents between the two where they are. A change of state inside the team, or a move of its card, SHALL make an agent jump only out of the team or back into it.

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

- **GIVEN** «tests» at work in the team of «plan», which began to work after it
- **WHEN** the owner chooses «Separar» for it
- **THEN** its mascot leaps from its row to its card, which opens in «Trabajando» below the one of «plan»

#### Scenario: A filter

- **GIVEN** the board with two teams
- **WHEN** the owner leaves only one of them
- **THEN** nothing jumps
