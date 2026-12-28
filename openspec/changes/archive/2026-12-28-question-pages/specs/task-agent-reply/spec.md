## ADDED Requirements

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

«Enviar» SHALL give the agent the answers there are and leave the other questions unanswered, whichever they are. The agent SHALL never get for one of them the option under its cursor nor a proposal the owner took off on the card. When the agent cannot send the others without an answer to its last question, the hub SHALL answer that one with «(sin contestar)». An answer such a page has in the window, not shown on the card, SHALL be kept.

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

- **GIVEN** a task whose Copilot CLI asks two questions, the last one a text, only the first one answered on the card
- **WHEN** the owner presses «Enviar»
- **THEN** Copilot CLI goes on with the first answer alone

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

A text the window has as the answer of a page or in its field, whoever wrote it, SHALL only be changed in the window: when the page is answered on the card with another text, «Enviar» SHALL stop as with any answer the hub cannot give. The text the agent proposes is the exception, and takes another.

#### Scenario: A text changed after a stop

- **GIVEN** three pages answered, the first one with «MariaDB», which the agent took before the hub stopped
- **WHEN** the owner writes «Oracle» in the first page and presses «Enviar»
- **THEN** nothing is confirmed, and the panel shows the first page, says that there is something written in the window and offers it

#### Scenario: Something else written in the window

- **GIVEN** three pages of Copilot CLI answered on the card, the second one a text, in whose field the owner has written another text in the terminal
- **WHEN** the owner presses «Enviar»
- **THEN** nothing is confirmed, the text of the window stays, and the panel shows the second page and says that there is something written there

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Several questions in a row are answered one by one

**Reason**: Several questions asked at once now show as pages and are answered together.

**Migration**: «Questions the hub cannot list are answered one by one» keeps it for the machines and agents that do not say their questions.
