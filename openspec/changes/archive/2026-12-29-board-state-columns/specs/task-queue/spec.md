# task-queue Specification Delta

## ADDED Requirements

### Requirement: An older kit's notice of a task done changes nothing

A host kit of an earlier version still has the command with which an agent marked its own task done. The hub SHALL answer its notice without an error, saying that it marked no task, and SHALL leave every task as it is.

#### Scenario: A machine with the older kit

- **GIVEN** a task in Doing on «linux-box», whose kit still has the command
- **WHEN** its agent runs it
- **THEN** the hub answers that no task was marked, and the task stays in Doing

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: The agent marks its task done with a kit command

**Reason**: the owner closes the window when the work is over, which already ends the task. The instruction added a paragraph to every prompt, and an agent that ran it early hid a task still in use.

**Migration**: close the window, or use «Marcar como hecha» in the card's «⋯» menu. Machines need no update: an older kit keeps the command, which marks nothing.

### Requirement: The kit's notice moves only the task of its pane on the current tmux server

**Reason**: the notice no longer moves any task.

**Migration**: none. The hub still answers it (see «An older kit's notice of a task done changes nothing»).
