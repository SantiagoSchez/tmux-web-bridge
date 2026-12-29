# task-agent-reply Specification

## Purpose
How the owner answers the agent of a task, and writes to it, from the «Agentes» board without opening its window: what the board offers for each kind of question, what the hub types into the agent's pane and when it types nothing.

## Requirements

### Requirement: A task shows the question its agent asks

While the agent of a task in Doing asks its owner a question or a permission, the task's card and its detail SHALL show it: its text and its options, in the agent's own words and order. Both SHALL stop showing it within a few seconds of the agent getting its answer, wherever it was given.

#### Scenario: A question on the card

- **GIVEN** a task in Doing whose Claude asks «¿Qué base de datos?» with the options «PostgreSQL» and «SQLite»
- **WHEN** the owner looks at the board
- **THEN** the card shows the question and one button per option

#### Scenario: A question in a narrow window

- **GIVEN** a task whose Claude asks with an option too long for a row of its window, which is as narrow as a phone
- **WHEN** the owner looks at the card
- **THEN** the option is there whole, without the description that Claude writes under it
- **AND** the question takes an answer in the owner's words, as in a wide window

#### Scenario: Answered in the terminal

- **GIVEN** a card that shows a question
- **WHEN** the owner answers it in the window's terminal
- **THEN** the card stops showing it and says that the agent works

#### Scenario: A permission

- **GIVEN** a task whose agent asks for the permission to run `pnpm test`
- **WHEN** the owner looks at its card
- **THEN** it shows what the agent wants to run and the options of that permission

#### Scenario: An option written in two rows

- **GIVEN** a permission of Antigravity whose option «Yes, and always allow in this conversation for commands that start with 'touch'» takes two rows of its window
- **WHEN** the owner looks at the card
- **THEN** the option is there whole, with what it allows

### Requirement: A question with one answer takes an option with one press

Pressing an option of a question that takes one answer and shows with no pages, or of a permission, SHALL give that answer to the agent as if the owner had chosen it in the terminal. While the answer is being given, the options SHALL be disabled.

#### Scenario: Choosing

- **GIVEN** a card with the options «PostgreSQL» and «SQLite»
- **WHEN** the owner presses «SQLite»
- **THEN** the agent takes «SQLite» as the answer and goes on, and the card says that it works

#### Scenario: An agent that chooses with the arrows

- **GIVEN** a task of Copilot CLI that asks a question, whose menu takes the arrows and Enter
- **WHEN** the owner presses its third option
- **THEN** Copilot CLI takes the third option

#### Scenario: The pane in copy mode when choosing

- **GIVEN** a card with a question, whose pane is in tmux's copy mode
- **WHEN** the owner presses an option
- **THEN** nothing is typed and the panel says that the window cannot take it now

#### Scenario: Refusing a permission

- **GIVEN** a card with a permission
- **WHEN** the owner presses the option that refuses it
- **THEN** the command does not run

### Requirement: A question with several answers is sent with a button

A question that takes several answers SHALL show its options as checkboxes. When it shows with no pages, they SHALL be ticked as they are in the terminal, over an «Enviar» button, disabled with nothing ticked and no text. The hub SHALL give the agent exactly the options ticked when the owner pressed «Enviar».

#### Scenario: Two of four

- **GIVEN** a question with four options, none ticked
- **WHEN** the owner ticks the first and the third and presses «Enviar»
- **THEN** the agent receives the first and the third, and neither of the others

#### Scenario: One already ticked in the terminal

- **GIVEN** a question whose second option was ticked in the terminal, and shows ticked on the card
- **WHEN** the owner unticks it, ticks the first and presses «Enviar»
- **THEN** the agent receives the first only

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
- **THEN** the card offers the options, no «Otra respuesta…», and «Ver ventana»

### Requirement: An answer goes only to the question it was given to

Right before typing, the hub SHALL read the pane again and type nothing unless it shows the same question, with the same options, that the owner saw. The time left that a question counts down SHALL NOT make it another one. The hub SHALL submit a free answer only while the field of that question shows the text, or what the agent shows of a long one: its end, or its number of lines. An answer it does not give SHALL be refused with a message, and what the owner wrote SHALL stay.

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

