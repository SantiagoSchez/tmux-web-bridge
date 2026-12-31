## MODIFIED Requirements

### Requirement: The tasks that wait for the owner have their own column

A task SHALL wait for the owner when its agent asks a question or a permission, finished a turn not seen yet or has a message to decide, when it could not launch, or when the hub cannot find its window. «Te esperan» SHALL hold those and the dimmed cards that were there when their machine stopped answering. The header and the arrows SHALL go through them by urgency (questions, permissions, messages, finished turns, failed launches, lost windows), then by who has waited longest.

#### Scenario: A question goes up

- **GIVEN** «Te esperan» with two finished turns, and a third task whose agent works
- **WHEN** the agent of the third one asks a question
- **THEN** its card goes to the top of «Te esperan»

#### Scenario: The most urgent one is not on top

- **GIVEN** «Te esperan» with a question on the bottom card and a turn that finished after it on the top one
- **WHEN** the owner presses «Te esperan 2» in the header
- **THEN** the detail of the question opens, and the arrow to the next one opens the finished turn

#### Scenario: A task that could not launch

- **GIVEN** an Inbox with three tasks, the last of which could not launch
- **WHEN** the owner looks at the board
- **THEN** that task is in «Te esperan» with its reason and «Reintentar», and the other two are in «En cola» with the order and the place of the queue

#### Scenario: Done

- **GIVEN** a task that reached Done yesterday and another that reached it a minute ago
- **WHEN** the owner looks at «Hechas»
- **THEN** the second one is above the first

#### Scenario: A message among who waits

- **GIVEN** three tasks: one asks a question, one finished its turn an hour ago and one works, with a message that has waited for a minute
- **WHEN** the owner presses «Te esperan 3» in the header and then the arrow to the next one twice
- **THEN** the details open in this order: the question, the message, the finished turn

### Requirement: A task's stage and its agent's state decide its column

A task in the Inbox SHALL be in «En cola», one in Done in «Hechas», and one in Doing in the column of its agent's state: «Te esperan» while it waits for the owner, even if it works, «Trabajando» while it works or asks nothing any more, and «En reposo» otherwise. One that could not launch SHALL be in «Te esperan». One whose machine stops answering SHALL stay in its column, or be in «En reposo» when the panel does not know which. One drawn in its team (`agent-families`) SHALL have no card there.

#### Scenario: An agent at work

- **GIVEN** a task in Doing whose agent works
- **WHEN** the owner looks at the board
- **THEN** its card is in «Trabajando»

#### Scenario: A finished turn

- **GIVEN** a task in «Trabajando»
- **WHEN** its agent finishes its turn and nobody is looking at its window
- **THEN** its card goes to «Te esperan», and to «En reposo» once the owner opens its window or its detail

#### Scenario: An agent that has done nothing yet

- **GIVEN** a session whose agent has just started, with no turn yet
- **WHEN** the owner looks at the board
- **THEN** its card is in «En reposo»

#### Scenario: A launch under way

- **GIVEN** a task of the queue
- **WHEN** the hub is launching it
- **THEN** its card stays in «En cola» and says that it is launching, until its agent runs

#### Scenario: A machine that stops answering

- **GIVEN** a task in «Trabajando» on «linux-box»
- **WHEN** «linux-box» stops answering
- **THEN** its card stays in «Trabajando» and says that «linux-box» is not connected

#### Scenario: Opening the panel with a machine down

- **GIVEN** a task in Doing on «linux-box», which does not answer, and no column remembered for its card
- **WHEN** the owner opens the panel
- **THEN** its card is in «En reposo» and says that «linux-box» is not connected

### Requirement: The phone's back button closes what is open over the board

On a phone, the back button SHALL close what is open over the board one step at a time before it leaves the board: the explorer's task form back to its list, a board's cards or a repository's issues back to the boards and repositories, the explorer, the form of an Inbox task, «Nueva tarea», «Límites de la cola», the conversation of two agents, the detail of a task and, last, the filter of a family or a project. What the owner typed in a form SHALL be lost only when that form is closed.

