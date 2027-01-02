# task-board Specification

## Purpose

The panel's «Agentes» mode: a kanban board of tasks that come from Trello cards, GitHub issues and emails or that the owner writes by hand, in five columns that say what each agent is doing. It defines what a task holds, how it is added and moved, the limits and the pause the owner sets on it, and what the board shows of a task in progress.

## Requirements

### Requirement: The «Agentes» mode is a board of five columns

The panel SHALL offer an «Agentes» mode, opened from the «Agentes» button of the list's top bar or with its shortcut, that takes the whole screen with a board of five columns: «En cola», «En reposo», «Trabajando», «Te esperan» and «Hechas». The board SHALL show every device the same tasks, updated as the hub changes them. The mode SHALL have a button that always takes the panel to the list of spaces, wherever it was opened from. Each column SHALL scroll on its own, with its name in view.

#### Scenario: Opening the board

- **GIVEN** the panel shows the list on a computer
- **WHEN** the owner taps the «Agentes» button of the top bar
- **THEN** the board takes the whole screen with the five columns side by side, in that order

#### Scenario: Back from the board opened over a window

- **GIVEN** the board opened with a window on the screen, on a phone or on a computer
- **WHEN** the owner taps the button that closes the board
- **THEN** the panel shows the list of spaces, and not that window
- **AND** going back in the browser does not open the board again

#### Scenario: The phone's own back button

- **GIVEN** the board on a phone, opened with a window on the screen, with nothing open over the board
- **WHEN** the owner presses the phone's back button
- **THEN** the panel shows the list of spaces, and not that window
- **AND** going back again does not open that board

#### Scenario: Scrolling one column

- **GIVEN** the board on a screen 1440 px wide, with more tasks in «Trabajando» and in «Hechas» than fit in it
- **WHEN** the owner scrolls «Trabajando» down
- **THEN** only the cards of «Trabajando» move, the names of the five columns stay in view, and «Hechas» stays where it was

#### Scenario: Another device

- **GIVEN** the board open on a phone and on a computer
- **WHEN** a task in «En cola» launches
- **THEN** both devices show it in «Trabajando» without reloading

#### Scenario: A task on an email

- **GIVEN** a task in «En cola» on the email «Factura de diciembre» of `yo@example.com` for the folder «cuentas» of «linux-box»
- **WHEN** the owner opens the board
- **THEN** the task shows «Factura de diciembre» with no number and «linux-box · cuentas», its detail shows `yo@example.com`, and its «Correo» link, on both, opens the email's address in a new tab

#### Scenario: An empty column

- **GIVEN** a board with no agent at work
- **WHEN** the owner opens it
- **THEN** «Trabajando» says that nobody is working right now

### Requirement: On a phone the columns are tabs

On a phone the board SHALL show one column at a time, with a tab for each column that shows its name and its number of cards. The five tabs SHALL fit in the width of the screen without scrolling. A tap on a tab SHALL show its column, and a sideways swipe on the columns SHALL show the next or the previous one, which follows the finger. Each column SHALL keep the place it was scrolled to.

#### Scenario: Swiping to the next column

- **GIVEN** the board open on a phone on the «En cola» tab
- **WHEN** the owner swipes a finger to the left over the cards
- **THEN** «En reposo» comes in from the right with the finger, and its tab is the selected one

#### Scenario: Swiping past the last one

- **GIVEN** the board open on a phone on the «Hechas» tab
- **WHEN** the owner swipes a finger to the left over the cards
- **THEN** the board stays on «Hechas»

#### Scenario: Scrolling down is no swipe

- **GIVEN** the board open on a phone on the «Te esperan» tab, with more tasks than fit in it
- **WHEN** the owner scrolls its cards down and then swipes to «Trabajando» and back
- **THEN** scrolling changes no tab, and «Te esperan» shows the same cards as before the swipe

#### Scenario: On a phone

- **GIVEN** the board open on a phone, with two tasks in the queue and one whose agent works
- **WHEN** the owner looks at it
- **THEN** it shows one column at a time, with tabs for the five columns, «En cola» with 2, «Trabajando» with 1 and the others with 0

#### Scenario: A task waiting in another tab

- **GIVEN** the board open on a phone on the «En cola» tab, with one task whose agent asks a question
- **WHEN** the owner looks at the tabs
- **THEN** the «Te esperan» tab shows 1 and stands out from the others, and its name says what it means without the colour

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

### Requirement: A task holds its origin, target and launch options

A task SHALL hold its origin (a card, an issue, an email, its owner, an agent or an open session), its machine, its target (a folder of «Nuevo espacio», whose space is opened or reused at launch, or a temporary folder), its prompt, its new worktree with its name and base branch when it has one, whether it skips permissions, and its agent. The prompt, the worktree name and the base SHALL follow the rules of a launch on that origin. It SHALL keep when it was added and, once launched, its window.

#### Scenario: A task from an issue

- **GIVEN** the issue 42 «Arreglar el login en móvil» of «acme/shop», with the label «bug»
- **WHEN** the owner adds it for «linux-box», folder «shop», in a new worktree with base «develop»
- **THEN** the task's detail shows the issue's title, «GitHub · acme/shop #42», «linux-box», the prompt «Haz el issue https://github.com/acme/shop/issues/42» and the worktree «bugfix/42-arreglar-el-login-en-movil» from «develop»

#### Scenario: A task with Antigravity

- **GIVEN** the card 12 of a Trello board
- **WHEN** the owner adds it for «linux-box», folder «shop», with Antigravity
- **THEN** the task shows Antigravity as its agent, and when the queue launches it the window starts `agy` with the prompt, which still asks first to rename the window after the card

#### Scenario: Editing a task on an email

- **GIVEN** an Inbox task on an email, with the prompt the mail client sent
- **WHEN** the owner opens it with «Editar»
- **THEN** the form shows the email's subject without a number, «Correo · <cuenta>», the prompt the client sent, and «Abrir el correo», which opens the email's address

#### Scenario: A task in a temporary folder

- **GIVEN** an email «Factura de diciembre» sent by the mail client with the temporary folder as its target, to the queue
- **WHEN** the owner opens the board
- **THEN** the task's detail shows «Factura de diciembre», «Correo · <cuenta>», «linux-box» and «Carpeta temporal» where a folder's name goes

#### Scenario: A task another agent launched