### Requirement: Only one thing is typed to an agent at a time

While the hub gives an answer or a text to an agent, it SHALL refuse any other one for that agent, saying that one is on its way. Another agent of the same window SHALL get its own meanwhile.

#### Scenario: Two devices

- **GIVEN** the same question on a phone and on a computer
- **WHEN** the owner presses «PostgreSQL» on the phone and, at once, «SQLite» on the computer
- **THEN** the agent receives one answer, and the other device says why its own was not given

### Requirement: A question is read whole whatever the height of its window

A question SHALL show on the board, and take its answer, with every option, also when its window is too low to draw them all. When no terminal shows that window, the hub SHALL make it taller while it reads or types there, and then leave it as it was. It SHALL read a question again only when the reading may have failed, its window changed since or no board asked for 10 seconds, ever less often while it is the same. It SHALL never resize a window a terminal shows or whose size the owner fixed.

#### Scenario: A question longer than its window

- **GIVEN** a Claude Code question of four options in a window of 48 columns and 15 rows, which shows the first one and that there are more, and that no terminal shows
- **WHEN** the owner looks at the card
- **THEN** it offers the four options and the free answer
- **AND** the window has its 48 columns and 15 rows again

#### Scenario: An option out of sight is picked

- **GIVEN** that same question on the card
- **WHEN** the owner presses its third option
- **THEN** Claude Code goes on with the third option, and the window has its size again

#### Scenario: An agent that does not say there is more

- **GIVEN** a Copilot CLI question of four options in a window of 15 rows, which shows only the first one and nothing that tells there are more
- **WHEN** the owner looks at the card
- **THEN** it offers the four options

#### Scenario: Long descriptions

- **GIVEN** a Claude Code question whose four options take six rows each, in a window where all of them are in sight
- **WHEN** the owner looks at the card
- **THEN** it offers the four options, without their descriptions

#### Scenario: A split window

- **GIVEN** a window split in two panes, one of them with a question that does not fit in it
- **WHEN** the hub reads that question
- **THEN** every pane of the window has again the place and the size it had

#### Scenario: A question that stays on the board

- **GIVEN** a board open for a minute on a question longer than its window
- **WHEN** nothing changes on that window's screen
- **THEN** the hub made it taller only once

#### Scenario: A permission whose screen counts the seconds

- **GIVEN** a board open for a minute on a Claude Code permission in a low window, whose screen shows the seconds its command has been waiting
- **WHEN** nothing else changes on that screen
- **THEN** the hub made the window taller only once

#### Scenario: An agent slow to draw

- **GIVEN** a question longer than its window, on a busy machine whose agent takes longer than the hub waits to draw itself in the taller window
- **WHEN** the board stays open
- **THEN** the hub tries again, less and less often, and the card offers every option once a try reads them

#### Scenario: A question after a while with none

- **GIVEN** a board open for a minute on a low window still marked as waiting for a permission the owner has answered, which shows the agent's input box
- **WHEN** the agent asks a question there
- **THEN** the card offers every option the next time the board asks
- **AND** the hub did not make the window taller during that minute

#### Scenario: A question after a while with none, in a window of a few rows

- **GIVEN** a board open for a minute on a window of 5 rows still marked as waiting for a permission the owner has allowed, whose command runs and which has no room for the agent's input box
- **WHEN** the agent asks a question there
- **THEN** the card offers every option within the next two times the board asks

#### Scenario: Back to the board after another question that looks the same

- **GIVEN** a permission in a window of 5 rows, read on the board, that the owner allows in the terminal with the board closed, and a second permission there that leaves the same 5 rows
- **WHEN** the owner opens the board again 4 seconds after the first permission was read
- **THEN** the card shows what the second permission asks for within the next three times the board asks

#### Scenario: The same rows while the board is open

