# access-tokens Specification

## Purpose
Named bearer tokens that let clients outside the panel (the browser extension, a mail client, a status widget) call the hub's status route and the extension's API, each token read-only or read-write and revoked on its own.

## Requirements

### Requirement: The owner makes named tokens with a permission

The owner SHALL make access tokens in «Ajustes › Tokens de acceso», each with a name and a permission: «Solo lectura» or «Lectura y escritura». A new token SHALL be shown once, and the hub SHALL refuse with 400 and a Spanish `error` an empty name, one longer than 60 characters, one another token already has (whatever its case), and a 21st token.

#### Scenario: A read-only token

- **GIVEN** the hub has no access token
- **WHEN** the owner makes «Widget de estado» with «Solo lectura»
- **THEN** the section shows the token once with «Copia el token ahora: no se volverá a mostrar.», and the list shows «Widget de estado», «Solo lectura» and that it was made today

#### Scenario: A name already taken

- **GIVEN** a token named «Widget»
- **WHEN** the owner makes a token named «widget»
- **THEN** the hub answers 400 and the list still holds one token

#### Scenario: Too many tokens

- **GIVEN** 20 access tokens
- **WHEN** the owner makes another
- **THEN** the hub answers 400 and makes none

### Requirement: A new token comes with what its client needs

When a token is made, «Ajustes › Tokens de acceso» SHALL show beside it, each with a copy button, the panel's address, the address of `GET /api/status` and an example `curl` request of the status route with that token.

#### Scenario: Copying the example

- **GIVEN** the owner just made a token
- **WHEN** the owner taps the example's copy button
- **THEN** the clipboard holds a `curl` request of `GET /api/status` with `Authorization: Bearer <the new token>`

### Requirement: A read-only token opens the status route and the extension's reads

A read-only token SHALL open `GET /api/status` and every `GET` or `HEAD` request under `/api/ext/` except `GET /api/ext/branches`, which fetches from `origin` on the machine and so needs a read-write token. Any other method under `/api/ext/`, and `GET /api/ext/branches`, SHALL be answered 403 with `{ error: 'Este token es de solo lectura', code: 'read-only' }` and SHALL change nothing, on the hub or on a machine.

#### Scenario: Reading the status and the targets

- **GIVEN** a read-only token
- **WHEN** a client asks `GET /api/status` and `GET /api/ext/targets` with it
- **THEN** the hub answers 200 to both

#### Scenario: Adding a task

- **GIVEN** a read-only token
- **WHEN** a client sends `POST /api/ext/tasks` with it and a valid card
- **THEN** the hub answers 403 with `code: 'read-only'` and the board gets no task

#### Scenario: Listing the branches of a folder

- **GIVEN** a read-only token
- **WHEN** a client asks `GET /api/ext/branches?host=linux-box&folder=~/shop` with it
- **THEN** the hub answers 403 with `code: 'read-only'` and runs nothing on «linux-box»

### Requirement: A read-write token opens the extension's writes too

A read-write token SHALL open what a read-only token opens and every other method under `/api/ext/`.

#### Scenario: Adding a task

- **GIVEN** a read-write token
- **WHEN** a client sends `POST /api/ext/tasks` with it and a valid card
- **THEN** the task is added to the board

### Requirement: An access token opens nothing of the panel

An access token SHALL NOT authenticate any route outside `GET /api/status` and `/api/ext/`: such a request that carries only an access token SHALL be refused as a request without credentials is. A request to `GET /api/status` or under `/api/ext/` without an active access token SHALL be answered 401 with `{ error: 'Token inválido o revocado' }`, in every authentication mode of the hub.

#### Scenario: The panel's API with a token

- **GIVEN** the hub runs with password authentication and a read-write token
- **WHEN** a client asks `GET /api/tokens` or `GET /api/previews` with that token and no session
- **THEN** the hub answers 401 to both

#### Scenario: A session without a token

- **GIVEN** the owner logged in to the panel with the password
- **WHEN** the panel's page asks `GET /api/ext/targets` without an `Authorization` header
- **THEN** the hub answers 401

#### Scenario: A path of the extension with no route

- **WHEN** a client asks `GET /api/ext/unknown` without a token
- **THEN** the hub answers 401, and with a read-only token 404

### Requirement: Each token is revoked on its own

Each token of the list SHALL have «Revocar», which asks for confirmation and closes every route to that token at once, and to no other.

#### Scenario: Revoking one of two

- **GIVEN** the tokens «Extensión de Chrome» and «Cliente de correo», both in use
- **WHEN** the owner revokes «Cliente de correo» and confirms
- **THEN** the list holds only «Extensión de Chrome», «Cliente de correo»'s token gets 401, and the other still works

### Requirement: Each token shows when it was last used

The list SHALL show, for each token, the day it was last used, or «Sin usar». A use SHALL count from any request the token authenticates, and the hub SHALL write it to disk at most once an hour per token, so a client polling every second does not write every second.

#### Scenario: A token used today

- **GIVEN** a token never used
- **WHEN** a client asks `GET /api/status` with it and the owner opens «Ajustes › Tokens de acceso»
- **THEN** the token shows that it was last used today

#### Scenario: A token polled every second

- **GIVEN** a token written as used at 10:00
- **WHEN** a client asks `GET /api/status` with it every second until 10:30
- **THEN** the hub does not write the token file again before 11:00

### Requirement: The hub keeps only each token's hash

The hub SHALL keep each token as its SHA-256 hash, with its name, its permission, when it was made and when it was last used, in one file of its data folder readable only by its user (mode 0600). The tokens SHALL survive a restart, and neither a token nor its hash SHALL be written to the logs, which name a token by its name. A file of tokens the hub cannot read SHALL be moved aside, never overwritten, and the list SHALL start empty.

#### Scenario: A restart keeps the tokens

- **GIVEN** the owner made a read-write token
- **WHEN** the hub restarts
- **THEN** the same token still adds tasks, and the hub's data folder holds its hash, never the token itself

#### Scenario: A file of tokens the hub cannot read

- **GIVEN** the hub's file of tokens holds something that is not a list of tokens
- **WHEN** the hub starts and the owner makes a token
- **THEN** the old file is kept beside it under another name, and the list holds only the new token

### Requirement: The single tokens of earlier releases move into the list

On start, the hub SHALL move the extension's token of an earlier release into the list as «Extensión de Chrome», read-write, and its status token as «Ruta de estado», read-only, each keeping its hash and when it was made, then remove their old files. A token already moved SHALL not be added twice.

#### Scenario: A hub updated with both tokens

- **GIVEN** a data folder of an earlier release with the extension's token and the status token
- **WHEN** the hub starts
- **THEN** the list holds «Extensión de Chrome» (read-write) and «Ruta de estado» (read-only) with their dates, the extension adds tasks and the status route answers with the same tokens as before, and the old files are gone

#### Scenario: A second start

- **GIVEN** a hub that already moved both tokens
- **WHEN** it starts again
- **THEN** the list still holds two tokens

#### Scenario: Only the status token

- **GIVEN** a data folder of an earlier release with only the status token
- **WHEN** the hub starts
- **THEN** the list holds only «Ruta de estado»
