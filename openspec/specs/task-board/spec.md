# task-board Specification

## Purpose

The panel's «Tareas» mode: a kanban board of tasks that come from Trello cards, GitHub issues and emails or that the owner writes by hand, with Inbox, Doing and Done columns. It defines what a task holds, how it is added and moved, the limits and the pause the owner sets on it, and what the board shows of a task in progress.

## Requirements

### Requirement: The «Tareas» mode is a board with Inbox, Doing and Done

The panel SHALL offer a «Tareas» mode, opened from the «Tareas» button of the list's top bar or with its shortcut, that takes the whole screen with a board of three columns: Inbox, Doing and Done. Each column SHALL list its tasks with their title, their origin with its board, repository or email account, and their machine. The board SHALL show every device the same tasks, updated as the hub changes them. The mode SHALL have a button that takes the panel back to the list.

#### Scenario: Opening the board

- **GIVEN** the panel shows the list on a computer
- **WHEN** the owner taps the «Tareas» button of the top bar
- **THEN** the board takes the whole screen with the columns Inbox, Doing and Done side by side

#### Scenario: Another device

- **GIVEN** the board open on a phone and on a computer
- **WHEN** a task moves from Inbox to Doing
- **THEN** both devices show it in Doing without reloading

#### Scenario: A task on an email

- **GIVEN** a task on the email «Factura de diciembre» of `yo@example.com` for «linux-box»
- **WHEN** the owner opens the board
- **THEN** the task shows «Factura de diciembre» with no number, «Correo · yo@example.com» and «linux-box», and its «Correo» button opens the email's address in a new tab

### Requirement: On a phone the columns are tabs

On a phone the board SHALL show one column at a time, with a tab for each column that shows its number of tasks.

#### Scenario: On a phone

- **GIVEN** the board open on a phone, with two tasks in Inbox and one in Doing
- **WHEN** the owner looks at it
- **THEN** it shows one column at a time, with tabs «Inbox 2», «Doing 1» and «Done 0»

### Requirement: The phone's back button closes what is open over the board

On a phone, the back button SHALL close what is open over the board one step at a time before it leaves the board: the explorer's task form back to its list, a board's cards or a repository's issues back to the boards and repositories, the explorer, and the form of an Inbox task. What the owner typed in a form SHALL be lost only when that form is closed.

#### Scenario: Back from the explorer's form

- **GIVEN** the board on a phone, with the explorer open on the repository «acme/shop» and the form of its issue 42 shown
- **WHEN** the owner presses the phone's back button twice
- **THEN** the first press shows the issues of «acme/shop» again, the second the boards and repositories, and the board is still open under the explorer

#### Scenario: Back from an Inbox task's form

- **GIVEN** the board on a phone, with the form of an Inbox task open
- **WHEN** the owner presses the phone's back button
- **THEN** the form closes and the board shows the Inbox

### Requirement: A task holds its origin, target and launch options

A task SHALL hold its origin (a Trello card, a GitHub issue or an email), its machine, its target (a folder of «Nuevo espacio», whose space is opened or reused at launch, or a temporary folder), its prompt, whether it runs in a new worktree with its name and base branch, whether it skips permissions, and its agent. The prompt, the worktree name and the base SHALL follow the rules of a launch on that card, issue or email. A task SHALL keep when it was added and, once launched, its window.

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

Adding a task, from the board's explorer or from the extension, SHALL offer two actions: «A la cola», which puts it last in the Inbox, and «Ejecutar ya», which launches it at once, whatever the limits, and puts it in Doing. The hub SHALL refuse a task on a card or an issue that already has a task in Inbox or Doing, saying which column it is in.

#### Scenario: To the queue

- **GIVEN** an Inbox with two tasks
- **WHEN** the owner adds a task with «A la cola»
- **THEN** it is the third task of the Inbox

#### Scenario: Run now