- **GIVEN** the agent in the window «plan» launched «Pagos» on «linux-box», folder «shop», and the launch was accepted
- **WHEN** the owner opens the task's detail
- **THEN** it shows «Pagos», that «plan» launched it, «linux-box», «shop» and its prompt

### Requirement: A task is added to run now or to the queue

Adding a task, from «Nueva tarea», from the board's explorer or from the extension, SHALL offer two actions: «A la cola», which puts it last in the Inbox, and «Ejecutar ya», which launches it at once, whatever its machine's limit, and puts it in Doing. The hub SHALL refuse a task on a card or an issue that already has a task in Inbox or Doing, saying whether it is queued or under way.

#### Scenario: To the queue

- **GIVEN** an Inbox with two tasks
- **WHEN** the owner adds a task with «A la cola»
- **THEN** it is the third task of the Inbox

#### Scenario: Run now

- **GIVEN** «linux-box» with 10 tasks in Doing, its limit
- **WHEN** the owner adds a task for «linux-box» with «Ejecutar ya»
- **THEN** it launches at once with no further question and shows in Doing, and «linux-box» has 11 tasks in course of 10

#### Scenario: A card already queued

- **GIVEN** a task on the card «Arreglar el login» in the Inbox
- **WHEN** the owner adds another task on the same card
- **THEN** the hub refuses it and says «La tarjeta ya tiene una tarea en cola»

#### Scenario: Two tasks written by hand with the same text

- **GIVEN** a task written by hand, «Pasa los tests», in the Inbox
- **WHEN** the owner writes another one with the same text
- **THEN** the hub takes it, and the Inbox holds both

### Requirement: The owner launches, ends and reopens tasks

The owner SHALL be able to launch an Inbox task at once («Ejecutar ya»), edit it or remove it, end a Doing task before its window closes («Marcar como hecha»), reopen a Done one («Reabrir»), and remove a Done one. The board SHALL NOT move a task back to the Inbox. Removing a task SHALL change nothing in its card or issue. A Done task whose window is open with an agent SHALL NOT be removed, and its detail SHALL say why.

#### Scenario: Ending a task with its window open

- **GIVEN** a task in Doing on the issue 42, whose window is open
- **WHEN** the owner chooses «Marcar como hecha» in the «⋯» menu of its card
- **THEN** the task goes to «Hechas», its window stays open, and the issue 42 is closed as when its window closes

#### Scenario: Back to Doing

- **GIVEN** a task in Done whose window is still open
- **WHEN** the owner presses «Reabrir»
- **THEN** it shows in the column of its agent's state, and counts against its machine's limit again

#### Scenario: Removing a queued task

- **GIVEN** a task in the Inbox on the issue 42
- **WHEN** the owner removes it
- **THEN** it leaves the board, and the issue 42 is neither assigned nor commented

#### Scenario: Removing a done task with its window open

- **GIVEN** a task in Done whose agent is still open in its window
- **WHEN** the owner opens its detail
- **THEN** it offers no «Quitar», says that its window is still open and offers «Ver agente»

### Requirement: The owner sets the limits and pauses the queue

The board SHALL have a button that opens «Límites de la cola», with a row per machine of the panel, its tasks in course and its limit, a whole number from 1 with no maximum, 10 until the owner changes it, and a switch that pauses every queue. The hub SHALL keep them for every device, and changing one machine's limit SHALL leave the others. While paused, the header SHALL say so and the hub SHALL launch no Inbox task on its own; «Ejecutar ya» SHALL still launch.

#### Scenario: Pausing

- **GIVEN** three tasks in the Inbox and a free slot
- **WHEN** the owner opens «Límites de la cola» and pauses the queue
- **THEN** no task leaves the Inbox, and the header of the board shows the queue as paused on every device

#### Scenario: The limit of one machine

- **GIVEN** «linux-box» and «mac», both with the limit they start with
- **WHEN** the owner sets the limit of «mac» to 4
- **THEN** «mac» takes 4 tasks in course at most from the queue, and «linux-box» still 10

#### Scenario: A change from another device

- **GIVEN** «Límites de la cola» open on a phone, and the limit of «mac» just changed from a computer
- **WHEN** the owner changes the limit of «linux-box» on the phone before it hears of the other change
- **THEN** the hub keeps both limits

#### Scenario: A limit out of range

- **GIVEN** «Límites de la cola» open
- **WHEN** the owner sets the limit of «linux-box» to 0
- **THEN** the hub refuses it and keeps the limit it had

#### Scenario: A machine over its limit

- **GIVEN** «linux-box» with 11 tasks in course and a limit of 10
- **WHEN** the owner opens «Límites de la cola»
- **THEN** its row shows 11/10 in red and says in words that it is over its limit

### Requirement: A task in Doing shows the state of its window

Every task in Doing SHALL say in words the state of its window, and for how long when the hub knows it: working, asking a question, asking for permission, asking nothing any more, turn finished, or «Abierta» with no agent state. One just launched SHALL say «Lanzando» while its agent starts. A task whose window the hub cannot find, or whose machine does not answer, SHALL say so instead. Tapping the task SHALL open its detail, whose «Ver agente» button SHALL open its window in the terminal mode.

#### Scenario: Waiting for an answer

- **GIVEN** a task in Doing whose Claude has been asking a question for 3 minutes
- **WHEN** the owner looks at the board
- **THEN** the task shows «Te pregunta» and that it has been so for 3 minutes

#### Scenario: Asking for a permission

- **GIVEN** a task in Doing whose Claude waits for the permission to run a command
- **WHEN** the owner looks at the board
- **THEN** the task shows «Pide permiso»

#### Scenario: A finished turn already seen

- **GIVEN** a task in Doing whose agent finished its turn, and whose window the owner has already looked at
- **WHEN** the owner looks at the board
- **THEN** the task still shows «Turno terminado», and does not count as waiting for the owner

#### Scenario: Just launched

- **GIVEN** a task launched five seconds ago, whose agent has begun no turn
- **WHEN** the owner looks at the board
- **THEN** the task shows «Lanzando», with neither «Abierta» nor «Turno terminado»

#### Scenario: Opening the window

- **GIVEN** a task in Doing on «linux-box»
- **WHEN** the owner taps it and presses «Ver agente»
- **THEN** the panel opens its window in the terminal mode

#### Scenario: A machine that does not answer

