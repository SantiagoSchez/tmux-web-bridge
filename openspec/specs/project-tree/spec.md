# project-tree Specification

## Purpose

The right column's tabs, «Notas», «Archivos» and «Automatizaciones», and the «Archivos» tree: browsing the files of the open window's project beside the terminal and opening them in the file viewer.

## Requirements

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

The «Archivos» tab SHALL show the tree of the open window's selected pane folder, the one the pane's details show, or of another folder the owner moved to with «..» or by entering a folder, with the folder shown's whole path above it, `~` for the home folder, wrapped after a `/` or a `-` where it can be, never cut. Another window or pane SHALL show its own pane's tree. With no window open, the tab SHALL say that a window has to be open to see its project.

#### Scenario: A window with Claude Code in a worktree

- **GIVEN** a window whose selected pane runs Claude Code in `~/projects/shop/.claude/worktrees/feature-12-login`
- **WHEN** the owner opens «Archivos»
- **THEN** the tree shows the contents of `~/projects/shop/.claude/worktrees/feature-12-login`, with that path above it

#### Scenario: A path longer than the column

- **GIVEN** a window whose pane is in `~/worktrees/tmux-web-bridge/feature-172-vista-de-arbol-del-proyecto-y-ficheros-cambiados`, and the right column 300 px wide
- **WHEN** the owner opens «Archivos»
- **THEN** the whole path shows above the tree, on several lines, none of it cut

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

The tree SHALL list each folder's folders and then its files, each group in name order, ignoring letter case, the files with their type's icon. Tapping a folder's arrow or icon SHALL unfold it under itself, indented, and tapping them again SHALL fold it; to a finger, the arrow and the icon SHALL make one zone at least the panel's tap size wide. Lines SHALL join each row to its folder as the `tree` command draws them, from the folder's arrow down to its last row.

#### Scenario: Unfolding a folder

- **GIVEN** the tree of `~/projects/shop`, which holds the folder `src` and the file `README.md`
- **WHEN** the owner taps the arrow of `src`, which holds `app.ts`
- **THEN** `app.ts` shows under `src`, indented, and `README.md` stays below it

#### Scenario: Unfolding from the icon

- **GIVEN** the tree of `~/projects/shop` with `src` folded
- **WHEN** the owner taps the folder icon of `src`
- **THEN** the contents of `src` show under it, and the tree still shows `~/projects/shop`

#### Scenario: Folding it again

- **GIVEN** `src` unfolded in the tree
- **WHEN** the owner taps the arrow of `src`
- **THEN** its contents are no longer shown

#### Scenario: The zone a finger taps on a phone

- **GIVEN** the tree on a phone
- **WHEN** the owner taps just right of the folder icon of `src`, inside the panel's tap size measured from the row's arrow
- **THEN** `src` unfolds, and the tree still shows the same folder

#### Scenario: The lines of nested folders

- **GIVEN** the tree of `~/shop` with `src` and `src/components` unfolded
- **WHEN** the owner looks at the rows under `src/components`
- **THEN** a vertical line runs down from the arrow of `components`, unbroken, with a horizontal line to each of its rows, and the line from the arrow of `src` runs beside it, on to the next row of `src`

#### Scenario: The last row of a folder

- **GIVEN** `src` unfolded, with `app.ts` as its last entry
- **WHEN** the owner looks at the row of `app.ts`
- **THEN** the vertical line from the arrow of `src` ends at that row, where its horizontal line to `app.ts` starts, and goes no lower

### Requirement: A folder is read when it first unfolds

A folder of the tree SHALL be read from the machine the first time it unfolds, showing «Cargando…» under it meanwhile. A folder that cannot be read SHALL show the error under itself, and SHALL be read again the next time it unfolds. A folder of more than 2000 folders or more than 2000 files SHALL list the first ones and say how many it leaves out, as the explorer does.

#### Scenario: Reading a folder

- **GIVEN** the tree of `~/projects/shop` with `src` never unfolded
- **WHEN** the owner taps the arrow of `src`
- **THEN** «Cargando…» shows under `src` until its contents arrive and take its place

#### Scenario: A folder of thousands of files

- **GIVEN** a project whose folder `frames` holds 18 000 files
- **WHEN** the owner unfolds `frames`
- **THEN** the tree lists its first 2000 files and says 16 000 entries are left out

#### Scenario: A folder that cannot be read

- **GIVEN** the tree of a project whose folder `private` the machine's user cannot open
- **WHEN** the owner taps the arrow of `private`
- **THEN** an error under `private` says there is no permission to open it

### Requirement: The tree keeps what was unfolded for each project