- **GIVEN** a board open on a permission in a window of 5 rows, that the owner allows in the terminal and closes it, and a second permission there that leaves the same 5 rows
- **WHEN** no time the board asks finds other rows in between
- **THEN** the card shows what the second permission asks for within the next three times the board asks
- **AND** the hub makes the window taller once for it

#### Scenario: A program slow to draw itself again

- **GIVEN** a board open on a permission in a low pane whose program takes a second to draw itself once its window is put back
- **WHEN** two minutes go by with the same permission
- **THEN** the hub has made the window taller twice at most

#### Scenario: Another pane of the window never stops writing

- **GIVEN** a permission in a low pane of a split window whose other pane writes every second, allowed with the board closed, and a second permission there that leaves the same rows
- **WHEN** the owner opens the board again 10 seconds or more after it last asked
- **THEN** the card shows what the second permission asks for

#### Scenario: Another pane of the window writes now and then

- **GIVEN** a board open on a permission in a low pane of a split window
- **WHEN** the program of the other pane writes something every few seconds
- **THEN** the hub makes the window taller again for that permission ever less often, until 30 seconds pass between two times

#### Scenario: A terminal that comes and goes while the question is read

- **GIVEN** a window the hub made taller to read its question, which the owner opens in a terminal as low as before and closes at once
- **WHEN** the board asks again
- **THEN** the hub reads the question whole

#### Scenario: A notice reads the question first

- **GIVEN** a window the hub made taller to prepare the notice of its question
- **WHEN** the board asks for that question meanwhile, and goes on asking
- **THEN** the window is made taller only that once

#### Scenario: A terminal opens meanwhile

- **GIVEN** a window the hub made taller to read its question
- **WHEN** the owner opens it in a terminal before the hub is done, or the hub stops there
- **THEN** the window takes the size of that terminal

#### Scenario: The screen on the detail

- **GIVEN** the detail of a task open, with its window's screen
- **WHEN** the hub makes that window taller to read its question
- **THEN** the detail goes on showing the screen at the window's own size

### Requirement: A question the hub cannot read offers the window

When a window waits for an answer or a permission that the hub cannot read whole on its screen, the card and the detail SHALL say that the question has to be answered in the terminal, with «Ver ventana», and SHALL show no options. When the screen shows no question at all but the agent's input box, as after a refused permission, they SHALL say that it asks nothing any more, and the detail SHALL offer «Escríbele algo».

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

### Requirement: The owner writes to the agent of a task

The detail of a task in Doing SHALL have a text box, «Escríbele algo», whose «Enviar» pastes the text into the input box of the task's agent and submits it, whether the agent works or waits, without interrupting it. The text SHALL be 10,000 characters at most and SHALL reach the agent as the owner wrote it, with nothing added. While the agent asks a question or a permission, the box SHALL not be offered.

#### Scenario: To an agent that finished its turn

- **GIVEN** the detail of a task whose agent finished its turn
- **WHEN** the owner writes «Ahora súbelo a una rama» and presses «Enviar»
- **THEN** the agent receives that text and works again, and the box is empty

#### Scenario: A long text with the phone's keyboard open

- **GIVEN** the detail of a task with a long title on a phone, with the keyboard open
- **WHEN** the owner writes a text of 12 lines
- **THEN** the arrows, the text box and «Enviar» are still on the screen, and the text scrolls inside its box

#### Scenario: To an agent that works

- **GIVEN** the detail of a task whose agent works
- **WHEN** the owner sends «Usa pnpm, no npm»
- **THEN** the agent takes it as a message sent while it works, and does not stop what it was doing

#### Scenario: While it asks

- **GIVEN** the detail of a task whose agent asks a question
- **WHEN** the owner looks at it
- **THEN** it shows the question and no «Escríbele algo»

#### Scenario: A task in Done

- **GIVEN** the detail of a task in Done whose window is still open
- **WHEN** the owner looks at it
- **THEN** it has no «Escríbele algo»

### Requirement: A text that starts with «!» never runs in a shell

A text that starts with «!», which the agents take as an order for a shell, SHALL reach the agent as a text. For an agent with no way to take it so, the hub SHALL type nothing and refuse it saying why, and the text SHALL stay in the panel.