- **GIVEN** a task in Doing on «linux-box», which is not connected
- **WHEN** the owner looks at the board
- **THEN** the task says that «linux-box» is not connected, shows no state, and does not count as waiting for the owner

### Requirement: Done keeps its tasks for 7 days

The hub SHALL remove a task from Done 7 days after it got there, without changing its card or issue, but not while its machine does not answer or its window is still open with an agent in it. A task that goes back to Doing SHALL start its 7 days again when it returns to Done.

#### Scenario: An old task

- **GIVEN** a task that reached Done 7 days and 1 minute ago, whose window is closed
- **WHEN** the hub checks the board
- **THEN** the task is no longer on the board

#### Scenario: An old task whose window is still open

- **GIVEN** a task that reached Done 8 days ago, whose agent is still open in its window
- **WHEN** the hub checks the board
- **THEN** the task stays in Done

#### Scenario: An old task on a machine turned off

- **GIVEN** a task that reached Done 8 days ago on «mac», which does not answer
- **WHEN** the hub checks the board
- **THEN** the task stays in Done until «mac» answers and its window is known to be closed

### Requirement: The board has an animated background

The board SHALL show, behind its columns, a field of stars in the panel's theme colours, in the dark and the light theme alike, that come from a point low on the board toward the owner, in gentle curves, over a faint nebula around that point. The task cards SHALL stay opaque, so their text reads as well as without the background. When the system asks for reduced motion, the stars SHALL stay still, spread over the board.

#### Scenario: The stars move

- **GIVEN** a computer that does not ask for reduced motion
- **WHEN** the owner opens the board
- **THEN** stars come from a point below the columns toward the owner, each along a gentle curve, and the tasks' text reads on their opaque cards

#### Scenario: Reduced motion

- **GIVEN** a computer whose system asks for reduced motion
- **WHEN** the owner opens the board
- **THEN** the stars show still, spread over the board, not gathered at one point

### Requirement: What opens over the board is a window centred on a computer

On a screen 900 px wide or more, every window that opens over the board (the explorer's grid, a board's or a repository's columns, a card or an issue whole, a task's form, «Nueva tarea», «Límites de la cola») SHALL be a card centred on the screen. On a narrower screen each SHALL rise from the bottom and close when dragged down. A window of the explorer opened over another one SHALL dim the one below with its own shade.

#### Scenario: The columns on a computer

- **GIVEN** the board on a screen 1440 px wide
- **WHEN** the owner opens the explorer on the board «Producto»
- **THEN** its columns show in a card centred on the screen, with space above and below it

#### Scenario: A card whole over the columns

- **GIVEN** the columns of «Producto» open on a computer
- **WHEN** the owner opens the card 12 whole
- **THEN** the card 12 shows in a centred card over the columns, and the columns below it are dimmed

#### Scenario: The explorer on a phone

- **GIVEN** the board on a screen 390 px wide
- **WHEN** the owner opens the explorer
- **THEN** its window rises from the bottom of the screen, and dragging it down closes it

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

### Requirement: A task in a temporary folder opens a new temporary space when it launches

A task whose target is the temporary folder SHALL make no folder while it waits in the Inbox. When it launches, the hub SHALL make a new temporary folder on its machine, open a `tmp-xxxx` space there whose window is marked as temporary, and start the task's agent with its prompt, its instructions and its permissions choice, as for any task. The task SHALL then follow the board's rules as any other: it reaches Done when its window closes.

#### Scenario: Launched from the queue

- **GIVEN** a task on an email in the Inbox, for «linux-box», with the temporary folder as its target
- **WHEN** the queue launches it
- **THEN** a space `tmp-xxxx` opens on «linux-box» in a new temporary folder, the agent starts with the prompt and the instruction to rename the window after the subject, and the task shows in Doing

#### Scenario: Closing its window

- **GIVEN** a task in a temporary folder, in Doing on «linux-box», which answers
- **WHEN** its window is closed
- **THEN** the task moves to Done and its temporary folder is removed

#### Scenario: Any connected machine

- **GIVEN** «dev-box», connected, with no folders of «Nuevo espacio» and no «Comando al abrir»
- **WHEN** a task with Claude Code in a temporary folder launches on «dev-box»
- **THEN** Claude Code starts in a new temporary folder of «dev-box»

#### Scenario: Its machine left the panel

- **GIVEN** a task in a temporary folder in the Inbox, whose machine was removed from the panel
- **WHEN** the queue checks the Inbox
- **THEN** the task shows that its machine is no longer in the panel, and the queue launches the next task

### Requirement: A task in a temporary folder has no worktree

The hub SHALL refuse, with 400 and a message that says a task in a temporary folder does not go in a worktree, a new task or an edit whose target is the temporary folder and that names a worktree or a base branch, and SHALL keep nothing.

#### Scenario: A worktree in a temporary folder

- **WHEN** a client sends a task with the temporary folder as its target and the worktree «feature/12-informe»
- **THEN** the hub answers 400 saying that a task in a temporary folder does not go in a worktree, and the board is unchanged

### Requirement: The task form offers the temporary folder

The panel's task form SHALL offer «Carpeta temporal» beside the folders, on every connected machine. While it is chosen, the form SHALL hide the new worktree and its base branch. Editing an Inbox task SHALL move it from a folder to the temporary folder and back. The form SHALL remember the temporary folder per board, repository or email account as it remembers a folder.

#### Scenario: Adding a task to a temporary folder

- **GIVEN** the form of the issue 42 of «acme/shop», for «linux-box», with «En un worktree nuevo» checked
- **WHEN** the owner chooses «Carpeta temporal»
- **THEN** the worktree box and its name and base are hidden, and «A la cola» adds the task with the temporary folder and no worktree

#### Scenario: Editing a task into a temporary folder

- **GIVEN** an Inbox task in the folder «shop»
- **WHEN** the owner edits it, chooses «Carpeta temporal» and saves
- **THEN** the task shows «Carpeta temporal», has no worktree, and waits in its place of the Inbox

#### Scenario: Editing a temporary task into a folder

- **GIVEN** an Inbox task in the temporary folder
- **WHEN** the owner edits it, chooses the folder «shop» and saves
- **THEN** the task shows «shop» and launches there

#### Scenario: The form remembers the choice

- **GIVEN** a task added from the repository «acme/shop» to a temporary folder of «linux-box»
- **WHEN** the owner opens the form on another issue of «acme/shop»
- **THEN** the form proposes «Carpeta temporal» and the connected machine with the least load

