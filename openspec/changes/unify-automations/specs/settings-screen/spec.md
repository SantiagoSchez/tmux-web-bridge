## MODIFIED Requirements

### Requirement: The sections come in blocks by topic

«Ajustes» SHALL list its sections in four blocks, in this order: «Apariencia», «Notificaciones», «Atajos», «Teclas»; «Máquinas», «Carpetas», «Claude Code», «Antigravity», «OpenSpec», «Dictado», «Mensajes entre agentes»; a block titled «Conectores» with «Trello», «GitHub», «Extensión», «Tokens de acceso»; «Acerca de twb» and «Cuenta». «Cuenta» SHALL show only with a password login.

#### Scenario: A password login

- **GIVEN** the owner logged in with the password
- **WHEN** the owner opens «Ajustes»
- **THEN** the sections show in the four blocks in that order, the last one with «Acerca de twb» and «Cuenta»

#### Scenario: A login through the private network

- **GIVEN** the owner reached the panel through the private network, with no password
- **WHEN** the owner opens «Ajustes»
- **THEN** the last block shows only «Acerca de twb»

#### Scenario: The agent messages section

- **WHEN** the owner opens «Ajustes»
- **THEN** «Mensajes entre agentes» shows in the second block, right after «Dictado»

#### Scenario: The Antigravity section

- **WHEN** the owner opens «Ajustes»
- **THEN** «Antigravity» shows in the second block, right after «Claude Code»

#### Scenario: The access tokens section

- **WHEN** the owner opens «Ajustes»
- **THEN** the «Conectores» block ends with «Tokens de acceso», and no section is called «Ruta de estado»

#### Scenario: The OpenSpec section

- **WHEN** the owner opens «Ajustes»
- **THEN** «OpenSpec» shows in the second block, right after «Antigravity» and before «Dictado»

### Requirement: A page splits this device's settings from every device's

A section that mixes settings of this device and of every device SHALL show them under «En este dispositivo» first and «En todos los dispositivos» after. A section of switches and choices that all apply to every device («Teclas», «Claude Code», «OpenSpec», «Dictado», «Acerca de twb») SHALL show «En todos los dispositivos» once at its top. A section of what the hub keeps (machines, folders, connectors, the login) SHALL show no label.

#### Scenario: The appearance section

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Apariencia»
- **THEN** the theme and the list view show under «En este dispositivo», and one-window spaces in one row and the machines' load under «En todos los dispositivos»

#### Scenario: A section of every device

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Claude Code»
- **THEN** «En todos los dispositivos» shows once above its first card, and «En este dispositivo» does not show

#### Scenario: A section of the hub's things

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Máquinas»
- **THEN** no label of devices shows
