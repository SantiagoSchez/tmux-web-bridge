# task-queue Specification

## Purpose

How the hub launches the tasks of the «Agentes» board's Inbox on its own: their order, the concurrency limits, what skips a task or gives it an error, what a hub restart or a failed launch leaves, and how a task in Doing reaches Done.

## Requirements

### Requirement: The hub launches Inbox tasks in arrival order within the limits

While the queue is not paused, the hub SHALL launch Inbox tasks on its own, in the order they arrived, opening one window at a time, when a task, a limit, a machine or a window changes and at least every 20 seconds. It SHALL launch a task only when the tasks in Doing on its machine, the open sessions included, are fewer than that machine's limit. There SHALL be no limit for all the machines together. A launched task SHALL go to Doing and count until it reaches Done, whatever its window is doing.

#### Scenario: A free slot

- **GIVEN** a limit of 2 for «mac» and of 10 for «linux-box», two tasks in Doing on «mac», and the Inbox with a task for «mac» then a task for «linux-box»
- **WHEN** the hub checks the queue
- **THEN** it launches the task for «linux-box» and leaves the task for «mac» first in the Inbox, saying that «mac» is at its limit

#### Scenario: A task waiting for an answer keeps its slot

- **GIVEN** a limit of 1 for «linux-box» and a task in Doing there whose Claude waits for an answer
- **WHEN** the hub checks the queue with another task for «linux-box» in the Inbox
- **THEN** it launches nothing

#### Scenario: The sessions count

- **GIVEN** a limit of 3 for «linux-box», where the owner opened three agents by hand, and a task for «linux-box» in the Inbox
- **WHEN** the hub checks the queue
- **THEN** the task waits, and it launches once one of the three sessions reaches Done

#### Scenario: Many tasks on several machines

- **GIVEN** 9 tasks in Doing on «linux-box» and 9 on «mac», both with a limit of 10, and a task for each one in the Inbox
- **WHEN** the hub checks the queue
- **THEN** it launches both, one after the other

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

When a task cannot launch for a reason of the task itself (its machine or its folder is no longer in the panel) or its launch fails, its agent not starting included, the hub SHALL leave it in the Inbox with the error, skip it from then on, and go on with the queue. It SHALL NOT retry it on its own. The owner SHALL be able to retry it, edit it or remove it.

#### Scenario: A folder removed

- **GIVEN** an Inbox task for the folder «shop» of «linux-box», removed from the panel's folders
- **WHEN** the hub checks the queue
- **THEN** the task stays in the Inbox with an error saying the folder is gone, and the next task launches

#### Scenario: A failed launch

- **GIVEN** an Inbox task whose launch fails on its machine
- **WHEN** the hub tries to launch it
- **THEN** it goes back to the Inbox with the machine's error, and the hub does not launch it again until the owner retries it

#### Scenario: An agent that does not start

- **GIVEN** an Inbox task whose window opened and whose agent did not start
- **WHEN** the hub gives the launch up
- **THEN** the task stays in the Inbox with an error that says why and that its window is open, and the next task launches

### Requirement: A task launching when the hub stops is never launched twice

The hub SHALL record a task as launching before it launches it. When the hub starts and finds a task recorded as launching, it SHALL leave that task in the Inbox with an error saying the hub restarted while launching it, and SHALL NOT launch it again on its own.

#### Scenario: A restart in the middle

- **GIVEN** a task recorded as launching when the hub stopped
- **WHEN** the hub starts again
- **THEN** the task is in the Inbox with the error that the hub restarted while launching it, and no window is opened for it

### Requirement: A task reaches Done when its window closes

When the window of a launched task in Doing is no longer on its machine, the hub SHALL move the task to Done, but only when the machine answers and its tmux server is the one the task was launched on. A machine that does not answer, or whose tmux server was restarted, SHALL leave the task in Doing, saying its window cannot be found. Its agent SHALL NOT be asked to end it. The card of a session no task launched SHALL follow the rules of its own capability.

#### Scenario: The owner closes the window

- **GIVEN** a task in Doing on «linux-box», which answers
- **WHEN** its window is closed
- **THEN** the task moves to Done

#### Scenario: The machine restarted tmux