While the panel stays open, the tree SHALL keep for each project the folder its tree shows and, for each folder shown, its unfolded folders and scroll position: going back to a project shows it as it was left, without reading its folders again. A «Volver a mirar» button SHALL read again every unfolded folder of the folder shown, and a folder gone SHALL drop out of the tree. A folded folder read before SHALL be read again when it next unfolds after «Volver a mirar».

#### Scenario: Back to a project

- **GIVEN** the tree of `~/projects/shop` with `src` and `src/components` unfolded
- **WHEN** the owner opens a window in `~/projects/blog` and then goes back to a window in `~/projects/shop`
- **THEN** the tree shows `src` and `src/components` unfolded, without «Cargando…»

#### Scenario: Back to a project shown from above

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects`
- **WHEN** the owner opens a window in `~/projects/blog` and then goes back to the window in `~/projects/shop`
- **THEN** the tree shows `~/projects`, as it was left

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

### Requirement: A file of the tree opens in a tab

Tapping a file in the tree SHALL open it in a tab of the open window, as a file opened from the terminal opens, with «Abrir aparte» to open it in a browser tab and «Descargar» for a file it cannot show. The tree SHALL stay as it was, its unfolded folders and scroll included. On a phone the drawer SHALL close, showing the file's tab, and opening the drawer again SHALL show the tree as it was.

#### Scenario: A Markdown file on a computer

- **GIVEN** the tree of `~/projects/shop` on a wide screen
- **WHEN** the owner clicks `README.md`
- **THEN** a tab «README.md» shows it rendered where the terminal was, with «Abrir aparte», and the tree stays as it was

#### Scenario: A file on the phone

- **GIVEN** the drawer of the right column open on «Archivos» on a phone, with `docs` unfolded
- **WHEN** the owner taps `docs/diagram.png`, then presses the phone's back button and opens the drawer again
- **THEN** the drawer closes and the tab «diagram.png» shows the image, the back button shows the terminal, and the drawer shows `docs` unfolded

### Requirement: The folded column opens on the files

On a wide screen, the strip of the folded right column SHALL show two buttons, one above the other, with the icons of the column's tabs: «Notas», with the total of notes as its tab shows it, which unfolds the column on «Notas» showing the scratchpad shown last, and «Archivos», which unfolds it on «Archivos».

#### Scenario: Unfolding on the files

- **GIVEN** a wide screen with the right column folded into its strip
- **WHEN** the owner clicks the strip's «Archivos» button
- **THEN** the column unfolds showing the project tree

#### Scenario: The strip of a folded column

- **GIVEN** a wide screen with 5 notes in all the scratchpads
- **WHEN** the owner folds the right column
- **THEN** its strip shows the three circles with «5» and, below, the «Archivos» icon, and no colour of a single scratchpad

### Requirement: «..» shows the tree from the folder above

The tree SHALL show a «..» row above the first entry of the folder shown, except at `/`, also while that folder loads or cannot be read. Tapping it SHALL show the tree from the folder that contains the one shown, with the folder it came from unfolded as it was, the folders unfolded inside it included, and its row in view. Entries git ignores and hidden ones SHALL be left out as anywhere in the tree, except the folders on the way down to the project folder, which SHALL show dimmed.

#### Scenario: Going up one level

- **GIVEN** the tree of `~/projects/shop`, with `src` unfolded, and `~/projects` holding `blog` and `shop`
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects` with that path above it, listing `blog` and `shop`, with `shop` unfolded and `shop/src` unfolded inside it, without «Cargando…» under them

#### Scenario: Up to the root

- **GIVEN** the tree of `~/projects`
- **WHEN** the owner taps «..» until it stops offering it
- **THEN** the tree shows the folders above one by one, ending at `/`, which has no «..»

#### Scenario: Out of the repository

- **GIVEN** the tree of `~/projects/shop`, a git repository, and `~/projects`, which is no repository and holds `.cache`, `blog` and `shop`
- **WHEN** the owner taps «..»
- **THEN** the tree lists `blog` and `shop`

#### Scenario: Going up out of an ignored folder

- **GIVEN** the tree of a window in `~/projects/shop/.claude/worktrees/feature-12-login`, in a repository that ignores `.claude/worktrees/`, with «Mostrar ocultos» off
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects/shop/.claude/worktrees` with `feature-12-login` dimmed, unfolded and in view

#### Scenario: Going up out of a hidden folder

- **GIVEN** the tree of that window gone up to `~/projects/shop/.claude`, with «Mostrar ocultos» off
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects/shop` with `.claude` dimmed and unfolded, holding `worktrees` dimmed and unfolded, and no other hidden or ignored entry

#### Scenario: Going up while a folder is loading

