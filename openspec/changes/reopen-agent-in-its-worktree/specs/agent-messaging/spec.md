# agent-messaging

## ADDED Requirements

### Requirement: The hub keeps the worktree of each end of a message

The hub SHALL keep, with each end of a message or a launch, the linked git worktree its agent was last seen working in, also once its window closed. An agent seen in a repository outside a linked worktree SHALL count as working in none; a folder in no repository, or one not read, SHALL change nothing.

#### Scenario: It did not work in a worktree

- **GIVEN** the agent that closed worked in the main checkout, or had left its worktree for it
- **WHEN** a message for it is accepted
- **THEN** its window opens in the folder of its space

#### Scenario: It closed in a folder of no repository

- **GIVEN** the agent worked in a worktree, moved to `/tmp`, which is in no repository, and its window closed there
- **WHEN** a message for it is accepted
- **THEN** its window opens in that worktree

#### Scenario: tmux or the hub restarted after it closed

- **GIVEN** the window of an agent closed in its worktree, and tmux, the hub or both restarted since
- **WHEN** a reply to that agent is accepted and its window is not back
- **THEN** its window opens in that worktree

#### Scenario: Two agents of the same name

- **GIVEN** two agents named `pagos` of `shop` worked in two worktrees, each sent a message, and both windows closed
- **WHEN** a reply to one of them is accepted
- **THEN** the window opens in the worktree of the agent that sent the message replied to

#### Scenario: A message stored before the hub kept the worktree

- **GIVEN** a message stored by an earlier hub, whose sender closed
- **WHEN** a reply to it is accepted
- **THEN** the window opens in the folder of its space

### Requirement: An agent of another worktree does not take the place of a closed one

The hub SHALL NOT give a message whose receiver closed in a worktree to a window of its name whose agent works in another worktree. When another agent of its name was open beside the receiver, the same SHALL hold between a worktree and the repository's own checkout. A window twb opened again for an agent SHALL count as of the worktree that agent closed in, wherever it started.

#### Scenario: Both agents of one name get a reply

- **GIVEN** two agents named `pagos` of `shop` worked in two worktrees, each sent a message, and both windows closed
- **WHEN** a reply to each of them is accepted
- **THEN** two windows open, each in the worktree of its agent and with its own reply, whose header names that worktree

#### Scenario: One of the two worktrees was deleted

- **GIVEN** both agents closed, the worktree of the first was deleted, and a reply to the first opened its window in the folder of the space
- **WHEN** a reply to the second and another message for the first are accepted
- **THEN** the second opens in its own worktree, and the first takes its message in the window it already has

#### Scenario: One of the two worked in the main checkout

- **GIVEN** two agents named `pagos` of `shop` were open at once, one in the main checkout and one in a worktree, and both closed
- **WHEN** a reply to each of them is accepted, in either order
- **THEN** each opens in its own folder, and neither takes the reply of the other

#### Scenario: The owner opened an agent of that name in another worktree

- **GIVEN** the agent `pagos` closed in its worktree, and the owner opened another `pagos` in a different worktree later
- **WHEN** a message for the one that closed is accepted
- **THEN** its window opens in its own worktree, and nothing is typed into the other

#### Scenario: The owner opened it again in the main checkout

- **GIVEN** the only agent `pagos` closed in its worktree, and the owner opened `pagos` again in the main checkout
- **WHEN** a message for the one that closed is accepted
- **THEN** the message goes to that agent, and no window opens

### Requirement: An agent opened again starts in its worktree

The window of a receiver that closed SHALL start at the top folder of the worktree the hub keeps for it, when that is still a linked worktree of the same repository, and otherwise where any window twb opens does. When the machine does not answer, or its git cannot say, whether it is, the hub SHALL open no window and the message SHALL end as undeliverable.

#### Scenario: The worktree is still there

- **GIVEN** the agent of window `pagos` of `shop` worked in a worktree of `shop`, sent message 42, and its window closed
- **WHEN** a reply to message 42 is accepted
- **THEN** window `pagos` opens again in that worktree, and its agent starts there with the reply

#### Scenario: It worked in a subfolder of the worktree

- **GIVEN** the agent worked in the folder `server` of its worktree when its window closed
- **WHEN** a message for it is accepted
- **THEN** its window opens at the top folder of that worktree

#### Scenario: The worktree was deleted

- **GIVEN** the worktree of the agent that closed was deleted
- **WHEN** a message for it is accepted
- **THEN** its window opens in the folder of its space

#### Scenario: The folder is there and is no longer that worktree

- **GIVEN** the folder of the worktree exists, and it is a plain folder inside the main checkout, or a worktree of another repository
- **WHEN** a message for the agent that closed is accepted
- **THEN** its window opens in the folder of its space

#### Scenario: The machine does not answer the check

- **GIVEN** a message for an agent that closed in a worktree was accepted, and its machine does not answer whether the worktree is there
- **WHEN** the time of that check ends
- **THEN** no window opens, the message ends as undeliverable and its sender is told that the window could not be opened

#### Scenario: git fails on the machine

