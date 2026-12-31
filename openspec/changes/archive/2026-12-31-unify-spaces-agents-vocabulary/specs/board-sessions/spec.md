# Spec Delta

## MODIFIED Requirements

### Requirement: A session's card follows its window

The card of a session SHALL show the name of its window as its title, its agent, its machine, its space, and the branch where the agent works, with «Agente» and the folder in its detail, each as it is now while its agent is in the window and as it was last after that. It SHALL offer what a launched task offers in Doing: its state, its question and its answers, its terminal, the box to write to its agent, and its «⋯» menu. It SHALL NOT offer to edit it or show anything asked for.

#### Scenario: The window is renamed

- **GIVEN** the card of a session whose window is called «claude»
- **WHEN** its agent renames the window to «Arreglar el login»
- **THEN** the card is called «Arreglar el login»

#### Scenario: Its agent asks

- **GIVEN** a session opened by hand whose agent asks a question with three options
- **WHEN** the owner presses the second one on its card
- **THEN** the agent gets it, as with a launched task, and the header no longer counts it among those that wait

### Requirement: A card lists the other agents of its window

The card of a window, a launched task's included, SHALL end with a section «En otros paneles» that gives every other agent of the window a line: its mascot in the pose of its state, its name and its state, in the board's words. The lines SHALL NOT be buttons, and those agents SHALL NOT decide the card's column nor make a mascot jump. With no other agent, and in «Hechas», there SHALL be no section.

#### Scenario: Another agent at work in the window

- **GIVEN** a window with Claude Code asking a question and Antigravity at work beside it
- **WHEN** the owner looks at the board
- **THEN** the window has one card, in «Te esperan», with Claude Code's mascot and question
- **AND** it ends with «En otros paneles» and the line «Antigravity, trabajando», with Antigravity's mascot at work

#### Scenario: The most urgent one changes

- **GIVEN** the card of a session in «Trabajando» that shows Claude Code, with «Antigravity, trabajando» in its section
- **WHEN** Antigravity asks for a permission
- **THEN** the card shows Antigravity and its permission, and the section says «Claude Code, trabajando»
- **AND** only Antigravity's mascot jumps to «Te esperan»

#### Scenario: Another agent beside a launched task

- **GIVEN** a launched task whose agent works, and another agent the owner opened beside it in the same window
- **WHEN** the other agent asks a question
- **THEN** the card stays in «Trabajando» with its own agent, and the section says that the other one asks

#### Scenario: The only agent of its window

- **GIVEN** a window with an agent and a shell beside it
- **WHEN** the owner looks at its card
- **THEN** the card has no «En otros paneles»

#### Scenario: A window with several agents in Hechas

- **GIVEN** the card of a window with two agents
- **WHEN** the owner chooses «Marcar como hecha»
- **THEN** the card in «Hechas» has no «En otros paneles»

### Requirement: The list of the other agents follows its card

With the mascots turned off in the device's settings, each line of «En otros paneles» SHALL keep the name and the state alone. While the machine does not answer, the section SHALL stay as the panel last knew it, dimmed with its card.

#### Scenario: The other agents without mascots

- **GIVEN** a device with the mascots turned off, and a window with a second agent at work, Antigravity
- **WHEN** the owner looks at its card
- **THEN** the section says «Antigravity, trabajando», with neither a mascot nor an emoji

#### Scenario: The machine of a window with several agents disconnects

- **GIVEN** a card with «Antigravity, trabajando» in its section
- **WHEN** its machine stops answering
- **THEN** the card is dimmed with its section, which still says «Antigravity, trabajando»

### Requirement: The row of an agent in a team says the other agents of its window

The row of an agent in a team (`agent-families`) SHALL say, on the card and in the detail, what the section «En otros paneles» of its card would: the name and the state of every other agent of its window, in text and with no mascots. Those agents SHALL NOT take the row out of its team. While the machine does not answer, the row SHALL keep what the panel last knew.

#### Scenario: Another agent beside a launched task in a team

- **GIVEN** «plan» launched «tests», which works in its team, and Antigravity, which the owner opened beside it in the same window
- **WHEN** Antigravity asks a question
- **THEN** «tests» stays a row of «plan», at work, and the row says «En otros paneles: Antigravity, te pregunta»
- **AND** the row of «tests» in the detail of «plan» says it too

#### Scenario: The machine of that window disconnects

- **GIVEN** the row of «tests» that says «En otros paneles: Antigravity, te pregunta»
- **WHEN** its machine stops answering
- **THEN** the row is dimmed and still says it
