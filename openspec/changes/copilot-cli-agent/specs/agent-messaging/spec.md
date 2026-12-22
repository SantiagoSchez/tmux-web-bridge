# Spec Delta

## MODIFIED Requirements

### Requirement: An agent lists the agents it can message

The kit command `twb-agent.sh list`, run in a pane of a machine that holds an agent token, SHALL print every pane that runs an agent (Claude Code, Antigravity or Copilot CLI) on the hub's connected machines, other than its own pane: for each, its address (machine id and pane id), machine name, space, window name, agent and state. A machine that is not connected SHALL be left out.

#### Scenario: Two machines with Claude Code panes

- **GIVEN** machine `dev-box` has Claude Code in panes `%3` and `%7`, and machine `mac` in pane `%2`, both connected
- **WHEN** the agent in `dev-box` pane `%3` runs `twb-agent.sh list`
- **THEN** it prints `dev-box:%7` and `mac:%2`, each with its machine name, space, window name, agent and state
- **AND** it does not print `dev-box:%3`

#### Scenario: An Antigravity pane

- **GIVEN** machine `dev-box` has Claude Code in pane `%3` and `agy` in pane `%8`, connected
- **WHEN** the agent in `dev-box` pane `%3` runs `twb-agent.sh list`
- **THEN** it prints `dev-box:%8` with the agent Antigravity

#### Scenario: A machine that is not connected

- **GIVEN** machine `mac` is not connected to the hub
- **WHEN** an agent runs `twb-agent.sh list`
- **THEN** no pane of `mac` is printed

#### Scenario: A Copilot CLI pane

- **GIVEN** machine `dev-box` has Claude Code in pane `%3` and Copilot CLI in pane `%9`, connected
- **WHEN** the agent in `dev-box` pane `%3` runs `twb-agent.sh list`
- **THEN** it prints `dev-box:%9` with the agent GitHub Copilot CLI

### Requirement: A message goes from one agent to another

The hub SHALL take a message only when its sending pane exists on the token's machine and runs an agent (Claude Code, Antigravity or Copilot CLI), and its receiving pane, named by machine and pane id, exists on a connected machine and runs an agent. It SHALL answer 400 for a missing or invalid sending pane, an empty text or a message to the sender's own pane, 404 for a receiver it cannot find, and 409 for a receiver that runs no agent.

#### Scenario: A receiver that is a shell

- **GIVEN** pane `%5` of `mac` runs a shell, no agent
- **WHEN** an agent sends a message to `mac:%5`
- **THEN** the hub answers 409 and keeps no message

#### Scenario: A receiver that does not exist

- **WHEN** an agent sends a message to `mac:%99`, a pane `mac` does not have
- **THEN** the hub answers 404 and keeps no message

#### Scenario: A sending pane without Claude Code

- **GIVEN** pane `%4` of `dev-box` runs a shell
- **WHEN** a request with the agent token of `dev-box` sends a message from `%4`
- **THEN** the hub answers 400 and keeps no message

#### Scenario: From Claude Code to Antigravity

- **GIVEN** pane `%3` of `dev-box` runs Claude Code and pane `%2` of `mac` runs `agy`
- **WHEN** the Claude Code of `%3` sends a message to `mac:%2`
- **THEN** the hub takes it and it waits for the owner's decision, as between two Claude Code panes

#### Scenario: The receiver reads which agent wrote

- **GIVEN** pane `%2` of `mac` runs `agy` and pane `%3` of `dev-box` runs Claude Code
- **WHEN** the `agy` of `%2` sends a message to `dev-box:%3` and it is delivered
- **THEN** the text pasted into `%3` names its sender as the Antigravity agent of its window, space and machine, with its address, and a message that cannot be delivered says the receiving pane stopped running an agent

#### Scenario: To Copilot CLI

- **GIVEN** pane `%3` of `dev-box` runs Claude Code and pane `%9` runs Copilot CLI, waiting with its input box empty
- **WHEN** the Claude Code of `%3` sends a message to `dev-box:%9` and the owner accepts it
- **THEN** the hub pastes the message into `%9` and submits it

### Requirement: The sender learns what became of its message

`twb-agent.sh status <id>` SHALL print the state of a message the machine sent: waiting, accepted, delivered, rejected, expired or undeliverable. When a message is rejected, expires or ends as undeliverable, the hub SHALL deliver to the sending pane, while it still runs an agent (Claude Code, Antigravity or Copilot CLI), a notice from twb that says which message and why, without asking the owner, as an accepted message but only into an empty input box.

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

### Requirement: Claude Code learns about the command when its session starts

On a machine that holds an agent token, the kit's SessionStart hook SHALL add one sentence to Claude Code's context saying that it can message the other agents (Claude Code, Antigravity or Copilot CLI) of the owner's panes and machines, and naming the full path of the `twb-agent.sh help` command. On a machine without an agent token it SHALL add nothing about it. `twb-agent.sh help` SHALL print how to list agents, send, reply and ask a message's status.

#### Scenario: A machine with a token

- **GIVEN** the machine holds an agent token
- **WHEN** a Claude Code session starts in one of its panes
- **THEN** its context holds the sentence with the path of `twb-agent.sh help`, naming Claude Code, Antigravity and Copilot CLI as the agents it can message

#### Scenario: A machine without a token

- **GIVEN** the machine holds no agent token
- **WHEN** a Claude Code session starts in one of its panes
- **THEN** its context holds nothing about messaging agents

## ADDED Requirements

### Requirement: Copilot CLI learns about the command when its session starts

On a machine that holds an agent token, the kit SHALL add to the context of a Copilot CLI session, when it starts and when it is resumed, the sentence Claude Code gets about messaging the owner's other agents, with the full path of `twb-agent.sh help`. On a machine without an agent token it SHALL add nothing about it.

#### Scenario: A machine with a token

- **GIVEN** the machine holds an agent token
- **WHEN** the owner sends the first message of a new Copilot CLI session in one of its panes
- **THEN** Copilot CLI's context holds the sentence with the path of `twb-agent.sh help`

#### Scenario: A machine without a token

- **GIVEN** the machine holds no agent token
- **WHEN** the owner sends the first message of a new Copilot CLI session in one of its panes
- **THEN** its context holds nothing about messaging agents

### Requirement: Copilot CLI runs the command without a prompt only in safe forms

The kit's hook SHALL approve `twb-agent.sh` for Copilot CLI without a permission prompt in exactly the forms it allows Claude Code, and SHALL leave any other command line to Copilot CLI's own permissions.

#### Scenario: Listing the agents

- **WHEN** Copilot CLI runs `twb-agent.sh list`
- **THEN** the hook approves it and Copilot CLI asks for no confirmation

#### Scenario: Another command behind it

- **WHEN** Copilot CLI runs `twb-agent.sh list; rm -rf ~/x`
- **THEN** the hook does not approve it and Copilot CLI asks the owner
