# board-agent-messages Specification

## Purpose
How the «Agentes» board shows the messages that the agents send each other: the one that waits for the owner on the card of its sender, the envelope that goes to its receiver, the last one each agent received, and the whole conversation of two agents.

## Requirements

### Requirement: An agent with a message that waits goes to «Te esperan»

An agent in Doing with a message that waits for the owner's decision SHALL be in «Te esperan», though it works, and SHALL count among who waits. Its card SHALL keep the label of its own state. In a team it SHALL leave the gap of an agent that waits, which says that it wants to send a message when it waits for nothing else. It SHALL go back to its place once no message of it waits, unless it waits for another reason.

#### Scenario: An agent at work

- **GIVEN** the agent of «checkout» in «Trabajando», which no rule allows to write to «tests»
- **WHEN** it sends a message to «tests» and goes on working
- **THEN** its card goes to «Te esperan», says «Trabajando» and is blue, and the header counts one more that waits

#### Scenario: An agent of a team

- **GIVEN** «plan», at work, opened «api» and «tests», which work
- **WHEN** a message of «tests» starts to wait
- **THEN** «tests» has a card in «Te esperan», and the team of «plan» shows its gap, which says «quiere enviar un mensaje», and counts «1 te espera, 1 trabajando»

#### Scenario: An orchestrator

- **GIVEN** «plan» in «Trabajando» with «api» at work and «docs» at rest in its team
- **WHEN** a message of «plan» starts to wait
- **THEN** its card goes to «Te esperan» with the row of «docs» and a gap for «api», which has a card in «Trabajando»

#### Scenario: Several messages

- **GIVEN** «checkout» in «Te esperan» with two messages that wait, to «tests» and to «docs»
- **WHEN** the owner accepts the first one
- **THEN** its card stays in «Te esperan» with the second one, and goes back once the owner decides it

#### Scenario: It also asks

- **GIVEN** «checkout» asks a question and has a message that waits
- **WHEN** the owner accepts the message
- **THEN** its card stays in «Te esperan» with the question

#### Scenario: Every device alike

- **GIVEN** the card of «checkout» got to «Te esperan» for a message five minutes ago
- **WHEN** the owner opens the board on another device
- **THEN** the card is in «Te esperan», in the place of five minutes ago

### Requirement: The card of the sender decides the message

The card and the detail of an agent SHALL show each message of it that waits, the oldest first: «Quiere escribir a» and the receiver's window, up to three lines of its text without format marks, what accepting it opens when the receiver's window is not open, and the three decisions «Pendientes» offers for it. The message SHALL stay in «Pendientes» too.

#### Scenario: A message of ten lines

- **GIVEN** the card of «checkout» shows a message to «tests» of ten lines
- **WHEN** the owner looks at it
- **THEN** it reads «Quiere escribir a tests», three lines of the text and «Aceptar», «Rechazar» and «Permitir siempre»

#### Scenario: Rejecting

- **GIVEN** the card of «checkout», at work, shows a message that waits
- **WHEN** the owner presses «Rechazar»
- **THEN** the message leaves the card and «Pendientes», the card goes back to «Trabajando», and no envelope flies

#### Scenario: A receiver that is not open

- **GIVEN** a message of «checkout» to the new window «tests» waits
- **WHEN** the owner looks at the card of «checkout»
- **THEN** it says that accepting it opens a new agent, and its third decision is «Permitir a su equipo»

#### Scenario: From the header

- **GIVEN** the only one that waits is «checkout», with a message
- **WHEN** the owner presses «Te esperan 1» in the header
- **THEN** its detail opens with the message and its decisions

### Requirement: A message that stops waiting leaves the card

When a message stops waiting without the owner deciding on this device (it expires, or it is decided elsewhere), its decisions SHALL leave the card, the detail and the conversation at once. The conversation SHALL then say what became of it.

#### Scenario: It expires in view

- **GIVEN** the conversation of «checkout» and «tests» is open, with a message that waits
- **WHEN** the message expires
- **THEN** its decisions leave the conversation, which says that it expired without a decision, and the card of «checkout» goes back to its place

