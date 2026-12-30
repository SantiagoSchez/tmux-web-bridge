## MODIFIED Requirements

### Requirement: The tasks that wait for the owner have their own column

A task SHALL wait for the owner when its agent asks a question or a permission or finished a turn the owner has not seen, when a message of its agent waits for the decision, when it could not launch, or when the hub cannot find its window. «Te esperan» SHALL hold those and the dimmed cards that were there when their machine stopped answering. The header and the arrows SHALL go through who waits by urgency (questions, permissions, messages, finished turns, failed launches, lost windows) and then by who has waited longest.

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

A task in the Inbox SHALL be in «En cola», one in Done in «Hechas», and one in Doing in the column of its agent's state: «Trabajando» while it works or asks nothing any more, «Te esperan» while it waits for the owner, also when it works and a message of it waits (`board-agent-messages`), and «En reposo» otherwise. A task that could not launch SHALL be in «Te esperan». A task whose machine stops answering SHALL stay in the column it was in, or be in «En reposo» when the panel does not know which. One drawn in its team (`agent-families`) SHALL have no card there.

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