#### Scenario: A text that starts with «!»

- **GIVEN** a task whose Copilot CLI finished its turn
- **WHEN** the owner sends «!rm notas.txt es lo que sobra»
- **THEN** nothing is typed, the panel says that Copilot CLI would run it as a command, and the text stays in the box

#### Scenario: The same text to an agent that takes it

- **GIVEN** a task whose Claude Code finished its turn
- **WHEN** the owner sends «!importante: no toques la base de datos»
- **THEN** Claude Code receives that text as a message, and runs nothing

### Requirement: A text that starts with «/» is an order to the agent

The hub SHALL send a text that starts with «/» from «Escríbele algo» as any other, so the agent runs it when it is one of its own orders, as it does with one typed in the terminal.

#### Scenario: An order of the agent

- **GIVEN** a task whose Claude Code finished its turn
- **WHEN** the owner sends «/clear» from the task's detail
- **THEN** Claude Code clears its conversation, as if the owner had typed it in the terminal

### Requirement: What is in the agent's input box is kept

The hub SHALL paste a text only into an input box it sees empty. When the box holds something, or is not on the screen, it SHALL type nothing and refuse the text saying why, and the text SHALL stay in the panel.

#### Scenario: A draft in the terminal

- **GIVEN** an agent whose input box holds «revisa el», typed by the owner in the terminal
- **WHEN** the owner sends a text from the task's detail
- **THEN** the input box still holds only «revisa el», the panel says that there is something written in it, and the text is still in the detail

#### Scenario: The pane in copy mode

- **GIVEN** a task whose pane is in tmux's copy mode
- **WHEN** the owner sends a text
- **THEN** nothing is typed and the panel says that the window cannot take it now

### Requirement: A text not sent is kept while the panel is open

What the owner wrote for the agent of a task, as a free answer or as a text, SHALL stay as it was after closing the detail or leaving the board, until it is sent, the owner deletes it or the task leaves Doing. Each task SHALL keep its own.

#### Scenario: Looking at the window before answering

- **GIVEN** a free answer half written on a card
- **WHEN** the owner opens the task's window and comes back to the board
- **THEN** the card shows the text as it was left

#### Scenario: Writing on while a text is being sent

- **GIVEN** a text the owner has just sent, which the hub has not taken yet
- **WHEN** the owner adds «y pasa los tests» to the box
- **THEN** the agent gets the text as it was sent, and the box keeps what is in it

#### Scenario: A cancelled answer whose question went away

- **GIVEN** a free answer written on a card and closed with «Cancelar»
- **WHEN** the question goes away
- **THEN** the card shows «Tu respuesta sin enviar», with «Descartar» and «Enviar»

#### Scenario: Two tasks

- **GIVEN** a text half written in the detail of one task
- **WHEN** the owner opens the detail of another one
- **THEN** its box is empty, and the first one's keeps its text

### Requirement: Only the panel answers and writes for the owner

The routes that read a task's question, answer it or write to its agent SHALL be open only to the panel's own session: an access token, a machine's agent token or another site's page SHALL be refused, whatever it asks.

#### Scenario: An access token

- **GIVEN** a read and write access token
- **WHEN** a client asks with it to answer the question of a task
- **THEN** the hub refuses it and types nothing

### Requirement: Questions are read only while somebody looks

The hub SHALL read a task's question from its screen only while some device has the board visible, and only for the tasks in Doing whose window waits for an answer or a permission.

#### Scenario: Nobody on the board

- **GIVEN** a task whose agent asks a question, and no device with the board open
- **WHEN** a minute passes
- **THEN** the hub has read no screen for the board

#### Scenario: All of them work

- **GIVEN** the board open, with three tasks whose agents work
- **WHEN** a minute passes
- **THEN** the hub has read no screen looking for questions

### Requirement: Several questions asked at once show as pages

