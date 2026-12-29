# palette Specification

## Purpose
Defines the panel's search: how it opens, its tabs of windows, actions, files and branches, how the owner moves between them, and what choosing a result does.

## Requirements

### Requirement: The search has tabs and opens on the windows

The search, titled «Buscar», SHALL have the tabs «Ventanas», «Acciones», «Ficheros» and «Ramas», and SHALL open on «Ventanas». «Ficheros» and «Ramas» SHALL show only while a window is open. «Ventanas» SHALL find windows by the rules the search had before its tabs, and opening the search SHALL send no request to the hub.

#### Scenario: Opening it

- **GIVEN** three windows, one of them asking for permission
- **WHEN** the owner presses the search's shortcut
- **THEN** the search opens on «Ventanas» with the three windows, the one that asks first, and the hub receives no request

#### Scenario: No window open

- **GIVEN** the panel shows the list, with no window open
- **WHEN** the owner opens the search
- **THEN** it offers «Ventanas» and «Acciones» only

### Requirement: The tabs change with the keyboard and by touch

With the focus in the search's field, Tab SHALL move to the next tab and Shift+Tab to the previous one, from the last to the first and back, keeping the focus in the field and the text typed, which SHALL filter the new tab. A tap on a tab SHALL move to it. In every tab the arrows SHALL move through the results and Enter SHALL choose one.

#### Scenario: With the keyboard

- **GIVEN** the search open on «Ventanas» with «aju» typed
- **WHEN** the owner presses Tab
- **THEN** «Acciones» shows the actions that match «aju», and the owner can keep typing

#### Scenario: On a phone

- **GIVEN** the search open on a phone 360 px wide, with a window open
- **WHEN** the owner taps «Acciones»
- **THEN** the actions show, and the four tabs show whole

### Requirement: The search opens without a keyboard

The «⋯» menu of an open window SHALL have an entry «Buscar» that opens the search, besides the magnifier of the list's top bar and the shortcut. Android's back button SHALL close the search and nothing else.

#### Scenario: From a window on a phone

- **GIVEN** a window open on a phone
- **WHEN** the owner opens its «⋯» menu and chooses «Buscar»
- **THEN** the search opens with its four tabs

#### Scenario: Android's back button

- **GIVEN** the search open over a window, on «Ficheros»
- **WHEN** the owner presses back
- **THEN** the search closes and the window stays open

### Requirement: «Acciones» lists the panel's actions

«Acciones» SHALL list, and run when chosen: one «Nuevo espacio», whatever the number of machines, while one is connected, «Nota rápida», «Vista de ventanas», «Actividad», «Agentes», one «Ajustes › …» per settings section and, on a computer, «Plegar la lista» and «Plegar los scratchpads». With a window open it SHALL also list «Nueva ventana en este espacio», «Ficheros cambiados» and «Explorar la carpeta de la ventana». An action with a shortcut SHALL show it.

#### Scenario: A settings section

- **GIVEN** the search open on «Acciones»
- **WHEN** the owner types «atajos» and chooses «Ajustes › Atajos»
- **THEN** the search closes and the settings open on «Atajos»

#### Scenario: The shortcut of an action

- **GIVEN** the shortcut of the quick note changed to Ctrl+Shift+N in the settings
- **WHEN** the owner looks at «Nota rápida» in «Acciones»
- **THEN** it shows Ctrl+Shift+N

#### Scenario: On a phone

- **GIVEN** the panel on a phone
- **WHEN** the owner opens «Acciones»
- **THEN** «Plegar la lista» and «Plegar los scratchpads» are not there

#### Scenario: Several machines

- **GIVEN** two connected machines, `linux-box` and `mac-mini`, and no window open
- **WHEN** the owner types «nuevo espacio» in «Acciones»
- **THEN** it offers a single «Nuevo espacio», and choosing it opens the dialog with the folders of both machines

### Requirement: «Acciones» runs an automation

