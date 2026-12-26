# Spec Delta

## ADDED Requirements

### Requirement: A pane's space number is its machine's

In the status route, the `spaceNum` of a pane SHALL be the number that its machine's tmux gives the space, not its number in the panel's list.

#### Scenario: The two numbers differ

- **GIVEN** the space «api», third in the panel's list and second in the tmux of «linux-box»
- **WHEN** a client asks for the status
- **THEN** the panes of «api» have `spaceNum` 2

## MODIFIED Requirements

### Requirement: The status route lists each machine and its agent panes

`GET /api/status` SHALL answer a `HubStatus` with every machine of the hub, in the panel's order, with its id, name and connection status, and the panes of a connected machine in state question, attention, done or busy, whatever their agent. Each pane SHALL carry its machine, space, window, pane, agent (`claude`, `agy` or `copilot`, as the panel's mascot), state, when it got that state if known, and its link `#/h/<machine>/w/<window>/p/<pane>`. A machine not connected SHALL list no pane.

#### Scenario: A machine with a question and a pane at work

- **GIVEN** the connected machine `dev-box`, whose space «shop» holds window `@3` («api») with pane `%12`, running Claude Code, in state question and window `@5` with pane `%20` in state busy
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the answer lists `dev-box` with status `ok` and both panes, the first with state `question`, agent `claude`, space «shop», window `@3` named «api», pane `%12` and link `#/h/dev-box/w/3/p/12`

#### Scenario: An Antigravity pane

- **GIVEN** a connected machine with pane `%30`, running Antigravity, in state done
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the answer lists that pane with state `done` and agent `agy`

#### Scenario: Panes at rest are left out

- **GIVEN** a connected machine whose only panes run an agent at rest, or an ssh session
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the machine is listed with no pane

#### Scenario: A disconnected machine

- **GIVEN** the machine `mac`, which the hub cannot reach
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `mac` is listed with status `error`, no pane, and the reason the hub gives

#### Scenario: The most urgent pane comes first

- **GIVEN** a machine with one pane in state busy, one in state done and one in state question
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** its panes come in the order question, done, busy, and panes of the same state follow the place of their space in the panel's list, the window index and the pane index

#### Scenario: A Copilot CLI pane

- **GIVEN** a connected machine with pane `%31`, running Copilot CLI, in state question
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the answer lists that pane with state `question` and agent `copilot`

### Requirement: The status route gives each machine's first window

`GET /api/status` SHALL give each connected machine that has a window the panel link `#/h/<machine>/w/<window>` of the first window of the first of its spaces in the panel's list, and no link to a machine that is not connected.

#### Scenario: The machine's first window

- **GIVEN** the connected machine `dev-box`, whose spaces are «shop», with the windows `@3` and `@5`, and «api», with `@1`, numbered 2 and 1 in its tmux, and with «shop» ahead of «api» in the panel's list
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `dev-box` carries the link `#/h/dev-box/w/3`

#### Scenario: A disconnected machine has no link

- **GIVEN** the machine `mac`, which the hub cannot reach
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `mac` is listed with no link
