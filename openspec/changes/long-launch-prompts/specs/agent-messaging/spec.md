## MODIFIED Requirements

### Requirement: twb opens the window of an accepted message

Once a message to a window that is not open is accepted, and with a team permission once its machine has room, the hub SHALL open one window of that name, without changing the window the owner has in view, and start in it the agent the machine starts by default, without skipping permissions. It SHALL open it in the open session or, with none, in a new one in the folder of that name. The window SHALL keep that name.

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

### Requirement: twb opens at most one window for a message

The hub SHALL open a window for a message at most once. When that window closes before the message is delivered, the message SHALL end as undeliverable, and the notice to its sender SHALL say that the window closed.

#### Scenario: The owner closes the window twb opened

- **GIVEN** the hub opened the window of an accepted message, and its agent asks whether it trusts the folder
- **WHEN** the owner closes that window
- **THEN** the message ends as undeliverable, its sender's notice says that the window closed, and the hub opens no other window for it

#### Scenario: A window opened for a message that closes before its agent starts

- **GIVEN** the hub opened the window of a message, and it closed before any agent ran in it
- **WHEN** the start of its agent fails (see `agent-start`)
- **THEN** the message ends as undeliverable and the hub opens no other window for it

### Requirement: An accepted message reaches the receiver at once

The hub SHALL paste an accepted message to an open agent into its input box and submit it, without waiting for its agent to stop working and without interrupting it. It SHALL first empty the box. It SHALL wait and try again only while the pane is in tmux's copy mode, shows no input box, is taking what the owner sent from the board or a notice, or has yet to take the message twb opened it with. If the pane is open and runs no agent, the message SHALL end as undeliverable, with nothing typed.

#### Scenario: A receiver that is working

- **GIVEN** a message to `mac:%2` was accepted and Claude Code in `%2` is working
- **WHEN** the hub checks the receiver
- **THEN** the hub pastes the message into `%2` and submits it, and Claude Code goes on with its turn

#### Scenario: An Antigravity receiver

- **GIVEN** a message of several lines to `mac:%2` was accepted and `agy` in `%2` is working
- **WHEN** the hub checks the receiver
- **THEN** the hub pastes the whole message into `%2` and submits it, and `agy` goes on with its turn

#### Scenario: Text in the receiver's input box

- **GIVEN** a message to `mac:%2` was accepted and the input box of `%2` holds three lines the owner did not send, with the cursor in the second
- **WHEN** the hub checks the receiver
- **THEN** it empties the box, what follows the cursor included, and submits the message alone
- **AND** the owner's three lines are lost

#### Scenario: A command typed in the shell mode of the box

- **GIVEN** a message to `mac:%2` was accepted and the input box of `%2` is in its shell mode (`!`), with a command or with nothing after it
- **WHEN** the hub checks the receiver
- **THEN** it takes the box out of that mode before it pastes, so the message never runs as a command

#### Scenario: A message taller than the receiver's pane

- **GIVEN** a message to `mac:%2` was accepted, and `%2` is so low that Claude Code cannot show the whole message in its input box
- **WHEN** the hub pastes it
- **THEN** it submits the message once

#### Scenario: A draft taller than the receiver's pane

- **GIVEN** a message to `mac:%2` was accepted, and the input box of `%2` holds a draft that does not fit in the pane
- **WHEN** the hub checks the receiver
- **THEN** it empties the box and submits the message alone

#### Scenario: A box that cannot be emptied

- **GIVEN** a message to `mac:%2` was accepted and the input box of `%2` still holds text after the hub tried to empty it
- **WHEN** the hub looks at the box again
- **THEN** it pastes nothing and tries again later

#### Scenario: A file attached in a waiting Antigravity

- **GIVEN** a message to `mac:%2` was accepted, and `agy` in `%2` is waiting with a file attached that the owner did not send
- **WHEN** the hub checks the receiver
- **THEN** it takes the file out of the box and submits the message alone

#### Scenario: A file attached in a working Antigravity

- **GIVEN** a message to `mac:%2` was accepted, and `agy` in `%2` is working with a file attached that the owner did not send
- **WHEN** the hub checks the receiver
- **THEN** it submits the message, which carries that file, and `agy` goes on with its turn

#### Scenario: A receiver asking a question

- **GIVEN** a message to `mac:%2` was accepted and Claude Code in `%2` asks a question or for a permission
- **WHEN** the hub checks the receiver
- **THEN** it types nothing into `%2` until the owner answers it

#### Scenario: A permission shows up during the paste

- **GIVEN** the hub pasted a message into `mac:%2`, whose agent was working
- **WHEN** the agent asks for a permission before the hub submits the message
- **THEN** the hub sends no Enter, so the permission stays unanswered
- **AND** the message stays accepted, and the hub delivers it once, after the owner answers

#### Scenario: The receiver closes

- **GIVEN** a message to `mac:%2` was accepted and not delivered yet
- **WHEN** the window of pane `%2` closes
- **THEN** the message stays accepted, and the hub opens the window again to deliver it

#### Scenario: The receiver's Claude Code exits

- **GIVEN** a message to `mac:%2` was accepted and not delivered yet
- **WHEN** Claude Code in `%2` exits and the pane runs a shell, its last input box still on the screen
- **THEN** the hub types nothing into `%2`
- **AND** the message ends as undeliverable

#### Scenario: The owner is answering from the board

- **GIVEN** a message to `mac:%2` was accepted, and the hub is typing into `%2` the answer the owner gave on the «Agentes» board
- **WHEN** the hub checks the receiver
- **THEN** it types nothing of the message, and delivers it once, after the answer ends

#### Scenario: The notice to a sender that is being written to

- **GIVEN** a message ended without delivery, and the hub is typing into its sender's pane a text the owner sent from the board
- **WHEN** the hub goes to tell the sender
- **THEN** it types the notice only after that text is sent

## ADDED Requirements

### Requirement: The message that opens a window is its agent's first prompt

The hub SHALL start the agent of a window it opens for a message with that message, header included, as its first prompt, and SHALL never paste it. The message SHALL count as delivered once that agent shows its input box, works on it or replies to it. The other messages to that window SHALL wait until then.

#### Scenario: A long message to a machine whose shell is slow to start

- **GIVEN** a message of 8000 characters to a window that is not open, on a machine whose shell takes 2 seconds to be ready
- **WHEN** the owner accepts it
- **THEN** the agent of the window gets it whole, as its first prompt

#### Scenario: An agent that asks before it starts

- **GIVEN** the hub opened the window of a message, and its agent asks whether it trusts the folder
- **WHEN** the owner answers that it does
- **THEN** the agent takes the message as its first prompt, and only then the message counts as delivered

#### Scenario: The agent answers at once

- **GIVEN** the agent of a window opened for a message works on it, and the hub has not looked at it yet
- **WHEN** that agent replies to the message
- **THEN** the message counts as delivered and its sender gets the reply
