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
