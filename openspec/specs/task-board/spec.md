# task-board Specification

## Purpose

The panel's «Agentes» mode: a kanban board of tasks that come from Trello cards, GitHub issues and emails or that the owner writes by hand, in five columns that say what each agent is doing. It defines what a task holds, how it is added and moved, the limits and the pause the owner sets on it, and what the board shows of a task in progress.

## Requirements

### Requirement: The «Tareas» mode is a board with Inbox, Doing and Done

The panel SHALL offer a «Tareas» mode, opened from the «Tareas» button of the list's top bar or with its shortcut, that takes the whole screen with a board of three columns: Inbox, Doing and Done. The board SHALL show every device the same tasks, updated as the hub changes them. The mode SHALL have a button that takes the panel back to the list. Each column SHALL scroll on its own, with its name in view.

#### Scenario: Opening the board

- **GIVEN** the panel shows the list on a computer
- **WHEN** the owner taps the «Tareas» button of the top bar
- **THEN** the board takes the whole screen with the columns Inbox, Doing and Done side by side

#### Scenario: Scrolling one column

- **GIVEN** the board on a screen 1440 px wide, with more tasks in Doing and in Done than fit in it
- **WHEN** the owner scrolls Doing down
- **THEN** only the cards of Doing move, the names of the three columns stay in view, and Done stays where it was

#### Scenario: Another device

- **GIVEN** the board open on a phone and on a computer
- **WHEN** a task moves from Inbox to Doing
- **THEN** both devices show it in Doing without reloading

#### Scenario: A task on an email

- **GIVEN** a task on the email «Factura de diciembre» of `yo@example.com` for «linux-box»
- **WHEN** the owner opens the board
- **THEN** the task shows «Factura de diciembre» with no number, «Correo · yo@example.com» and «linux-box», and «Abrir el correo» in its detail opens the email's address in a new tab

#### Scenario: An empty column

- **GIVEN** a board with no task in Doing
- **WHEN** the owner opens it
- **THEN** the Doing column says that nobody is working right now

### Requirement: On a phone the columns are tabs

On a phone the board SHALL show one column at a time, with a tab for each column that shows its number of tasks and, when some of them wait for the owner, how many do. A tap on a tab SHALL show its column, and a sideways swipe on the columns SHALL show the next or the previous one, which follows the finger. Each column SHALL keep the place it was scrolled to.

#### Scenario: Swiping to the next column

- **GIVEN** the board open on a phone on the Inbox tab
- **WHEN** the owner swipes a finger to the left over the cards
- **THEN** Doing comes in from the right with the finger, and its tab is the selected one

#### Scenario: Swiping past the last one

- **GIVEN** the board open on a phone on the Done tab
- **WHEN** the owner swipes a finger to the left over the cards
- **THEN** the board stays on Done

#### Scenario: Scrolling down is no swipe

- **GIVEN** the board open on a phone on the Doing tab, with more tasks than fit in it
- **WHEN** the owner scrolls its cards down and then swipes to Done and back
- **THEN** scrolling changes no tab, and Doing shows the same cards as before the swipe

#### Scenario: On a phone

- **GIVEN** the board open on a phone, with two tasks in Inbox and one in Doing
- **WHEN** the owner looks at it
- **THEN** it shows one column at a time, with tabs «Inbox 2», «Doing 1» and «Done 0»

#### Scenario: A task waiting in another tab

- **GIVEN** the board open on a phone on the Inbox tab, with three tasks in Doing, one of whose agents asks a question
- **WHEN** the owner looks at the tabs
- **THEN** the Doing tab shows 3 tasks and that 1 waits for the owner, in text and not by colour alone

### Requirement: The phone's back button closes what is open over the board

On a phone, the back button SHALL close what is open over the board one step at a time before it leaves the board: the explorer's task form back to its list, a board's cards or a repository's issues back to the boards and repositories, the explorer, the form of an Inbox task, «Nueva tarea», «Límites de la cola» and the detail of a task. What the owner typed in a form SHALL be lost only when that form is closed.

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

