# task-queue Specification

## Purpose

How the hub launches the tasks of the «Tareas» board's Inbox on its own: their order, the concurrency limits, what skips a task or gives it an error, what a hub restart or a failed launch leaves, and how a task in Doing reaches Done.

## Requirements

### Requirement: The hub launches Inbox tasks in arrival order within the limits

While the queue is not paused, the hub SHALL launch Inbox tasks on its own, in the order they arrived, one at a time, when a task, a limit, a machine or a window changes and at least every 20 seconds. It SHALL launch a task only when the tasks in Doing are fewer than the global limit and the tasks in Doing on its machine are fewer than the limit per machine. A launched task SHALL go to Doing, and SHALL count against both limits until it reaches Done, whatever its window is doing.

#### Scenario: A free slot

- **GIVEN** a global limit of 3, a limit per machine of 2, two tasks in Doing on «mac», and the Inbox with a task for «mac» then a task for «linux-box»
- **WHEN** the hub checks the queue
- **THEN** it launches the task for «linux-box» and leaves the task for «mac» first in the Inbox

#### Scenario: A task waiting for an answer keeps its slot

- **GIVEN** a global limit of 1 and a task in Doing whose Claude waits for an answer
- **WHEN** the hub checks the queue
- **THEN** it launches nothing

### Requirement: A passing block skips the task, keeping each machine's order

When the next Inbox task cannot launch for a reason of its machine that may pass (the machine is not connected, its Claude account has reached the 5-hour or the weekly threshold of «Cambio automático de cuenta», or the machine is at its limit), the hub SHALL leave it in the Inbox, show the reason on the task, and try the next task of another machine. It SHALL NOT launch a later task of the same machine before it.

#### Scenario: A machine offline

- **GIVEN** the Inbox with a task for «mac», which is not connected, then a task for «linux-box»
- **WHEN** the hub checks the queue
- **THEN** it launches the task for «linux-box», and the task for «mac» stays first in the Inbox saying the machine is not connected

#### Scenario: An account past its threshold

- **GIVEN** «Cambio automático de cuenta» with a 5-hour threshold of 90 %, and the Inbox with a task for «mac», whose account is at 95 % of its 5-hour limit, then another task for «mac»
- **WHEN** the hub checks the queue
- **THEN** it launches neither, and the first one says the account of «mac» is near its limit

### Requirement: A task that cannot launch gets an error and does not block the queue

When a task cannot launch for a reason of the task itself (its machine or its folder is no longer in the panel) or its launch fails, the hub SHALL leave it in the Inbox with the error, skip it from then on, and go on with the queue. It SHALL NOT retry it on its own. The owner SHALL be able to retry it, edit it or remove it.

#### Scenario: A folder removed

- **GIVEN** an Inbox task for the folder «shop» of «linux-box», removed from the panel's folders
- **WHEN** the hub checks the queue
- **THEN** the task stays in the Inbox with an error saying the folder is gone, and the next task launches

#### Scenario: A failed launch

- **GIVEN** an Inbox task whose launch fails on its machine
- **WHEN** the hub tries to launch it
- **THEN** it goes back to the Inbox with the machine's error, and the hub does not launch it again until the owner retries it

### Requirement: A task launching when the hub stops is never launched twice

The hub SHALL record a task as launching before it launches it. When the hub starts and finds a task recorded as launching, it SHALL leave that task in the Inbox with an error saying the hub restarted while launching it, and SHALL NOT launch it again on its own.

#### Scenario: A restart in the middle

- **GIVEN** a task recorded as launching when the hub stopped
- **WHEN** the hub starts again
- **THEN** the task is in the Inbox with the error that the hub restarted while launching it, and no window is opened for it

### Requirement: A task reaches Done when its window closes

When the window of a task in Doing is no longer on its machine, the hub SHALL move the task to Done, but only when the machine answers and its tmux server is the one the task was launched on. A machine that does not answer, or whose tmux server was restarted, SHALL leave the task in Doing, saying its window cannot be found.

#### Scenario: The owner closes the window

- **GIVEN** a task in Doing on «linux-box», which answers
- **WHEN** its window is closed
- **THEN** the task moves to Done

#### Scenario: The machine restarted tmux

- **GIVEN** a task in Doing on «linux-box» whose tmux server was restarted
- **WHEN** the hub sees that the window is gone
- **THEN** the task stays in Doing and says its window cannot be found

#### Scenario: The machine does not answer

- **GIVEN** a task in Doing on «mac», which stops answering
- **WHEN** the hub refreshes «mac»
- **THEN** the task stays in Doing

### Requirement: A task moved back to Doing waits to see its window again

A task the owner moves back from Done to Doing SHALL reach Done by its window only after the hub has seen that window open again. While its window is gone, it SHALL stay in Doing saying its window cannot be found, and its card or issue SHALL NOT change.

#### Scenario: Back to Doing with its window closed

- **GIVEN** a task in Done on the issue 42 whose window was closed
- **WHEN** the owner moves it back to Doing and the hub refreshes its machine
- **THEN** the task stays in Doing and says its window cannot be found, and the issue 42 is not closed again

### Requirement: The agent marks its task done with a kit command

The text the hub types into a task's window SHALL, after the instruction to rename the window and before the prompt, ask the agent in Spanish to run a given command of the host kit once the task is completely finished. The command SHALL tell the hub, with the machine's notice token, that the task of that pane is done, and the hub SHALL move it to Done. On a machine whose kit is older than the command, the instruction SHALL be left out.

#### Scenario: The agent finishes

- **GIVEN** a task in Doing whose agent has finished the work
- **WHEN** the agent runs the command the instruction gave it
- **THEN** the task moves to Done, and its window stays open

#### Scenario: An older kit

- **GIVEN** a machine whose kit has no such command
- **WHEN** a task launches on it
- **THEN** the typed text has no instruction to run it

### Requirement: The kit's notice moves only the task of its pane on the current tmux server

A notice for a pane that holds no task in Doing SHALL change nothing. A pane id names a pane only on the tmux server that gave it: the notice SHALL move only the task launched on the machine's current tmux server, never one whose window was lost to a restart of tmux.

#### Scenario: A pane without a task

- **GIVEN** a pane that holds no task in Doing
- **WHEN** the command runs in it
- **THEN** no task changes

#### Scenario: A pane id reused after a restart of tmux

- **GIVEN** a task whose window was lost when tmux restarted on «linux-box», and a new task whose window got the same pane id on the new server
- **WHEN** the new task's agent runs the command
- **THEN** the new task moves to Done, and the lost one stays in Doing
