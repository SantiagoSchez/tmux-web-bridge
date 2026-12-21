# agent-messaging Specification Delta

## RENAMED Requirements

- FROM: `### Requirement: An accepted message reaches the receiver when it is free`
- TO: `### Requirement: An accepted message reaches the receiver at once`

## MODIFIED Requirements

### Requirement: An accepted message reaches the receiver at once

The hub SHALL paste an accepted message into the receiver's input box and submit it, without waiting for its agent to stop working and without interrupting it. It SHALL first empty the box of whatever it holds. It SHALL wait and try again only while the pane is in tmux's copy mode or shows no input box, as with a permission or a question. If the pane closes or no longer runs an agent before, the message SHALL end as undeliverable and the hub SHALL type nothing into it.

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
- **WHEN** pane `%2` closes
- **THEN** the message ends as undeliverable

#### Scenario: The receiver's Claude Code exits

- **GIVEN** a message to `mac:%2` was accepted and not delivered yet
- **WHEN** Claude Code in `%2` exits and the pane runs a shell, its last input box still on the screen
- **THEN** the hub types nothing into `%2`
- **AND** the message ends as undeliverable

### Requirement: The sender learns what became of its message

`twb-agent.sh status <id>` SHALL print the state of a message the machine sent: waiting, accepted, delivered, rejected, expired or undeliverable. When a message is rejected, expires or ends as undeliverable, the hub SHALL deliver to the sending pane, while it still runs an agent (Claude Code or Antigravity), a notice from twb that says which message and why, without asking the owner, as an accepted message but only into an empty input box.

#### Scenario: A rejected message

- **GIVEN** the agent in `dev-box:%3` sent message 42 to `mac:%2`
- **WHEN** the owner rejects it
- **THEN** `dev-box:%3` receives a notice from twb that message 42 to `mac:%2` was rejected
- **AND** `twb-agent.sh status 42` on `dev-box` prints that it was rejected

#### Scenario: A notice for a sender that is working

- **GIVEN** the owner rejected message 42, which `dev-box:%3` sent, and the agent in `%3` is working with its input box empty
- **WHEN** the hub checks the sender
- **THEN** it pastes the notice into `%3` and submits it

#### Scenario: Text in the sender's input box

- **GIVEN** the owner rejected message 42, which `dev-box:%3` sent, and the input box of `%3` holds text the owner did not send
- **WHEN** the hub checks the sender
- **THEN** it types nothing into `%3` while the box holds that text

#### Scenario: Status from another machine

- **WHEN** an agent on `mac` asks the status of message 42, which `dev-box` sent
- **THEN** the hub answers 404

#### Scenario: An Antigravity sender

- **GIVEN** the `agy` in `mac:%2` sent message 43 to `dev-box:%3`, and `%3` closed before it was delivered
- **WHEN** the message ends as undeliverable
- **THEN** `mac:%2` receives a notice from twb that message 43 could not be delivered because the receiving pane closed or stopped running an agent

### Requirement: A message nobody decides on expires

A message that waits for the owner's decision for 24 hours, and an accepted message not delivered within 24 hours of its acceptance, SHALL expire: it is never delivered and leaves «Pendientes». The hub SHALL keep each message and what became of it for 7 days, and at most the 500 that ended last, across restarts, and SHALL keep waiting to deliver an accepted message after a restart.

#### Scenario: No decision for a day

- **GIVEN** a message has waited for the owner's decision for 24 hours
- **WHEN** the hub checks its messages
- **THEN** the message expires and leaves «Pendientes»
- **AND** its sender receives the notice that it expired

#### Scenario: A receiver that asks for a day

- **GIVEN** a message was accepted 24 hours ago and its receiver has shown a question since then
- **WHEN** the hub checks its messages
- **THEN** the message expires, and its sender receives the notice that it could not be delivered within 24 hours

#### Scenario: A restart in the middle

- **GIVEN** a message was accepted and its receiver shows a question
- **WHEN** the hub restarts
- **THEN** the hub delivers the message once the question is answered

#### Scenario: Many ended messages

- **GIVEN** the hub keeps 500 ended messages
- **WHEN** another message ends
- **THEN** the hub drops the one that ended first
