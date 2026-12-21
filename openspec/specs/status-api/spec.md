# status-api Specification

## Purpose

A read-only route that tells a program outside the panel (a button box, a desktop widget, a shortcut) which agent panes (Claude Code or Antigravity) wait for the owner or work, on every machine of the hub, authenticated with a token of its own that can do nothing else.

## Requirements

### Requirement: The status route lists each machine and its agent panes

`GET /api/status` SHALL answer a `HubStatus` with every machine of the hub, in the panel's order, with its id, name and connection status, and the panes of a connected machine in state question, attention, done or busy, whatever their agent. Each pane SHALL carry its machine, space, window, pane, agent (`claude` or `agy`, as the panel's mascot), state, when it got that state if known, and its link `#/h/<machine>/w/<window>/p/<pane>`. A machine not connected SHALL list no pane.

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

### Requirement: The status route gives each connected machine's load

The answer of `GET /api/status` SHALL give, for each connected machine whose load the hub reads, its `load`: the CPU use, the memory use and the main disk's use as whole percentages, and the temperature in whole °C, as the panel shows them under the machine's name. A value the hub does not read, because the panel hides it or the machine cannot give it, SHALL be absent alone. A machine whose load is not shown in the panel SHALL have no `load`.

#### Scenario: A machine with all four values

- **GIVEN** the connected machine `dev-box`, whose load reads CPU 37.4 %, 16 GiB of memory with 4 GiB available, 61.6 °C and a main disk with 450 GB used and 50 GB available
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `dev-box` has the load CPU 37, memory 75, temperature 62 and disk 90

#### Scenario: A value the panel hides

- **GIVEN** the panel shows only the CPU and the memory of the machines' load
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** each connected machine's load has CPU and memory, and no temperature or disk

#### Scenario: A machine without a load

- **GIVEN** the machine `mac` is disconnected, and the panel shows no value of the machines' load
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** no machine of the answer has a load

### Requirement: The status route gives each account's limits

The answer of `GET /api/status` SHALL list every account the hub keeps, Claude Code's and then Gemini's, each with its id, its agent, its alias and plan and, when known, its 5-hour and weekly use as whole percentages with the time each one starts over; a Gemini account's uses SHALL be its Gemini buckets'. Each use SHALL be the one the strip shows, from the freshest of the hub's reading and the statuslines' readings it accepts. The answer SHALL NOT carry an email.

#### Scenario: A statusline reading fresher than the hub's

- **GIVEN** the account «work», whose 5-hour use the hub read at 40 % ten minutes ago, and a statusline of that account that published 52 % a minute ago
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «work» has a 5-hour use of 52 % with that reading's reset time, and no email

#### Scenario: A window that started over since it was read

- **GIVEN** the account «work», whose 5-hour use was read at 85 % with a reset time that has already passed
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «work» has a 5-hour use of 0 %

#### Scenario: A reading published under the wrong account

- **GIVEN** a statusline that published, under the email of the account «personal», limits the hub knows to be another account's
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «personal» has the use of the hub's own reading, as the panel's usage strip shows it

#### Scenario: A Gemini account

- **GIVEN** the Claude Code account «work» and the Gemini account «personal», whose Gemini 5-hour bucket is at 91 %, Gemini weekly at 40 % and Claude and GPT 5-hour at 70 %
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** «work» comes first with agent `claude`, and «personal» after it with agent `agy`, a 5-hour use of 91 % and a weekly use of 40 %

### Requirement: The status route gives each machine's first window

`GET /api/status` SHALL give each connected machine that has a window the panel link `#/h/<machine>/w/<window>` of the first window of its first space, in the panel's order, and no link to a machine that is not connected.

#### Scenario: The machine's first window

- **GIVEN** the connected machine `dev-box`, whose first space in the panel holds the windows `@3` and `@5`, and whose second space holds `@1`
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `dev-box` carries the link `#/h/dev-box/w/3`

#### Scenario: A disconnected machine has no link

- **GIVEN** the machine `mac`, which the hub cannot reach
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `mac` is listed with no link

### Requirement: The status route gives each machine's folders

`GET /api/status` SHALL give every machine, connected or not, its folders of «Nuevo espacio», in the panel's order, each with its name, its path and whether it is a folder with subfolders.

#### Scenario: Two folders

- **GIVEN** the machine `dev-box` with the folders «shop» (`~/shop`) and «work» (`~/work`, with subfolders)
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `dev-box` carries the folders «shop» with path `~/shop`, and «work» with path `~/work` marked as having subfolders

#### Scenario: A disconnected machine keeps its folders

- **GIVEN** the machine `mac`, which the hub cannot reach, with the folder «blog»
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** `mac` carries the folder «blog»

### Requirement: The status route gives each pane's palette

`GET /api/status` SHALL give each listed pane the number of its space's mascot palette, 1 to 20, and 1 for a space that never chose one, so a client draws the pane's mascot as the panel does.

#### Scenario: A space with a palette

- **GIVEN** the connected machine `dev-box`, whose space «shop» has palette 7 and holds pane `%12` in state question
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** pane `%12` carries palette 7

#### Scenario: A space that never chose one

- **GIVEN** the connected machine `dev-box`, whose space «blog» never chose a palette and holds pane `%20` in state busy
- **WHEN** a client asks `GET /api/status` with the status token
- **THEN** pane `%20` carries palette 1