### Requirement: Every card shows its agent's mascot

Every task card, in every column, SHALL show the mascot of the task's agent: in Doing, in the state its window has now and with the palette of its space; in the Inbox, at rest and still; in Done, still, in its finished pose. With the mascots turned off in the device's settings, the card SHALL show the emoji of the state instead. The mascot SHALL never be the only sign of the state.

#### Scenario: Three agents at work

- **GIVEN** the board with a task of Claude Code that works, one of Antigravity that asks a question and one of Copilot CLI that finished its turn
- **WHEN** the owner opens the board
- **THEN** each card shows the mascot of its own agent, animated in the state of its window, beside that state in words

#### Scenario: The state changes

- **GIVEN** the board open, with a task whose agent works
- **WHEN** its agent asks for a permission
- **THEN** the card's mascot changes to the one that asks for attention, without reloading

#### Scenario: A task in Done

- **GIVEN** a task of Antigravity in Done
- **WHEN** the owner looks at «Hechas»
- **THEN** its card shows Antigravity's mascot still, in its finished pose

#### Scenario: Without mascots

- **GIVEN** a device with the mascots turned off
- **WHEN** the owner opens the board
- **THEN** the cards show the emoji of each state, and no mascot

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

### Requirement: The header takes the owner to who waits

While some task waits for the owner, the board's header SHALL show how many do («Te esperan 2»). Pressing it SHALL open the detail of the most urgent one. The header SHALL also show how many tasks are working. On a phone both counts are an icon and the number.

#### Scenario: Two tasks wait

- **GIVEN** a board where one task asks a question and another could not launch
- **WHEN** the owner presses «Te esperan 2»
- **THEN** the detail of the one that asks opens

#### Scenario: Nobody waits

- **GIVEN** a board whose two tasks in Doing work
- **WHEN** the owner looks at the header
- **THEN** it says 2 are working and shows no «Te esperan»

### Requirement: The detail goes to the next and the previous who waits

While some task waits for the owner, the bar at the top of a task's detail SHALL have two arrows, which open the detail of the previous and the next one that waits, in order of urgency and going round at the ends. Beside them it SHALL show the place of the open task among those that wait («1/5») or, when the open task does not wait, how many do («Te esperan 4»). The arrows SHALL stay in the same place of the screen from one task to the next, and SHALL be disabled when no other task waits.

#### Scenario: The place

- **GIVEN** five tasks that wait
- **WHEN** the owner presses «Te esperan 5» and then the arrow to the next one
- **THEN** the detail shows «1/5» with the most urgent one, and then «2/5» with the second

#### Scenario: From the header with another detail open

- **GIVEN** three tasks that wait, on a computer, with the detail of the first one open, and the second one starts to ask and becomes the most urgent
- **WHEN** the owner presses «Te esperan 3» and then the arrow to the next one
- **THEN** the detail shows «1/3» with the one that has just asked, and then «2/3» with the one that was open

#### Scenario: Going round

- **GIVEN** the detail of the last of three tasks that wait, with «3/3»
- **WHEN** the owner presses the arrow to the next one, and then the arrow to the previous one
- **THEN** the detail shows the first one with «1/3», and then the last one with «3/3» again

#### Scenario: Only the open one waits

- **GIVEN** the detail of the only task that waits
- **WHEN** the owner looks at its bar
- **THEN** it shows «1/1» with both arrows disabled

#### Scenario: From a task that does not wait

- **GIVEN** four tasks that wait and the detail of another one, whose agent works
- **WHEN** the owner presses the arrow to the next one
- **THEN** the bar goes from «Te esperan 4» to «1/4», with the most urgent one

#### Scenario: Nobody waits

- **GIVEN** a board where no task waits
- **WHEN** the owner opens the detail of a task
- **THEN** its bar has no arrows and no count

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

### Requirement: Every action button carries an icon

Every button of the board, of a task's detail, of «Nueva tarea» and of «Límites de la cola» that carries out an action SHALL show an icon beside its text, the same icon for the same action wherever it appears and a different one for each action offered beside another. A button with no text SHALL have a name for a screen reader. The options of an agent's question SHALL show their place in the agent's menu instead of an icon.

#### Scenario: The actions of an Inbox task

- **GIVEN** the detail of an Inbox task
- **WHEN** the owner looks at «Ejecutar ya», «Editar» and «Quitar»
- **THEN** each one shows its text and an icon of its own, and «Ejecutar ya» shows the same one as in «Nueva tarea»

#### Scenario: The options of a question

- **GIVEN** a card whose agent asks a question with two options and a field for the owner's words
- **WHEN** the owner looks at it
- **THEN** the options show 1 and 2, and «Otra respuesta…» shows an icon

### Requirement: A task has a detail

Tapping a card SHALL open the detail of its task, in any column: its agent's mascot, its state, its machine, folder and branch, its warnings, what was asked for, whole (folded in Doing, where a press opens it), its links, and the actions of its column. A card SHALL also offer on itself the action its state calls for: «Ejecutar ya» in the Inbox, «Reintentar» when it could not launch, «Marcar como leída» when its agent finished a turn not seen yet.

#### Scenario: An Inbox task

- **GIVEN** a task in the Inbox on the issue 42 of «acme/shop»
- **WHEN** the owner taps its card
- **THEN** its detail shows its whole prompt, the link «Issue #42», and the actions «Ejecutar ya», «Editar» and «Quitar»

#### Scenario: A task in Done

- **GIVEN** a task in Done
- **WHEN** the owner taps its card
- **THEN** its detail shows what was asked for and offers «Reabrir»

#### Scenario: Done from the card

- **GIVEN** a task in Doing whose agent finished its turn, whose card shows no button to end it
- **WHEN** the owner chooses «Marcar como hecha» in the «⋯» menu of its card
- **THEN** the task moves to «Hechas» and no detail opens

#### Scenario: The task leaves the board

- **GIVEN** the detail of an Inbox task open on a phone
- **WHEN** the owner removes that task from a computer
- **THEN** the detail closes on the phone

### Requirement: The detail of a task in Doing shows its terminal

The detail of a task in Doing SHALL show the screen of its agent's pane, or of its window's active one once that pane is closed, with its colours, read again every few seconds while the detail is visible, and read only: a tap or a key on it SHALL send nothing to the pane. The hub SHALL read no screen for a detail that nobody has open.

