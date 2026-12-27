# Spec Delta

## MODIFIED Requirements

### Requirement: The hub launches Inbox tasks in arrival order within the limits

While the queue is not paused, the hub SHALL launch Inbox tasks on its own, in the order they arrived, one at a time, when a task, a limit, a machine or a window changes and at least every 20 seconds. It SHALL launch a task only when the tasks in Doing on its machine, the open sessions included, are fewer than that machine's limit. There SHALL be no limit for all the machines together. A launched task SHALL go to Doing and count until it reaches Done, whatever its window is doing.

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

### Requirement: A task reaches Done when its window closes

When the window of a launched task in Doing is no longer on its machine, the hub SHALL move the task to Done, but only when the machine answers and its tmux server is the one the task was launched on. A machine that does not answer, or whose tmux server was restarted, SHALL leave the task in Doing, saying its window cannot be found. The card of a session no task launched SHALL follow the rules of its own capability.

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

## ADDED Requirements

### Requirement: A queued task says its place in its machine's queue

A task added with «A la cola» SHALL say its place among the tasks of its own machine that the queue can launch, and so SHALL its card in the Inbox. The tasks of other machines SHALL NOT count.

#### Scenario: Two machines

- **GIVEN** an Inbox with three tasks for «mac» and one for «linux-box»
- **WHEN** the owner adds a task for «linux-box» with «A la cola»
- **THEN** the panel says that it is the second in the queue of «linux-box», and its card too

### Requirement: Choosing a machine shows its load

Every place of the panel where the owner chooses the machine of a launch SHALL show, for each one, its tasks in course against its limit («3/10 en curso»), counting the open sessions and what is being launched. When they reach the limit or pass it, the count of the chosen machine, and of every machine listed as a button, SHALL show in red and say so in words. The machine SHALL still be offered, and «Ejecutar ya» or opening a window there SHALL launch with no further question.

#### Scenario: In «Nueva tarea»

- **GIVEN** «linux-box» with 3 tasks in course and a limit of 10, and «mac» with 1 of 4
- **WHEN** the owner opens the machine field of «Nueva tarea»
- **THEN** it offers «linux-box · 3/10 en curso» and «mac · 1/4 en curso»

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
