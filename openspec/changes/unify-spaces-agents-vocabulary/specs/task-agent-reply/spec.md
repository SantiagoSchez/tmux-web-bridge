# Spec Delta

## MODIFIED Requirements

### Requirement: A question takes a free answer

When the agent's question has a field for the owner's own words, the card and the detail SHALL offer «Otra respuesta…», which opens a text box with «Cancelar» and, when the question shows with no pages, «Responder». The text SHALL reach the agent's field whole, without the blank space around it, line breaks included when its field takes them and as spaces when it does not. A permission SHALL offer no free answer, and neither SHALL a question whose field the hub does not recognise.

#### Scenario: An answer in the owner's words

- **GIVEN** a question of Claude Code with two options
- **WHEN** the owner presses «Otra respuesta…», writes «MariaDB, como en producción» and presses «Responder»
- **THEN** Claude Code takes «MariaDB, como en producción» as the answer

#### Scenario: The agent's cursor on an empty field

- **GIVEN** a question of Claude Code whose empty field shows its cursor drawn over the first letter of the field's placeholder
- **WHEN** the owner sends a free answer
- **THEN** the hub takes the field as empty, and Claude Code gets that answer

#### Scenario: With options ticked

- **GIVEN** a question that takes several answers and has a field for the owner's words
- **WHEN** the owner ticks the first option, writes «y también los tests» and presses «Enviar»
- **THEN** the agent receives the first option and that text

#### Scenario: A permission

- **GIVEN** a card with a permission
- **WHEN** the owner looks at it
- **THEN** it offers its options and no «Otra respuesta…»

#### Scenario: A field the hub does not recognise

- **GIVEN** a version of an agent that draws its field in a way the hub does not know
- **WHEN** it asks a question
- **THEN** the card offers the options, no «Otra respuesta…», and «Ver agente»

### Requirement: A question the hub cannot read offers the window

When a window waits for an answer or a permission that the hub cannot read whole on its screen, the card and the detail SHALL say that the question has to be answered in the terminal, with «Ver agente», and SHALL show no options. When the screen shows no question at all but the agent's input box, as after a refused permission, they SHALL say that it asks nothing any more, and the detail SHALL offer «Escríbele algo».

#### Scenario: A low window that a terminal shows

- **GIVEN** a question of five options in a window that the owner has open in a terminal, too low for them, which shows the first two and that there are three more
- **WHEN** the owner looks at the card
- **THEN** it says that the question has to be answered in the terminal, and does not offer those two as if they were all
- **AND** the window keeps its size

#### Scenario: A question about to be drawn

- **GIVEN** a task whose Claude got an answer and asks another question, whose menu is not on its screen yet
- **WHEN** the owner looks at the card
- **THEN** it does not say that the question has to be answered in the terminal, and shows the new question once it is on the screen

#### Scenario: After refusing a permission

- **GIVEN** a task whose Claude asked for a permission, refused by the owner, and which now waits to be told what to do instead
- **WHEN** the owner opens its detail
- **THEN** it says that the agent asks nothing any more, and a text sent from «Escríbele algo» makes the agent go on

### Requirement: A page offers a free answer when its field is recognised

A page with options SHALL offer «Otra respuesta…» unless the window shows a page with options whose field the hub does not recognise: then no page with options SHALL offer it, and the card SHALL offer «Ver agente». A text for a page whose field the hub does not recognise once it gets there SHALL stop «Enviar» as any answer the hub cannot give, and SHALL stay in sight in its page.

#### Scenario: A page whose field the hub does not recognise

- **GIVEN** a version of an agent that draws its field in a way the hub does not know
- **WHEN** it asks two questions at once and the owner looks at both pages
- **THEN** each offers its options, no «Otra respuesta…», and «Ver agente»

#### Scenario: A field not recognised on the way

- **GIVEN** two pages answered on the card, the second one with a text, whose field the hub does not recognise and has not seen yet
- **WHEN** the owner presses «Enviar»
- **THEN** nothing is confirmed nor typed in the second question, and the card shows its page with the text and says that it takes no text
