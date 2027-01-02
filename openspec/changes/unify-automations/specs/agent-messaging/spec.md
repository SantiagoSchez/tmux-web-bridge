## ADDED Requirements

### Requirement: The message of an automation names it and has nobody to answer

The header of a message an automation sends SHALL name the automation and say that the owner set it up, and SHALL NOT offer the reply command. A reply to it SHALL be refused, saying that there is nobody to answer. Its end SHALL be told to the owner by the automation (see `automations`), and no notice SHALL be typed into any agent. Wherever the panel shows such a message it SHALL name the automation as its sender.

#### Scenario: The agent reads it

- **GIVEN** an automation «Seguir» that writes to the agent `tests` of `api` on `mac`
- **WHEN** its message is delivered
- **THEN** the header says that it comes from the owner's automation «Seguir», and gives no command to reply

#### Scenario: The agent tries to reply

- **GIVEN** a delivered message of an automation with the number 57
- **WHEN** its agent runs `twb-agent.sh reply 57`
- **THEN** the command fails and says that the message comes from an automation, with nobody to answer

#### Scenario: On the board

- **GIVEN** the message of the automation «Seguir» delivered to an agent with a card
- **WHEN** the owner looks at the card in «Agentes»
- **THEN** the message shows as from the automation «Seguir»

#### Scenario: It expires

- **GIVEN** the message of an automation whose agent never takes it
- **WHEN** it expires
- **THEN** no agent is told, and the run of the automation ends in an error