When the agent of a task asks several questions at once and its machine says which, the card and the detail SHALL show them all as pages, one in sight, with its number, how many there are, its name when the agent gives one, and an arrow to the previous and to the next. The owner SHALL be able to see any page without answering the others. The first one in sight SHALL be the first with no answer. What the agent says of them all SHALL show over every page.

#### Scenario: Reading them all before answering

- **GIVEN** a task whose Claude asks three questions at once, none answered
- **WHEN** the owner presses the arrow to the next page twice
- **THEN** the card shows «1/3», «2/3» and «3/3» in turn, each with its question and its options
- **AND** nothing is typed in the window

#### Scenario: The ends

- **GIVEN** the first of three pages
- **WHEN** the owner looks at the arrows
- **THEN** the one to the previous page is disabled, as is the one to the next on the third

#### Scenario: Antigravity

- **GIVEN** a task whose Antigravity asks two questions at once
- **WHEN** the owner looks at the card
- **THEN** it shows «1/2» and the arrows, with no name

#### Scenario: Copilot CLI

- **GIVEN** a task whose Copilot CLI asks at once, under «¿Cómo montamos el informe?», for its «Base» and its «Extras»
- **WHEN** the owner looks at the card and goes to the next page
- **THEN** it shows «1/2 · Base» and «2/2 · Extras», each with its question and its options, and «¿Cómo montamos el informe?» over both

#### Scenario: One question

- **GIVEN** a task whose Claude asks one question
- **WHEN** the owner looks at the card
- **THEN** it shows no pages, and an option answers with one press

### Requirement: The answer of a page can be changed until all are sent

Pressing an option of a page that takes one answer SHALL mark it and show the next page with no answer, if there is one, and SHALL type nothing in the window. Any page SHALL take another answer until «Enviar» is pressed. A text written in a page SHALL be its answer, instead of the option of a page that takes one answer and besides those of a page that takes several.

#### Scenario: Marking goes on

- **GIVEN** three pages with no answer
- **WHEN** the owner presses «PostgreSQL» on the first one
- **THEN** the card shows the second one, and the window still shows the first question with no answer

#### Scenario: Going back to change it

- **GIVEN** three pages, the first one answered with «PostgreSQL»
- **WHEN** the owner goes back to it
- **THEN** «PostgreSQL» is marked, and pressing «SQLite» marks this one instead

#### Scenario: A text instead of an option

- **GIVEN** a page that takes one answer, with «PostgreSQL» marked
- **WHEN** the owner presses «Otra respuesta…» and writes «MariaDB»
- **THEN** «PostgreSQL» is no longer marked and the answer of the page is «MariaDB»

#### Scenario: Several answers and a text

- **GIVEN** a page that takes several answers
- **WHEN** the owner ticks «Correo» and «Exportar» and writes «y también en PDF»
- **THEN** the page stays in sight and its answer is the two options and the text

### Requirement: A page starts with its text box or with what the agent proposes

A page with no options SHALL show its text box at once. An answer the agent proposes SHALL be the one of its page from the start, unless the page was answered in the window.

#### Scenario: A page that asks for a text

- **GIVEN** a task whose Copilot CLI asks at once for a database and for the name of the report
- **WHEN** the owner goes to the second page
- **THEN** it shows its question and a text box, with no options and no «Otra respuesta…», and what is written there is its answer

#### Scenario: An answer the agent proposes

- **GIVEN** a task whose Copilot CLI asks two questions at once and proposes «SQLite» for the first one
- **WHEN** the owner looks at the card
- **THEN** the page in sight is the second one, and «SQLite» is marked on the first, where another can be marked instead

### Requirement: The answers of the pages are sent together

The pages SHALL have one «Enviar», which gives the agent the answers of the pages and confirms them with nothing else to press. It SHALL be disabled while no page has an answer. The card SHALL say how many pages have none. While the answers are given, the pages SHALL be disabled.

#### Scenario: Three answers

- **GIVEN** three pages answered with «SQLite», «Correo» and «Exportar», and «Nube»
- **WHEN** the owner presses «Enviar»
- **THEN** Claude Code goes on with those answers, and the card says that it works without showing the step that confirms them

#### Scenario: None answered

