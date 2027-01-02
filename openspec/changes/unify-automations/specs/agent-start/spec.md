## MODIFIED Requirements

### Requirement: The text of a launch reaches its agent whole

When the hub opens an agent with a text (a task of the board, an automation, a new worktree, a message that opens its window), the agent SHALL get that text whole, character for character, whatever its length within the hub's limits and however long the window's shell takes to start. The hub SHALL hand the whole command to the shell in a file, and SHALL type only a line under 1024 bytes that reads it.

#### Scenario: A long prompt in a shell slow to start

- **GIVEN** a machine whose shell takes 2 seconds to be ready
- **WHEN** a task with a prompt of 5600 bytes is launched there
- **THEN** the agent starts with that prompt, whole

#### Scenario: Characters the shell would read

- **GIVEN** a prompt with quotes, backslashes, `$HOME`, a command between backticks, accents and several lines
- **WHEN** it is launched
- **THEN** the agent gets it as it was written, with nothing expanded

#### Scenario: A long folder and a long hook

- **GIVEN** a launch of Antigravity whose worktree hook is a command of 3000 bytes
- **WHEN** the hub starts it
- **THEN** the line typed into the window is under 1024 bytes, and the hook and the agent run as given

#### Scenario: The agent exits

- **GIVEN** an agent the hub started with a text
- **WHEN** the owner exits it
- **THEN** its window stays, at the shell

### Requirement: An unattended launch leaves on record what became of it

The hub SHALL record the run of an automation as being launched before it opens its window. A run found so when the hub starts, because the hub stopped in the middle, SHALL become an error that says so, told as any other that could not launch, and SHALL NOT be launched again. The result of an automation SHALL keep the warning its launch came with.

#### Scenario: The hub stops while an automation starts

- **GIVEN** an automation whose command was typed, and the hub stops before its agent is seen
- **AND** nothing holds push notifications back
- **WHEN** the hub starts again
- **THEN** the run is in its history as an error that says the hub restarted while launching it, and a push says so

#### Scenario: An automation that starts a program twb does not recognise

- **GIVEN** an automation on a machine whose command starts a program twb does not recognise
- **WHEN** its launch counts as done
- **THEN** its history says it was launched, with the warning

#### Scenario: A scheduled message with a warning

- **GIVEN** an automation that runs once whose launch counted as done with a warning
- **WHEN** the owner looks at the tab «Automatizaciones»
- **THEN** its row says when it was launched, and the warning

### Requirement: Who asks for a launch is not left waiting

A task added or retried with «Ejecutar ya» SHALL get its answer within 25 seconds: when its agent has not started by then, the answer SHALL say that it is still being launched, and the board SHALL show how it ended. A new worktree opened from the panel whose hook runs in the window SHALL be answered once the hook runs, saying so, since the owner has the window in view. An automation whose agent is still starting SHALL NOT hold the others whose time has come.

#### Scenario: A slow machine

- **GIVEN** the extension's dialog and a machine whose shell takes 40 seconds to start
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** within 25 seconds the dialog says that the task is being launched and that the board will say whether it starts
- **AND** the card goes to «Trabajando» once the agent runs, or shows the error

#### Scenario: A worktree hook from «Nuevo worktree»

- **GIVEN** a repository with a worktree hook that takes 2 minutes
- **WHEN** the owner opens a new worktree there with Antigravity from the panel
- **THEN** the panel goes to the window while the hook runs, and says that the agent starts when it ends

#### Scenario: Two automations at the same time

- **GIVEN** two automations due at 09:00, and the first one's agent takes 3 minutes to start
- **WHEN** 09:00 comes
- **THEN** the second one opens its window once the first one's command is typed, without waiting for its agent

### Requirement: An automation does not run beside an agent of its own at work

A run of an automation that repeats SHALL be skipped while an agent works, or waits for the owner, in the window of its last launched run, or in that of a later run that ended in an error once its window was open. Only the windows of the machine the automation runs on now SHALL count, and only while the tmux server they were opened in is running. Those runs SHALL stay in its history.

#### Scenario: The run the hub was stopped in

- **GIVEN** a run that the hub was stopped in, whose agent works in its window
- **WHEN** the automation's next run comes
- **THEN** it is skipped

#### Scenario: A machine that stopped answering during the launch

- **GIVEN** a run that ended in an error because its machine stopped answering once the command was typed, and whose agent works in that window
- **WHEN** the machine answers again and the automation's next run comes
- **THEN** it is skipped, and no second agent starts in that folder

#### Scenario: An agent that works for many runs

- **GIVEN** a launched run whose agent waits for the owner, and 25 later runs skipped because of it
- **WHEN** the automation's next run comes
- **THEN** it is skipped

#### Scenario: A machine that was away for many runs

- **GIVEN** a launched run whose agent works, and 25 later runs that failed because the machine was not connected
- **WHEN** the machine is back and the automation's next run comes
- **THEN** it is skipped

#### Scenario: The automation moves to another machine

- **GIVEN** a run on one machine, and the automation moved to another where a pane with the same id has an agent at work
- **WHEN** the automation's next run comes
- **THEN** it is launched

#### Scenario: tmux restarted since the last run

- **GIVEN** a launched run, and its machine's tmux restarted, with an agent of something else at work in a pane with the same id
- **WHEN** the automation's next run comes
- **THEN** it is launched

#### Scenario: A run that failed before the last one finished

- **GIVEN** a launched run whose agent works, and a later run that failed with no agent in its window
- **WHEN** the automation's next run comes
- **THEN** it is skipped

#### Scenario: A one-off beside an earlier agent

- **GIVEN** a nightly automation changed to run once, whose last agent is still working
- **WHEN** its time comes
- **THEN** it is launched
