# Spec Delta

## MODIFIED Requirements

### Requirement: The kit records agy's conversation and folder

The kit SHALL mark a pane where `agy` runs with the agent `agy`, its conversation id and its folder as soon as `agy` draws its status line, also when the conversation is resumed, and clear them, with the pane's state, within a few seconds of `agy` exiting, whatever process tmux reports in the pane. While `agy` runs, the kit SHALL NOT clear them, on macOS as on Linux, also when `agy` itself started the kit's process that checks it (its status line or a hook). While the mark is on the pane, the hub SHALL take it as Antigravity's, also when tmux reports the shell that launched `agy`.

#### Scenario: A resumed conversation

- **GIVEN** pane `%4` of `dev-box` where the owner runs `agy --conversation abc-123` in `/home/dev/shop`
- **WHEN** `agy` draws its status line
- **THEN** the hub reads pane `%4` as Antigravity's, with session `abc-123` and folder `/home/dev/shop`

#### Scenario: agy repaints its status line

- **GIVEN** `agy` runs in pane `%4` of `mac`, a Mac with the kit's hooks and status line for `agy`
- **WHEN** `agy` draws its status line, sends a message to the model and draws the line again several times
- **THEN** the pane keeps its mark, its session and its state after each of them, and the panel shows Antigravity's mascot in that state's pose

#### Scenario: agy exits

- **GIVEN** pane `%4` of `dev-box` is marked as Antigravity's, with session `abc-123`, folder `/home/dev/shop` and a done state
- **WHEN** `agy` exits and the pane runs the owner's shell in `/home/dev/other`
- **THEN** within a few seconds the pane has no mark, no state, no session and no folder of `agy`, without any other event in tmux
- **AND** the hub reads pane `%4` as a shell in `/home/dev/other`

#### Scenario: agy under a shell without job control

- **GIVEN** the owner runs `sh -c 'agy; true'` in pane `%4`, so tmux reports `sh` as the pane's command
- **WHEN** `agy` asks a question in that pane
- **THEN** the hub reads pane `%4` as Antigravity's, with the question's state, and its notice offers the options as buttons

#### Scenario: Reloading after agy exited

- **GIVEN** `agy` ran in pane `%4` with conversation `abc-123` and has exited, and the kit has not cleared the mark yet
- **WHEN** the owner reloads the window, closes it with the kit's shortcut, or tmux-resurrect saves
- **THEN** the kit does not resume `abc-123` in `%4`, the close popup does not count it as an open Antigravity, and the save keeps no `agy` line for `%4`

### Requirement: The kit marks a Copilot CLI pane from its start

The kit SHALL mark a pane with the agent `copilot` and the idle state (🤖) as soon as Copilot CLI sets its title there, before any message, and SHALL record its session and folder when its session starts. It SHALL clear the mark, the state and the session within a few seconds of Copilot CLI exiting, also when it exits without having had a message. While Copilot CLI runs, the kit SHALL NOT clear them, on macOS as on Linux, also when a hook of Copilot CLI started the kit's process that checks it. A change of title in any other pane SHALL change nothing.

#### Scenario: Just opened

- **GIVEN** a machine with the kit's hooks for Copilot CLI
- **WHEN** the owner starts `copilot` in a pane and sends nothing
- **THEN** the pane shows 🤖 and the panel lists it as a Copilot CLI pane

#### Scenario: The first message

- **GIVEN** a Copilot CLI pane with no message yet
- **WHEN** the owner sends the first message
- **THEN** the kit records the session id and the folder Copilot CLI reports

#### Scenario: A turn with several hooks

- **GIVEN** Copilot CLI runs in pane `%6` of `mac`, a Mac with the kit's hooks for Copilot CLI
- **WHEN** the owner sends a message and Copilot CLI uses several tools and ends its turn, running the kit's hooks
- **THEN** the pane keeps its mark, its session and the state of each moment: working during the turn and finished at its end

#### Scenario: Closed without a message

- **GIVEN** a Copilot CLI pane in state idle with no message yet
- **WHEN** the owner presses Ctrl+C twice and the shell comes back
- **THEN** the pane has no agent, no state and no session

#### Scenario: A shell that titles its pane

- **GIVEN** a shell that sets the pane's title at every prompt
- **WHEN** it shows a new prompt
- **THEN** the pane keeps no state, and the kit does not wait for its lock