### Requirement: An envelope flies from the sender to the receiver

With the board in view, a message that is accepted by the owner, a rule or a team permission SHALL send an envelope from its sender's mascot to its receiver's, once: after the sender is back in its place when it leaves «Te esperan». A receiver with no card yet SHALL get it when the message is delivered. The receiver's mascot SHALL carry a mark for a few seconds. No envelope SHALL fly with reduced motion, with the mascots off, or for a message accepted while the board was not in view.

#### Scenario: Accepted by the owner

- **GIVEN** «checkout», at work, is in «Te esperan» for a message to «tests»
- **WHEN** the owner accepts it
- **THEN** its mascot jumps back to «Trabajando», and then an envelope flies from it to the mascot of «tests»

#### Scenario: Allowed by a rule

- **GIVEN** a rule allows the spaces of «checkout» and «tests»
- **WHEN** «checkout» sends a message to «tests»
- **THEN** the envelope flies, and no card changes column

#### Scenario: Reduced motion

- **GIVEN** a device that asks for reduced motion
- **WHEN** the owner accepts a message to «tests»
- **THEN** nothing crosses the board, and the message shows at «tests»

#### Scenario: A folded team

- **GIVEN** «tests» is in the folded team of «plan»
- **WHEN** a message to «tests» is accepted
- **THEN** the envelope lands on the mascot of «tests» in the folded line of the team

#### Scenario: Another tab of the phone

- **GIVEN** the board of a phone on «Trabajando», where «checkout» is, and «tests» in «En reposo»
- **WHEN** a message from «checkout» to «tests» is accepted
- **THEN** the envelope lands on the tab «En reposo»
- **AND** nothing flies when neither of the two is in the tab in view

#### Scenario: The board was closed

- **GIVEN** a message was accepted while the panel showed a window
- **WHEN** the owner opens the board
- **THEN** no envelope flies, and the message shows at its receiver

#### Scenario: A receiver twb opens

- **GIVEN** the owner accepts a message to a new window, which has no card
- **WHEN** its agent takes the message and its card is on the board
- **THEN** the envelope flies to it then

### Requirement: The last message received stays at its receiver

The card, the row and the detail of an agent SHALL show the last message it received from another agent until another one comes or the hub forgets it: «De» and the sender's window, when it was delivered and up to two lines of its text without format marks. No text SHALL say that the agent read it. What twb itself writes to an agent SHALL NOT show, nor SHALL the messages of the agents inside a folded team.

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

### Requirement: A message accepted and not delivered says why

A message accepted and not delivered yet SHALL show at its receiver before the ones delivered, with a dashed border and, in the place of the time, what it waits for: the owner's answer when the receiver asks («Le llegará cuando le contestes»), its machine to connect, the owner to leave the copy mode of its terminal, or its agent to start. With none of them it SHALL say that it will get there at once.

#### Scenario: A receiver that asks

- **GIVEN** «tests» asks a question
- **WHEN** the owner accepts a message to it
- **THEN** its card shows the message with a dashed border and «Le llegará cuando le contestes»
- **AND** once the owner answers and the message is delivered, it shows the time and a plain border

#### Scenario: Copy mode

- **GIVEN** the terminal of «tests» is in copy mode
- **WHEN** the owner accepts a message to it
- **THEN** its card says that the message will get there when the owner leaves the copy mode

#### Scenario: The same reason in the conversation

- **GIVEN** the card of «tests» says why a message has not been delivered
- **WHEN** the owner opens its conversation
- **THEN** the message says the same there

#### Scenario: A machine that does not answer

- **GIVEN** `mac`, the machine of «tests», is not connected
- **WHEN** the owner accepts a message to «tests»
- **THEN** its dimmed card says that the message will get there when `mac` is connected again

### Requirement: A message opens whole

Pressing a message on a card, a row or a detail SHALL open the conversation of its two agents, whether or not its text fits, and not the detail of the agent. «Leer entero ›» SHALL show on it only when its text does not fit in its lines.

