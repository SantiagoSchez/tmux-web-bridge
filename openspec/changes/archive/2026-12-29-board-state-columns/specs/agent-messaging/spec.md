## MODIFIED Requirements

### Requirement: An accepted message reaches the receiver at once

The hub SHALL paste an accepted message into the receiver's input box and submit it, without waiting for its agent to stop working and without interrupting it. It SHALL first empty the box of whatever it holds. It SHALL wait and try again only while the pane is in tmux's copy mode, shows no input box, as with a question, or is taking what the owner sent from the board or a notice. If the pane is open and runs no agent, the message SHALL end as undeliverable, with nothing typed.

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
