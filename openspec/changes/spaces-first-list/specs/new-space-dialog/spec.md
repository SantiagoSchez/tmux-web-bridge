# Spec Delta

## ADDED Requirements

### Requirement: «Nuevo espacio» offers the folders of every connected machine

Opened from the list's head, the empty list or «Acciones», «Nuevo espacio» SHALL list the added folders of every connected machine, in the machines' order, with one search over all of them. With several machines, each folder with subfolders and each folder row SHALL carry its machine's badge. Picking a folder SHALL open it on its machine. The folders of a machine without connection SHALL NOT be offered. «Nueva ventana» SHALL offer only those of its space's machine.

#### Scenario: The same folder on two machines

- **GIVEN** «shop» among the folders of «linux-box» and of «mac», both connected
- **WHEN** the owner opens «Nuevo espacio» and types «shop»
- **THEN** «shop» shows twice, with the badges «linux-box» and «mac», and picking the second opens the space on «mac»

#### Scenario: A machine without connection

- **GIVEN** «linux-box» connected and «mac» without connection
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** it lists only the folders of «linux-box»

#### Scenario: «Nueva ventana»

- **GIVEN** the space «shop» on «linux-box», with «mac» connected too
- **WHEN** the owner opens «Nueva ventana» on «shop»
- **THEN** it lists only the folders of «linux-box», with no badge

#### Scenario: A folder of one machine taken out

- **GIVEN** «dotfiles» among the folders of «linux-box» and of «mac»
- **WHEN** the owner presses the «⋯» of the one with the badge «mac» and then «Quitar de la lista»
- **THEN** «dotfiles» of «mac» leaves the list and that of «linux-box» stays

### Requirement: The machine is asked when no folder gives it

With several machines in the dialog, «Otra carpeta», «Temporal» and «Vacío» SHALL first show a step, «¿En qué máquina?», that lists them; choosing one SHALL go on as with that machine alone. «Atrás», Escape, a tap outside and the phone's back button SHALL go back to the folder list with the search as it was. With one machine the step SHALL NOT show.

#### Scenario: A temporary space

- **GIVEN** «Nuevo espacio» open with «linux-box» and «mac»
- **WHEN** the owner presses «Temporal» and chooses «mac»
- **THEN** a space opens in a temporary folder of «mac», with the agent chosen in the dialog

#### Scenario: Another folder

- **GIVEN** «Nuevo espacio» open with «linux-box» and «mac»
- **WHEN** the owner presses «Otra carpeta» and chooses «linux-box»
- **THEN** the step that browses «linux-box» shows, from its home folder

#### Scenario: Going back

- **GIVEN** the step «¿En qué máquina?» on a phone, with «sho» typed in the search before
- **WHEN** the owner presses the phone's back button
- **THEN** the folder list shows again with «sho» in the search, and the dialog stays open

#### Scenario: Only one machine connected

- **GIVEN** «linux-box» connected and «mac» without connection
- **WHEN** the owner presses «Temporal» in «Nuevo espacio»
- **THEN** the space opens on «linux-box» without asking

### Requirement: The search never picks a machine by itself

Pressing Enter in the search SHALL open the folder named as typed, or the only one left. When folders of that name are on several machines, it SHALL open none and leave the list for the owner to choose. While a machine's folders are still loading, it SHALL open none either, since that machine may have the name too, and SHALL say so when it would have opened one.

#### Scenario: One folder with that name

- **GIVEN** «api» only among the folders of «linux-box»
- **WHEN** the owner types «api» and presses Enter
- **THEN** «api» opens on «linux-box»

#### Scenario: The name is on two machines

- **GIVEN** «shop» among the folders of «linux-box» and of «mac»
- **WHEN** the owner types «shop» and presses Enter
- **THEN** nothing opens, and both rows stay in the list

#### Scenario: A machine still loading

- **GIVEN** «api» among the folders of «linux-box», and «mac», whose folders have not arrived yet
- **WHEN** the owner types «api» and presses Enter
- **THEN** nothing opens, and a notice says «Faltan carpetas por cargar: elige una de la lista o espera»
- **AND** picking the row of «api» opens it at once

### Requirement: A machine that does not answer does not hold the dialog

With several machines, each one's folders SHALL show as soon as they arrive. When a machine's folders cannot be read, the dialog SHALL stay open with the others and say whose are missing.

#### Scenario: A slow machine

- **GIVEN** «linux-box» answers at once and «mac» takes some seconds
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** the folders of «linux-box» can be picked while a line says that more are loading

#### Scenario: A machine that fails

- **GIVEN** the folders of «mac» cannot be read
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** the folders of «linux-box» show, with the line «No se han podido leer las carpetas de mac.»

### Requirement: A dialog with no folder says so

With no search typed and no folder in any of its machines, the dialog SHALL keep its first screen with the row «Otra carpeta», «Temporal» and «Vacío», and say «Ninguna máquina conectada tiene carpetas.» when it offers several machines.

#### Scenario: Two machines without folders

- **GIVEN** «linux-box» and «mac» connected, with no added folder
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** the dialog shows the row of buttons and «Ninguna máquina conectada tiene carpetas.»

### Requirement: One agent selector serves several machines

In a dialog with several machines, the agent selector SHALL show while the «Comando al abrir» of any of them starts an agent. The agent it shows SHALL be the one launched on those machines, and the others SHALL run their command as it is. Until the owner picks one, it SHALL propose the agent of the machine of the open window, or of the first machine that starts one.

#### Scenario: Machines with different commands

- **GIVEN** «Nuevo espacio» open with «linux-box», whose «Comando al abrir» is `claude`, and «mac», whose command is `nvim`
- **WHEN** the owner chooses Antigravity and then a folder of «mac» that is not a git repository
- **THEN** the space opens on «mac» running `nvim`, and the same choice on a folder of «linux-box» runs Antigravity

