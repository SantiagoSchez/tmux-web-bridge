# new-space-dialog Specification

## Purpose

How «Nuevo espacio» and «Nueva ventana» are laid out, so that the folder list, of every connected machine in the first, stays the main thing to pick from, how the machine of a new space is chosen, and how an added folder is taken out of a machine's list from that dialog.

## Requirements

### Requirement: The other ways to open sit in one row under the search

The first screen of «Nuevo espacio» and «Nueva ventana» SHALL show, under the search field and above the folder list, one row with three buttons: «Otra carpeta», «Temporal», and «Vacío» in «Nuevo espacio» or «Vacía» in «Nueva ventana». «Otra carpeta» SHALL open a step that browses the machine to open a folder not in the list or make a new one; «Temporal» and «Vacío» or «Vacía» SHALL do what «Carpeta temporal» and «Espacio vacío» or «Ventana vacía» did. The folder list SHALL hold only folders.

#### Scenario: The row in «Nuevo espacio»

- **GIVEN** the machine «linux-box» with the added folders «proyectos» (with subfolders) and «dotfiles»
- **WHEN** the owner opens «Nuevo espacio» on «linux-box»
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

The dialog's header SHALL hold a gear button named «Gestionar carpetas» on the first screen of «Nuevo espacio» and «Nueva ventana». It SHALL close the dialog and open Ajustes › Carpetas on the dialog's machine.

#### Scenario: Managing the folders of the machine

- **GIVEN** the machines «linux-box» and «mac», and «Nuevo espacio» open on «mac»
- **WHEN** the owner presses «Gestionar carpetas»
- **THEN** the dialog closes and Ajustes › Carpetas opens with «mac» chosen

### Requirement: An added folder can be taken out of the list from the dialog

On the first screen, every added folder SHALL carry a «⋯» button: a folder with subfolders in its header, a loose folder in its row, also when it is gone from the disk. It SHALL open a step with «Quitar de la lista», which takes the folder out of the machine's added folders, as Ajustes › Carpetas does, and SHALL NOT touch the disk. A subfolder SHALL NOT carry it.

#### Scenario: Removing a loose folder

- **GIVEN** «Nuevo espacio» open on «linux-box», with the loose folder «dotfiles»
- **WHEN** the owner presses its «⋯» and then «Quitar de la lista»
- **THEN** the dialog goes back to the folder list, which no longer shows «dotfiles»
- **AND** «dotfiles» is no longer among the folders of «linux-box» in Ajustes › Carpetas, on every device
- **AND** the folder is still on the disk of «linux-box»

#### Scenario: Removing a folder with subfolders

- **GIVEN** «Nuevo espacio» open on «linux-box», with the folder «proyectos» (with subfolders «shop» and «api»)
- **WHEN** the owner presses the «⋯» in the header of «proyectos» and then «Quitar de la lista»
- **THEN** the list no longer shows «proyectos», «shop» or «api»
- **AND** the folders «proyectos», «shop» and «api» are still on the disk

#### Scenario: Removing a folder that is gone from the disk

- **GIVEN** the loose folder «old-app», shown as «no está» because its folder was deleted from the disk
- **WHEN** the owner presses its «⋯» and then «Quitar de la lista»
- **THEN** the list no longer shows «old-app»

#### Scenario: A subfolder has no «⋯»

- **GIVEN** the folder «proyectos» with subfolders «shop» and «api»
- **WHEN** «Nuevo espacio» shows it
- **THEN** the rows «shop» and «api» carry no «⋯» button

#### Scenario: Going back without removing

- **GIVEN** the step of «dotfiles» opened from its «⋯», with «dot» typed in the search before
- **WHEN** the owner presses «Atrás»
- **THEN** the folder list shows again with «dot» in the search, and «dotfiles» is still there

#### Scenario: Escape or a tap outside goes back to the list

- **GIVEN** the step of «dotfiles» opened from its «⋯», with «dot» typed in the search before
- **WHEN** the owner presses Escape, taps outside the dialog, or drags the step down on a phone
- **THEN** the folder list shows again with «dot» in the search, and the dialog stays open

#### Scenario: The phone's back button goes back to the list

- **GIVEN** the step of «dotfiles» opened from its «⋯» on a phone, with «dot» typed in the search before
- **WHEN** the owner presses the phone's back button
- **THEN** the folder list shows again with «dot» in the search, and the dialog stays open
- **AND** a second press of the back button closes the dialog

#### Scenario: No connection to the hub

- **GIVEN** the step of «dotfiles» open while the panel has no connection to the hub
- **WHEN** the owner presses «Quitar de la lista»
- **THEN** an error says that there is no connection, and «dotfiles» stays in the list and among the machine's folders

#### Scenario: Removing the last folder

- **GIVEN** «Nuevo espacio» open on «linux-box», whose only added folder is «dotfiles»
- **WHEN** the owner removes «dotfiles» from the list
- **THEN** the dialog stays open on the first screen, with the row «Otra carpeta», «Temporal», «Vacío» and a line that says the machine has no folders

### Requirement: «Abrir esta» adds the folder shown and opens it

