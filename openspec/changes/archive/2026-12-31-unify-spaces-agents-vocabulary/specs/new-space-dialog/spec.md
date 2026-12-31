# Spec Delta

## MODIFIED Requirements

### Requirement: The other ways to open sit in one row under the search

The first screen of «Nuevo espacio» and «Nuevo agente» SHALL show, under the search field and above the folder list, one row with three buttons: «Otra carpeta», «Temporal», and «Vacío» in «Nuevo espacio» or «Terminal» in «Nuevo agente». «Otra carpeta» SHALL open a step that browses a machine to open a folder not in the list or make a new one; «Temporal» SHALL open in a temporary folder, «Vacío» an empty space, and «Terminal» a window with only a shell. The folder list SHALL hold only folders.

#### Scenario: The row in «Nuevo espacio»

- **GIVEN** the machine «linux-box» with the added folders «proyectos» (with subfolders) and «dotfiles»
- **WHEN** the owner opens «Nuevo espacio», with «linux-box» the only machine
- **THEN** after the launch choices comes the search field, then the row «Otra carpeta», «Temporal», «Vacío», then the groups «proyectos» and «Sueltas»
- **AND** no row of the folder list is «Nueva carpeta…» or «Carpeta temporal»

#### Scenario: The row in «Nuevo agente»

- **GIVEN** the space «shop» open on «linux-box», which has added folders
- **WHEN** the owner opens «Nuevo agente» on «shop»
- **THEN** the row under the search shows «Otra carpeta», «Temporal» and «Terminal»

#### Scenario: Each button does what it did before

- **GIVEN** «Nuevo espacio» open on «linux-box»
- **WHEN** the owner presses «Otra carpeta», «Temporal» or «Vacío»
- **THEN** the dialog shows the step that browses «linux-box» from the home folder, opens a space in a temporary folder, or opens an empty space, as «Carpeta temporal» and «Espacio vacío» did

#### Scenario: The full name for a screen reader

- **GIVEN** «Nuevo espacio» open
- **WHEN** a screen reader reads the row
- **THEN** it reads the buttons as «Otra carpeta», «Carpeta temporal» and «Espacio vacío»

### Requirement: The folder settings open from the dialog's header

The dialog's header SHALL hold a gear button named «Gestionar carpetas» on the first screen of «Nuevo espacio» and «Nuevo agente». It SHALL close the dialog and open Ajustes › Carpetas on the dialog's machine. When the dialog offers several machines, it SHALL open there on the machine of the open window, or on the first connected one with none open; that screen lets the owner choose another.

#### Scenario: Managing the folders of the machine

- **GIVEN** the machines «linux-box» and «mac», and «Nuevo espacio» opened from the «⋯» of «mac»
- **WHEN** the owner presses «Gestionar carpetas»
- **THEN** the dialog closes and Ajustes › Carpetas opens with «mac» chosen

#### Scenario: Several machines in the dialog

- **GIVEN** the machines «linux-box» and «mac» connected, a window of «mac» open, and «Nuevo espacio» opened from the list's head
- **WHEN** the owner presses «Gestionar carpetas»
- **THEN** Ajustes › Carpetas opens with «mac» chosen

### Requirement: «Abrir esta» adds the folder shown and opens it

The «Otra carpeta» step SHALL have an «Abrir esta» button that takes the folder its explorer shows, as it is on the disk. A folder that is not among the machine's folders SHALL become one of them, with its own name (without the leading dots of a hidden folder), as if added in Ajustes › Carpetas, on every device. It SHALL then open as that folder picked from the list does: in a space, in a new agent of the space from «Nuevo agente», and asking first where Claude starts when it is a git repo.

#### Scenario: Opening a folder that is not in the list

- **GIVEN** «Nuevo espacio» on «linux-box», whose added folders do not include `~/work/shop`, a folder on its disk that is not a git repo
- **WHEN** the owner presses «Otra carpeta», browses to `~/work/shop` and presses «Abrir esta»
- **THEN** the space «shop» opens in `~/work/shop`, running the machine's command
- **AND** «shop» is among the loose folders of «linux-box», in «Nuevo espacio» and in Ajustes › Carpetas, on every device

#### Scenario: A hidden folder

- **GIVEN** `~/.claude` on the disk, not among the added folders, and no added folder named «claude»
- **WHEN** the owner browses to `~/.claude` in «Otra carpeta» and presses «Abrir esta»
- **THEN** the space «claude» opens in `~/.claude`, and «claude» of `~/.claude` is among the machine's loose folders