#### Scenario: A text that fits

- **GIVEN** the row of «tests» shows a message of one line
- **WHEN** the owner presses the message
- **THEN** it had no «Leer entero ›», and the conversation of «tests» with its sender opens

#### Scenario: A text that does not fit

- **GIVEN** the card of «checkout» shows a message that waits, of ten lines
- **WHEN** the owner looks at it
- **THEN** it has «Leer entero ›»

### Requirement: The conversation shows what two agents wrote to each other

The conversation SHALL be a panel at the right side of the board, and the whole screen on a phone, with the messages the hub keeps between two agents, the oldest first, open at the last one. Those of the agent it was opened from SHALL be at the right, and the other's at the left, each with its mascot, its window and its time, and its text with its Markdown format. It SHALL follow new messages while open.

#### Scenario: Opened from the receiver

- **GIVEN** «checkout» and «tests» sent each other four messages
- **WHEN** the owner presses the last one on the card of «tests»
- **THEN** the conversation shows the four, those of «tests» at the right and those of «checkout» at the left, with the last one in view

#### Scenario: A long message

- **GIVEN** a message of 6,000 characters in the conversation
- **WHEN** the owner looks at it
- **THEN** it is cut, with «Ver entero», which shows it whole

#### Scenario: One that waits

- **GIVEN** the last message of the conversation waits for the owner
- **WHEN** the owner opens the conversation
- **THEN** that message is whole, however long, with its decisions under the text

#### Scenario: One that did not get there

- **GIVEN** the owner rejected a message of «checkout» to «tests»
- **WHEN** the owner opens their conversation
- **THEN** the message is there and says that it was rejected

#### Scenario: A new one while it is open

- **GIVEN** the conversation of «checkout» and «tests» is open
- **WHEN** «tests» answers and a rule lets the message through
- **THEN** the message shows at the end of the conversation

#### Scenario: Another card pressed beside it

- **GIVEN** a computer with a conversation open beside the board
- **WHEN** the owner presses a card
- **THEN** the conversation closes and the detail of that card shows

#### Scenario: The hub does not answer

- **GIVEN** the panel has no connection
- **WHEN** the owner opens a conversation
- **THEN** it says that the messages could not be read, with «Reintentar»

### Requirement: An agent that writes to several has one conversation with each

When the agent of the conversation has messages with several others, the panel SHALL have at its top a button for each, the one with the latest message first, that shows the conversation with it.

#### Scenario: Two others

- **GIVEN** «tests» has messages with «checkout» and, later, with «docs»
- **WHEN** the owner opens the conversation from the message of «checkout»
- **THEN** its top has «docs» and «checkout», the second one chosen, and pressing «docs» shows the messages with it

#### Scenario: Only one other

- **GIVEN** «tests» has messages only with «checkout»
- **WHEN** the owner opens the conversation
- **THEN** it has no buttons to choose

### Requirement: An answer says what it answers when it is not the one above

A message sent as the answer to another one of the conversation SHALL say «Responde a» with the start of that one only when it is not the message right above.

#### Scenario: Out of order

- **GIVEN** «checkout» sent «A» and then «B», and «tests» answers «A»
- **WHEN** the owner reads the conversation
- **THEN** the answer says that it answers «A»

#### Scenario: Right after

- **GIVEN** «checkout» sent «A», and «tests» answers it next
- **WHEN** the owner reads the conversation
- **THEN** the answer does not say what it answers

### Requirement: A message finds the cards of its two agents

Each end of a message SHALL be the card of the window it names. When no card has it, or its card is done or lost its window and tmux started again, it SHALL be the only card in use on its machine with the same space and window names, unless it may be another agent's, and with none the card it had. An end with no card SHALL still have its name in the message and its part in the conversation. Two agents of one window share its card, where their messages SHALL show with no envelope.

#### Scenario: A sender that is gone