- **GIVEN** the worktree of the agent that closed is there, and git fails on its machine, as with a broken configuration or the repository's own folder out of reach
- **WHEN** a message for that agent is accepted
- **THEN** no window opens, and the message ends as undeliverable

#### Scenario: Another agent works in the worktree

- **GIVEN** an open agent works in the worktree of the agent that closed
- **WHEN** a message for the one that closed is accepted
- **THEN** its window opens in that worktree

#### Scenario: Its space is not open

- **GIVEN** the space `shop` of the agent that closed is not open, and `shop` is an added folder
- **WHEN** a message for that agent is accepted
- **THEN** the space opens with the agent's window in its worktree

#### Scenario: The agent asks whether it trusts the worktree

- **GIVEN** the window opened in the worktree, and its agent asks whether it trusts that folder
- **WHEN** the owner has not answered
- **THEN** the message waits, and nothing is typed into that agent

### Requirement: A team permission opens an agent again only in a worktree of an added folder

For a message accepted by the team permission, the hub SHALL open a receiver that closed in its worktree only when that is a worktree of the repository of the one added folder with the space's name, wherever the worktree lies. Otherwise its window SHALL open in that added folder.

#### Scenario: A worktree of the added folder's repository

- **GIVEN** `shop` is an added folder, and an agent of it closed in a worktree of its repository outside that folder
- **WHEN** a reply to it is accepted by the team permission
- **THEN** its window opens in that worktree

#### Scenario: A worktree of another repository

- **GIVEN** `shop` is an added folder, and an agent of that space closed in a worktree of a repository that is not the one of `shop`
- **WHEN** a reply to it is accepted by the team permission
- **THEN** its window opens in the folder `shop`

#### Scenario: The space has no added folder

- **GIVEN** space `shop` has no added folder of its name, and an agent of it closed in a worktree
- **WHEN** a message for it reaches its opening with the team permission
- **THEN** no window opens, and the message ends as undeliverable

### Requirement: An agent opened again is told where it starts

The header given to an agent opened again SHALL name the folder it starts in. It SHALL say whether that is the worktree of the agent that closed, or that this worktree is gone or is of no added folder, and SHALL name the other agents open in the worktree it starts in.

#### Scenario: In its worktree

- **GIVEN** the window of an agent that closed opened again in its worktree
- **WHEN** its agent starts
- **THEN** the header names that folder as the worktree where the agent that closed worked

#### Scenario: Its worktree is gone

- **GIVEN** the worktree of an agent that closed was deleted, and its window opened again in the folder of its space
- **WHEN** its agent starts
- **THEN** the header says that the worktree is gone and names the folder it starts in

#### Scenario: With another agent in the worktree

- **GIVEN** the agent `tests`, at `mac:%5`, is open in the worktree where the window opened again
- **WHEN** the agent opened again starts
- **THEN** the header names `tests` and `mac:%5`, and asks it to agree with that agent before it changes files

#### Scenario: Two agents opened again at once in one worktree

- **GIVEN** the agents `pagos` and `tests` closed in the same worktree, and a reply to each is accepted at once
- **WHEN** twb opens the window of `pagos` and then the one of `tests`
- **THEN** the header of `tests` names `pagos`, and asks it to agree with that agent before it changes files

#### Scenario: A second message for the window just opened

- **GIVEN** two messages for an agent that closed in a worktree were accepted
- **WHEN** its window opens for the first one and the second is pasted after it
- **THEN** the header of the second names the same folder

## MODIFIED Requirements

### Requirement: twb opens the window of an accepted message

Once a message to a window that is not open is accepted, and with a team permission once its machine has room, the hub SHALL open one window of that name, without changing the window the owner has in view, and start in it the agent the machine starts by default, without skipping permissions. It SHALL open it in the open session or, with none, in a new one in the folder of that name; an agent opened again starts in its worktree while that is there. The window SHALL keep that name.

#### Scenario: In an open session

- **GIVEN** a message to session `api`, window `tests`, of `mac` waits, `api` is open and the machine's agent is Claude Code
- **WHEN** the owner accepts it
- **THEN** `api` gets a window `tests` with Claude Code, asking for permissions as usual, and the message is its first prompt
- **AND** the window is still named `tests` after that prompt, and whoever is attached to `api` still sees their window

#### Scenario: In a session opened from its folder

- **GIVEN** a message to session `blog`, window `posts`, of `mac` waits, `blog` is not open and is an added folder
- **WHEN** the owner accepts it
- **THEN** a session `blog` opens in that folder with one window, `posts`, whose agent gets the message

#### Scenario: Rejected

- **GIVEN** a message to a window that is not open waits for the owner
- **WHEN** the owner rejects it, or it expires
- **THEN** no window is opened

#### Scenario: Two messages to the same missing window

- **GIVEN** two messages to session `api`, window `tests`, of `mac` were accepted and that window is not open
- **WHEN** the hub delivers them
- **THEN** one window opens with the older message as its first prompt, and its agent gets the other one in its input box after it

#### Scenario: The window appeared meanwhile

- **GIVEN** a message to a window that was not open waits, and the owner opens a window of that name with an agent
- **WHEN** the owner accepts the message
- **THEN** the hub delivers it to that agent and opens no window