### Requirement: A task holds its origin, target and launch options

A task SHALL hold its origin (a card, an issue, an email, its owner or an open session), its machine, its target (a folder of «Nuevo espacio», whose space is opened or reused at launch, or a temporary folder), its prompt, its new worktree with its name and base branch when it has one, whether it skips permissions, and its agent. The prompt, the worktree name and the base SHALL follow the rules of a launch on that origin. It SHALL keep when it was added and, once launched, its window.

#### Scenario: A task from an issue

- **GIVEN** the issue 42 «Arreglar el login en móvil» of «acme/shop», with the label «bug»
- **WHEN** the owner adds it for «linux-box», folder «shop», in a new worktree with base «develop»
- **THEN** the task shows the issue's title, «GitHub · acme/shop», «linux-box», the prompt «Haz el issue https://github.com/acme/shop/issues/42» and the worktree «bugfix/42-arreglar-el-login-en-movil» from «develop»

#### Scenario: A task with Antigravity

- **GIVEN** the card 12 of a Trello board
- **WHEN** the owner adds it for «linux-box», folder «shop», with Antigravity
- **THEN** the task shows Antigravity as its agent, and when the queue launches it the window starts `agy` with the prompt, which still asks first to rename the window after the card and, at the end, to mark the task done

#### Scenario: Editing a task on an email

- **GIVEN** an Inbox task on an email, with the prompt the mail client sent
- **WHEN** the owner opens it with «Editar»
- **THEN** the form shows the email's subject without a number, «Correo · <cuenta>», the prompt the client sent, and «Abrir el correo», which opens the email's address

#### Scenario: A task in a temporary folder

- **GIVEN** an email «Factura de diciembre» sent by the mail client with the temporary folder as its target, to the queue
- **WHEN** the owner opens the board
- **THEN** the task shows «Factura de diciembre», «Correo · <cuenta>», «linux-box» and «Carpeta temporal» where a folder's name goes

### Requirement: A task is added to run now or to the queue

Adding a task, from «Nueva tarea», from the board's explorer or from the extension, SHALL offer two actions: «A la cola», which puts it last in the Inbox, and «Ejecutar ya», which launches it at once, whatever its machine's limit, and puts it in Doing. The hub SHALL refuse a task on a card or an issue that already has a task in Inbox or Doing, saying which column it is in.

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
- **THEN** the hub refuses it and says the card already has a task in Inbox

#### Scenario: Two tasks written by hand with the same text

- **GIVEN** a task written by hand, «Pasa los tests», in the Inbox
- **WHEN** the owner writes another one with the same text
- **THEN** the hub takes it, and the Inbox holds both

### Requirement: The owner moves tasks between columns

The owner SHALL be able to launch an Inbox task at once («Ejecutar ya»), edit it or remove it, move a Doing task to Done, move a Done task back to Doing, and remove a Done one. The board SHALL NOT move a task back to the Inbox. Removing a task SHALL change nothing in its card or issue. A Done task whose window is open with an agent SHALL NOT be removed: its detail SHALL say that the window has to be closed first, with «Ver ventana», and the hub SHALL refuse it.

#### Scenario: Back to Doing

- **GIVEN** a task in Done whose window is still open
- **WHEN** the owner moves it back to Doing
- **THEN** it shows in Doing with its window, and counts against its machine's limit again

#### Scenario: Removing a queued task

- **GIVEN** a task in the Inbox on the issue 42
- **WHEN** the owner removes it
- **THEN** it leaves the board, and the issue 42 is neither assigned nor commented

#### Scenario: Removing a done task with its window open

- **GIVEN** a task in Done whose agent is still open in its window
- **WHEN** the owner opens its detail
- **THEN** it offers no «Quitar», says that its window is still open and offers «Ver ventana»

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