#### Scenario: The agent proposed

- **GIVEN** «linux-box», where Claude Code was launched last, and «mac», where Antigravity was, with a window of «mac» open
- **WHEN** the owner opens «Nuevo espacio» from the list's head
- **THEN** the selector shows Antigravity, and a folder of either machine that is not a git repository launches it

## MODIFIED Requirements

### Requirement: The other ways to open sit in one row under the search

The first screen of «Nuevo espacio» and «Nueva ventana» SHALL show, under the search field and above the folder list, one row with three buttons: «Otra carpeta», «Temporal», and «Vacío» in «Nuevo espacio» or «Vacía» in «Nueva ventana». «Otra carpeta» SHALL open a step that browses a machine to open a folder not in the list or make a new one; «Temporal» and «Vacío» or «Vacía» SHALL do what «Carpeta temporal» and «Espacio vacío» or «Ventana vacía» did. The folder list SHALL hold only folders.

#### Scenario: The row in «Nuevo espacio»

- **GIVEN** the machine «linux-box» with the added folders «proyectos» (with subfolders) and «dotfiles»
- **WHEN** the owner opens «Nuevo espacio», with «linux-box» the only machine
- **THEN** after the launch choices comes the search field, then the row «Otra carpeta», «Temporal», «Vacío», then the groups «proyectos» and «Sueltas»
- **AND** no row of the folder list is «Nueva carpeta…» or «Carpeta temporal»

#### Scenario: The row in «Nueva ventana»

- **GIVEN** the space «shop» open on «linux-box», which has added folders
- **WHEN** the owner opens «Nueva ventana» on «shop»
- **THEN** the row under the search shows «Otra carpeta», «Temporal» and «Vacía»

#### Scenario: Each button does what it did before

- **GIVEN** «Nuevo espacio» open on «linux-box»
- **WHEN** the owner presses «Otra carpeta», «Temporal» or «Vacío»
- **THEN** the dialog shows the step that browses «linux-box» from the home folder, opens a space in a temporary folder, or opens an empty space, as «Carpeta temporal» and «Espacio vacío» did

#### Scenario: The full name for a screen reader

- **GIVEN** «Nuevo espacio» open
- **WHEN** a screen reader reads the row
- **THEN** it reads the buttons as «Otra carpeta», «Carpeta temporal» and «Espacio vacío»

### Requirement: The folder settings open from the dialog's header

The dialog's header SHALL hold a gear button named «Gestionar carpetas» on the first screen of «Nuevo espacio» and «Nueva ventana». It SHALL close the dialog and open Ajustes › Carpetas on the dialog's machine. When the dialog offers several machines, it SHALL open there on the machine of the open window, or on the first connected one with none open; that screen lets the owner choose another.

#### Scenario: Managing the folders of the machine

- **GIVEN** the machines «linux-box» and «mac», and «Nuevo espacio» opened from the «⋯» of «mac»
- **WHEN** the owner presses «Gestionar carpetas»
- **THEN** the dialog closes and Ajustes › Carpetas opens with «mac» chosen

#### Scenario: Several machines in the dialog

- **GIVEN** the machines «linux-box» and «mac» connected, a window of «mac» open, and «Nuevo espacio» opened from the list's head
- **WHEN** the owner presses «Gestionar carpetas»
- **THEN** Ajustes › Carpetas opens with «mac» chosen

### Requirement: The launch choices come before what launches with one tap

The first screen of «Nuevo espacio» and «Nueva ventana» and the repo step SHALL show the agent selector and «Saltarse los permisos» first, right under the title, and only «Saltarse los permisos» on a machine whose «Comando al abrir» starts no agent. The first screen SHALL have no footer, and the repo step's SHALL hold only «Atrás». The other steps that launch SHALL keep the launch choices in their footer, before the button that launches.

#### Scenario: The top of «Nuevo espacio»

- **GIVEN** «Nuevo espacio» open on a machine with added folders, whose «Comando al abrir» is `claude`
- **WHEN** the owner looks at it from top to bottom
- **THEN** the agent selector and «Saltarse los permisos» come right under the title, before the search field
- **AND** nothing comes after the folder list

#### Scenario: The top of «Nueva ventana»

- **GIVEN** the space «shop» open on a machine whose «Comando al abrir» is `claude`
- **WHEN** the owner opens «Nueva ventana» on «shop»
- **THEN** the agent selector and «Saltarse los permisos» come right under the title, before the search field

#### Scenario: A machine without an agent command

- **GIVEN** «Nuevo espacio» open on a machine whose «Comando al abrir» is `nvim`
- **WHEN** the owner looks at the top of the dialog
- **THEN** it shows «Saltarse los permisos» before the search field, and no agent selector

#### Scenario: The repo step

- **GIVEN** «Nuevo espacio» on a machine whose «Comando al abrir» is `claude`, with the folder «shop», a git repository
- **WHEN** the owner chooses «shop»
- **THEN** the step shows the agent selector and «Saltarse los permisos» right under the title, before «Sin worktree»
- **AND** its footer holds only «Atrás»

#### Scenario: The agent chosen on the first screen reaches the repo step

- **GIVEN** «Nuevo espacio» on a machine whose «Comando al abrir» is `claude`, with the folder «shop», a git repository
- **WHEN** the owner chooses Antigravity on the first screen and then «shop»
- **THEN** the repo step shows Antigravity chosen

#### Scenario: A step that launches with a button

- **GIVEN** «Nuevo espacio» open on a machine whose «Comando al abrir» is `claude`
- **WHEN** the owner presses «Otra carpeta»
- **THEN** the agent selector and «Saltarse los permisos» are in the step's footer, before «Abrir esta»