- **GIVEN** three pages with no answer, on the card nor in the window
- **WHEN** the owner looks at the card
- **THEN** «Enviar» is disabled and the card says that three questions are left

#### Scenario: Antigravity sends with the last one

- **GIVEN** a task whose Antigravity asks two questions at once, both answered on the card
- **WHEN** the owner presses «Enviar»
- **THEN** Antigravity gets both answers and goes on

#### Scenario: Copilot CLI gets options and texts

- **GIVEN** a task whose Copilot CLI asks at once for a database, some extras and a number of copies, proposing 2, all answered on the card, the last one with «3»
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI goes on with the three answers, «3» instead of the 2 it proposed

#### Scenario: Nothing answered on the first page of the window

- **GIVEN** a window whose Claude shows the third question, the owner having moved there with its arrows
- **WHEN** the three answers are sent from the card
- **THEN** each question gets its own answer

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

### Requirement: What is answered in the window counts

The pages before the one the window shows count as answered there: one of them with no answer on the board SHALL show that it was answered in the window and SHALL not hold «Enviar». Those after it SHALL count as not answered. Unless the owner answers it on the board too, the agent SHALL keep the answer it has. When the owner went past one in the window without answering it, «Enviar» SHALL stop and say so once, and the page SHALL count as not answered from then on.

#### Scenario: The first one, in the terminal

- **GIVEN** three pages, the first question answered in the terminal
- **WHEN** the owner answers the other two on the card and presses «Enviar»
- **THEN** the agent gets the answer of the terminal for the first one and those of the card for the others

#### Scenario: All of them, in the terminal

- **GIVEN** three questions answered in the terminal, whose Claude shows the step that confirms them
- **WHEN** the owner looks at the card
- **THEN** the three pages say that they were answered in the window and «Enviar» confirms them

#### Scenario: Gone back in the terminal

- **GIVEN** a window whose Claude shows the first question again, marked with «SQLite», its owner having answered the first two there and gone back
- **WHEN** the owner looks at the card
- **THEN** «SQLite» is marked on the first page, and the second one waits for an answer

#### Scenario: One gone past

- **GIVEN** a window whose owner went past the first question with no answer
- **WHEN** the owner answers the other two on the card and presses «Enviar»
- **THEN** the agent does not go on, and the card shows the first page and says that it has no answer

#### Scenario: One gone past, sent again

- **GIVEN** a card whose «Enviar» stopped because the first question, gone past in the window, has no answer
- **WHEN** the owner presses «Enviar» again
- **THEN** the agent goes on with the other two answers and none for the first question

#### Scenario: One gone past in Copilot CLI

- **GIVEN** a window whose Copilot CLI shows the second of two questions, its owner having gone past the first one with no answer, its cursor on the first option
- **WHEN** the owner answers the second on the card and presses «Enviar»
- **THEN** Copilot CLI does not go on without the first answer, and the card shows the first page and says that it has none

### Requirement: The page the window shows starts with the options marked there

The page the window shows SHALL start with the options marked or ticked there, over those the agent proposes, when the agent's screen shows them and no text goes with them.

#### Scenario: Ticked in the terminal and not sent

- **GIVEN** a window that shows the second of three questions, which takes several answers, its owner having ticked «Correo» there
- **WHEN** the owner looks at that page on the card
- **THEN** «Correo» is ticked, and can be unticked before «Enviar»

### Requirement: A mark an option carries in its own name is no answer

An option whose name the agent wrote with a mark like the one it draws beside an answer SHALL count as marked only when the agent marks it too, on the card and when «Enviar» looks for the answers given in the window.

#### Scenario: An option with a mark in its name

- **GIVEN** a task whose Claude asks two questions at once, none answered, the first one with the options «✔ PostgreSQL» and «SQLite»
- **WHEN** the owner looks at the card
- **THEN** no option of the first page is marked, and the card counts it among the questions left

#### Scenario: Gone past with a mark in its name