The «Otra carpeta» step SHALL have an «Abrir esta» button that takes the folder its explorer shows, as it is on the disk. A folder that is not among the machine's folders SHALL become one of them, with its own name (without the leading dots of a hidden folder), as if added in Ajustes › Carpetas, on every device. It SHALL then open as that folder picked from the list does: in a space, in a new window of the space from «Nueva ventana», and asking first where Claude starts when it is a git repo.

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

#### Scenario: From «Nueva ventana»

- **GIVEN** «Nueva ventana» on the space «api» of «linux-box», and `~/work/shop` not among its added folders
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

### Requirement: A folder already of the machine opens without changing the list

«Abrir esta» on a folder that already is one of the machine's loose folders, or a folder inside one of its folders with subfolders that the list offers (not a hidden one), SHALL open it as the list does. On the folder of one of its folders with subfolders, it SHALL open nothing and the dialog SHALL go back to the list, which shows that group. The machine's folders SHALL stay as they were.

#### Scenario: A loose folder already in the list

- **GIVEN** the loose folder «dotfiles» of `~/dotfiles` among the machine's folders
- **WHEN** the owner browses to `~/dotfiles` in «Otra carpeta» and presses «Abrir esta»
- **THEN** the space «dotfiles» opens, and the machine's folders are unchanged

#### Scenario: A folder inside a folder with subfolders

- **GIVEN** the folder «proyectos» of `~/proyectos` with subfolders, and `~/proyectos/shop` on the disk
- **WHEN** the owner browses to `~/proyectos/shop` in «Otra carpeta» and presses «Abrir esta»
- **THEN** the space «shop» opens, and the machine's folders are unchanged

#### Scenario: The folder of a folder with subfolders

- **GIVEN** the folder «Proyectos» of `~/Proyectos` with subfolders among the machine's folders
- **WHEN** the owner browses to `~/Proyectos` in «Otra carpeta», leaves «Incluir todas sus subcarpetas» unchecked and presses «Abrir esta»
- **THEN** nothing opens, the dialog shows the list with the group «Proyectos», and the machine's folders are unchanged

### Requirement: «Abrir esta» with subfolders only adds the folder

The «Otra carpeta» step SHALL offer «Incluir todas sus subcarpetas» for «Abrir esta», except on a folder inside one of the machine's folders with subfolders. With it checked, «Abrir esta» SHALL add the folder shown as a folder with subfolders, SHALL open nothing, and the dialog SHALL go back to the list, which shows it as a group.

#### Scenario: Adding a folder with its subfolders

- **GIVEN** the «Otra carpeta» step on `~/clients`, which holds `acme` and `globex`, and is not among the machine's folders
- **WHEN** the owner checks «Incluir todas sus subcarpetas» and presses «Abrir esta»
- **THEN** no space opens, and the list shows the group «clients» with «acme» and «globex»
- **AND** «clients» is among the machine's folders with subfolders, on every device

#### Scenario: Already added with its subfolders

- **GIVEN** `~/clients` among the machine's folders with subfolders
- **WHEN** the owner checks «Incluir todas sus subcarpetas» on `~/clients` and presses «Abrir esta»
- **THEN** the list shows the group «clients», and the machine's folders are unchanged

#### Scenario: No choice inside a folder with subfolders

- **GIVEN** the folder «proyectos» of `~/proyectos` with subfolders
- **WHEN** the «Otra carpeta» step shows `~/proyectos/shop`
- **THEN** it offers no «Incluir todas sus subcarpetas»

### Requirement: A folder that cannot be added is refused with a reason

«Abrir esta» SHALL add nothing and open nothing, and SHALL say why in an error, when the folder's name is already the name of another of the machine's folders, when its name is longer than 100 characters, when the machine already has the most folders allowed, when the folder is not on the disk, or when it is the root folder `/`. The dialog SHALL stay on the «Otra carpeta» step.

#### Scenario: A name already taken

- **GIVEN** the loose folder «shop» of `~/old/shop` among the machine's folders
- **WHEN** the owner presses «Abrir esta» on `~/work/shop`
- **THEN** an error says there already is a folder called «shop» on the machine, nothing opens, and the step stays on `~/work/shop`

#### Scenario: A folder deleted meanwhile

- **GIVEN** the «Otra carpeta» step on `~/work/tmp`, which another program deletes from the disk
- **WHEN** the owner presses «Abrir esta»
- **THEN** an error says the folder is not on the machine, and the machine's folders are unchanged

### Requirement: «Nueva aquí…» makes a new folder inside the one shown

The «Otra carpeta» step SHALL have a «Nueva aquí…» button that asks for the name of a new folder inside the folder its explorer shows, and makes it and opens it as «Nueva carpeta» did before this change. «Atrás» in that name step SHALL go back to the «Otra carpeta» step on the same folder.

#### Scenario: Making a new folder

- **GIVEN** the «Otra carpeta» step on `~/work`
- **WHEN** the owner presses «Nueva aquí…», types «blog» and presses «Crear y abrir»
- **THEN** `~/work/blog` is made, the space «blog» opens there, and «blog» is among the machine's folders

#### Scenario: Back to the explorer