#### Scenario: Watching an agent work

- **GIVEN** the detail of a task whose agent works
- **WHEN** the agent writes more lines
- **THEN** the detail shows them within a few seconds, without opening the window

#### Scenario: The window is gone

- **GIVEN** the detail of a task whose window the hub cannot find
- **WHEN** the owner looks at it
- **THEN** it says that the window is not found and shows no screen

### Requirement: The owner writes a task by hand

The board's «Añadir» button SHALL open «Nueva tarea»: what to do, the agent, the folder or «Carpeta temporal», the machine, whether it goes in a new worktree with its name and base, and whether it skips permissions, with «A la cola» and «Ejecutar ya». A task with no text SHALL be refused. The form SHALL also have a link that opens the explorer in its place, to bring a Trello card or a GitHub issue.

#### Scenario: To the queue

- **GIVEN** «Nueva tarea» with the text «Quita los avisos del build», Claude Code, the folder «shop» and «linux-box»
- **WHEN** the owner presses «A la cola»
- **THEN** the form closes and the task is the last one of the Inbox

#### Scenario: Without text

- **GIVEN** «Nueva tarea» with «En un worktree nuevo» checked and no text
- **WHEN** the owner looks at «A la cola» and «Ejecutar ya»
- **THEN** neither can be pressed

#### Scenario: In a new worktree

- **GIVEN** «Nueva tarea» with the text «Quita los avisos del build» and a folder of a git repository
- **WHEN** the owner checks «En un worktree nuevo»
- **THEN** the form proposes the name «feature/quita-los-avisos-del-build», which follows the text until the owner changes it by hand

#### Scenario: Without any account

- **GIVEN** a panel with neither a Trello nor a GitHub account
- **WHEN** the owner writes a task by hand
- **THEN** the hub takes it and the queue launches it

#### Scenario: Going to the explorer and back

- **GIVEN** «Nueva tarea» with a text not sent
- **WHEN** the owner opens the explorer from it, closes it without adding anything and presses «Añadir» again
- **THEN** the form shows the text as it was left

### Requirement: A task written by hand is named after its text

The title of a task written by hand SHALL be the first line of its prompt that is not blank, cut to 90 characters with «…», and SHALL follow the prompt when the owner edits the task in the Inbox. At launch, its agent SHALL be asked to rename the window after that title, as for any other task, and the hub SHALL read and change nothing in Trello or GitHub.

#### Scenario: A prompt of several lines

- **GIVEN** the text «Quita los avisos del build», an empty line and three more lines
- **WHEN** the owner adds the task
- **THEN** its title is «Quita los avisos del build», and its agent receives the whole text

#### Scenario: Editing the text

- **GIVEN** an Inbox task written by hand, «Quita los avisos del build»
- **WHEN** the owner edits it and its first line becomes «Quita los avisos de los tests»
- **THEN** its title is «Quita los avisos de los tests»

#### Scenario: Its agent finishes

- **GIVEN** a task written by hand in Doing
- **WHEN** its agent finishes its turn and, later, its window closes
- **THEN** the task waits for the owner after the turn, moves to Done when the window closes, and no card or issue is touched

### Requirement: «Nueva tarea» remembers where the last one went

On each device, «Nueva tarea» SHALL propose the folder, or the temporary folder, of the last task written by hand there, while a connected machine has it, else the first folder of the list, and the agent as every launch dialog does. The places remembered for Trello boards, GitHub repositories and email accounts SHALL stay apart from it.

#### Scenario: A second task

- **GIVEN** a task written by hand for the folder «shop» of «linux-box», which has less load than the other machines that have it
- **WHEN** the owner opens «Nueva tarea» on the same device
- **THEN** it proposes «shop» and «linux-box»

#### Scenario: The folder is gone

- **GIVEN** a last task written for a folder that was later removed from «Nuevo espacio»
- **WHEN** the owner opens «Nueva tarea»
- **THEN** it proposes the first folder of the list and a machine that has it

### Requirement: Only the panel writes tasks by hand

The hub SHALL take a task written by hand only from the panel's session. A request with an access token (the browser extension, a mail client) for a task with no card, issue or email SHALL be refused with 400.

#### Scenario: From an access token

- **GIVEN** a read and write access token
- **WHEN** a client sends with it a task written by hand to the extension's route
- **THEN** the hub answers 400 and the board is unchanged

### Requirement: The board has no maximum of tasks

The hub SHALL take a new task however many the board holds.

#### Scenario: A long queue

- **GIVEN** a board with 200 tasks between Inbox and Doing
- **WHEN** the owner adds a task
- **THEN** the hub takes it and the board holds 201

### Requirement: A card says what its task is and where it runs

Each column SHALL list its tasks with their title, their state, their machine and beside it their space, or the folder it will open in while they have none, and the branch or the worktree they work in when the hub knows it. In Doing, the card SHALL also show the progress of each OpenSpec change of the task's repository that the hub knows.

#### Scenario: A task written by hand

- **GIVEN** a task written by hand, «Quita los avisos del build», for the folder «shop» of «linux-box»
- **WHEN** the owner opens the board
- **THEN** the task shows «Quita los avisos del build» and «linux-box · shop», with no number and no link to an issue, a card or an email
- **AND** its detail shows «Escrita por ti» too

#### Scenario: A task in a worktree

- **GIVEN** a task in Doing on the issue 42 of «acme/shop», in the space «shop», in a worktree with the branch «bugfix/42-arreglar-el-login-en-movil»
- **WHEN** the owner looks at the board
- **THEN** its card shows the issue's title, «linux-box · shop», that branch in one line and the link «Issue #42»
- **AND** its detail shows «GitHub · acme/shop #42», «shop» and the whole branch

#### Scenario: A Trello card with its pull request

- **GIVEN** a task in Doing on the card 613 of the board «Web», in the space «shop», whose change has 75 of 78 tasks done, the pull request 380 and its second review round of three
- **WHEN** the owner looks at the board and the task has the links «Web #613» and «PR #380»
- **THEN** its card shows its machine and «shop» beside it, its branch, and the bar «75/78» with «ronda 2/3»
- **AND** its detail shows «Trello · Web #613» and the bar «75/78» with «PR #380 · ronda 2/3»

### Requirement: The detail of a task leaves the board in use