- **GIVEN** the tree of `~/projects/shop` on a slow machine, with `src` just unfolded and still showing «Cargando…»
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects` with `shop/src` unfolded, and the contents of `shop/src` show under it once they arrive

#### Scenario: Going up into a folder shown before, from a folder made since

- **GIVEN** the tree of a window in `~/worktrees/repo/feature-1` gone up to `~/worktrees/repo`, and the folder `~/worktrees/repo/feature-2` made on the machine afterwards
- **WHEN** the owner taps «..» in the tree of a window in `~/worktrees/repo/feature-2`
- **THEN** the tree shows `~/worktrees/repo` listing `feature-1` and `feature-2`, with `feature-2` unfolded and in view

#### Scenario: A folder that no longer exists

- **GIVEN** a window whose pane is in `~/projects/shop/.claude/worktrees/old`, deleted on the machine, and the tree showing the error that says so
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects/shop/.claude/worktrees`

### Requirement: Tapping a folder's name shows the tree from it

Tapping a folder's name SHALL show the tree from that folder, its path above and «..» over its first entry, with what was unfolded inside it and what was kept of it from before, without reading it again; «..» SHALL merge into the folder above the same way. Of a folder read in both trees, the newer read SHALL win. Reaching the project folder SHALL show its own tree as left. The folders on the way down to it SHALL show even when hidden or ignored, dimmed, unfolded or folded as they were.

#### Scenario: Entering a folder

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects`, which holds `blog` and `shop`
- **WHEN** the owner taps the name `blog`
- **THEN** the tree shows the contents of `~/projects/blog`, with that path above it, «..» above its first entry and the «Volver a la carpeta del proyecto» button in the header

#### Scenario: What was unfolded inside comes along

- **GIVEN** the tree of `~/projects` with `blog` and `blog/src` unfolded
- **WHEN** the owner taps the name `blog`
- **THEN** the tree shows `~/projects/blog` with `src` unfolded, without «Cargando…» under it

#### Scenario: Entering a folder shown before

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects` with `blog` unfolded, then into `blog`, where `posts` was unfolded and `todo.md` created, then back with «Volver a la carpeta del proyecto» and up to `~/projects` again
- **WHEN** the owner taps the name `blog`
- **THEN** the tree shows `~/projects/blog` with `posts` unfolded and `todo.md` listed

#### Scenario: Entering a folder nested in the tree

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects`, with `blog` unfolded holding `src`
- **WHEN** the owner taps the name `src` under `blog`, and then taps «..» twice and the name `shop`
- **THEN** the tree shows `~/projects/blog/src`, then `~/projects/blog` and `~/projects`, and last `~/projects/shop` with no «Volver a la carpeta del proyecto» button

#### Scenario: Up again after entering a nested folder

- **GIVEN** the tree of `~/projects` with `blog`, `blog/posts` and `blog/src` unfolded, and `~/projects/blog` shown once before, when `posts` was folded and `posts/new.md` not yet made
- **WHEN** the owner taps the name `src` under `blog`, and then taps «..» twice
- **THEN** the tree shows `~/projects` with `blog/posts` still unfolded and `posts/new.md` listed

#### Scenario: Back down into the project folder

- **GIVEN** the tree of a window in `~/projects/shop` with `src` unfolded, gone up to `~/projects`
- **WHEN** the owner taps the name `shop`
- **THEN** the tree shows `~/projects/shop` with `src` unfolded, and the header shows no «Volver a la carpeta del proyecto» button

#### Scenario: Into a folder of the project and up again

- **GIVEN** the tree of a window in `~/projects/shop`, which holds `src`
- **WHEN** the owner taps the name `src` and then taps «..»
- **THEN** the tree shows `~/projects/shop` again, with `src` unfolded, and the header shows no «Volver a la carpeta del proyecto» button

#### Scenario: Into a hidden folder on the way to the project

- **GIVEN** the tree of a window in `~/projects/shop/.claude/worktrees/feature-12-login`, gone up to `~/projects/shop`, with «Mostrar ocultos» off
- **WHEN** the owner taps the name `.claude`
- **THEN** the tree shows `~/projects/shop/.claude` with `worktrees` dimmed and unfolded, holding `feature-12-login`, as «..» left them

#### Scenario: A folder of the way down folded before entering

- **GIVEN** that tree at `~/projects/shop`, with `.claude/worktrees` folded by the owner
- **WHEN** the owner taps the name `.claude`
- **THEN** the tree shows `~/projects/shop/.claude` with `worktrees` dimmed and folded

#### Scenario: A folder «Volver a mirar» forgot is read again after moving

- **GIVEN** the tree of `~/projects/blog`, entered from `~/projects` after `blog/posts` was read there, with `posts` folded and `posts/new.md` made since
- **WHEN** the owner taps «Volver a mirar», then «..», and unfolds `blog/posts`
- **THEN** `blog/posts` is read again and lists `new.md`

#### Scenario: Up twice after «Volver a mirar»

- **GIVEN** that tree of `~/projects/blog` with «Volver a mirar» tapped, and `~` shown before with `projects/blog/posts` read
- **WHEN** the owner taps «..» twice and unfolds `projects/blog/posts`
- **THEN** `projects/blog/posts` is read again and lists `new.md`

### Requirement: A button goes back to the project folder

While the tree shows a folder other than the project folder, above it, below it or beside it, its header SHALL show a «Volver a la carpeta del proyecto» button. Pressing it SHALL show the project folder's tree again, as it was left, its unfolded folders and scroll included. While the tree shows the project folder, the button SHALL not show.

#### Scenario: Back to the project folder

- **GIVEN** the tree of `~/projects/shop` with `src` unfolded, gone up to `~`
- **WHEN** the owner presses «Volver a la carpeta del proyecto»
- **THEN** the tree shows `~/projects/shop` with `src` unfolded, and the button is no longer shown

#### Scenario: Back from a folder beside the project

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects` and into `blog`
- **WHEN** the owner presses «Volver a la carpeta del proyecto»
- **THEN** the tree shows `~/projects/shop` as it was left, and the button is no longer shown

