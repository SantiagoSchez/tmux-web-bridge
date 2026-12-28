# Task agent reply

## MODIFIED Requirements

### Requirement: An answer goes only to the question it was given to

Right before typing, the hub SHALL read the pane again and type nothing unless it shows the same question, with the same options, that the owner saw. The time left that an agent counts down in its question SHALL NOT make it another one. While it types a free answer it SHALL check the screen at each step, and SHALL never press the key that submits unless the field of that question shows the text, or what the agent shows of a long one: its end, or its number of lines. An answer it does not give SHALL be refused with a message, and what the owner wrote SHALL stay.

#### Scenario: The question changed

- **GIVEN** a card with a question, answered in the terminal a moment ago, whose agent now asks for a permission
- **WHEN** the owner presses an option of the old question
- **THEN** nothing is typed, the panel says that the question is no longer there, and the card shows the permission

#### Scenario: A text for a question that is gone

- **GIVEN** a free answer written for a question that was answered in the terminal meanwhile
- **WHEN** the owner presses «Responder»
- **THEN** nothing is typed and the text is still in the panel for the owner to copy or send

#### Scenario: The machine restarted

- **GIVEN** a task whose tmux server was replaced by another one, with a pane of the same id
- **WHEN** the owner answers from a card not updated yet
- **THEN** nothing is typed in that pane

#### Scenario: A long text

- **GIVEN** a free answer of 15 lines, of which the agent shows only the last ones
- **WHEN** the owner presses «Responder»
- **THEN** the hub submits it once the field shows its end, and the agent receives the 15 lines

#### Scenario: The field does not open

- **GIVEN** a free answer whose field does not show on the screen after the hub asks for it
- **WHEN** a few seconds pass
- **THEN** the hub types no text, submits nothing, and the panel says that the answer could not be given and offers the window

#### Scenario: A permission that counts down

- **GIVEN** the card of a Claude Code permission that says «Claude Code will automatically block this request in 0:46, to avoid holding up an unattended session»
- **WHEN** the owner presses «Yes» 20 seconds after the card read it, with the permission still on screen
- **THEN** the agent receives the answer

#### Scenario: Another permission while it counts down

- **GIVEN** that same card, and another permission now on screen, with another command and a time left of its own
- **WHEN** the owner presses «Yes»
- **THEN** nothing is typed, and the panel says that the question is no longer there