On a screen 900 px wide or more, the detail of a task SHALL be a panel at the right side of the board, which stays in use beside it with no shade over it. The board's header SHALL stay in view and in use above it. On a narrower screen it SHALL cover the board, header included. Its close button SHALL show the board as it was.

#### Scenario: The detail on a computer

- **GIVEN** the board on a screen 1440 px wide, with the detail of a task open
- **WHEN** the owner taps the card of another task
- **THEN** the panel at the right shows that other task, and the board was never dimmed

#### Scenario: The detail on a phone

- **GIVEN** the board on a screen 390 px wide
- **WHEN** the owner taps a card
- **THEN** its detail covers the board, and its close button shows the board again as it was

#### Scenario: The arrows do not move

- **GIVEN** three tasks that wait and the detail of the first one open on a screen 390 px wide
- **WHEN** the owner presses the arrow to the next one three times
- **THEN** the arrow stays in the same place of the screen, and each press opens another detail

### Requirement: «Ver agente» is in the corner of the detail's screen

The button that opens the window, «Ver agente», or «Ver terminal» once it runs no agent, SHALL be in the top right corner of the screen of the task's detail, with only the icon of a terminal and its name for a screen reader and on hover, and SHALL stay there while the screen scrolls.

#### Scenario: Opening the window from its screen

- **GIVEN** the detail of a task in Doing with its screen scrolled to the end
- **WHEN** the owner presses the terminal icon in the top right corner of the screen
- **THEN** the panel opens the window in the terminal mode

### Requirement: A card does not repeat what its links say

A card SHALL NOT repeat what its links already say: the board and the number of a Trello card, the number of an issue, and in the progress the number of a pull request that has its link.

#### Scenario: A pull request that has no link

- **GIVEN** a task in Doing whose change has the pull request 380, which the hub could not find on GitHub
- **WHEN** the owner looks at the board
- **THEN** the progress on its card says «PR #380»

### Requirement: Each fact of a card takes one line, and the detail shows them whole

The machine and the space, the branch, and each change's progress SHALL take one line each, across the whole width of the card, below the mascot too, and a line that does not fit SHALL be cut with «…». The detail SHALL show whole the origin, with its service («GitHub · acme/shop #42») or «Agente», the machine, the space, the folder when it is not named as the space, the branch and the progress.

#### Scenario: A branch that does not fit

- **GIVEN** a task in Doing whose branch is longer than the card is wide
- **WHEN** the owner looks at the card and opens its detail
- **THEN** the card cuts the branch with «…» in its one line, from the left edge of the card, and the detail shows it whole

#### Scenario: A space that is not named as its folder

- **GIVEN** a task in Doing in the space «plataforma-de-pedidos», launched in the folder «shop» of «linux-box»
- **WHEN** the owner opens its detail
- **THEN** it shows «linux-box · plataforma-de-pedidos» whole, and «shop»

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

### Requirement: Nobody files a card by hand

The board SHALL NOT let a card be moved to a column that its agent's state does not call for. The only action that ends a task, «Marcar como hecha», SHALL be in the «⋯» menus and nowhere else.

#### Scenario: Dragging a card

- **GIVEN** the board open on a computer, with a card in «Trabajando»
- **WHEN** the owner drags it over «En reposo» and lets go
- **THEN** it is still in «Trabajando»

### Requirement: Every card has a menu with its other actions

Every card and every detail SHALL have a «⋯» button that opens a menu with the actions they do not show: «Ver agente» and «Marcar como hecha» for a task in Doing, «Editar» and «Quitar» for one in the queue, and «Ver agente», «Reabrir» and «Quitar» for one in «Hechas», and «Separar» for one that another agent opened, each only when it can be done. The button SHALL be at least 44 px on a touch screen, say which task it is for to a screen reader, and open no detail.

#### Scenario: A task under way

- **GIVEN** the card of a task whose agent works
- **WHEN** the owner presses its «⋯» button
- **THEN** a menu offers «Ver agente» and «Marcar como hecha», and no detail opens

#### Scenario: A queued task

- **GIVEN** the card of a task in «En cola»
- **WHEN** the owner presses its «⋯» button
- **THEN** the menu offers «Editar» and «Quitar», and does not offer «Marcar como hecha»

#### Scenario: A task while it launches

- **GIVEN** a task the hub is launching
- **WHEN** the owner looks at its card
- **THEN** it has no «⋯» button, since nothing can be done to it yet

#### Scenario: A task that another agent opened

- **GIVEN** an agent at work in the team of the one that opened it
- **WHEN** the owner presses its row and then the «⋯» button of its detail
- **THEN** the menu offers «Separar» too

### Requirement: The last card that moved goes on top

Every column SHALL show on top the last card that got to it, new on the board or from another column, and at the bottom the one that has been there longest. An agent that leaves its team goes by when it got to its state, not by when it left. A change of state that does not change its column, a state that passes, and a machine that stops answering SHALL move no card inside its column. The queue SHALL launch in its own order, and a card in «En cola» SHALL say its place in it.

#### Scenario: A card that changes column

- **GIVEN** two tasks in «Trabajando», and a third one in «Te esperan»
- **WHEN** the owner answers the third one and its agent goes on
- **THEN** its card goes to the top of «Trabajando», and the other two stay below it in the order they had

#### Scenario: Several changes while the device was asleep

- **GIVEN** a phone asleep with one task in «Trabajando» and another one in «En reposo», and the second one went to «Trabajando» at 10:00
- **AND** the first one asked at 10:05 and went back to «Trabajando» at 10:10
- **WHEN** the phone wakes up
- **THEN** the first one is above the second one, as on a device that opens the board then

#### Scenario: A card in use while another one gets to its column

- **GIVEN** a task that changed to «Trabajando» with its menu open, so its card has not moved, and another one that got to «Trabajando» after that change
- **WHEN** the owner closes the menu
- **THEN** its card goes to «Trabajando», below the other one

#### Scenario: A turn that was seen

- **GIVEN** a task in «En reposo», and another one in «Te esperan» with its turn finished
- **WHEN** the owner opens the detail of the second one
- **THEN** its card goes to «En reposo», above the first one

#### Scenario: Another state in the same column

- **GIVEN** two tasks in «Te esperan», the lower one with a finished turn
- **WHEN** the window of the lower one is lost, which waits for the owner too
- **THEN** its card says so and stays below the other one