#### Scenario: Back from the explorer's form

- **GIVEN** the board on a phone, with the explorer open on the repository «acme/shop» and the form of its issue 42 shown
- **WHEN** the owner presses the phone's back button twice
- **THEN** the first press shows the issues of «acme/shop» again, the second the boards and repositories, and the board is still open under the explorer

#### Scenario: Back from an Inbox task's form

- **GIVEN** the board on a phone, with the form of an Inbox task open
- **WHEN** the owner presses the phone's back button
- **THEN** the form closes and the board shows the Inbox

#### Scenario: Back from a form opened from the detail

- **GIVEN** the board on a phone, with the detail of an Inbox task open and its form opened over it with «Editar»
- **WHEN** the owner presses the phone's back button twice
- **THEN** the first press shows the detail again, and the second the board

#### Scenario: A project filter

- **GIVEN** the board of a phone filtered to a project, with the detail of a task open
- **WHEN** the owner goes back twice
- **THEN** the first closes the detail and the second shows every card again, still on the board

#### Scenario: Back from a conversation

- **GIVEN** the board on a phone, with the detail of a task open and a conversation opened from it
- **WHEN** the owner goes back twice
- **THEN** the first closes the conversation and the second the detail

### Requirement: Closing a window over the board closes only that one

A tap outside the window on top, Escape or dragging it down SHALL close only that window and show the one below as it was left, as the phone's back button does; over the explorer's bottom window (its grid or its columns) they SHALL close the explorer. Adding a task from the explorer's form SHALL close the whole explorer. Escape with no window over the board SHALL close the conversation of two agents and, with none open, the detail of a task.

#### Scenario: A tap outside a card whole

- **GIVEN** the card 12 open whole over the columns of «Producto», found by searching «login» with the third list in view
- **WHEN** the owner taps outside the card 12
- **THEN** the card 12 closes, and the columns show with the search «login» and the third list in view

#### Scenario: Escape from the form opened from a card whole

- **GIVEN** the task form of the issue 42, opened with «Crear tarea» from the issue 42 whole
- **WHEN** the owner presses Escape
- **THEN** the form closes and the issue 42 whole shows again

#### Scenario: A tap outside the columns

- **GIVEN** the columns of «Producto» open, with nothing over them
- **WHEN** the owner taps outside them
- **THEN** the explorer closes and the board shows

#### Scenario: Adding the task

- **GIVEN** the task form of the card 12, opened from the card 12 whole
- **WHEN** the owner presses «A la cola»
- **THEN** the whole explorer closes, and the card's task is the last of the Inbox

#### Scenario: Escape with a window over the detail

- **GIVEN** the detail of an Inbox task open on a computer, and its form open over the board
- **WHEN** the owner presses Escape twice
- **THEN** the first press closes the form, and the second the detail

#### Scenario: Escape with a conversation over the detail

- **GIVEN** the detail of a task open on a computer, and a conversation opened from it
- **WHEN** the owner presses Escape twice
- **THEN** the first press closes the conversation, and the second the detail

### Requirement: Going through who waits leaves out the ones answered

When the owner answers or attends to a task that waits, its detail SHALL stay open, the count SHALL go down at once, and the arrows SHALL go on from the place that task had, without stopping at it again. It SHALL wait again when its agent asks something else or finishes another turn, or when what it asked is still unanswered after a few seconds. Moving on without answering SHALL leave a task that asks waiting, and one with a message to decide SHALL go on waiting.

#### Scenario: Answering one of three

- **GIVEN** three tasks that wait, with the detail of the second one open
- **WHEN** the owner answers its question
- **THEN** its detail stays open and says that the agent works, its bar and the header say «Te esperan 2», the arrow to the next one opens the third with «2/2», and the arrows no longer stop at the second

#### Scenario: Moving on without answering

- **GIVEN** the detail of the first of two tasks whose agents ask something
- **WHEN** the owner presses the arrow to the next one twice
- **THEN** the detail of the first one is open again, and the header still says «Te esperan 2»

