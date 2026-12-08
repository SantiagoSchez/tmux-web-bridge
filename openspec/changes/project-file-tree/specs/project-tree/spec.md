# Spec Delta

## Purpose

The right column's tabs, «Notas» and «Archivos», and the «Archivos» tree: browsing the files of the open window's project beside the terminal and opening them in the file viewer.

## ADDED Requirements

### Requirement: The right column has a «Notas» tab and an «Archivos» tab

The right column, the sidebar on a wide screen and the drawer on a phone, SHALL show two tabs at its top: «Notas», which holds «Programados» and the scratchpads, and «Archivos», which holds the project tree. Choosing a tab SHALL show its content in the whole column. Each device SHALL remember the tab it showed last, across reloads; a device that never chose one SHALL show «Notas».

#### Scenario: Switching to the files

- **GIVEN** a wide screen with the right column unfolded on «Notas»
- **WHEN** the owner clicks the «Archivos» tab
- **THEN** the column shows the project tree instead of «Programados» and the scratchpads

#### Scenario: The tab survives a reload

- **GIVEN** the right column on «Archivos» on one computer
- **WHEN** the owner reloads the panel on that computer
- **THEN** the column shows «Archivos»

#### Scenario: A new device starts on the notes

- **GIVEN** a device that never chose a tab of the right column
- **WHEN** the owner opens the panel on it
- **THEN** the column shows «Notas»

### Requirement: The «Notas» tab shows the total of notes

The «Notas» tab's icon SHALL be three circles in three of the scratchpads' colours, with the number of notes of all the scratchpads together next to it. With no note in any scratchpad it SHALL show the circles alone. The number SHALL change as soon as a note is added or deleted on any device. A screen reader SHALL read the tab as «Notas» with that number of notes.

#### Scenario: Notes in several scratchpads

- **GIVEN** 3 notes in the blue scratchpad, 2 in the green one and none in the others
- **WHEN** the owner looks at the «Notas» tab
- **THEN** it shows the three circles and «5»
- **AND** a screen reader reads it as «Notas: 5 notas»

#### Scenario: A note added on another device

- **GIVEN** the panel open on the Mac and on the phone, with 5 notes in all
- **WHEN** the owner adds a note on the phone
- **THEN** the «Notas» tab on the Mac shows «6» without reloading

#### Scenario: No notes

- **GIVEN** every scratchpad empty
- **WHEN** the owner looks at the «Notas» tab
- **THEN** it shows the three circles and no number

### Requirement: The tree shows the open window's project

The «Archivos» tab SHALL show the tree of the folder of the open window's selected pane, the same folder the pane's details show, with that folder's path, `~` for the home folder, above it. Opening another window or selecting another pane SHALL show that pane's folder. With no window open, the tab SHALL say that a window has to be open to see its project.

#### Scenario: A window with Claude Code in a worktree

- **GIVEN** a window whose selected pane runs Claude Code in `~/projects/shop/.claude/worktrees/feature-12-login`
- **WHEN** the owner opens «Archivos»
- **THEN** the tree shows the contents of `~/projects/shop/.claude/worktrees/feature-12-login`, with that path above it

#### Scenario: Another window

- **GIVEN** «Archivos» showing the tree of `~/projects/shop`
- **WHEN** the owner opens a window whose pane is in `~/projects/blog`
- **THEN** the tree shows the contents of `~/projects/blog`

#### Scenario: Another pane of a split window

- **GIVEN** a window split into a pane in `~/projects/shop` and another in `~/projects/shop/web`, the first one selected
- **WHEN** the owner selects the second pane
- **THEN** the tree shows the contents of `~/projects/shop/web`

#### Scenario: No window open

- **GIVEN** the panel on the list of windows, with no window open
- **WHEN** the owner opens «Archivos»
- **THEN** the tab says that a window has to be open to see its project

### Requirement: Folders unfold in place

The tree SHALL list each folder's folders and then its files, each group in name order, ignoring letter case, the files with their type's icon. Tapping a folder SHALL unfold it under itself, indented, and tapping it again SHALL fold it.

#### Scenario: Unfolding a folder

- **GIVEN** the tree of `~/projects/shop`, which holds the folder `src` and the file `README.md`
- **WHEN** the owner taps `src`, which holds `app.ts`
- **THEN** `app.ts` shows under `src`, indented, and `README.md` stays below it

#### Scenario: Folding it again

- **GIVEN** `src` unfolded in the tree
- **WHEN** the owner taps `src`
- **THEN** its contents are no longer shown

### Requirement: A folder is read when it first unfolds

A folder of the tree SHALL be read from the machine the first time it unfolds, showing «Cargando…» under it meanwhile. A folder that cannot be read SHALL show the error under itself, and SHALL be read again the next time it unfolds. A folder of more than 2000 folders or more than 2000 files SHALL list the first ones and say how many it leaves out, as the explorer does.