#### Scenario: A task added to the queue

- **GIVEN** two tasks of «linux-box» in «En cola»
- **WHEN** the owner adds a third one for that machine
- **THEN** its card is on top with the third place of the queue, and the queue still launches first the one at the bottom, which has the first place

#### Scenario: A machine that stops answering

- **GIVEN** three tasks in «Trabajando», the one in the middle on «linux-box»
- **WHEN** «linux-box» stops answering
- **THEN** its card is dimmed and stays in the middle

#### Scenario: An agent that leaves its team at work

- **GIVEN** «plan» in «Trabajando», «api» at work in its team since 10:00, and the card of «web», which got to «Trabajando» at 10:05
- **WHEN** «plan» finishes its turn at 10:10
- **THEN** «api» has its card in «Trabajando» below the one of «web», on every device

### Requirement: Every device shows the cards in the same order

A device that opens the board SHALL show each column with the cards and the order the hub remembers, also after the hub starts again and for a machine that does not answer.

#### Scenario: A mark that goes later than its question

- **GIVEN** a task whose agent was refused a permission at 9:00, with its window still marked as asking, and another one that got to «Trabajando» at 9:30
- **WHEN** the agent of the first one works again at 9:40
- **THEN** its card stays below the other one, also on a device that opens the board then

#### Scenario: A device with a wrong clock

- **GIVEN** a phone whose clock is an hour slow
- **WHEN** a task of «En reposo» goes to «Trabajando», and another one a while later
- **THEN** the last one is on top on the phone, as on the computer

#### Scenario: The board opened with a machine down

- **GIVEN** a task of «linux-box» in «Te esperan», between two of «dev-box», and «linux-box» does not answer any more
- **WHEN** the owner opens the board on another device
- **THEN** its card is dimmed in «Te esperan», between the other two

#### Scenario: The hub starts again

- **GIVEN** three tasks in «En reposo»
- **WHEN** the hub starts again and the owner opens the board on another device
- **THEN** the three cards are in the order they had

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

### Requirement: The board shows one project when asked

When the cards of the board belong to two or more repositories, its header SHALL offer a choice of project, which leaves only the cards whose folder belongs to that repository, on any machine and in any clone or worktree. The counts of the columns and the jump to who waits SHALL then cover only them. A folder without an `origin` remote SHALL belong to no project. Choosing a project SHALL replace a family filter, and the other way round, and SHALL belong to that device.

#### Scenario: The same repository on two machines

- **GIVEN** agents in «acme/shop» on `linux-box` and in a worktree of it on `mac`, and another in «acme/api»
- **WHEN** the owner chooses «acme/shop»
- **THEN** the board shows the first two, each in its column, and a button to see all again

#### Scenario: Two spellings of one repository

- **GIVEN** a clone on `linux-box` whose remote is `git@github.com:Acme/Shop.git`, and one on `mac` whose remote is `git@work:acme/shop`, where `work` is a name of `github.com` in that machine's SSH configuration
- **WHEN** the owner chooses that project
- **THEN** the board shows the cards of both, and the header offers it once

#### Scenario: An SSH configuration that takes too long

- **GIVEN** a machine with a folder whose remote is `git@slow:acme/api`, where reading the SSH configuration for `slow` takes longer than the hub waits, and others of «acme/shop»
- **WHEN** the hub reads the folders of that machine
- **THEN** every folder shows its branch, those of «acme/shop» belong to their project, and the first one goes by the name written in its remote
- **AND** the next readings do not wait for that name again

#### Scenario: A queued task

- **GIVEN** a task in «En cola» for a folder of «acme/shop»
- **WHEN** the owner chooses «acme/shop»
- **THEN** its card is among the ones shown

#### Scenario: Only one repository

- **GIVEN** every card of the board belongs to «acme/shop» or to no repository
- **WHEN** the owner looks at the header
- **THEN** it offers no choice of project

### Requirement: An empty column says when its agents are in a team

A column with no card SHALL say so, and SHALL say instead how many agents in its state are in the teams of the board when there are any.

#### Scenario: A team at rest

- **GIVEN** «plan» in «Trabajando», whose three agents are at rest, and no other agent at rest
- **WHEN** the owner looks at «En reposo»
- **THEN** it has no card, its count is 0 and it says that three agents are at rest in their teams

#### Scenario: A team at work

- **GIVEN** «plan» in «En reposo», whose three agents work, and no other agent at work
- **WHEN** the owner looks at «Trabajando»
- **THEN** it has three cards and its count is 3
- **AND** the header says that three work

#### Scenario: Nobody at work

- **GIVEN** a board where no agent works
- **WHEN** the owner looks at «Trabajando»
- **THEN** it says that nobody is working now

### Requirement: The phone's back button leaves the board for the list

On a phone, with nothing open over the board, the back button SHALL take the panel to the list of spaces, wherever the board was opened from, without showing on the way the window it was opened over. On a computer, going back in the browser SHALL return to where the board was opened, and so SHALL the board's shortcut on any screen.

#### Scenario: The board opened from the list

- **GIVEN** the board on a phone, opened from the list of spaces
- **WHEN** the owner presses the phone's back button
- **THEN** the panel shows the list of spaces

#### Scenario: A window opened from the board

- **GIVEN** the board on a phone, opened over the window «shop», and the window «blog» opened from one of its tasks
- **WHEN** the owner presses the phone's back button twice
- **THEN** the first press shows the board, and the second the list of spaces

#### Scenario: A window's address opened over the board

- **GIVEN** the board on a phone
- **WHEN** the owner opens the address of the window «blog» in the same tab, pasted or from a bookmark, and then presses the phone's back button twice
- **THEN** «blog» opens, the first press shows the board, and the second the list of spaces

#### Scenario: The open window's own address opened again

- **GIVEN** the window «shop» on a phone, opened from the list, and a menu over it opened and closed by hand
- **WHEN** the owner opens the address of «shop» again in the same tab, then the board, and presses the phone's back button
- **THEN** the panel shows the list of spaces

#### Scenario: Going back on a computer

- **GIVEN** the board on a computer, opened with a window on the screen
- **WHEN** the owner goes back in the browser
- **THEN** the panel shows that window again

### Requirement: The owner clears «Hechas» at once

