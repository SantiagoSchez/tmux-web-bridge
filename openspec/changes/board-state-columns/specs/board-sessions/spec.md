# board-sessions Specification Delta

## MODIFIED Requirements

### Requirement: A session's card follows its window

The card of a session SHALL show the name of its window as its title, «Sesión» and its space as its origin, its agent, its machine, and the folder and branch where the agent works, each as it is now while its agent is in the window and as it was last after that. It SHALL offer what a launched task offers in Doing: its state, its question and its answers, its terminal, the box to write to its agent, and its «⋯» menu. It SHALL NOT offer to edit it or show anything asked for.

#### Scenario: The window is renamed

- **GIVEN** the card of a session whose window is called «claude»
- **WHEN** its agent renames the window to «Arreglar el login»
- **THEN** the card is called «Arreglar el login»

#### Scenario: Its agent asks

- **GIVEN** a session opened by hand whose agent asks a question with three options
- **WHEN** the owner presses the second one on its card
- **THEN** the agent gets it, as with a launched task, and the header no longer counts it among those that wait

### Requirement: A session reaches Done when it ends

The card of a session SHALL move to Done when the owner chooses «Marcar como hecha», when its machine answers and its window is closed or its tmux server is another one, when its agent has been gone from the window for 30 seconds, or when its machine leaves the panel. A machine that does not answer SHALL leave it in Doing. Its window SHALL never be closed by it. A closed session SHALL NOT be offered back to Doing.

#### Scenario: Closing the window

- **GIVEN** the card of a session on «linux-box»
- **WHEN** the owner closes its window
- **THEN** the card moves to Done with the name the window had

#### Scenario: The agent leaves

- **GIVEN** the card of a session whose window keeps a shell under the agent
- **WHEN** the owner quits the agent and 30 seconds pass
- **THEN** the card moves to Done with the name the window had while the agent was there, and the window stays open

#### Scenario: The agent restarts

- **GIVEN** the card of a session whose agent is closed and opened again within 30 seconds, to change its account
- **WHEN** the hub sees the window without an agent and then with it
- **THEN** the card never leaves Doing

#### Scenario: The machine restarted

- **GIVEN** the cards of two sessions on «linux-box»
- **WHEN** «linux-box» restarts and answers with a new tmux server
- **THEN** both cards move to Done, and the windows restored with an agent get new ones

### Requirement: A task at work again goes back to Doing

A task in Done whose window is still open SHALL go back to Doing on its own when its agent, after having stopped working since the task got to Done, works or asks again, and when an agent starts in the window after having none. In a window with several agents each one SHALL count on its own: any of them for a session, and for a launched task only its own while its pane has one. The work under way when it got to Done SHALL NOT bring it back.

#### Scenario: One more request in the terminal

- **GIVEN** a session in Done by «Marcar como hecha», whose agent waits with its window open
- **WHEN** the owner writes to that agent in the terminal
- **THEN** its card goes back to Doing

#### Scenario: The agent marks its own task

- **GIVEN** a task on the issue 42 the owner marked as done while its agent, on a machine with an older kit, runs the command that marked it done and then writes its last summary
- **WHEN** its turn ends
- **THEN** the task has stayed in Done all the time

#### Scenario: Another agent never stops

- **GIVEN** a session in Done by «Marcar como hecha», with one agent of its window that has worked all the time since and another one that waits
- **WHEN** the one that waits asks a question
- **THEN** the card goes back to Doing with that question

#### Scenario: Another agent works beside a finished task

- **GIVEN** a launched task in Done whose agent waits, and another agent the owner opened beside it in the same window
- **WHEN** the other agent starts to work
- **THEN** the task stays in Done

### Requirement: Only the hub makes the cards of sessions

No route SHALL take a session as a task to add, from the panel's session or from an access token, and none SHALL be launched by the queue. A new card SHALL make no notice and leave nothing in «Actividad».

#### Scenario: From an access token

- **GIVEN** a read and write access token
- **WHEN** a client sends with it a task whose origin is a session
- **THEN** the hub answers 400 and the board is unchanged

#### Scenario: Ten windows at once

- **GIVEN** a machine that connects with ten agents open
- **WHEN** their cards appear in Doing
- **THEN** no device gets a notification for it
