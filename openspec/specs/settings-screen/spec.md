# settings-screen Specification

## Purpose
How the panel's «Ajustes» is laid out and navigated on a phone and on a computer: which sections it has, in which blocks and order, what each section's row shows, and how a section opens and closes.

## Requirements

### Requirement: The settings fill the phone's screen

On a phone, «Ajustes» SHALL take the whole screen, with no grip and no drag down to close it. Its list SHALL have a round close button at the top left and a large title «Ajustes» that moves into the top bar once the list scrolls past it.

#### Scenario: Opening the settings on a phone

- **GIVEN** the panel on a phone
- **WHEN** the owner chooses «Ajustes» in the «Más» menu of the top bar
- **THEN** «Ajustes» covers the whole screen, with a close button and the large title «Ajustes»

#### Scenario: Scrolling the list

- **GIVEN** «Ajustes» open on a phone
- **WHEN** the owner scrolls the list until the large title leaves the screen
- **THEN** «Ajustes» shows small in the top bar, and the close button stays where it was

#### Scenario: No drag to close

- **GIVEN** «Ajustes» open on a phone
- **WHEN** the owner drags its top down
- **THEN** «Ajustes» stays open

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

### Requirement: Each section's settings are in that section

«Máquinas» SHALL hold only the machines and «Conexión con las máquinas». The list's look and the machines' load SHALL be in «Apariencia»; the Claude accounts, their machines, the account switch, the status line's limits and the window titles in «Claude Code»; the Gemini accounts, the machines with agy and their warning thresholds in «Antigravity»; the hub's version and the update check in «Acerca de twb»; this device's notifications, with the quiet schedule, in «Notificaciones».

#### Scenario: The Claude Code section

- **GIVEN** «Ajustes» open
- **WHEN** the owner opens «Claude Code»
- **THEN** it shows «Cuentas de Claude», «Máquinas con Claude Code», «Cambio automático de cuenta», «Límites en la status line» and «Título de los agentes a partir del primer prompt», and «Máquinas» shows none of them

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

### Requirement: Each setting is a card

Inside a section, on a phone and on a computer, each setting SHALL show as a rounded card set apart from the page's background, with its name and its switch, when it has one, on the same row and its explanation under the name.

#### Scenario: A setting with a switch

- **GIVEN** «Ajustes» open on the «Claude Code» section
- **WHEN** the owner looks at «Límites en la status line»
- **THEN** it is a card with the name and the switch on one row and the explanation under the name

### Requirement: Each row shows its icon and a short value

Each section's row SHALL show an icon and the section's name. «Apariencia» SHALL show the theme at its right («Oscuro», «Claro» or «Sistema»), «Máquinas» how many machines the hub has, «Mensajes entre agentes» how many permissions its page lists or «Ninguna», «OpenSpec» and «Dictado» «Activado» or «Desactivado», and «Acerca de twb» the hub's version, or «Nueva: <version>» while the update check is on and has found a newer release. The other rows SHALL show no value.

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

#### Scenario: The permissions between agents

- **GIVEN** two spaces allowed to message each other and one orchestrator with the team permission
- **WHEN** the owner opens «Ajustes»
- **THEN** «Mensajes entre agentes» shows «2»

### Requirement: A section opens as a page of its own on the phone

On a phone, tapping a section's row SHALL open the section as a full-screen page that slides in from the right, with a round back button at the top left and the section's name as its large title. Going back SHALL slide the page out to the right and show the list where it was scrolled. With reduced motion asked for by the system, the page SHALL show and leave without sliding.

#### Scenario: Opening a section

- **GIVEN** «Ajustes» open on a phone, its list scrolled down to «Dictado»
- **WHEN** the owner taps «Dictado»
- **THEN** the «Dictado» page slides in from the right with a back button and the large title «Dictado»

#### Scenario: Back to the list

- **GIVEN** the «Dictado» page open from a list scrolled down to it
- **WHEN** the owner taps the back button
- **THEN** the page slides out and the list shows, still scrolled down to «Dictado»

### Requirement: Back leaves a section before it closes the settings

On a phone, the phone's back button and Escape SHALL take a section's page back to the list, and only from the list SHALL they close «Ajustes». The close button of the list SHALL close «Ajustes».

#### Scenario: The phone's back button on a section

- **GIVEN** the «Máquinas» page open on a phone
- **WHEN** the owner presses the phone's back button
- **THEN** the list of sections shows and «Ajustes» stays open

#### Scenario: The phone's back button on the list

- **GIVEN** the list of sections open on a phone
- **WHEN** the owner presses the phone's back button
- **THEN** «Ajustes» closes and the page under it shows

### Requirement: A way into a section opens its page

A control elsewhere in the panel that leads to a section (the folders of «Nuevo espacio», «Cambiarlo en Atajos» in «Dictado») SHALL open that section's page; on a phone, back from it SHALL show the list of sections.

#### Scenario: Folders from «Nuevo espacio» on a phone

- **GIVEN** «Nuevo espacio» open on a phone
- **WHEN** the owner taps the gear that opens the machine's folders
- **THEN** the «Carpetas» page shows, and back from it shows the list of sections

#### Scenario: The dictation shortcut

- **GIVEN** the «Dictado» page open
- **WHEN** the owner taps «Cambiarlo en Atajos»
- **THEN** the «Atajos» page shows

### Requirement: The settings on a computer keep the sections at the side

On a computer, «Ajustes» SHALL stay a wide card with the column of sections on the left and the chosen section on the right. The column SHALL show the same blocks, order and icons as the phone's list, and the section shown first SHALL be «Apariencia».

#### Scenario: Opening the settings on a computer

- **GIVEN** the panel on a computer
- **WHEN** the owner opens «Ajustes»
- **THEN** the column shows the sections in their blocks with their icons, and «Apariencia» is shown on the right

### Requirement: Logging out from the settings asks first

With a password login, «Ajustes» SHALL end with a red row «Cerrar sesión», on the phone's list and at the foot of a computer's column. Tapping it SHALL ask for confirmation, and only on confirmation SHALL it log this device out.

#### Scenario: Confirming

- **GIVEN** a password login and «Ajustes» open
- **WHEN** the owner taps «Cerrar sesión» and confirms
- **THEN** this device is logged out and shows the login screen

#### Scenario: Cancelling

- **GIVEN** a password login and «Ajustes» open
- **WHEN** the owner taps «Cerrar sesión» and cancels
- **THEN** the device stays logged in and «Ajustes» stays open

#### Scenario: No password

- **GIVEN** the panel reached through the private network, with no password
- **WHEN** the owner opens «Ajustes»
- **THEN** there is no «Cerrar sesión» row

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

### Requirement: A change in one tab keeps those made in the others

When the owner changes a setting of the device in one tab of the web app, the browser SHALL keep the settings changed meanwhile in its other tabs. For each setting, the last change made in any tab SHALL be the one kept. A change the browser refuses to store SHALL hold in its tab, and be stored with the next one made there.

#### Scenario: A tab open since before the change

- **GIVEN** two tabs of the web app open in one browser
- **WHEN** the owner chooses the light theme in the first one, and then folds «Máquinas» in the second one
- **THEN** a tab opened afterwards shows the light theme and «Máquinas» folded

#### Scenario: The browser refuses to store a change

- **GIVEN** two tabs of the web app open in one browser with «Silenciar mientras lo uso» on, and no room left in the browser's storage
- **WHEN** the owner turns it off in the first one, which cannot store it, and then, with room again, chooses the light theme in the second one
- **THEN** the first one still shows the switch off and does not tell the hub that the owner is there