- **GIVEN** a window whose Antigravity shows the second of two questions, its owner having gone past the first one, with the option «✓ PostgreSQL», without answering it
- **WHEN** the owner answers the second on the card and presses «Enviar»
- **THEN** the agent does not go on, and the card shows the first page and says that it has no answer

### Requirement: A page offers a free answer when its field is recognised

A page with options SHALL offer «Otra respuesta…» unless the window shows a page with options whose field the hub does not recognise: then no page with options SHALL offer it, and the card SHALL offer «Ver ventana». A text for a page whose field the hub does not recognise once it gets there SHALL stop «Enviar» as any answer the hub cannot give, and SHALL stay in sight in its page.

#### Scenario: A page whose field the hub does not recognise

- **GIVEN** a version of an agent that draws its field in a way the hub does not know
- **WHEN** it asks two questions at once and the owner looks at both pages
- **THEN** each offers its options, no «Otra respuesta…», and «Ver ventana»

#### Scenario: A field not recognised on the way

- **GIVEN** two pages answered on the card, the second one with a text, whose field the hub does not recognise and has not seen yet
- **WHEN** the owner presses «Enviar»
- **THEN** nothing is confirmed nor typed in the second question, and the card shows its page with the text and says that it takes no text

### Requirement: The answers of the pages stay until the agent takes them

The answers marked and the texts written in the pages SHALL stay while the panel is open, whatever the owner opens or closes meanwhile, and SHALL be only for those questions: the next ones SHALL start with none. When the hub cannot give them all, it SHALL confirm nothing, the pages SHALL keep every answer, and the panel SHALL say so and offer the window. Sending again SHALL leave the agent with the answers of the pages, a text longer than the agent's field shows included.

#### Scenario: Closing the board

- **GIVEN** two of three pages answered
- **WHEN** the owner opens another window and comes back to the board
- **THEN** the two answers are still marked and the page in sight is the third

#### Scenario: Stopped half way

- **GIVEN** three pages answered, whose agent takes the first answer and then does not draw the next question in time
- **WHEN** the owner presses «Enviar»
- **THEN** the panel says that the answers could not be given, and the three stay marked
- **AND** «Enviar», pressed again once the agent draws, gives the three

#### Scenario: Stopped half way with a long text

- **GIVEN** three pages answered, the first one with a text longer than the agent's field shows, whose agent took that text and then did not draw the next question in time
- **WHEN** the owner presses «Enviar» again
- **THEN** the agent gets the three answers, that text whole

#### Scenario: Other questions

- **GIVEN** two of three pages answered on the card, whose questions the owner declines in the terminal
- **WHEN** the agent asks other three questions
- **THEN** their pages have no answer

#### Scenario: A text whose questions are gone

- **GIVEN** a text written in a page, whose questions were answered in the terminal
- **WHEN** the owner looks at the card
- **THEN** the text is there as «Tu respuesta sin enviar», to copy, send or discard

#### Scenario: The same questions again

- **GIVEN** three questions answered from the board
- **WHEN** the agent asks the same three again
- **THEN** their pages have no answer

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

### Requirement: Questions the hub cannot list are answered one by one

When the machine does not say which questions the agent asks at once, or the agent's screen shows none of them, the task SHALL show the one the agent shows now and, after each answer, the next one. When the agent ends by asking to confirm them all, the task SHALL show that step too; an agent with no such step gets the answers with the last one.

#### Scenario: A machine with an older kit

- **GIVEN** a machine whose kit does not say the questions, and a task there whose Claude asks two at once
- **WHEN** the owner answers the first one on the card
- **THEN** the card shows the second one and, once it is answered, the options to submit the answers or to cancel

#### Scenario: An older kit and an agent that asks for no confirmation

- **GIVEN** that same machine and a task whose Antigravity asks two questions at once
- **WHEN** the owner answers the second one on the card
- **THEN** Antigravity gets both answers, and the card says that it works

#### Scenario: Questions too long to be said

- **GIVEN** an agent that asks four questions at once whose texts are longer than what the machine can say of them
- **WHEN** the owner looks at the card
- **THEN** it shows the question on the agent's screen, with no pages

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