Every task in Doing SHALL show the state of its window: working, asking a question, asking for a permission, asking nothing any more, turn finished, or just «Abierta» with no agent state. It SHALL say so in words, with for how long when the hub knows it. A task whose window the hub cannot find, or whose machine does not answer, SHALL say so instead of a state. Tapping the task SHALL open its detail, whose «Ver ventana» button SHALL open its window in the terminal mode.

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

#### Scenario: Opening the window

- **GIVEN** a task in Doing on «linux-box»
- **WHEN** the owner taps it and presses «Ver ventana»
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

A tap outside the window on top, Escape or dragging it down SHALL close only that window and show the one below as it was left, as the phone's back button does; over the explorer's bottom window (its grid or its columns) they SHALL close the explorer. Adding a task from the explorer's form SHALL close the whole explorer. Escape with no window over the board SHALL close the detail of a task.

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

### Requirement: A task in a temporary folder opens a new temporary space when it launches

A task whose target is the temporary folder SHALL make no folder while it waits in the Inbox. When it launches, the hub SHALL make a new temporary folder on its machine, open a `tmp-xxxx` space there whose window is marked as temporary, and start the task's agent with its prompt, its instructions and its permissions choice, as for any task. The task SHALL then follow the board's rules as any other: it reaches Done when its window closes.

#### Scenario: Launched from the queue

- **GIVEN** a task on an email in the Inbox, for «linux-box», with the temporary folder as its target
- **WHEN** the queue launches it
- **THEN** a space `tmp-xxxx` opens on «linux-box» in a new temporary folder, the agent starts with the prompt, the instruction to rename the window after the subject and the instruction to mark the task done, and the task shows in Doing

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

Every task card, in the three columns, SHALL show the mascot of the task's agent: in Doing, in the state its window has now and with the palette of its space; in the Inbox, at rest and still; in Done, still, in its finished pose. With the mascots turned off in the device's settings, the card SHALL show the emoji of the state instead. The mascot SHALL never be the only sign of the state.

#### Scenario: Three agents at work

- **GIVEN** Doing with a task of Claude Code that works, one of Antigravity that asks a question and one of Copilot CLI that finished its turn
- **WHEN** the owner opens the board
- **THEN** each card shows the mascot of its own agent, animated in the state of its window, beside that state in words

#### Scenario: The state changes

- **GIVEN** the board open, with a task whose agent works
- **WHEN** its agent asks for a permission
- **THEN** the card's mascot changes to the one that asks for attention, without reloading

#### Scenario: A task in Done

- **GIVEN** a task of Antigravity in Done
- **WHEN** the owner looks at the Done column
- **THEN** its card shows Antigravity's mascot still, in its finished pose

#### Scenario: Without mascots

- **GIVEN** a device with the mascots turned off
- **WHEN** the owner opens the board
- **THEN** the cards show the emoji of each state, and no mascot

### Requirement: The tasks that wait for the owner come first

A task SHALL wait for the owner when its agent asks a question or a permission or finished a turn the owner has not seen, when it could not launch, or when the hub cannot find its window. Each column SHALL show those first, marked in words and with a tint. The Inbox SHALL show the others in the order the queue launches them, Doing by the urgency of their state, and Done from the last one that got there.

#### Scenario: A question goes up

- **GIVEN** Doing with two tasks whose agents work and, below them, a third one
- **WHEN** the agent of the third one asks a question
- **THEN** its card goes to the top of the column

#### Scenario: A task that could not launch

- **GIVEN** an Inbox with three tasks, the last of which could not launch
- **WHEN** the owner looks at the Inbox
- **THEN** that task is the first one, with its reason and «Reintentar», and the other two keep the order and the place of the queue

#### Scenario: Done

- **GIVEN** a task that reached Done yesterday and another that reached it a minute ago
- **WHEN** the owner looks at Done
- **THEN** the second one is above the first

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

When the owner answers or attends to a task that waits, its detail SHALL stay open, the count SHALL go down at once, and the arrows SHALL go on from the place that task had, without stopping at it again. It SHALL wait again when its agent asks something else or finishes another turn, or when what it asked is still unanswered after a few seconds. Moving on without answering SHALL leave a task that asks waiting.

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
- **WHEN** the owner presses «Hecha», sends it a text or opens its window
- **THEN** the header no longer counts it

