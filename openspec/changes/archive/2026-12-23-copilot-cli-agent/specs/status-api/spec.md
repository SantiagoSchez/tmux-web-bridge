# Spec Delta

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
- **THEN** its panes come in the order question, done, busy, and panes of the same state follow the space number, the window index and the pane index

#### Scenario: A Copilot CLI pane

- **GIVEN** a connected machine with pane `%31`, running Copilot CLI, in state question
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the answer lists that pane with state `question` and agent `copilot`