#### Scenario: The agent does not start

- **GIVEN** the hub opened the window of a message and its agent does not start (see `agent-start`)
- **WHEN** the start fails
- **THEN** it ends as undeliverable, and its sender's notice says that the window opened and that twb did not see its agent start with the message

#### Scenario: The window cannot be opened

- **GIVEN** a message to a window of folder `blog` was accepted and that folder is no longer on the machine
- **WHEN** the hub tries to open the window
- **THEN** the message ends as undeliverable, and its sender's notice says that the window could not be opened

#### Scenario: The window opens and starting its agent fails

- **GIVEN** the hub opened the window of a message and the machine then refuses the command that starts its agent
- **WHEN** the hub ends the message as undeliverable
- **THEN** it closes that window, so that a later message to the same name opens it again

#### Scenario: The folders cannot be read with the session open

- **GIVEN** the owner accepted a message to the new window `tests` of the open session `api`, and an added folder of `mac` is on a disk that does not answer
- **WHEN** the hub opens the window
- **THEN** `tests` opens in the folder `api` is in, and its agent gets the message

#### Scenario: A name with a backslash

- **GIVEN** a message to window `fix a\b` of `api` opened that window
- **WHEN** another message to that name is accepted
- **THEN** it goes to the same window, and no other opens

#### Scenario: A name with a dollar sign on an older tmux

- **GIVEN** `mac` runs tmux 3.4, which stores the name `price $x` with a backslash before the `$`, and a message to that window of `api` opened it
- **WHEN** another message to `price $x` is accepted
- **THEN** it goes to the same window, and no other opens

#### Scenario: A hub that stops while it opens the window

- **GIVEN** the hub stopped right after starting the agent of a message's window
- **WHEN** it starts again and that agent works on the message
- **THEN** the message counts as delivered, nothing is pasted into that agent and no other window opens

#### Scenario: Accepted by the team permission on a full machine

- **GIVEN** a message to a window of `mac` that is not open, accepted by the team permission, and `mac` at its limit of tasks
- **WHEN** a task of `mac` ends
- **THEN** the window opens then, and not before

#### Scenario: Accepted by the team permission and its folder is gone

- **GIVEN** a message to the new window `tests` of session `api`, accepted by the team permission, and `api` is no longer an added folder
- **WHEN** the hub tries to open the window
- **THEN** it opens none, and the message ends as undeliverable

### Requirement: The command says where a message comes from and goes

`twb-agent.sh send`, `reply` and `status` SHALL print, besides the message's id and state, the machine, space and agent of its sender and of its receiver, and whether twb opens or opened the receiver for it. For a receiver that closed in a worktree it SHALL print that worktree while its window is still to open, and for a window twb opened, the folder it started in.

#### Scenario: A send to a new window

- **WHEN** an agent of window `checkout` of `shop` on `dev-box` sends a message to the new window `tests` of `api` on `mac`
- **THEN** the command prints both ends' machine, space and agent, and that twb opens the agent when the message is accepted

#### Scenario: A send by number

- **WHEN** an agent sends a message to the number `4.3`, the window `tests` of `api` on `mac`
- **THEN** the command prints `mac`, `api` and `tests` as the receiver's

#### Scenario: A hub that answers without the ends

- **GIVEN** a machine whose kit is newer than the hub
- **WHEN** an agent sends a message to an address
- **THEN** the command prints the id and the state, with no error

#### Scenario: A reply to an agent that closed in a worktree

- **GIVEN** the sender of message 42 worked in the worktree `/home/u/worktrees/pagos`, and its window closed
- **WHEN** the receiver replies to it, and the reply waits for the owner's decision
- **THEN** the command prints that the agent opens again in `/home/u/worktrees/pagos` if that worktree is still there

#### Scenario: The status of a message whose window twb opened

- **GIVEN** twb opened the window of message 43 in `/home/u/worktrees/pagos`
- **WHEN** its sender runs `twb-agent.sh status 43`
- **THEN** the command prints that folder

#### Scenario: A hub that answers without the folder

- **GIVEN** a machine whose kit is newer than the hub
- **WHEN** an agent replies to one that closed
- **THEN** the command prints that twb opens it again and names no folder, with no error

### Requirement: Only a window opened later takes the place of a closed one

The hub SHALL give a message whose receiver closed to another window of its name only when that window was opened after the receiver closed, and is of no other worktree (see «An agent of another worktree does not take the place of a closed one»). A window that was open beside the receiver is another agent: the message SHALL never go to it, whatever its name is or becomes. The same SHALL hold for a reply, for the card of a message that waits and for the notices of twb.

#### Scenario: Another agent of the same name was open beside the receiver

- **GIVEN** two windows `tests` of `api` run an agent each, a message to the first was accepted, and the first closed before the delivery
- **WHEN** the hub checks the receiver
- **THEN** it opens a window `tests` in `api` for the message, and types nothing into the second one

#### Scenario: A window opened after the receiver closed

- **GIVEN** a message to window `tests` of `api` waits, and that window closed in no worktree, with no other agent of its name beside it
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
