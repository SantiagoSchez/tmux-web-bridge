# Spec Delta

## ADDED Requirements

### Requirement: Only a window opened later takes the place of a closed one

The hub SHALL give a message whose receiver closed to another window of its name only when that window was opened after the receiver closed. A window that was open beside the receiver is another agent: the message SHALL never go to it, whatever its name is or becomes. The same SHALL hold for a reply, for the card of a message that waits and for the notices of twb.

#### Scenario: Another agent of the same name was open beside the receiver

- **GIVEN** two windows `tests` of `api` run an agent each, a message to the first was accepted, and the first closed before the delivery
- **WHEN** the hub checks the receiver
- **THEN** it opens a window `tests` in `api` for the message, and types nothing into the second one

#### Scenario: A window opened after the receiver closed

- **GIVEN** a message to window `tests` of `api` waits, and that window closed
- **WHEN** a window `tests` with an agent opens in `api` later, by the owner or by twb for another message
- **THEN** the message goes to that agent once accepted, and the hub opens no other window for it

#### Scenario: A window that takes the name later

- **GIVEN** windows `tests` and `docs` of `api` run an agent each, a message to `tests` was accepted, and `tests` closed before the delivery
- **WHEN** `docs` is renamed to `tests`
- **THEN** the message does not go to it, and the hub opens a window `tests` for it

#### Scenario: The hub was stopped when the receiver closed

- **GIVEN** two windows `tests` of `api` run an agent each and a message to the first waits, and the first closes while the hub is stopped
- **WHEN** the hub starts and the owner accepts the message
- **THEN** it opens a window `tests` for it, and types nothing into the second one

#### Scenario: A notice to a sender that closed beside another of its name

- **GIVEN** the owner rejected a message whose sender's window closed, and another agent of its name is open
- **WHEN** the hub checks the sender
- **THEN** it drops the notice and types nothing into the other one

### Requirement: A shared name decides nothing after tmux restarts

When the machine's tmux server restarted and another agent of the receiver's name was open beside it, the hub SHALL NOT choose between the windows of that name, even when only one is left. It SHALL answer a reply with 409 and the addresses of their agents, and SHALL end an accepted message as undeliverable, with a notice to its sender that says why. With no window of that name back, it SHALL open the closed one again.

#### Scenario: tmux restarts with two agents of the same name

- **GIVEN** two windows `tests` of `api` run an agent each, a message to the first was accepted, and tmux restarted on `mac` before the delivery
- **WHEN** the 30 seconds have passed and one of the two windows is back, or both are
- **THEN** the message ends as undeliverable, nothing is typed into any `tests`, and the notice to its sender says why

#### Scenario: A reply after tmux restarted with two agents of the same name

- **GIVEN** two windows `checkout` of `shop` ran an agent each, message 42 from the first was delivered to `mac:%2`, and tmux restarted on `dev-box` and brought back one `checkout`
- **WHEN** the agent in `mac:%2` runs `twb-agent.sh reply 42` with a text
- **THEN** the hub answers 409 with the address of that `checkout`, and keeps no message

#### Scenario: One of the two windows comes back late

- **GIVEN** two windows `tests` of `api` run an agent each, a message to the first waits, or a reply to it does, and tmux restarted on `mac` and brought back neither in 30 seconds
- **WHEN** one `tests` comes back later and the owner accepts the message
- **THEN** the message ends as undeliverable, and nothing is typed into that `tests`

#### Scenario: tmux restarts and the receiver had no other of its name

- **GIVEN** a message to window `tests` of `api`, the only one of that name, was accepted, and tmux restarted on `mac` before the delivery
- **WHEN** one window `tests` is back with its agent
- **THEN** the hub delivers the message there

## MODIFIED Requirements

### Requirement: The receiver replies to a message

`twb-agent.sh reply <id>`, run in the pane a message was delivered to or a launch opened, SHALL send its text to the pane that sent the message or asked for the launch, as a message that waits for the owner's decision or passes by a rule or a team permission like any other. A reply from any other pane, or to what was not delivered, SHALL be refused with 409. A reply to a window that closed SHALL be taken, to open it again; one to an open window that runs no agent SHALL be refused with 409.

#### Scenario: Replying

- **GIVEN** message 42 from `dev-box:%3` was delivered to `mac:%2`
- **WHEN** the agent in `mac:%2` runs `twb-agent.sh reply 42` with a text
- **THEN** a new message from `mac:%2` to `dev-box:%3` waits for the owner's decision, marked as a reply to message 42