#### Scenario: A hidden folder inside a folder with subfolders

- **GIVEN** the folder «p» of `~/Proyectos` with subfolders, `~/Proyectos/.config` on the disk, and no added folder named «config»
- **WHEN** the owner browses to `~/Proyectos/.config` in «Otra carpeta» and presses «Abrir esta»
- **THEN** the space «config» opens in `~/Proyectos/.config`, and «config» of `~/Proyectos/.config` is among the machine's loose folders

#### Scenario: From «Nuevo agente»

- **GIVEN** «Nuevo agente» on the space «api» of «linux-box», and `~/work/shop` not among its added folders
- **WHEN** the owner presses «Otra carpeta», browses to `~/work/shop` and presses «Abrir esta»
- **THEN** a new window of «api» opens in `~/work/shop`, and «shop» is among the machine's folders

#### Scenario: A git repo asks where Claude starts

- **GIVEN** `~/work/shop` is a git repo and not among the added folders
- **WHEN** the owner presses «Abrir esta» on it
- **THEN** «shop» is among the machine's folders and the dialog asks where Claude starts, as when «shop» is picked from the list

#### Scenario: A file selected in the explorer

- **GIVEN** the «Otra carpeta» step on `~/work/shop`, with `README.md` selected and its preview shown
- **WHEN** the owner presses «Abrir esta»
- **THEN** the folder opened and added is `~/work/shop`

#### Scenario: A path typed and not opened yet

- **GIVEN** the «Otra carpeta» step on `~`, with `~/work/shop` typed in its path field and not opened
- **WHEN** the owner presses «Abrir esta»
- **THEN** the explorer opens `~/work/shop` first, and that folder is the one added and opened

### Requirement: The launch choices come before what launches with one tap

The first screen of «Nuevo espacio» and «Nuevo agente» and the repo step SHALL show the agent selector and «Saltarse los permisos» first, right under the title, and only «Saltarse los permisos» on a machine whose «Comando al abrir» starts no agent. The first screen SHALL have no footer, and the repo step's SHALL hold only «Atrás». The other steps that launch SHALL keep the launch choices in their footer, before the button that launches.

#### Scenario: The top of «Nuevo espacio»

- **GIVEN** «Nuevo espacio» open on a machine with added folders, whose «Comando al abrir» is `claude`
- **WHEN** the owner looks at it from top to bottom
- **THEN** the agent selector and «Saltarse los permisos» come right under the title, before the search field
- **AND** nothing comes after the folder list

#### Scenario: The top of «Nuevo agente»

- **GIVEN** the space «shop» open on a machine whose «Comando al abrir» is `claude`
- **WHEN** the owner opens «Nuevo agente» on «shop»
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

### Requirement: «Nuevo espacio» offers the folders of every connected machine

Opened from the list's head, the empty list or «Acciones», «Nuevo espacio» SHALL list the added folders of every connected machine, with one search over all of them. The folders of one name on several machines SHALL be one row, wherever each machine keeps its own. With several machines, each row and each folder with subfolders SHALL say in a badge its machine, or how many have it on their disk. «Nuevo agente» SHALL offer only the folders of its space's machine.

#### Scenario: The same folder on two machines

- **GIVEN** «shop» inside «projects» on «linux-box» and on «mac», both connected
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** there is one «projects» and one «shop» in it, both with the badge «2 máquinas»

#### Scenario: The same folder kept in different places

- **GIVEN** «shop» inside «projects» on «linux-box», and «shop» added on its own on «mac»
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** «shop» shows once, under «projects», with the badge «2 máquinas»

#### Scenario: A shared folder gone from one disk

- **GIVEN** «shop» added on «linux-box» and on «mac», and gone from the disk of «mac»
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** its badge says «linux-box», where picking it opens it

#### Scenario: Two folders of one name on the same machine

- **GIVEN** «shop» inside «projects» and inside «clients», both on «linux-box»
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** each one keeps its row, since they are two folders of that machine

#### Scenario: A machine without connection

- **GIVEN** «linux-box» connected and «mac» without connection
- **WHEN** the owner opens «Nuevo espacio»
- **THEN** it lists only the folders of «linux-box»

#### Scenario: «Nuevo agente»

- **GIVEN** the space «shop» on «linux-box», with «mac» connected too
- **WHEN** the owner opens «Nuevo agente» on «shop»
- **THEN** it lists only the folders of «linux-box», with no badge
