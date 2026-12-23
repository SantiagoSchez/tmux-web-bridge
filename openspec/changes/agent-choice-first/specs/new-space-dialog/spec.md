# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: The other ways to open sit in one row under the search

The first screen of «Nuevo espacio» and «Nueva ventana» SHALL show, right under the search field and above the folder list, one row with three buttons: «Otra carpeta», «Temporal», and «Vacío» in «Nuevo espacio» or «Vacía» in «Nueva ventana». «Otra carpeta» SHALL open a step that browses the machine to open a folder that is not in the list or to make a new one; «Temporal» and «Vacío» or «Vacía» SHALL do what «Carpeta temporal» and «Espacio vacío» or «Ventana vacía» did. The folder list SHALL hold only folders.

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

## REMOVED Requirements

### Requirement: The first screen's footer holds only the launch choices

**Reason**: The first screen has no footer: the launch choices open it, and the repo step, instead.
**Migration**: «The launch choices come before what launches with one tap» says where they are, also in the steps that keep a footer.