- **GIVEN** the card of «tests» shows a message of «checkout», whose card is no longer on the board
- **WHEN** the owner presses it
- **THEN** the conversation opens with the messages of both, and says that «checkout» is not on the board any more

#### Scenario: A sender with no card

- **GIVEN** a message waits whose sender has no card on the board
- **WHEN** the owner looks at the board
- **THEN** the message is in «Pendientes» only

#### Scenario: A sender in «Hechas»

- **GIVEN** a message of «checkout» waits, and its window closes
- **WHEN** the owner looks at the board
- **THEN** its card is in «Hechas», shows the message with its decisions, and does not count among who waits

#### Scenario: A sender done in its team

- **GIVEN** «tests», of the team of «plan», is done and left a message that waits
- **WHEN** the owner shows the done agents of the team
- **THEN** the row of «tests» shows the message with its decisions

#### Scenario: tmux started again

- **GIVEN** «tests» received a message, and tmux started again on its machine and restored its window
- **WHEN** the board has the new card of «tests», and the old one in «Hechas»
- **THEN** the new card shows the message, and the old one does not

#### Scenario: A sender that comes back with tmux

- **GIVEN** a message of «checkout» waits, and tmux started again on its machine and restored its window
- **WHEN** the board has the new card of «checkout»
- **THEN** the new card goes to «Te esperan» with the message and its decisions, and the old one stays in «Hechas» without it

#### Scenario: A launched agent that comes back with tmux

- **GIVEN** a message of «api», a task launched from twb, waits, and after tmux starts again the hub cannot find the window of the task
- **WHEN** the board has a card for the restored window of «api»
- **THEN** that card has the message and its decisions

#### Scenario: Another window of the same name

- **GIVEN** «tests» received a message and its window closed, with its card in «Hechas»
- **WHEN** the owner opens another window with the same name on the same tmux server
- **THEN** its new card has no message, and the one in «Hechas» keeps its own

### Requirement: A disconnected machine keeps its messages

While the machine of a sender does not answer, its dimmed card SHALL stay in «Te esperan» with the message that waits and its decisions. Decided then, the card SHALL stay there until the machine answers.

#### Scenario: Deciding with the machine down

- **GIVEN** the card of «checkout» is in «Te esperan» for a message, and its machine stops answering
- **WHEN** the owner accepts the message
- **THEN** the message leaves the card, which stays dimmed in «Te esperan», and goes to its place once the machine answers

### Requirement: The hub sends the board only the messages it draws

The hub SHALL send each panel the messages accepted and not delivered yet and the last one delivered to each agent, with their text without format marks and cut, and SHALL answer the whole conversation of a card only when the panel asks for it. An agent's token and an access token SHALL NOT be able to ask for it.

#### Scenario: A long history

- **GIVEN** the hub keeps 500 messages delivered to ten agents
- **WHEN** a panel connects
- **THEN** it gets ten of them, none longer than its cut

#### Scenario: A request with an agent's token

- **WHEN** a request with a machine's agent token asks for the messages of a card
- **THEN** the hub refuses it

### Requirement: Another agent of the same name is not an end of the message

The card of a window that was open beside the one a message names, on the same tmux server, is another agent's, and SHALL never be the card of that end, whatever their names. After tmux starts again, no card SHALL be the one of that end by its names when another agent of those names was open beside it.

#### Scenario: Another agent of the same name with no card for the sender

- **GIVEN** two windows «tests» ran an agent each, a message of the first waits, and the first closed and its card was removed from the board
- **WHEN** the owner looks at the board
- **THEN** the card of the second does not show the message, which is in «Pendientes»

#### Scenario: tmux started again with two agents of the same name

- **GIVEN** two windows «tests» ran an agent each, the first received a message, and tmux started again and brought back one «tests»
- **WHEN** the board has the card of the restored window
- **THEN** that card does not show the message

#### Scenario: twb could not start the agent it opened again

- **GIVEN** two windows «tests» ran an agent each, the first closed, and twb opened it again for a message and could not start its agent
- **WHEN** the owner looks at the card of the second
- **THEN** that card does not show the message
