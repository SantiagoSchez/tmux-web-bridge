# status-api Specification

## Purpose

A read-only route that tells a program outside the panel (a button box, a desktop widget, a shortcut) which Claude Code panes wait for the owner or work, on every machine of the hub, authenticated with a token of its own that can do nothing else.

## Requirements

### Requirement: The status route lists each machine and its Claude panes

`GET /api/status` SHALL answer a `HubStatus` with every machine of the hub, in the panel's order, each with its id, name and connection status, and the panes of a connected machine whose state is question, attention, done or busy. Each pane SHALL carry its machine, space, window, pane, state, when it got that state when known, and its panel link `#/h/<machine>/w/<window>/p/<pane>`. A machine that is not connected SHALL list no pane.

#### Scenario: A machine with a question and a pane at work

- **GIVEN** the connected machine `dev-box`, whose space «shop» holds window `@3` («api») with pane `%12` in state question and window `@5` with pane `%20` in state busy
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the answer lists `dev-box` with status `ok` and both panes, the first with state `question`, space «shop», window `@3` named «api», pane `%12` and link `#/h/dev-box/w/3/p/12`

#### Scenario: Panes at rest are left out

- **GIVEN** a connected machine whose only panes run Claude Code at rest, or an ssh session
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

### Requirement: The status route counts the panes per state

The answer of `GET /api/status` SHALL hold, for each of the states question, attention, done and busy, how many listed panes have it across every machine, zero included.

#### Scenario: Counts across two machines

- **GIVEN** the machine `dev-box` with two panes in state question and the machine `linux-box` with one in state question and one in state busy
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the counts are question 3, attention 0, done 0 and busy 1

### Requirement: The status route counts the board's open tasks

The answer of `GET /api/status` SHALL hold how many tasks of the «Tareas» board are in its Inbox column and how many in its Doing column, as the board shows them.

#### Scenario: A board with queued and running tasks

- **GIVEN** the «Tareas» board with three tasks in Inbox, one of them with an error, two in Doing and five in Done
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** the answer counts 3 tasks in Inbox and 2 in Doing

### Requirement: Only the status token opens the status route

`GET /api/status` SHALL answer 401 with a Spanish `error` unless its `Authorization` header is `Bearer <token>` with the current status token, in every authentication mode of the hub. A password session, a Tailscale identity, the extension's token or a revoked status token SHALL NOT open it.

#### Scenario: No token

- **WHEN** a client asks `GET /api/status` without an `Authorization` header, from the panel with a password session
- **THEN** the hub answers 401

#### Scenario: The extension's token

- **GIVEN** the extension's token is active
- **WHEN** a client asks `GET /api/status` with `Authorization: Bearer <the extension's token>`
- **THEN** the hub answers 401

#### Scenario: A replaced token

- **GIVEN** the owner generated a status token and then generated another
- **WHEN** a client asks `GET /api/status` with the first one
- **THEN** the hub answers 401, and the second one opens the route

### Requirement: The status token opens nothing else

The status token SHALL NOT authenticate any route other than `GET /api/status`: a request to another route that carries only the status token SHALL be refused as a request without credentials is.

#### Scenario: Launching a task with the status token

- **GIVEN** the status token is active
- **WHEN** a client sends `POST /api/ext/tasks` with `Authorization: Bearer <the status token>`
- **THEN** the hub answers 401 and launches nothing

#### Scenario: Reading the panel's API with the status token

- **GIVEN** the hub runs with password authentication and the status token is active
- **WHEN** a client asks `GET /api/status-token` or `GET /api/previews` with `Authorization: Bearer <the status token>` and no session
- **THEN** the hub answers 401 to both

### Requirement: The status route answers any origin

`GET /api/status` SHALL be readable by a page of any origin: its answers, refusals included, SHALL carry `Access-Control-Allow-Origin: *` and `Cache-Control: no-store`, and its CORS preflight (`OPTIONS /api/status`) SHALL be answered 204 without a token, allowing the `GET` method and the `Authorization` header.

#### Scenario: A widget on another origin

- **GIVEN** a page served from `http://localhost:8080` that asks `GET /api/status` with the status token
- **WHEN** the browser sends the preflight and then the request, both with `Origin: http://localhost:8080`
- **THEN** the preflight is answered 204, and the request is answered 200 with `Access-Control-Allow-Origin: *`

#### Scenario: A script without an origin

- **WHEN** a command-line client asks `GET /api/status` with the status token and no `Origin` header
- **THEN** the hub answers 200 with the status

### Requirement: The hub keeps only the status token's hash

The hub SHALL keep the status token as its SHA-256 hash and its creation time, in a file of its data folder readable only by its user (mode 0600), separate from the extension's token. The token SHALL survive a restart of the hub and SHALL never be written to the logs.

#### Scenario: A restart keeps the token

- **GIVEN** the owner generated a status token
- **WHEN** the hub restarts
- **THEN** the same token still opens `GET /api/status`, and the hub's data folder holds its hash, never the token itself

### Requirement: Settings › Ruta de estado makes and revokes the status token

Settings SHALL have a section «Ruta de estado» that says whether a status token is active and since when. «Generar token» SHALL make one and show it once, with the route's address and an example request, each with a copy button. With a token active, «Generar otro» SHALL ask for confirmation and invalidate the previous one, and «Revocar» SHALL ask for confirmation and close the route at once.

#### Scenario: Generating the first token

- **GIVEN** the hub has no status token
- **WHEN** the owner opens Ajustes › Ruta de estado and taps «Generar token»
- **THEN** the section shows the token with «Copia el token ahora: no se volverá a mostrar.», the address of `GET /api/status` and an example request, and reopening the section shows only that a token is active since today

#### Scenario: Generating another token

- **GIVEN** a status token is active
- **WHEN** the owner taps «Generar otro» and confirms
- **THEN** the section shows the new token, and the previous one no longer opens the route

#### Scenario: Revoking the token

- **GIVEN** a status token is active
- **WHEN** the owner taps «Revocar» and confirms
- **THEN** the section says there is no token, and the route answers 401 to the token that was active
