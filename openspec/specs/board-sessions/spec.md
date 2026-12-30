# board-sessions Specification

## Purpose
How the «Agentes» board shows the windows with an agent that no task launched: when each one gets its card, which of its agents the card and the detail speak for, when it ends, and when a finished task goes back to Doing because its agent works again.

## Requirements

### Requirement: Every window with an agent is on the board

A window where an agent runs (Claude Code, Antigravity or Copilot CLI) and that no task on the board launched SHALL be one task in Doing, whoever opened it, on every machine of the panel that answers, the windows open before the hub started included. It SHALL have a card, or a row in a team when another agent opened it (`agent-families`). A window with no agent SHALL have neither. While the hub launches a task on a machine, it SHALL add none for that machine's windows, so none is there twice.

#### Scenario: A session opened by hand

- **GIVEN** the board open and no task on «linux-box»
- **WHEN** the owner starts Claude Code in a window of «linux-box» from a terminal
- **THEN** within a few seconds Doing shows a card for that window

#### Scenario: A window with a shell

- **GIVEN** a window of «linux-box» with only a shell
- **WHEN** the owner looks at the board
- **THEN** it has no card, and it gets one when an agent starts in it

#### Scenario: A launched task

- **GIVEN** a task in the Inbox for «linux-box»
- **WHEN** the queue launches it and its agent starts
- **THEN** Doing shows the task, and no second card for its window

#### Scenario: The hub restarts

- **GIVEN** three cards of sessions in Doing
- **WHEN** the hub restarts and the machines answer again
- **THEN** Doing shows the same three cards, each with the time it already had

#### Scenario: A window that another agent's message opened

- **GIVEN** «plan» at rest, with its card in «En reposo»
- **WHEN** a message of «plan» opens the window «tests» and its agent starts to work
- **THEN** «tests» is a row at work in the card of «plan», and «Trabajando» has no card for it

### Requirement: A session's card follows its window

The card of a session SHALL show the name of its window as its title, its agent, its machine, its space, and the branch where the agent works, with «Sesión» and the folder in its detail, each as it is now while its agent is in the window and as it was last after that. It SHALL offer what a launched task offers in Doing: its state, its question and its answers, its terminal, the box to write to its agent, and its «⋯» menu. It SHALL NOT offer to edit it or show anything asked for.

#### Scenario: The window is renamed

- **GIVEN** the card of a session whose window is called «claude»
- **WHEN** its agent renames the window to «Arreglar el login»
- **THEN** the card is called «Arreglar el login»

#### Scenario: Its agent asks

- **GIVEN** a session opened by hand whose agent asks a question with three options
- **WHEN** the owner presses the second one on its card
- **THEN** the agent gets it, as with a launched task, and the header no longer counts it among those that wait

### Requirement: A window with several agents has one card

In a window with several agents, the card of its session SHALL show the one whose state is the most urgent, and its detail that one's state, question and terminal. An answer or a text SHALL reach only the agent shown when the owner sent it, and SHALL be refused when it is no longer there. While the owner has something not sent for one, what shows it SHALL stay on that one, and SHALL say when another one waits for an answer or has finished its turn.

#### Scenario: One of two agents asks

- **GIVEN** a window with two agents, the one on the left at work and the one on the right asking a question
- **WHEN** the owner looks at the board
- **THEN** the window has one card, with the question of the one on the right

#### Scenario: The other one starts to ask

- **GIVEN** the detail of that window's card, with a text half written for the agent on the left
- **WHEN** the agent on the right asks a question
- **THEN** the detail still shows the agent on the left, at work, and the text, and says that another agent of the window waits for an answer
- **AND** «Enviar» sends the text to the one on the left, and then the detail shows the question of the one on the right

### Requirement: The detail stays on the agent whose finished turn it shows

When the detail of a session shows the finished turn of one of the agents of its window, it SHALL stay on that agent once the turn counts as seen, and SHALL say when another one has finished its turn too. It SHALL leave it when that agent works again or is gone, when another one asks something, and when the detail closes or goes to another task.

#### Scenario: Two agents finished

- **GIVEN** a window with two agents that finished their turn, and the detail of its card on the one on the left
- **WHEN** the owner looks at it for a few seconds
- **THEN** the detail is still on the one on the left, with «Turno terminado», and says that another agent of the window has finished its turn
- **AND** the turn of the one on the right does not count as seen, so the task still waits for the owner

#### Scenario: Opening it again

- **GIVEN** that detail, with the turn of the one on the left seen
- **WHEN** the owner closes it and opens it again
- **THEN** it shows the finished turn of the one on the right

#### Scenario: Another one asks meanwhile

- **GIVEN** that detail, with the turn of the one on the left seen and nothing written
- **WHEN** the one on the right asks a question
- **THEN** the detail shows its question

### Requirement: A session reaches Done when it ends

The card of a session SHALL move to Done when the owner chooses «Marcar como hecha», when its machine answers and its window is closed or its tmux server is another one, when its agent has been gone from the window for 30 seconds, or when its machine leaves the panel. A machine that does not answer SHALL leave it in Doing. Its window SHALL never be closed by it. A closed session SHALL NOT be offered back to Doing.

#### Scenario: Closing the window

- **GIVEN** the card of a session on «linux-box»
- **WHEN** the owner closes its window
- **THEN** the card moves to Done with the name the window had

