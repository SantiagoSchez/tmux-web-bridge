## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: An agent slow to start does not hold the queue

Once the command of a task is typed into its window, the hub SHALL go on with the next task without waiting for that agent to start. The task SHALL count against its machine's limit meanwhile, and its window SHALL get no card of its own.

#### Scenario: An agent slow to start

- **GIVEN** a task for «mac», whose window is open and still runs its worktree hook, and then a task for «linux-box» in the Inbox
- **WHEN** the hub checks the queue
- **THEN** it launches the task for «linux-box» while the one for «mac» is still being launched, which counts against the limit of «mac»
