## ADDED Requirements

### Requirement: A lone answer reaches the model with its question

Where the agent's model gets a lone answer without the question it answers, as Copilot CLI's does, «Enviar» SHALL also answer another question with «(sin contestar)» when only one of several has an answer, those of the window included, as long as that question takes a text, does not offer a single option, fits in the window and has none half written there, which SHALL stay there and out of the answers.

#### Scenario: A lone answer in Copilot CLI

- **GIVEN** a task whose Copilot CLI asks two questions, the last one a text, a number or one with several answers, only the first one answered on the card
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI's model gets that answer with the name of its question, and «(sin contestar)» for the last one

#### Scenario: A lone answer to the last question of Copilot CLI

- **GIVEN** a task whose Copilot CLI asks for a database, a name and a number of copies, only the copies answered on the card, with 3
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI's model gets 3 as the copies, «(sin contestar)» as the name, and nothing for the database

#### Scenario: Another answer in the window of Copilot CLI

- **GIVEN** a task whose Copilot CLI asks three questions, the second one answered in the window, not shown on the card, and only the first one answered on the card
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI's model gets the two answers with their names, and nothing for the third question

#### Scenario: Something half written in the window of Copilot CLI

- **GIVEN** a task whose Copilot CLI asks two questions, the last one with several answers, in whose row for another answer the owner has written «Fax» and two blank lines, or a text longer than the field shows, in the terminal without giving it, and only the first one answered on the card
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI goes on with that answer alone, without that text, and its model gets the note about a lone answer

#### Scenario: A question that does not fit in the window

- **GIVEN** a task whose Copilot CLI asks two questions in a window as low as the first one, with options, whose size the hub cannot change, and only the second one answered on the card
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI goes on with that answer alone, and its model gets the note about a lone answer

#### Scenario: A question cancelled in the terminal while the hub answers it

- **GIVEN** a task whose Copilot CLI asks two questions with options, and only the second one answered on the card
- **WHEN** the owner presses «Enviar» and cancels the question in the terminal while the hub looks at the first one
- **THEN** the card says to check the window, and the hub presses no more keys there

## MODIFIED Requirements

### Requirement: A text of the window is only changed there

A text the window has as the answer of a page or in its field, whoever wrote it, SHALL only be changed in the window: when the page is answered on the card with another text, «Enviar» SHALL stop as with any answer the hub cannot give. Two texts are the exception and take another answer, a text or an option: the one the agent proposes, and in Copilot CLI «(sin contestar)», which says that nobody has answered.

#### Scenario: A text changed after a stop

- **GIVEN** three pages answered, the first one with «MariaDB», which the agent took before the hub stopped
- **WHEN** the owner writes «Oracle» in the first page and presses «Enviar»
- **THEN** nothing is confirmed, and the panel shows the first page, says that there is something written in the window and offers it

#### Scenario: Something else written in the window

- **GIVEN** three pages of Copilot CLI answered on the card, the second one a text, in whose field the owner has written another text in the terminal
- **WHEN** the owner presses «Enviar»
- **THEN** nothing is confirmed, the text of the window stays, and the panel shows the second page and says that there is something written there

#### Scenario: A question answered after its «(sin contestar)»

- **GIVEN** a Copilot CLI that asks three questions, the second one with «(sin contestar)» in the window since a send that stopped at the third
- **WHEN** the owner answers the second one on the card, with a text or with options, and presses «Enviar»
- **THEN** Copilot CLI gets that answer for the second question, and no «(sin contestar)» with it

### Requirement: The pages with no answer are sent unanswered

«Enviar» SHALL give the agent the answers there are and leave the others unanswered, whichever they are, save the one that names a lone answer. The agent SHALL never get for one of them the option under its cursor nor a proposal the owner took off on the card. When the agent cannot send the others without an answer to its last question, the hub SHALL answer that one with «(sin contestar)». An answer such a page has in the window, not shown on the card, SHALL be kept.

#### Scenario: One left

- **GIVEN** a task whose Claude asks three questions, the first and the third answered on the card, which says that one question is left
- **WHEN** the owner presses «Enviar»
- **THEN** Claude Code goes on with those two answers and none for the second question

#### Scenario: The last one, in Antigravity

- **GIVEN** a task whose Antigravity asks three questions, the first two answered on the card
- **WHEN** the owner presses «Enviar»
- **THEN** Antigravity gets the two answers and the third question as skipped, not its first option

#### Scenario: The last one, in Copilot CLI

- **GIVEN** a task whose Copilot CLI asks two questions, the last one with options and one answer, only the first one answered on the card
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI gets that answer and «(sin contestar)» for the last question, not the option under its cursor

#### Scenario: The last one, a text of Copilot CLI

- **GIVEN** a task whose Copilot CLI asks three questions, the last one a text, only the first two answered on the card
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI goes on with those two answers alone

#### Scenario: A proposal taken off

- **GIVEN** a task whose Copilot CLI proposes «Correo» for a question that takes several answers, unticked by the owner on the card, and other question answered there
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI does not get «Correo»

#### Scenario: A later page answered in the window

- **GIVEN** a window whose owner answered the third question with «Nube» and went back to the first one, and a card with only the first one answered
- **WHEN** the owner presses «Enviar»
- **THEN** the agent gets the answer of the card for the first one, none for the second and «Nube» for the third
