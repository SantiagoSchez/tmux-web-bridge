## MODIFIED Requirements

### Requirement: The status route lists each machine and its Claude panes

`GET /api/status` SHALL answer a `HubStatus` with every machine of the hub, in the panel's order, each with its id, name and connection status, and the panes of a connected machine whose state is question, attention, done or busy. Each pane SHALL carry its machine, space, window, pane, state, when it got that state when known, and its panel link `#/h/<machine>/w/<window>/p/<pane>`. A connected machine with a window SHALL carry the panel link `#/h/<machine>/w/<window>` of the first window of its first space, in the panel's order. A machine that is not connected SHALL list no pane and carry no link.

#### Scenario: A machine with a question and a pane at work

- **GIVEN** the connected machine `dev-box`, whose space «shop» holds window `@3` («api») with pane `%12` in state question and window `@5` with pane `%20` in state busy
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the answer lists `dev-box` with status `ok` and both panes, the first with state `question`, space «shop», window `@3` named «api», pane `%12` and link `#/h/dev-box/w/3/p/12`

#### Scenario: The machine's first window

- **GIVEN** the connected machine `dev-box`, whose first space in the panel holds the windows `@3` and `@5`, and whose second space holds `@1`
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `dev-box` carries the link `#/h/dev-box/w/3`

#### Scenario: Panes at rest are left out

- **GIVEN** a connected machine whose only panes run Claude Code at rest, or an ssh session
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the machine is listed with no pane

#### Scenario: A disconnected machine

- **GIVEN** the machine `mac`, which the hub cannot reach
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `mac` is listed with status `error`, no pane, no link, and the reason the hub gives

#### Scenario: The most urgent pane comes first

- **GIVEN** a machine with one pane in state busy, one in state done and one in state question
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** its panes come in the order question, done, busy, and panes of the same state follow the space number, the window index and the pane index
