# Spec Delta

## MODIFIED Requirements

### Requirement: The sections come in blocks by topic

«Ajustes» SHALL list its sections in four blocks, in this order: «Apariencia», «Notificaciones», «Atajos», «Teclas»; «Máquinas», «Carpetas», «Claude Code», «Antigravity», «OpenSpec», «Dictado», «Automatizaciones», «Mensajes entre agentes»; a block titled «Conectores» with «Trello», «GitHub», «Extensión», «Tokens de acceso»; «Acerca de twb» and «Cuenta». «Cuenta» SHALL show only with a password login.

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
- **THEN** «Mensajes entre agentes» shows in the second block, right after «Automatizaciones»

#### Scenario: The Antigravity section

- **WHEN** the owner opens «Ajustes»
- **THEN** «Antigravity» shows in the second block, right after «Claude Code»

#### Scenario: The access tokens section

- **WHEN** the owner opens «Ajustes»
- **THEN** the «Conectores» block ends with «Tokens de acceso», and no section is called «Ruta de estado»

#### Scenario: The OpenSpec section

- **WHEN** the owner opens «Ajustes»
- **THEN** «OpenSpec» shows in the second block, right after «Antigravity» and before «Dictado»
