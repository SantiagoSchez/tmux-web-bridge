## MODIFIED Requirements

### Requirement: The sections come in blocks by topic

«Ajustes» SHALL list its sections in four blocks, in this order: «Apariencia», «Notificaciones», «Atajos», «Teclas»; «Máquinas», «Carpetas», «Claude Code», «Dictado», «Automatizaciones», «Mensajes entre agentes»; a block titled «Conectores» with «Trello», «GitHub», «Extensión», «Ruta de estado»; «Acerca de twb» and «Cuenta». «Cuenta» SHALL show only with a password login.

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