#### Scenario: At the project folder

- **GIVEN** a window whose pane is in `~/projects/shop`
- **WHEN** the owner opens «Archivos»
- **THEN** the header shows no «Volver a la carpeta del proyecto» button

### Requirement: The header's «Nuevo fichero» uses the folder shown

The header's «Nuevo fichero» SHALL ask for a new file inside the folder the tree shows, the project folder or another folder the owner moved to.

#### Scenario: A new file above the project

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects`
- **WHEN** the owner presses the header's «Nuevo fichero» and names the file `notes.md`
- **THEN** `~/projects/notes.md` is created and shows in the tree

#### Scenario: A new file in a folder entered

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects` and into `blog`
- **WHEN** the owner presses the header's «Nuevo fichero» and names the file `todo.md`
- **THEN** `~/projects/blog/todo.md` is created and shows in the tree

### Requirement: A row of the tree shows its entry in its folder

On a device with a mouse, each row of the tree, file or folder, SHALL show a button while the mouse is over the row or the row holds the focus. Pressing it SHALL show the entry in its containing folder, where the viewer's «Abrir carpeta» opens: on macOS, Finder with the entry selected; on Linux, the containing folder. The panel SHALL say where it opened, or why it could not. Touch screens SHALL never show the button.

#### Scenario: A file of a Mac, without the extension

- **GIVEN** the tree of `~/projects/shop` of a macOS machine called «mac», in a browser without the twb extension, on a computer with a mouse
- **WHEN** the owner moves the mouse over `src/app.ts` and presses its button
- **THEN** Finder on «mac» shows `~/projects/shop/src` with `app.ts` selected, and the panel says the folder was opened on «mac»

#### Scenario: A folder of a Mac

- **GIVEN** the tree of `~/projects/shop` of «mac», in a browser without the twb extension
- **WHEN** the owner presses the button of the folder `docs`
- **THEN** Finder on «mac» shows `~/projects/shop` with `docs` selected

#### Scenario: A file of a Linux desktop

- **GIVEN** the tree of `~/notes` of a Linux machine with a graphical session open, in a browser without the twb extension
- **WHEN** the owner presses the button of `plan.md`
- **THEN** the machine's file manager opens `~/notes` in that session, and the panel says the folder was opened there

#### Scenario: Through the extension on the panel's computer

- **GIVEN** the panel in a browser with the twb extension and its helper on a Mac, and the tree of `~/Dropbox/notes` of «linux-box», a folder the Mac also has under its home
- **WHEN** the owner presses the button of `plan.md`
- **THEN** Finder on the Mac shows `~/Dropbox/notes` with `plan.md` selected, nothing opens on «linux-box», and the panel says the folder was opened on this computer

#### Scenario: The mouse leaves the row

- **GIVEN** the tree on a computer with a mouse
- **WHEN** the mouse is over no row and no row holds the focus
- **THEN** no row shows the button

#### Scenario: On a phone

- **GIVEN** the drawer of the right column open on «Archivos» on a phone
- **WHEN** the owner looks at the rows of the tree
- **THEN** no row, file or folder, shows the button

#### Scenario: A server with no graphical session

- **GIVEN** the tree of a Linux machine that has no graphical session, in a browser without the twb extension
- **WHEN** the owner presses the button of a file
- **THEN** the panel shows an error saying that the machine has no graphical session to open the folder in, and nothing opens