#### Scenario: A finished turn

- **GIVEN** the detail of a task whose agent finished its turn
- **WHEN** the owner marks it as done, sends it a text or opens its window
- **THEN** the header no longer counts it

#### Scenario: The agent asks again

- **GIVEN** a task the owner answered a minute ago
- **WHEN** its agent asks another question
- **THEN** the header counts it again and the arrows stop at it

#### Scenario: A window that keeps its mark after its question is gone

- **GIVEN** a task whose agent was refused a permission a minute ago, with its window still marked as asking and nothing asked in it
- **WHEN** the owner looks at the board
- **THEN** the task says «Ya no pregunta nada» in place of «Pide permiso», the header and the arrows leave it out, and it goes to the top of «Trabajando»

#### Scenario: The last one

- **GIVEN** the detail of the only task that waits
- **WHEN** the owner answers it
- **THEN** its detail stays open without arrows, and «Te esperan» leaves the header

#### Scenario: A finished turn with a message to decide

- **GIVEN** the detail of a task whose agent finished its turn and has a message to decide
- **WHEN** the owner sends it a text
- **THEN** the header still counts it, for its message

### Requirement: Looking at the detail of a finished turn counts as seeing it

When the detail of a task shows an agent that finished its turn, on a screen the owner has in view, for more than a moment, the turn SHALL count as seen on every device, as it does when its window is opened: the turn SHALL leave «Pendientes», and the task, unless a message of it waits, SHALL stop waiting for the owner and go to «En reposo». Only the turn of the agent the detail shows SHALL count as seen.

#### Scenario: Opening the detail

- **GIVEN** a task whose agent finished a turn the owner has not seen, which the header and «Pendientes» count
- **WHEN** the owner opens its detail and looks at it for a few seconds
- **THEN** the detail stays open with «Turno terminado», and neither the header nor «Pendientes» counts it any more, and its card is in «En reposo», on any device

#### Scenario: Passing by a finished turn

- **GIVEN** three tasks whose agents finished their turn, with the detail of the first one open
- **WHEN** the owner presses the arrow to the next one twice in less than a second
- **THEN** the second one still waits

#### Scenario: A turn that finishes with its detail open

- **GIVEN** the detail of a task whose agent works, on screen
- **WHEN** the agent finishes its turn
- **THEN** the detail says «Turno terminado» and, a few seconds later, the task does not wait for the owner

#### Scenario: Another agent of the window

- **GIVEN** a window with two agents that finished their turn, and the detail of its task on one of them
- **WHEN** the owner looks at it for a few seconds
- **THEN** only the turn of that agent counts as seen

#### Scenario: With a message to decide

- **GIVEN** a task whose agent finished a turn the owner has not seen, and has a message to decide
- **WHEN** the owner looks at its detail for a few seconds
- **THEN** the turn leaves «Pendientes», where the message stays, and the card stays in «Te esperan» with the message until the owner decides it

### Requirement: A task just launched is in «Trabajando»

In the 20 seconds after its launch, a task whose agent shows no state, or has no turn left to see, SHALL be in «Trabajando» and say that it is launching. While its agent works, asks, has a finished turn to see, has a message to decide or has lost its window, and once that time is over, its agent's state SHALL decide its column. A session SHALL NOT have that time.

#### Scenario: A launched task whose agent is starting

- **GIVEN** a task in «En cola»
- **WHEN** the hub launches it and its agent takes five seconds to begin its first turn
- **THEN** its card goes to «Trabajando» with «Lanzando», says «Trabajando» when the turn begins, and never goes through «En reposo»

#### Scenario: An agent that does not start

- **GIVEN** a task launched on a machine where nothing says what its agent does
- **WHEN** 20 seconds go by
- **THEN** its card goes to «En reposo» and says «Abierta», without the hub sending anything

#### Scenario: An agent that asks as it starts

- **GIVEN** a task launched three seconds ago
- **WHEN** its agent asks whether to trust the folder
- **THEN** its card goes to «Te esperan»

#### Scenario: An agent that writes as it starts