#### Scenario: Reading a folder

- **GIVEN** the tree of `~/projects/shop` with `src` never unfolded
- **WHEN** the owner taps `src`
- **THEN** «Cargando…» shows under `src` until its contents arrive and take its place

#### Scenario: A folder of thousands of files

- **GIVEN** a project whose folder `frames` holds 18 000 files
- **WHEN** the owner unfolds `frames`
- **THEN** the tree lists its first 2000 files and says 16 000 entries are left out

#### Scenario: A folder that cannot be read

- **GIVEN** the tree of a project whose folder `private` the machine's user cannot open
- **WHEN** the owner taps `private`
- **THEN** an error under `private` says there is no permission to open it

### Requirement: The tree keeps what was unfolded for each project

While the panel stays open, the tree SHALL keep for each project which folders were unfolded and its scroll position: going back to a project shows it as it was left, without reading its folders again. The tree SHALL have a «Volver a mirar» button that reads again every unfolded folder of the project shown, and a folder that no longer exists SHALL drop out of the tree. A folded folder read before SHALL be read again the next time it unfolds after «Volver a mirar».

#### Scenario: Back to a project

- **GIVEN** the tree of `~/projects/shop` with `src` and `src/components` unfolded
- **WHEN** the owner opens a window in `~/projects/blog` and then goes back to a window in `~/projects/shop`
- **THEN** the tree shows `src` and `src/components` unfolded, without «Cargando…»

#### Scenario: A file created on the machine

- **GIVEN** the tree of `~/projects/shop` with `src` unfolded, and a file `src/new.ts` created on the machine afterwards
- **WHEN** the owner taps «Volver a mirar»
- **THEN** `src/new.ts` shows in the tree, and `src` is still unfolded

#### Scenario: A folded folder after «Volver a mirar»

- **GIVEN** the tree of `~/projects/shop` with `src` read and then folded, and a file `src/new.ts` created on the machine afterwards
- **WHEN** the owner taps «Volver a mirar» and then unfolds `src`
- **THEN** `src/new.ts` shows under `src`

### Requirement: The tree hides ignored and hidden entries until asked

The tree SHALL leave out the folders and files that the project's git repository ignores and those whose name starts with `.`. A «Mostrar ocultos» switch SHALL show them too, the ignored ones and the hidden ones dimmed, and each device SHALL remember the switch across reloads. Outside a git repository only the hidden entries SHALL be left out.

#### Scenario: A repository with dependencies

- **GIVEN** a project, a git repository that ignores `node_modules` and `dist`, holding `.git`, `.env`, `node_modules`, `dist`, `src` and `package.json`
- **WHEN** the tree shows it
- **THEN** it lists `src` and `package.json` only

#### Scenario: Showing them

- **GIVEN** that same project in the tree
- **WHEN** the owner turns «Mostrar ocultos» on
- **THEN** it lists `.git`, `dist`, `node_modules`, `src`, `.env` and `package.json`, with `.git`, `dist`, `node_modules` and `.env` dimmed

#### Scenario: An ignored file deep in the project

- **GIVEN** a repository whose `.gitignore` holds `*.log`, and its folder `server` holding `server.ts` and `debug.log`
- **WHEN** the owner unfolds `server` in the tree
- **THEN** it lists `server.ts` only

#### Scenario: Outside a repository

- **GIVEN** a project folder that is no git repository, holding `.cache`, `notes` and `todo.md`
- **WHEN** the tree shows it
- **THEN** it lists `notes` and `todo.md`

### Requirement: A file of the tree opens in the file viewer

Tapping a file in the tree SHALL open it in the file viewer, which shows it as it shows a file opened from the terminal, with «Abrir aparte» to open it in a browser tab and «Descargar» for a file it cannot show. Closing the viewer SHALL show the tree as it was, its unfolded folders and scroll included; on a phone the drawer SHALL stay open under the viewer, so the phone's back button first closes the viewer and then the drawer.

#### Scenario: A Markdown file on a computer

- **GIVEN** the tree of `~/projects/shop` on a wide screen
- **WHEN** the owner clicks `README.md`
- **THEN** the file viewer shows `README.md` rendered, with «Abrir aparte»

#### Scenario: A file on the phone

- **GIVEN** the drawer of the right column open on «Archivos» on a phone, with `docs` unfolded
- **WHEN** the owner taps `docs/diagram.png` and then presses the phone's back button twice
- **THEN** the image shows in the viewer, the first press shows the drawer with `docs` unfolded, and the second closes the drawer

### Requirement: The folded column opens on the files

On a wide screen, the strip of the folded right column SHALL have an «Archivos» button below the scratchpads' colours that unfolds the column on «Archivos».

#### Scenario: Unfolding on the files

- **GIVEN** a wide screen with the right column folded into its strip
- **WHEN** the owner clicks the strip's «Archivos» button
- **THEN** the column unfolds showing the project tree
