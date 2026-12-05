# new-space-dialog Specification

## Purpose

How the first screen of «Nuevo espacio» and «Nueva ventana» is laid out, so that the folder list stays the main thing to pick from, and how an added folder is taken out of a machine's list from that dialog.

## Requirements

### Requirement: The other ways to open sit in one row under the search

The first screen of «Nuevo espacio» and «Nueva ventana» SHALL show, right under the search field and above the folder list, one row with three buttons: «Nueva carpeta», «Temporal», and «Vacío» in «Nuevo espacio» or «Vacía» in «Nueva ventana». They SHALL do what «Nueva carpeta…», «Carpeta temporal» and «Espacio vacío» or «Ventana vacía» did. The folder list SHALL hold only folders.

#### Scenario: The row in «Nuevo espacio»

- **GIVEN** the machine «linux-box» with the added folders «proyectos» (with subfolders) and «dotfiles»
- **WHEN** the owner opens «Nuevo espacio» on «linux-box»
- **THEN** the search field comes first, then the row «Nueva carpeta», «Temporal», «Vacío», then the groups «proyectos» and «Sueltas»
- **AND** no row of the folder list is «Nueva carpeta…» or «Carpeta temporal»

#### Scenario: The row in «Nueva ventana»

- **GIVEN** the space «shop» open on «linux-box», which has added folders
- **WHEN** the owner opens «Nueva ventana» on «shop»
- **THEN** the row under the search shows «Nueva carpeta», «Temporal» and «Vacía»

#### Scenario: Each button does what it did before

- **GIVEN** «Nuevo espacio» open on «linux-box»
- **WHEN** the owner presses «Nueva carpeta», «Temporal» or «Vacío»
- **THEN** the dialog asks where the new folder goes, opens a space in a temporary folder, or opens an empty space, as «Nueva carpeta…», «Carpeta temporal» and «Espacio vacío» did

#### Scenario: The full name for a screen reader

- **GIVEN** «Nuevo espacio» open
- **WHEN** a screen reader reads the row
- **THEN** it reads the buttons as «Nueva carpeta», «Carpeta temporal» and «Espacio vacío»

### Requirement: The folder settings open from the dialog's header

The dialog's header SHALL hold a gear button named «Gestionar carpetas» on the first screen of «Nuevo espacio» and «Nueva ventana». It SHALL close the dialog and open Ajustes › Carpetas on the dialog's machine.

#### Scenario: Managing the folders of the machine

- **GIVEN** the machines «linux-box» and «mac», and «Nuevo espacio» open on «mac»
- **WHEN** the owner presses «Gestionar carpetas»
- **THEN** the dialog closes and Ajustes › Carpetas opens with «mac» chosen

### Requirement: The first screen's footer holds only the permissions choice

The footer of the first screen of «Nuevo espacio» and «Nueva ventana» SHALL hold only «Saltarse los permisos». The repo, «Nuevo worktree» and «Nueva carpeta» steps SHALL keep their footer as it is.

#### Scenario: The footer of «Nuevo espacio»

- **GIVEN** «Nuevo espacio» open on a machine with added folders
- **WHEN** the owner looks at its footer
- **THEN** it shows «Saltarse los permisos» and no button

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
- **THEN** the dialog stays open on the first screen, with the row «Nueva carpeta», «Temporal», «Vacío» and a line that says the machine has no folders