- **GIVEN** a task launched from the board, in Doing on «linux-box», whose tmux server was restarted
- **WHEN** the hub sees that the window is gone
- **THEN** the task stays in Doing and says its window cannot be found

#### Scenario: The machine does not answer

- **GIVEN** a task in Doing on «mac», which stops answering
- **WHEN** the hub refreshes «mac»
- **THEN** the task stays in Doing

#### Scenario: The agent finishes with its window open

- **GIVEN** a task in Doing whose agent finished everything it was asked
- **WHEN** nobody closes its window nor marks it as done
- **THEN** the task stays in Doing

### Requirement: A task moved back to Doing waits to see its window again

A task the owner moves back from Done to Doing SHALL reach Done by its window only after the hub has seen that window open again. While its window is gone, it SHALL stay in Doing saying its window cannot be found, and its card or issue SHALL NOT change.

#### Scenario: Back to Doing with its window closed

- **GIVEN** a task in Done on the issue 42 whose window was closed
- **WHEN** the owner moves it back to Doing and the hub refreshes its machine
- **THEN** the task stays in Doing and says its window cannot be found, and the issue 42 is not closed again

### Requirement: A queued task says its place in its machine's queue

A task added with «A la cola» SHALL say its place among the tasks of its own machine that the queue can launch, and so SHALL its card in the Inbox. The tasks of other machines SHALL NOT count.

#### Scenario: Two machines

- **GIVEN** an Inbox with three tasks for «mac» and one for «linux-box»
- **WHEN** the owner adds a task for «linux-box» with «A la cola»
- **THEN** the panel says that it is the second in the queue of «linux-box», and its card too

### Requirement: Choosing a machine shows its load

Every place of the panel where the owner chooses the machine of a launch SHALL show, for each one, its tasks in course against its limit («3/10 en curso»), counting the open sessions and what is being launched. When they reach the limit or pass it, the count of the chosen machine, and of every machine listed as a button, SHALL show in red and say so in words. The machine SHALL still be offered, and «Ejecutar ya» or opening a window there SHALL launch with no further question.

#### Scenario: In «Nueva tarea»

- **GIVEN** the folder «shop» on «linux-box», with 3 tasks in course and a limit of 10, and on «mac», with 1 of 4
- **WHEN** the owner chooses «shop» in «Nueva tarea» and opens its machine field
- **THEN** it offers «linux-box», with «3/10 en curso» at its right, and «mac», with «1/4 en curso»

#### Scenario: A machine at its limit

- **GIVEN** «mac» with 4 tasks in course and a limit of 4
- **WHEN** the owner chooses «mac» in «Nueva tarea»
- **THEN** «4/4 en curso» shows in red with a text that says that «mac» is at its limit, and both «A la cola» and «Ejecutar ya» can be pressed

#### Scenario: Running over the limit

- **GIVEN** «mac» with 5 tasks in course and a limit of 4, chosen in «Nueva tarea»
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task launches on «mac» at once, which then has 6 of 4

#### Scenario: In «Nuevo espacio»

- **GIVEN** the folder «shop» on «linux-box» and on «mac»
- **WHEN** the owner picks «shop» in «Nuevo espacio»
- **THEN** the step «¿En qué máquina?» shows the path and the tasks in course of each one

### Requirement: An older kit's notice of a task done changes nothing

A host kit of an earlier version still has the command with which an agent marked its own task done. The hub SHALL answer its notice without an error, saying that it marked no task, and SHALL leave every task as it is.

#### Scenario: A machine with the older kit

- **GIVEN** a task in Doing on «linux-box», whose kit still has the command
- **WHEN** its agent runs it
- **THEN** the hub answers that no task was marked, and the task stays in Doing

### Requirement: An agent slow to start does not hold the queue

Once the command of a task is typed into its window, the hub SHALL go on with the next task without waiting for that agent to start. The task SHALL count against its machine's limit meanwhile, and its window SHALL get no card of its own.

#### Scenario: An agent slow to start

- **GIVEN** a task for «mac», whose window is open and still runs its worktree hook, and then a task for «linux-box» in the Inbox
- **WHEN** the hub checks the queue
- **THEN** it launches the task for «linux-box» while the one for «mac» is still being launched, which counts against the limit of «mac»