#### Scenario: The agent leaves

- **GIVEN** the card of a session whose window keeps a shell under the agent
- **WHEN** the owner quits the agent and 30 seconds pass
- **THEN** the card moves to Done with the name the window had while the agent was there, and the window stays open

#### Scenario: The agent restarts

- **GIVEN** the card of a session whose agent is closed and opened again within 30 seconds, to change its account
- **WHEN** the hub sees the window without an agent and then with it
- **THEN** the card never leaves Doing

#### Scenario: The machine restarted

- **GIVEN** the cards of two sessions on «linux-box»
- **WHEN** «linux-box» restarts and answers with a new tmux server
- **THEN** both cards move to Done, and the windows restored with an agent get new ones

### Requirement: A task at work again goes back to Doing

A task in Done whose window is still open SHALL go back to Doing on its own when its agent, after having stopped working since the task got to Done, works or asks again, and when an agent starts in the window after having none. In a window with several agents each one SHALL count on its own: any of them for a session, and for a launched task only its own while its pane has one. The work under way when it got to Done SHALL NOT bring it back.

#### Scenario: One more request in the terminal

- **GIVEN** a session in Done by «Marcar como hecha», whose agent waits with its window open
- **WHEN** the owner writes to that agent in the terminal
- **THEN** its card goes back to Doing

#### Scenario: The agent marks its own task

- **GIVEN** a task on the issue 42 the owner marked as done while its agent, on a machine with an older kit, runs the command that marked it done and then writes its last summary
- **WHEN** its turn ends
- **THEN** the task has stayed in Done all the time

#### Scenario: Another agent never stops

- **GIVEN** a session in Done by «Marcar como hecha», with one agent of its window that has worked all the time since and another one that waits
- **WHEN** the one that waits asks a question
- **THEN** the card goes back to Doing with that question

#### Scenario: Another agent works beside a finished task

- **GIVEN** a launched task in Done whose agent waits, and another agent the owner opened beside it in the same window
- **WHEN** the other agent starts to work
- **THEN** the task stays in Done

### Requirement: Only the hub makes the cards of sessions

No route SHALL take a session as a task to add, from the panel's session or from an access token, and none SHALL be launched by the queue. A new card SHALL make no notice and leave nothing in «Actividad».

#### Scenario: From an access token

- **GIVEN** a read and write access token
- **WHEN** a client sends with it a task whose origin is a session
- **THEN** the hub answers 400 and the board is unchanged

#### Scenario: Ten windows at once

- **GIVEN** a machine that connects with ten agents open
- **WHEN** their cards appear in Doing
- **THEN** no device gets a notification for it

### Requirement: A card lists the other agents of its window

The card of a window, a launched task's included, SHALL end with a section «También en la ventana» that gives every other agent of the window a line: its mascot in the pose of its state, its name and its state, in the board's words. The lines SHALL NOT be buttons, and those agents SHALL NOT decide the card's column nor make a mascot jump. With no other agent, and in «Hechas», there SHALL be no section.

#### Scenario: Another agent at work in the window

- **GIVEN** a window with Claude Code asking a question and Antigravity at work beside it
- **WHEN** the owner looks at the board
- **THEN** the window has one card, in «Te esperan», with Claude Code's mascot and question
- **AND** it ends with «También en la ventana» and the line «Antigravity, trabajando», with Antigravity's mascot at work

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
- **THEN** the card has no «También en la ventana»

#### Scenario: A window with several agents in Hechas

- **GIVEN** the card of a window with two agents
- **WHEN** the owner chooses «Marcar como hecha»
- **THEN** the card in «Hechas» has no «También en la ventana»

### Requirement: The list of the other agents follows its card

With the mascots turned off in the device's settings, each line of «También en la ventana» SHALL keep the name and the state alone. While the machine does not answer, the section SHALL stay as the panel last knew it, dimmed with its card.

#### Scenario: The other agents without mascots

- **GIVEN** a device with the mascots turned off, and a window with a second agent at work, Antigravity
- **WHEN** the owner looks at its card
- **THEN** the section says «Antigravity, trabajando», with neither a mascot nor an emoji

#### Scenario: The machine of a window with several agents disconnects

- **GIVEN** a card with «Antigravity, trabajando» in its section
- **WHEN** its machine stops answering
- **THEN** the card is dimmed with its section, which still says «Antigravity, trabajando»

### Requirement: The row of an agent in a team says the other agents of its window

The row of an agent in a team (`agent-families`) SHALL say, on the card and in the detail, what the section «También en la ventana» of its card would: the name and the state of every other agent of its window, in text and with no mascots. Those agents SHALL NOT take the row out of its team. While the machine does not answer, the row SHALL keep what the panel last knew.

#### Scenario: Another agent beside a launched task in a team

- **GIVEN** «plan» launched «tests», which works in its team, and Antigravity, which the owner opened beside it in the same window
- **WHEN** Antigravity asks a question
- **THEN** «tests» stays a row of «plan», at work, and the row says «También en la ventana: Antigravity, te pregunta»
- **AND** the row of «tests» in the detail of «plan» says it too

#### Scenario: The machine of that window disconnects

- **GIVEN** the row of «tests» that says «También en la ventana: Antigravity, te pregunta»
- **WHEN** its machine stops answering
- **THEN** the row is dimmed and still says it