«Acciones» SHALL list «Ejecutar «‹name›»» for each automation. Choosing it SHALL ask to confirm, and confirming SHALL run it and say the result as «Ejecutar ahora» does in the settings.

#### Scenario: Running one

- **GIVEN** an automation «Repaso diario»
- **WHEN** the owner chooses «Ejecutar «Repaso diario»» and confirms
- **THEN** the automation runs and the panel says «Repaso diario» was launched

#### Scenario: The automations cannot be read

- **GIVEN** the hub does not answer the list of automations
- **WHEN** the owner opens «Acciones»
- **THEN** every other action shows and works

### Requirement: «Ficheros» finds a file of the open window

«Ficheros» SHALL list by their path the files of the repository of the open window's pane, without the ones git ignores nor the ones deleted from its folder, or, outside a repository, the files of its folder without hidden entries nor `node_modules`. It SHALL show at most 50 results, a match in a file's name before one in its folders. Choosing a file SHALL open it in the viewer.

#### Scenario: A file of the repository

- **GIVEN** a window whose pane is in a subfolder of a repository that has `web/src/components/Palette.tsx`
- **WHEN** the owner types «palette» in «Ficheros» and chooses that file
- **THEN** the file opens in the viewer of that window

#### Scenario: An ignored file

- **GIVEN** a repository that ignores `dist/` and has a new file `notas.md` with no commit
- **WHEN** the owner opens «Ficheros»
- **THEN** `notas.md` can be found and the files of `dist/` cannot

#### Scenario: A file deleted or renamed without git

- **GIVEN** a repository whose tracked files `viejo.md` and `antes.md` were deleted and renamed to `despues.md`, with no `git add`
- **WHEN** the owner opens «Ficheros»
- **THEN** `despues.md` can be found, and `viejo.md` and `antes.md` cannot

#### Scenario: A name with spaces and accents

- **GIVEN** a repository with the file `docs/Guía de uso.md`
- **WHEN** the owner types «guia de»
- **THEN** the file is found, and choosing it opens it

#### Scenario: Outside a repository

- **GIVEN** a window whose folder is in no repository, with `informe.txt`, `.oculto` and `node_modules/x/index.js`
- **WHEN** the owner opens «Ficheros»
- **THEN** only `informe.txt` is listed

### Requirement: The file list is bounded and says so

The hub SHALL list at most 20 000 files, and the search SHALL say when some are left out. The files and the branches SHALL each be asked for once each time the search opens, when their tab is first entered, and the request SHALL be dropped when the search closes. When the machine does not answer in time, the tab SHALL say why and the other tabs SHALL keep working.

#### Scenario: Too many files

- **GIVEN** a folder with 25 000 files
- **WHEN** the owner opens «Ficheros»
- **THEN** the search says that not all the files are listed

#### Scenario: Back to the tab

- **GIVEN** «Ficheros» already listed its files
- **WHEN** the owner goes to «Ventanas» and back to «Ficheros»
- **THEN** the files show at once, with no new request

#### Scenario: The machine does not answer

- **GIVEN** the window's machine stopped answering
- **WHEN** the owner opens «Ficheros»
- **THEN** the tab says that the files could not be listed, and «Acciones» still works

### Requirement: «Ramas» compares the changes with a branch

«Ramas» SHALL list the branch the current one started from and the branches of `origin` the machine knows, with no fetch. Choosing one SHALL open «Ficheros cambiados» on «Toda la rama», compared with it. Outside a repository it SHALL say so.

#### Scenario: Comparing with master

- **GIVEN** a window in a worktree of a repository whose `origin` has `master`
- **WHEN** the owner chooses `master` in «Ramas»
- **THEN** «Ficheros cambiados» opens on «Toda la rama» with «desde origin/master»

#### Scenario: Outside a repository

- **GIVEN** a window whose folder is in no repository
- **WHEN** the owner opens «Ramas»
- **THEN** it says that the window's folder is not in a repository, and lists nothing