#### Scenario: Replying from another pane

- **GIVEN** message 42 was delivered to `mac:%2`
- **WHEN** the agent in `mac:%6` runs `twb-agent.sh reply 42`
- **THEN** the hub answers 409 and keeps no message

#### Scenario: The sender's window closed

- **GIVEN** message 42 from window `checkout` of `shop` on `dev-box` was delivered to `mac:%2`, and that window closed
- **WHEN** the agent in `mac:%2` runs `twb-agent.sh reply 42` with a text
- **THEN** a new message to that window waits for the owner's decision, and the command says that twb opens the window again, with an agent that does not know the earlier conversation

#### Scenario: The sender closed and another agent of its name was open beside it

- **GIVEN** two windows `checkout` of `shop` on `dev-box` run an agent each, message 42 from the first was delivered to `mac:%2`, and the first closed
- **WHEN** the agent in `mac:%2` runs `twb-agent.sh reply 42` with a text
- **THEN** the message waits for the owner's decision saying that twb opens `checkout` again, and the second `checkout` gets nothing

#### Scenario: The sender's agent exited

- **GIVEN** message 42 from `dev-box:%3` was delivered to `mac:%2`, and `%3` now runs a shell
- **WHEN** the agent in `mac:%2` runs `twb-agent.sh reply 42`
- **THEN** the hub answers 409 and keeps no message

#### Scenario: The sender's pane closed and only the receiver is left in its window

- **GIVEN** panes `%2` and `%6` of one window run an agent each, message 42 from `%2` was delivered to `%6`, and `%2` closed
- **WHEN** the agent in `%6` runs `twb-agent.sh reply 42`
- **THEN** the hub answers 409 and keeps no message, and never sends `%6` its own reply

#### Scenario: A report to the agent that launched it

- **GIVEN** the agent of «plan» launched «tests», which runs in its pane
- **WHEN** the agent of «tests» runs `twb-agent.sh reply` with the id of that launch
- **THEN** the hub takes a message from «tests» to the pane of «plan»

### Requirement: A message can name its receiver by space and agent

`twb-agent.sh send <machine> '<space>' '<agent>'` SHALL send its text to the agent whose window has that name in that space (a tmux session) of the machine. When that window is open and runs no agent, or more than one agent runs in windows of that name, the hub SHALL answer 409, saying in the first case that it is a terminal and with the addresses in the second, and keep no message.

#### Scenario: An open window

- **GIVEN** window `tests` of space `api` on `mac` runs one agent, in pane `%2`
- **WHEN** an agent runs `twb-agent.sh send mac 'api' 'tests'` with a text
- **THEN** the message goes to `mac:%2`, as if sent to that address

#### Scenario: Two agents with that window name

- **GIVEN** window `tests` of space `api` on `mac` runs an agent in `%2` and another in `%6`
- **WHEN** an agent sends a message to space `api`, agent `tests`, of `mac`
- **THEN** the hub answers 409 with `mac:%2` and `mac:%6`, and keeps no message

#### Scenario: An open window without an agent

- **GIVEN** window `logs` of space `api` on `mac` runs a shell
- **WHEN** an agent sends a message to space `api`, agent `logs`, of `mac`
- **THEN** the hub answers 409 with an error that calls `logs` a terminal, keeps no message and types nothing into that window

#### Scenario: One agent left of the two of that name

- **GIVEN** two windows `tests` of space `api` on `mac` ran an agent each, and one of them closed
- **WHEN** an agent sends a message to space `api`, agent `tests`, of `mac`
- **THEN** the message goes to the one that is open

### Requirement: The owner sees the machine, space and window of both ends

Wherever the panel or a push notification shows a message, but for the «Agentes» board, it SHALL name the machine, the space and the window of its sender and of its receiver, also when the hub has a single machine, and SHALL say when accepting it opens a window, and whether that window is new or closed. The board, where each message is at its agent, SHALL name the other end by its window, and SHALL say the same of what accepting it opens.

#### Scenario: A hub with one machine

- **GIVEN** the hub has only `dev-box`, and a message from window `checkout` of `shop` to window `tests` of `api` waits
- **WHEN** the owner reads its card
- **THEN** it shows, for each end, the machine `dev-box`, the space and the window, labelled as sender and receiver

