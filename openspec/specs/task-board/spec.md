# task-board Specification

## Purpose

The panel's «Tareas» mode: a kanban board of tasks that come from Trello cards and GitHub issues, with Inbox, Doing and Done columns. It defines what a task holds, how it is added and moved, the limits and the pause the owner sets on it, and what the board shows of a task in progress.

## Requirements

### Requirement: The «Tareas» mode is a board with Inbox, Doing and Done

The panel SHALL offer a «Tareas» mode, opened from the «Tareas» button of the list's top bar or with its shortcut, that takes the whole screen with a board of three columns: Inbox, Doing and Done. Each column SHALL list its tasks with the title of their card or issue, their origin (Trello or GitHub, with the board or the repository) and their machine. The board SHALL show every device the same tasks, updated as the hub changes them. The mode SHALL have a button that takes the panel back to the list.

#### Scenario: Opening the board

- **GIVEN** the panel shows the list on a computer
- **WHEN** the owner taps the «Tareas» button of the top bar
- **THEN** the board takes the whole screen with the columns Inbox, Doing and Done side by side

#### Scenario: Another device

- **GIVEN** the board open on a phone and on a computer
- **WHEN** a task moves from Inbox to Doing
- **THEN** both devices show it in Doing without reloading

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

A task SHALL hold its origin (a Trello card or a GitHub issue, with its title and address), its machine, its folder (one of the machine's folders of «Nuevo espacio», whose space is opened or reused at launch), its prompt, whether it runs in a new worktree with its name and base branch, and whether it skips permissions. The prompt, the worktree name and the base SHALL follow the rules of a launch on that card or issue. A task SHALL keep when it was added and, once launched, its window.

#### Scenario: A task from an issue

- **GIVEN** the issue 42 «Arreglar el login en móvil» of «acme/shop», with the label «bug»
- **WHEN** the owner adds it for «linux-box», folder «shop», in a new worktree with base «develop»
- **THEN** the task shows the issue's title, «GitHub · acme/shop», «linux-box», the prompt «Haz el issue https://github.com/acme/shop/issues/42» and the worktree «bugfix/42-arreglar-el-login-en-movil» from «develop»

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
