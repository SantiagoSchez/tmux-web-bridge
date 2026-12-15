## ADDED Requirements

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