«Hechas» SHALL offer a button, «Limpiar», that removes from the board in one go the tasks the column shows that can be removed, on a computer and on a phone. It SHALL NOT be there when none can. Clearing SHALL change nothing in the cards, issues or mails the tasks came from, SHALL close no window and SHALL delete no worktree.

#### Scenario: Three finished tasks

- **GIVEN** three tasks in «Hechas» whose windows are closed, one of them on the issue 42
- **WHEN** the owner presses «Limpiar» and confirms
- **THEN** the three leave the board, on every device, and the issue 42 is not touched

#### Scenario: On a phone

- **GIVEN** the board on a phone, in the tab «Hechas», with a task that can be removed
- **WHEN** the owner looks at the column
- **THEN** «Limpiar» is at its top, in view however far the cards are scrolled

#### Scenario: Nothing to remove

- **GIVEN** «Hechas» with no card, or only with tasks whose agent is still open
- **WHEN** the owner looks at the column
- **THEN** it shows no «Limpiar»

#### Scenario: The column once cleared

- **GIVEN** a task that finished an hour ago, alone in «Hechas»
- **WHEN** the owner clears the column
- **THEN** the column says that it has no card, and does not say that nothing has finished

### Requirement: Clearing «Hechas» leaves what the 7 days would leave

Clearing SHALL go by the rule that removes a task after 7 days, without waiting for them: a task whose window is open with an agent, or whose machine does not answer, SHALL stay. The hub SHALL decide it when it is asked, by what it knows then. The owner SHALL be told how many tasks stay and why.

#### Scenario: An agent still open

- **GIVEN** two tasks in «Hechas», one with its window closed and the other with its agent open in its window
- **WHEN** the owner presses «Limpiar» and confirms
- **THEN** before confirming, the dialog says that one stays because its agent is still open
- **AND** only the first one leaves the board

#### Scenario: A machine turned off

- **GIVEN** a task in «Hechas» on «mac», which does not answer, and another on «linux-box» with its window closed
- **WHEN** the owner presses «Limpiar» and confirms
- **THEN** before confirming, the dialog says that one stays because its machine does not answer
- **AND** the task on «mac» stays in «Hechas»

#### Scenario: A machine taken out of the panel

- **GIVEN** a task in «Hechas» of a machine that is no longer in the panel
- **WHEN** the owner clears the column
- **THEN** the task leaves the board

#### Scenario: Something changes while the dialog is open

- **GIVEN** the dialog open over two tasks that can be removed
- **WHEN** the owner reopens one of them from another device, its agent opens again in the window of the other, and then the owner confirms
- **THEN** both stay on the board, and a notice says that one stays because its agent is still open

### Requirement: Clearing «Hechas» removes only what the owner has in view

Clearing SHALL remove only tasks that «Hechas» showed when the owner pressed the button: its cards, and the done agents in the teams of those cards. What a filter leaves out, a done agent in the team of a card of another column, and a task that got to «Hechas» afterwards SHALL stay.

#### Scenario: With a project chosen

- **GIVEN** two tasks of «acme/shop» and one of «acme/api» in «Hechas», and the board showing only «acme/shop»
- **WHEN** the owner clears the column
- **THEN** the two of «acme/shop» leave the board, and the one of «acme/api» is there once the filter is removed

#### Scenario: A done agent in a team at work

- **GIVEN** «plan» in «Trabajando», with «docs», done, in its team, and another done task with a card in «Hechas»
- **WHEN** the owner clears the column
- **THEN** «docs» stays in the team of «plan», and only the other one leaves

#### Scenario: A done team

- **GIVEN** «plan» in «Hechas» with «docs» and «lint», done, in its team, folded or not
- **WHEN** the owner clears the column
- **THEN** the dialog says that three tasks go, two of them in teams, and the three leave the board

#### Scenario: A done orchestrator with an agent at work

- **GIVEN** «plan» in «Hechas» and «tests», which it opened, in «Trabajando»
- **WHEN** the owner clears the column
- **THEN** «plan» leaves the board, and the card of «tests» stays where it was and says «Abierto por plan»

#### Scenario: A task that finishes while the dialog is open

- **GIVEN** the dialog open over two tasks
- **WHEN** a third one gets to «Hechas» and then the owner confirms
- **THEN** the two leave the board and the third stays

### Requirement: Clearing «Hechas» asks first

Pressing «Limpiar» SHALL open a confirmation before anything is removed. It SHALL say how many tasks go, that it cannot be undone and that what they came from stays as it is and, with a filter on the board, that only what the filter shows goes. Closing it in any other way than confirming SHALL remove nothing. Opened with the keyboard, it SHALL take the focus on «Cancelar», and once closed the focus SHALL be in the column.

#### Scenario: Pressed by mistake

- **GIVEN** the confirmation open
- **WHEN** the owner cancels it, presses Escape or taps outside it
- **THEN** every task stays in «Hechas», and «Limpiar» has the focus

#### Scenario: Confirmed with the keyboard

- **GIVEN** the confirmation opened with the keyboard, its focus on «Cancelar»
- **WHEN** the owner goes on to «Limpiar», confirms, the tasks leave and «Limpiar» goes with them
- **THEN** the focus is on the column «Hechas», not at the start of the page

#### Scenario: A click between the cards

- **GIVEN** «Hechas» with more cards than fit
- **WHEN** the owner clicks between two of them and presses Page Down
- **THEN** the cards scroll, as in the other columns

#### Scenario: Page Down after clearing

- **GIVEN** «Hechas» cleared with the keyboard, and more cards that stay than fit
- **WHEN** the owner presses Page Down
- **THEN** the cards that stay scroll

#### Scenario: The hub cannot be asked

- **GIVEN** the confirmation open and the hub out of reach
- **WHEN** the owner confirms
- **THEN** a notice says what failed, and the tasks stay

### Requirement: Only the panel clears «Hechas»

The hub SHALL take the request to clear «Hechas» only from the panel, and SHALL refuse one made with an access token or with the token of an agent. It SHALL refuse a request that does not say which tasks, and SHALL ignore the ones it does not know.

#### Scenario: An agent asks for it

- **GIVEN** an agent with the token of its machine
- **WHEN** it asks the hub to clear «Hechas»
- **THEN** the hub answers 401 and removes nothing

#### Scenario: A request without its tasks

- **GIVEN** a request from the panel with no list of tasks
- **WHEN** the hub gets it
- **THEN** it answers 400 and removes nothing