- **GIVEN** a task launched ten seconds ago, whose agent shows no state
- **WHEN** its agent sends a message that waits for the owner
- **THEN** its card goes to «Te esperan» with the message

### Requirement: The cards of a disconnected machine are dimmed

While the machine of a task in the Inbox or in Doing does not answer, its card SHALL be dimmed, with its mascot still, in the column where it is. The words that say the machine is not connected SHALL keep their contrast, and the card SHALL still open its detail, its menu and its links. It SHALL go back to normal when the machine answers. The cards in «Hechas» SHALL NOT be dimmed.

#### Scenario: A machine that disconnects

- **GIVEN** two tasks of «linux-box», one in «Trabajando» and one in «En cola», and another of «dev-box» in «Trabajando»
- **WHEN** «linux-box» stops answering
- **THEN** the two cards of «linux-box» are dimmed where they were and say that it is not connected, and the one of «dev-box» is not

#### Scenario: A question of a machine that disconnects

- **GIVEN** a task of «linux-box» in «Te esperan» with a question
- **WHEN** «linux-box» stops answering
- **THEN** its card stays in «Te esperan», dimmed and with no options to press, and the header no longer counts it

#### Scenario: The machine comes back

- **GIVEN** a dimmed card of «linux-box»
- **WHEN** «linux-box» answers again
- **THEN** the card is no longer dimmed, and goes to the column of what its agent does now

#### Scenario: A message to decide of a machine that disconnects

- **GIVEN** a task of «linux-box» in «Te esperan» with a message to decide
- **WHEN** «linux-box» stops answering
- **THEN** its card stays in «Te esperan», dimmed, with the decisions of the message, and the header still counts it

### Requirement: A finished turn is marked as read from its card

Only the card of a task that waits because of a finished turn the owner has not seen SHALL have the button «Marcar como leída», a green double tick with no text, which opens nothing. A press SHALL count as seen, on every device, every finished turn the card waits for: that of the task's agent and, for a session, those of all the agents of its window. When that cannot be done, the panel SHALL say so and the card SHALL stay as it was.

#### Scenario: A press on the button

- **GIVEN** a task in «Te esperan» with «Turno terminado», which the header and «Pendientes» count
- **WHEN** the owner presses «Marcar como leída» on its card
- **THEN** no detail opens, neither the header nor «Pendientes» counts it any more, and its card goes to «En reposo» without the button, on any device

#### Scenario: The name of the button

- **GIVEN** a card with «Marcar como leída»
- **WHEN** the owner rests the mouse on its double tick, or reaches it with a screen reader
- **THEN** the panel says «Marcar como leída»

#### Scenario: A session with two finished agents

- **GIVEN** the card of a session whose two agents finished their turn
- **WHEN** the owner presses «Marcar como leída»
- **THEN** both turns count as seen and the card goes to «En reposo»

#### Scenario: A launched task with another agent in its window

- **GIVEN** a launched task whose agent finished its turn, with another finished agent in its window
- **WHEN** the owner presses «Marcar como leída»
- **THEN** only the turn of the task's agent counts as seen

#### Scenario: An agent that asks

- **GIVEN** the card of a session with an agent that asks a question and another that finished its turn
- **WHEN** the owner looks at the card
- **THEN** it has the question and no «Marcar como leída»

#### Scenario: The machine stops answering

- **GIVEN** a card with «Marcar como leída» whose machine has just lost its connection
- **WHEN** the owner presses the button before the card is dimmed
- **THEN** a notice says that the turn could not be marked, and the turn still waits once the machine answers again

#### Scenario: The agent works again meanwhile

- **GIVEN** a card with «Marcar como leída» whose agent has just started another turn
- **WHEN** the owner presses the button before the card changes
- **THEN** nothing changes in the agent's window and the card goes to «Trabajando»

#### Scenario: With a message to decide

- **GIVEN** a card with «Turno terminado» and a message to decide
- **WHEN** the owner presses «Marcar como leída»
- **THEN** the turn counts as seen, and the card stays in «Te esperan» with the message and without the button
