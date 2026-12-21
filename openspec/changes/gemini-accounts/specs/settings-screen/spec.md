## MODIFIED Requirements

### Requirement: The sections come in blocks by topic

«Ajustes» SHALL list its sections in four blocks, in this order: «Apariencia», «Notificaciones», «Atajos», «Teclas»; «Máquinas», «Carpetas», «Claude Code», «Antigravity», «Dictado», «Automatizaciones», «Mensajes entre agentes»; a block titled «Conectores» with «Trello», «GitHub», «Extensión», «Ruta de estado»; «Acerca de twb» and «Cuenta». «Cuenta» SHALL show only with a password login.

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

### Requirement: Each section's settings are in that section

«Máquinas» SHALL hold only the machines and «Conexión con las máquinas». The list's look and the machines' load SHALL be in «Apariencia»; the account switch, the status line's limits and the window titles in «Claude Code»; the Gemini accounts and their warning thresholds in «Antigravity»; the hub's version and the update check in «Acerca de twb»; this device's notifications, with the quiet schedule, in «Notificaciones».

#### Scenario: The Claude Code section

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Claude Code»
- **THEN** it shows «Cambio automático de cuenta», «Límites en la status line» and «Título de las ventanas a partir del primer prompt», and «Máquinas» shows none of them

#### Scenario: The Antigravity section

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Antigravity»
- **THEN** it shows the Gemini accounts with «Añadir una cuenta de Gemini», and «Aviso de límites» with the Gemini 5-hour and weekly thresholds

#### Scenario: The notifications section

- **GIVEN** «Ajustes» open on a device with notifications on
- **WHEN** the owner opens «Notificaciones»
- **THEN** it shows this device's notifications with «Enviar prueba» and «Silenciar mientras lo uso», and the quiet schedule

#### Scenario: The about section

- **GIVEN** a hub with the update check on
- **WHEN** the owner opens «Acerca de twb»
- **THEN** it shows the hub's version, with a link to its release notes when the release has them, and the «Buscar actualizaciones» switch
