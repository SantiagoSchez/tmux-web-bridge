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

«Máquinas» SHALL hold only the machines and «Conexión con las máquinas». The list's look and the machines' load SHALL be in «Apariencia»; the Claude accounts, their machines, the account switch, the status line's limits and the window titles in «Claude Code»; the Gemini accounts, the machines with agy and their warning thresholds in «Antigravity»; the hub's version and the update check in «Acerca de twb»; this device's notifications, with the quiet schedule, in «Notificaciones».

#### Scenario: The Claude Code section

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Claude Code»
- **THEN** it shows «Cuentas de Claude», «Máquinas con Claude Code», «Cambio automático de cuenta», «Límites en la status line» and «Título de las ventanas a partir del primer prompt», and «Máquinas» shows none of them

#### Scenario: The Antigravity section

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Antigravity»
- **THEN** it shows «Cuentas de Gemini» with «Añadir una cuenta de Gemini», «Máquinas con agy», and «Aviso de límites» with the Gemini 5-hour and weekly thresholds

#### Scenario: The notifications section

- **GIVEN** «Ajustes» open on a device with notifications on
- **WHEN** the owner opens «Notificaciones»
- **THEN** it shows this device's notifications with «Enviar prueba» and «Silenciar mientras lo uso», and the quiet schedule

#### Scenario: The about section

- **GIVEN** a hub with the update check on
- **WHEN** the owner opens «Acerca de twb»
- **THEN** it shows the hub's version, with a link to its release notes when the release has them, and the «Buscar actualizaciones» switch

## ADDED Requirements

### Requirement: The agent sections share one structure

«Claude Code» and «Antigravity» SHALL show the same cards in the same order: the agent's accounts («Cuentas de Claude», «Cuentas de Gemini»), its machines («Máquinas con Claude Code», «Máquinas con agy»), each with the account it is on or «Sin sesión», its limit thresholds («Cambio automático de cuenta», «Aviso de límites»), both labelled «Límite de 5 h» and «Límite semanal», and last what only that agent has.

#### Scenario: The automatic switch of each machine

- **GIVEN** the automatic switch is on for `dev-box`
- **WHEN** the owner opens «Claude Code»
- **THEN** «Máquinas con Claude Code» lists `dev-box` with its account and its automatic-switch switch on, and «Cambio automático de cuenta» shows only its two thresholds

### Requirement: Both agents' accounts show the same details and actions

Each account of «Cuentas de Claude» and «Cuentas de Gemini» SHALL show its alias, its plan, its email when the alias differs, «Necesita iniciar sesión», why its use could not be read, and «En uso en» with its machines or «Sin usar en ninguna máquina». It SHALL offer «Usar aquí», «Usar en una máquina…», «Renombrar», its login button and «Quitar del hub». Each card SHALL end with its agent's add button.

#### Scenario: The same card for both agents' accounts

- **GIVEN** the hub keeps the Claude Code account «work», on `dev-box`, and the Gemini account «personal», on no machine
- **WHEN** the owner opens «Claude Code» and then «Antigravity»
- **THEN** «work» shows «En uso en» `dev-box` and «personal» «Sin usar en ninguna máquina», each with «Usar en una máquina…», «Renombrar» and «Quitar del hub», and each card ends with its add button

#### Scenario: What only one agent has

- **GIVEN** the hub keeps two spare logins of «work» and a pending switch of `dev-box` to «personal»
- **WHEN** the owner opens both sections
- **THEN** «work» shows `·2` and «Añadir una sesión de esta cuenta», and «personal» shows the pending switch with «Reiniciar agy»