#### Scenario: The receiver closes while the message waits

- **GIVEN** a message to the open window `tests` of `api` waits for the owner
- **WHEN** that window closes, before the owner decides
- **THEN** its card says that the window closed and that accepting the message opens it again

#### Scenario: The receiver closes beside another agent of its name

- **GIVEN** two windows `tests` of `api` run an agent each, and a message to the first waits for the owner
- **WHEN** the first closes, before the owner decides
- **THEN** its card says that accepting the message opens the window again, and does not name the second as its receiver

#### Scenario: The missing window appears while the message waits

- **GIVEN** the card of a waiting message says that accepting it opens the window `tests` of `api`
- **WHEN** the owner opens a window of that name with an agent
- **THEN** the card no longer says that a window will open

#### Scenario: Windows in doubt appear while the message waits

- **GIVEN** two windows `tests` of `api` ran an agent each, a message to the first waits, tmux restarted on `mac`, and the card says that accepting it opens the window again
- **WHEN** one `tests` comes back later with its agent, or both do
- **THEN** the card no longer says that a window will open, and the owner is not offered the team permission for it
- **AND** the card says again that accepting opens the window once no `tests` is left

#### Scenario: A push for a new window

- **GIVEN** no rule allows a message from `shop` on `dev-box` to the new window `tests` of `api` on `mac`
- **WHEN** the hub sends its push notification
- **THEN** the notification names the machine, space and window of both ends and says that the window is new

#### Scenario: On the board

- **GIVEN** a message from window `checkout` of `shop` to the new window `tests` of `api` waits
- **WHEN** the owner looks at the card of `checkout` on the «Agentes» board
- **THEN** it says that it wants to write to `tests`, and that accepting it opens a new agent

### Requirement: A closed window is opened again for its message

When the window of an accepted message's receiver, or of the sender a reply goes to, closed, the hub SHALL treat it as a window that is not open, by its session and the name it had when the message was sent; a window that may be another agent's takes nothing. The header SHALL tell the agent of a window opened again that it starts without the earlier conversation. Each time the machine's tmux server stops or restarts, the hub SHALL give its windows 30 seconds to come back before it opens any.

#### Scenario: A receiver that closed

- **GIVEN** a message to `mac:%2`, in window `tests` of `api`, was accepted, and that window closed before the delivery
- **WHEN** the hub checks the receiver
- **THEN** it opens window `tests` in `api` and delivers the message there, with a header that says its agent starts without the earlier conversation

#### Scenario: The receiver's pane closed and its window has another agent

- **GIVEN** a message to `mac:%2`, in window `tests` of `api`, was accepted, and that pane closed while another pane of the window runs an agent
- **WHEN** the hub checks the receiver
- **THEN** it delivers the message to that agent and opens no window

#### Scenario: The receiver's pane closed and only the sender is left in its window

- **GIVEN** panes `%2` and `%6` of one window run an agent each, a message from `%2` to `%6` was accepted, and `%6` closed before the delivery
- **WHEN** the hub checks the receiver
- **THEN** the message ends as undeliverable because no agent is left to receive it, and nothing is typed into `%2` but its notice

#### Scenario: tmux stops a second time

- **GIVEN** a message to window `tests` of `api` on `mac` was accepted, and tmux had already stopped and come back on `mac` an hour before
- **WHEN** tmux stops again on `mac` and comes back with its windows within 30 seconds
- **THEN** the hub opens no window, and delivers the message to the restored `tests`

#### Scenario: A message by name while tmux restores its windows

- **GIVEN** tmux restarted on `mac` 5 seconds ago, session `api` is back without its window `tests`, and a rule allows the message
- **WHEN** an agent sends a message to session `api`, window `tests`, of `mac`
- **THEN** the hub opens no window until the 30 seconds have passed, and delivers it to `tests` if that window comes back with its agent

#### Scenario: A tmux server that restarts and restores its windows

- **GIVEN** a message to window `tests` of `api` on `mac` was accepted, and tmux restarted on `mac`
- **WHEN** within 30 seconds the restored window `tests` runs its agent again
- **THEN** the hub delivers the message there and opens no window

#### Scenario: A notice to a sender that closed

- **GIVEN** the owner rejected a message whose sender's window closed
- **WHEN** the hub checks the sender
- **THEN** it drops the notice and opens no window