#### Scenario: The agent asks again

- **GIVEN** a task the owner answered a minute ago
- **WHEN** its agent asks another question
- **THEN** the header counts it again and the arrows stop at it

#### Scenario: A window that keeps its mark after its question is gone

- **GIVEN** a task whose agent was refused a permission a minute ago, with its window still marked as asking and nothing asked in it
- **WHEN** the owner looks at the board
- **THEN** the task says «Ya no pregunta nada» in place of «Pide permiso», the header and the arrows leave it out, and it goes in Doing before the tasks that work

#### Scenario: The last one

- **GIVEN** the detail of the only task that waits
- **WHEN** the owner answers it
- **THEN** its detail stays open without arrows, and «Te esperan» leaves the header

### Requirement: Looking at the detail of a finished turn counts as seeing it

When the detail of a task shows an agent that finished its turn, on a screen the owner has in view, for more than a moment, the turn SHALL count as seen on every device, as it does when its window is opened: the task SHALL stop waiting for the owner and leave «Pendientes». Only the turn of the agent the detail shows SHALL count as seen.

#### Scenario: Opening the detail

- **GIVEN** a task whose agent finished a turn the owner has not seen, which the header and «Pendientes» count
- **WHEN** the owner opens its detail and looks at it for a few seconds
- **THEN** the detail stays open with «Turno terminado», and neither the header nor «Pendientes» counts it any more, on any device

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

Tapping a card SHALL open the detail of its task, in any column: its agent's mascot, its state, its machine, folder and branch, its warnings, what was asked for, whole (folded in Doing, where a press opens it), the link to its card, issue or email when it has one, and the actions of its column. A card SHALL also offer on itself the action its state calls for: «Ejecutar ya» in the Inbox, «Reintentar» when it could not launch, «Hecha» when its turn finished.

#### Scenario: An Inbox task

- **GIVEN** a task in the Inbox on the issue 42 of «acme/shop»
- **WHEN** the owner taps its card
- **THEN** its detail shows its whole prompt, «Abrir en GitHub», and the actions «Ejecutar ya», «Editar» and «Quitar»

#### Scenario: A task in Done

- **GIVEN** a task in Done
- **WHEN** the owner taps its card
- **THEN** its detail shows what was asked for and lets the owner move it back to Doing

#### Scenario: Done from the card

- **GIVEN** a task in Doing whose agent finished its turn
- **WHEN** the owner presses «Hecha» on its card
- **THEN** the task moves to Done and no detail opens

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

The title of a task written by hand SHALL be the first line of its prompt that is not blank, cut to 90 characters with «…», and SHALL follow the prompt when the owner edits the task in the Inbox. At launch, its agent SHALL be asked to rename the window after that title and to mark the task done at the end, as for any other task, and the hub SHALL read and change nothing in Trello or GitHub.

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
- **WHEN** its agent runs the command that marks it done
- **THEN** the task moves to Done, and no card or issue is touched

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

Each column SHALL list its tasks with their title, their origin (with the board, repository or account of a card, an issue or an email; «Escrita por ti» for a task written by hand; «Sesión» and its space for a session), their machine and folder, and the branch or the worktree they work in when the hub knows it.

#### Scenario: A task written by hand

- **GIVEN** a task written by hand, «Quita los avisos del build», for the folder «shop» of «linux-box»
- **WHEN** the owner opens the board
- **THEN** the task shows «Quita los avisos del build», «Escrita por ti», «linux-box» and «shop», with no number and no link

#### Scenario: A task in a worktree

- **GIVEN** a task in Doing on the issue 42 of «acme/shop», in a worktree with the branch «bugfix/42-arreglar-el-login-en-movil»
- **WHEN** the owner looks at the board
- **THEN** its card shows the issue's title, «GitHub · acme/shop», «linux-box», «shop» and that branch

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