- **GIVEN** the name step opened with «Nueva aquí…» from the «Otra carpeta» step on `~/work`
- **WHEN** the owner presses «Atrás»
- **THEN** the «Otra carpeta» step shows `~/work` again

### Requirement: A folder whose space is open opens in a new window of that space

When «Nuevo espacio» opens a folder in a space and the machine already has a space named after that folder, it SHALL make no new space. It SHALL make a new window in the open space, in the folder, running the machine's command, and the panel SHALL open that window. It SHALL do so from the list, from «Abrir esta» and from «Nueva aquí…».

#### Scenario: Picking a folder whose space is open

- **GIVEN** «linux-box» with the loose folder «shop» of `~/work/shop`, not a git repo, and the space «shop» open there with one window
- **WHEN** the owner picks «shop» in «Nuevo espacio» on «linux-box»
- **THEN** the space «shop» has a second window, in `~/work/shop`, running the machine's command
- **AND** the panel shows that new window, and no other space is made

#### Scenario: A git repo opened in the folder itself

- **GIVEN** `~/work/shop` is a git repo among the machine's folders, and the space «shop» is open
- **WHEN** the owner picks «shop» in «Nuevo espacio» and chooses to start Claude in the folder itself
- **THEN** a new window of «shop» opens in `~/work/shop`, running the machine's command

#### Scenario: «Abrir esta» on a folder whose space is open

- **GIVEN** the loose folder «dotfiles» of `~/dotfiles` among the machine's folders, and the space «dotfiles» open
- **WHEN** the owner browses to `~/dotfiles` in «Otra carpeta» and presses «Abrir esta»
- **THEN** a new window of «dotfiles» opens in `~/dotfiles`, and the machine's folders are unchanged

#### Scenario: «Nueva aquí…» on a name whose space is open

- **GIVEN** the folder «proyectos» of `~/proyectos` with subfolders, `~/proyectos/blog` on the disk, and the space «blog» open
- **WHEN** the owner browses to `~/proyectos` in «Otra carpeta», presses «Nueva aquí…», types «blog» and presses «Crear y abrir»
- **THEN** a new window of «blog» opens in `~/proyectos/blog`, and no other space is made

#### Scenario: No space of that name open

- **GIVEN** the loose folder «shop» of `~/work/shop`, and no space «shop» open on the machine
- **WHEN** the owner picks «shop» in «Nuevo espacio»
- **THEN** the space «shop» is made in `~/work/shop`, running the machine's command, and the panel opens it

### Requirement: Opening a space never runs the folder's name

A space opened on a folder, from the panel or with the kit's shortcuts in tmux, SHALL start in that folder and take its name as text. No part of the folder's path SHALL run as a command.

#### Scenario: A folder named like a tmux command, from the panel

- **GIVEN** the folders of `dev-box` hold one named `x#(touch marca)y`
- **WHEN** the owner opens it from «Nuevo espacio»
- **THEN** a space named `x#(touch marca)y` opens in that folder
- **AND** no file `marca` is made

#### Scenario: A folder whose name ends in a semicolon

- **WHEN** the owner opens a space, from the panel or with the kit's shortcut, on a folder named `semi;`
- **THEN** the space opens in that folder

#### Scenario: The kit's shortcut in a folder with quotes in its name

- **GIVEN** the active pane is in a folder named `it's; touch marca; '`
- **WHEN** the owner presses the kit's shortcut for a new space
- **THEN** the new space starts in that folder
- **AND** no file `marca` is made

#### Scenario: The kit's shortcut in a folder named like a tmux command

- **GIVEN** the active pane is in a folder named `x#(touch marca)y`
- **WHEN** the owner presses the kit's shortcut for a new space, with a name or without one
- **THEN** the new space starts in that folder
- **AND** no file `marca` is made

#### Scenario: A personal shortcut that passes the folder

- **GIVEN** the owner's own `tmux.conf` calls the kit's `tmux-spaces.sh new` with a folder, as earlier kits did
- **WHEN** the owner presses it
- **THEN** the new space starts in that folder

#### Scenario: A folder whose name ends in spaces, beside one without them

- **GIVEN** the folders of `dev-box` hold `end` and another named `end` and two spaces
- **WHEN** the owner opens the second from «Nuevo espacio», with the space of the first open
- **THEN** a new space starts in the second folder, and the first one's space stays as it was

#### Scenario: The kit's shortcut in a folder whose name ends in a new line

- **GIVEN** the active pane is in a folder named `end` and a new line, beside another named `end`
- **WHEN** the owner presses the kit's shortcut for a new space
- **THEN** the new space starts in the folder with the new line

#### Scenario: A subfolder with a TAB in its name

- **GIVEN** an added folder with subfolders that holds `a` and another named `a`, a TAB and `b`
- **WHEN** the owner opens the second from «Nuevo espacio»
- **THEN** a space named `a-b` starts in the second folder

#### Scenario: The kit's shortcut in a folder with a dollar sign

- **GIVEN** a machine with any tmux the kit admits, whose active pane is in a folder named `a$b`
- **WHEN** the owner presses the kit's shortcut for a new space
- **THEN** the new space starts in that folder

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
