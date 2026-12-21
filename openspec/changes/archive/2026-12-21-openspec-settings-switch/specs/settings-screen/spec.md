# Spec Delta

## ADDED Requirements

### Requirement: The OpenSpec section turns OpenSpec on and off

«OpenSpec» SHALL hold one switch, «Mostrar OpenSpec», under «En todos los dispositivos», on until the owner turns it off. Its explanation SHALL say what it shows and that the lines and buttons show only in repositories with `.claude/ka.json`. A change of the switch SHALL reach every device of the hub.

#### Scenario: A hub that never changed it

- **GIVEN** a hub updated from a version without the OpenSpec setting
- **WHEN** the owner opens «Ajustes › OpenSpec»
- **THEN** «Mostrar OpenSpec» is on

#### Scenario: Turned off on one device

- **GIVEN** the panel open on a computer and on a phone, with «Mostrar OpenSpec» on
- **WHEN** the owner turns it off on the computer
- **THEN** the phone's «Ajustes › OpenSpec» shows it off, and its row «Desactivado»

## MODIFIED Requirements

### Requirement: The sections come in blocks by topic

«Ajustes» SHALL list its sections in four blocks, in this order: «Apariencia», «Notificaciones», «Atajos», «Teclas»; «Máquinas», «Carpetas», «Claude Code», «Antigravity», «OpenSpec», «Dictado», «Automatizaciones», «Mensajes entre agentes»; a block titled «Conectores» with «Trello», «GitHub», «Extensión», «Ruta de estado»; «Acerca de twb» and «Cuenta». «Cuenta» SHALL show only with a password login.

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

#### Scenario: The OpenSpec section

- **WHEN** the owner opens «Ajustes»
- **THEN** «OpenSpec» shows in the second block, right after «Antigravity» and before «Dictado»

### Requirement: A page splits this device's settings from every device's

A section that mixes settings of this device and of every device SHALL show them under «En este dispositivo» first and «En todos los dispositivos» after. A section of switches and choices that all apply to every device («Teclas», «Claude Code», «OpenSpec», «Dictado», «Acerca de twb») SHALL show «En todos los dispositivos» once at its top. A section of what the hub keeps (machines, folders, automations, connectors, the login) SHALL show no label.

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

### Requirement: Each row shows its icon and a short value

Each section's row SHALL show an icon and the section's name. «Apariencia» SHALL show the theme at its right («Oscuro», «Claro» or «Sistema»), «Máquinas» how many machines the hub has, «OpenSpec» and «Dictado» «Activado» or «Desactivado», and «Acerca de twb» the hub's version, or «Nueva: <version>» while the update check is on and has found a newer release. The other rows SHALL show no value.

#### Scenario: The values of the rows

- **GIVEN** the light theme on this device, a hub with 3 machines, OpenSpec on, dictation off and the hub on version 1.42.2 with no newer release
- **WHEN** the owner opens «Ajustes»
- **THEN** «Apariencia» shows «Claro», «Máquinas» «3», «OpenSpec» «Activado», «Dictado» «Desactivado» and «Acerca de twb» «1.42.2»

#### Scenario: A newer release

- **GIVEN** the hub on version 1.42.2 and release 1.43.0 out
- **WHEN** the owner opens «Ajustes»
- **THEN** «Acerca de twb» shows «Nueva: 1.43.0»

#### Scenario: A newer release with the check off

- **GIVEN** the hub on version 1.42.2, whose check found release 1.43.0 before the owner turned «Buscar actualizaciones» off
- **WHEN** the owner opens «Ajustes»
- **THEN** «Acerca de twb» shows «1.42.2»
