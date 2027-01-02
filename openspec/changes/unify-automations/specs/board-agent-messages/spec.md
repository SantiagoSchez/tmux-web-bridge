## MODIFIED Requirements

### Requirement: The last message received stays at its receiver

The card, the row and the detail of an agent SHALL show the last message it received from another agent or from an automation until another one comes or the hub forgets it: «De» and the sender's window or the automation's name, when it was delivered and up to two lines of its text without format marks. No text SHALL say that the agent read it. What twb itself writes to an agent SHALL NOT show, nor SHALL the messages of the agents inside a folded team.

#### Scenario: In a team

- **GIVEN** «tests» in the team of «plan»
- **WHEN** a message of «checkout» is delivered to it
- **THEN** its row shows «De checkout», the time and two lines of the text

#### Scenario: Another one comes

- **GIVEN** the card of «tests» shows a message of «checkout»
- **WHEN** a message of «docs» is delivered to it
- **THEN** its card shows only the one of «docs»

#### Scenario: Marks of format

- **GIVEN** a message whose text is a heading, a list and a block of code
- **WHEN** it shows at its receiver
- **THEN** it reads as plain text, with no mark of the heading, the list or the code

#### Scenario: A notice of twb

- **GIVEN** the card of «plan» shows a message of «tests»
- **WHEN** twb tells «plan» that «tests» has finished
- **THEN** its card still shows the message of «tests»

#### Scenario: A card in «Hechas»

- **GIVEN** «tests» received a message and its window closed
- **WHEN** the owner looks at its card in «Hechas»
- **THEN** it still shows the message

#### Scenario: From an automation

- **GIVEN** the automation «Seguir» that writes to «tests»
- **WHEN** its message is delivered
- **THEN** the card of «tests» shows «De Seguir», the time and two lines of the text