- **GIVEN** the queue at its global limit
- **WHEN** the owner adds a task with «Ejecutar ya»
- **THEN** it launches at once and shows in Doing, which now holds one task more than the limit

#### Scenario: A card already queued

- **GIVEN** a task on the card «Arreglar el login» in the Inbox
- **WHEN** the owner adds another task on the same card
- **THEN** the hub refuses it and says the card already has a task in Inbox

### Requirement: The owner moves tasks between columns

The owner SHALL be able to launch an Inbox task at once («Ejecutar ya»), edit it or remove it while it is in the Inbox, move a Doing task to Done, and move a Done task back to Doing. The board SHALL NOT move a task from Doing or Done back to the Inbox. Removing a task SHALL change nothing in its card or issue.

#### Scenario: Back to Doing

- **GIVEN** a task in Done whose window is still open
- **WHEN** the owner moves it back to Doing
- **THEN** it shows in Doing with its window, and counts against the limits again

#### Scenario: Removing a queued task

- **GIVEN** a task in the Inbox on the issue 42
- **WHEN** the owner removes it
- **THEN** it leaves the board, and the issue 42 is neither assigned nor commented

### Requirement: The owner sets the limits and pauses the queue

The board SHALL show and let the owner change the global limit (3 by default) and the limit per machine (2 by default, the same for every machine), whole numbers from 1 to 20, and a switch that pauses the queue. The hub SHALL keep them for every device. While the queue is paused, the hub SHALL launch no Inbox task on its own; «Ejecutar ya» SHALL still launch.

#### Scenario: Pausing

- **GIVEN** three tasks in the Inbox and a free slot
- **WHEN** the owner pauses the queue
- **THEN** no task leaves the Inbox, and the board shows the queue as paused on every device

#### Scenario: A limit out of range

- **GIVEN** the board's limits
- **WHEN** the owner sets the global limit to 0
- **THEN** the hub refuses it and keeps the limit it had

### Requirement: A task in Doing shows its progress and opens its window

Every task in Doing SHALL show the state of its window: working, waiting for an answer, or turn finished, as the list shows it. Tapping the task SHALL open its window in the terminal mode. A task whose window the hub cannot find SHALL say so instead of a state.

#### Scenario: Waiting for an answer

- **GIVEN** a task in Doing whose Claude asks a question
- **WHEN** the owner looks at the board
- **THEN** the task shows that it is waiting for an answer

#### Scenario: Opening the window

- **GIVEN** a task in Doing on «linux-box»
- **WHEN** the owner taps it
- **THEN** the panel opens its window in the terminal mode

### Requirement: Done keeps its tasks for 7 days

The hub SHALL remove a task from Done 7 days after it got there, without changing its card or issue. A task moved back to Doing SHALL start its 7 days again when it returns to Done.

#### Scenario: An old task

- **GIVEN** a task that reached Done 7 days and 1 minute ago
- **WHEN** the hub checks the board
- **THEN** the task is no longer on the board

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

On a screen 900 px wide or more, every window that opens over the board (the explorer's grid, a board's or a repository's columns, a card or an issue whole, the task form, the form of an Inbox task) SHALL be a card centred on the screen. On a narrower screen each SHALL rise from the bottom and close when dragged down. A window of the explorer opened over another one SHALL dim the one below with its own shade.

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

A tap outside the window on top, Escape or dragging it down SHALL close only that window and show the one below as it was left, as the phone's back button does; over the explorer's bottom window (its grid or its columns) they SHALL close the explorer. Adding a task from the explorer's form SHALL close the whole explorer.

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

The panel's task form SHALL offer «Carpeta temporal» beside the folders of the chosen machine, on every connected machine. While it is chosen, the form SHALL hide the new worktree and its base branch. Editing an Inbox task SHALL move it from a folder to the temporary folder and back. The form SHALL remember the temporary folder per board, repository or email account as it remembers a folder.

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
- **THEN** the form proposes «linux-box» and «Carpeta temporal»
