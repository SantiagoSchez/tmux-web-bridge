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
