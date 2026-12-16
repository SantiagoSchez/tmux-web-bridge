# file-explorer Specification

## Purpose

Browsing a machine's folders and files from the panel: the file explorer, the preview of the file selected in it, where it opens from, and the folder pickers that browse with it.

## Requirements

### Requirement: The explorer lists a folder's contents

The file explorer SHALL list the folders and then the files of the folder it shows, each group in name order, ignoring letter case, with each file's size. It SHALL show the folder's whole path, with `~` for the home folder. A folder with more than 2000 folders or more than 2000 files SHALL list the first 2000 of each kind in name order and say how many entries it leaves out. A folder that is there but that the machine's user cannot open SHALL show an error that says so, not that the folder is missing.

#### Scenario: Folders first, then files with their size

- **GIVEN** a folder `~/videos` holding the folder `frames`, the file `actual.mp4` of 284 MB and the file `INDICE.md` of 2 KB
- **WHEN** the explorer shows `~/videos`
- **THEN** it lists `frames` first, then `actual.mp4` with «284 MB» and `INDICE.md` with «2 KB»
- **AND** its title shows `~/videos`

#### Scenario: A folder of thousands of frames

- **GIVEN** a folder `~/videos/frames` holding 18 000 files `f00001.png` to `f18000.png`
- **WHEN** the explorer shows it
- **THEN** it lists `f00001.png` to `f02000.png` with their sizes
- **AND** it says 16 000 entries are left out

#### Scenario: Empty folder

- **GIVEN** an empty folder
- **WHEN** the explorer shows it
- **THEN** it says the folder is empty

#### Scenario: Folder that does not exist

- **GIVEN** a path that is no folder of the machine
- **WHEN** the explorer is asked to show it
- **THEN** it shows an error that names the path and the machine

#### Scenario: A folder the machine's user cannot open

- **GIVEN** a folder `~/shop/private` that exists but that the machine's user has no permission to open
- **WHEN** the explorer is asked to show it
- **THEN** it shows an error saying there is no permission to open `~/shop/private` on that machine, not that it does not exist

### Requirement: The explorer moves freely across the machine

Tapping a folder in the explorer SHALL show that folder, and «..» SHALL show the folder that contains the one shown, up to `/`. A path typed in the explorer's path field SHALL show that folder.

#### Scenario: Into a folder and back up

- **GIVEN** the explorer showing `~/videos`
- **WHEN** the user taps `frames` and then «..»
- **THEN** it shows `~/videos/frames` and then `~/videos` again

#### Scenario: Above the home folder

- **GIVEN** the explorer showing `~`
- **WHEN** the user taps «..» until it stops offering it
- **THEN** it shows the folders above the home folder one by one, ending at `/`, which has no «..»

#### Scenario: A typed path

- **WHEN** the user types `/var/log` in the path field and confirms it
- **THEN** the explorer shows `/var/log`

### Requirement: The explorer filters and hides hidden entries

The explorer SHALL hide the folders and files whose name starts with `.` until «Mostrar ocultos» is checked. A name filter SHALL keep only the entries whose name holds every word typed, ignoring letter case and accents. Moving to another folder SHALL clear the filter.

#### Scenario: Hidden entries

- **GIVEN** a folder holding `.git`, `.env` and `src`
- **WHEN** the explorer shows it
- **THEN** it lists only `src`
- **AND** after the user checks «Mostrar ocultos» it lists `.git`, `.env` and `src`

#### Scenario: Name filter

- **GIVEN** a folder holding `Cámara.mp4`, `camara-2.mp4` and `notes.md`
- **WHEN** the user types `camara` in the filter
- **THEN** the explorer lists `Cámara.mp4` and `camara-2.mp4`

#### Scenario: The filter is cleared in another folder

- **GIVEN** the explorer filtered by `mp4`
- **WHEN** the user taps a folder
- **THEN** the filter is empty and the new folder's entries are all listed

### Requirement: The selected file shows its preview

Tapping a file in the explorer SHALL select it and show its preview next to the list: to the right of the list when the explorer is at least 720 px wide (its tab on a computer), below the list when it is narrower (the phone, and the folder pickers of Ajustes and «Otra carpeta» on any screen). The preview SHALL show what the file's tab shows for that kind of file. In the explorer's tab the preview SHALL have an «Abrir» button; the folder pickers' preview SHALL have none.

#### Scenario: Preview on the phone

- **GIVEN** the explorer on a phone, showing a folder with `INDICE.md`
- **WHEN** the user taps `INDICE.md`
- **THEN** the list stays at the top and the bottom shows `INDICE.md` rendered, with «Abrir»

#### Scenario: Preview on a wide screen

- **GIVEN** the explorer on a wide screen, showing a folder with `shot.png`
- **WHEN** the user clicks `shot.png`
- **THEN** the image shows to the right of the list, with «Abrir»

#### Scenario: Preview in a folder picker on a computer

- **GIVEN** Ajustes › Carpetas on a computer, browsing a folder with `notes.md`
- **WHEN** the user clicks `notes.md`
- **THEN** the preview shows below the list, without «Abrir»

#### Scenario: Another folder clears the preview

- **GIVEN** a file selected in the explorer
- **WHEN** the user taps a folder
- **THEN** the explorer shows the new folder with no file selected and no preview

### Requirement: «Abrir» opens the whole file in a tab

«Abrir» in the explorer's preview SHALL open the selected file in a tab of its own, as any file opens. Going back to the explorer's tab SHALL show it as it was: its folder, its filter, its selected file and its scroll position.

#### Scenario: Back to the explorer

- **GIVEN** the explorer in `~/videos`, filtered by `mp4`, with `actual.mp4` selected
- **WHEN** the user taps «Abrir» and then goes back to the explorer's tab
- **THEN** the explorer shows `~/videos`, filtered by `mp4`, with `actual.mp4` selected and its preview

### Requirement: A folder link opens the explorer in that folder

Tapping a folder link in the terminal SHALL open the explorer in that folder. A relative folder path SHALL be looked up first in the folder of the pane the path is written in, then in the window's other panes' folders, like a relative file path.

#### Scenario: Absolute folder link

- **WHEN** the user taps `~/Downloads/tests/render/` in the terminal
- **THEN** the explorer opens in `~/Downloads/tests/render`

#### Scenario: Relative folder link

- **GIVEN** a pane whose folder is `~/shop` and holds the folder `docs`
- **WHEN** the user taps `docs/` written in that pane
- **THEN** the explorer opens in `~/shop/docs`

#### Scenario: Folder link that does not exist

- **GIVEN** a pane whose folder does not hold `missing/`
- **WHEN** the user taps `missing/` written in that pane
- **THEN** the explorer shows an error saying the folder does not exist

### Requirement: A folder opened as a file shows the explorer

When the file viewer is asked to open a path that is a folder of the machine, it SHALL show the explorer in that folder instead of an error.

#### Scenario: Folder path without a trailing slash

- **GIVEN** a terminal showing `~/Downloads/tests` and that path is a folder
- **WHEN** the user taps it
- **THEN** the explorer opens in `~/Downloads/tests`

### Requirement: The folder pickers browse with the explorer

Ajustes › Carpetas and «Otra carpeta» SHALL browse the machine with the file explorer, files and preview included. Their confirming buttons (in «Otra carpeta», «Abrir esta» and «Nueva aquí…») SHALL use the folder the explorer shows, never a selected file. While a picker's explorer shows a preview, the phone's back button and Escape SHALL close the preview first, and the next press SHALL do what it does with no preview: close «Otra carpeta», or leave Ajustes › Carpetas.

#### Scenario: Adding a folder in Ajustes › Carpetas

- **GIVEN** Ajustes › Carpetas browsing `~/projects/shop`, with `README.md` selected
- **WHEN** the user taps the button that adds the folder
- **THEN** the folder added is `~/projects/shop`

#### Scenario: Files in «Nueva carpeta»

- **GIVEN** «Otra carpeta» browsing a folder that holds files
- **WHEN** the user looks at the list and taps one of the files
- **THEN** the files are listed with their sizes and the one tapped is previewed

#### Scenario: Opening a file from a picker

- **GIVEN** «Otra carpeta» browsing `~/projects` with `notes.md` selected
- **WHEN** the user looks at its preview
- **THEN** it shows `notes.md` with no «Abrir», and «Otra carpeta» stays on `~/projects`

#### Scenario: Back in a picker with a preview open

- **GIVEN** «Otra carpeta» on a phone, browsing `~/projects` with `notes.md` selected and its preview shown
- **WHEN** the user presses the phone's back button twice
- **THEN** the first press closes the preview and leaves «Otra carpeta» on `~/projects`, and the second closes «Otra carpeta»

#### Scenario: Making a folder from a picker with a file selected

- **GIVEN** «Otra carpeta» browsing `~/projects` with `notes.md` selected
- **WHEN** the user presses «Nueva aquí…»
- **THEN** the name step asks for a new folder inside `~/projects`

### Requirement: The preview closes

The explorer's preview SHALL have a close button next to «Abrir». Pressing it, or tapping the selected file again, SHALL deselect the file and close the preview, and the list SHALL then take the whole explorer, as before any file was selected.

#### Scenario: Closing with the button

- **GIVEN** the explorer on a phone, showing `~/videos` with `INDICE.md` selected and its preview below the list
- **WHEN** the user taps the preview's close button
- **THEN** the preview closes, no file is selected and the list fills the explorer

#### Scenario: Tapping the selected file again

- **GIVEN** the explorer on a wide screen with `shot.png` selected and its preview to the right of the list
- **WHEN** the user clicks `shot.png` again
- **THEN** the preview closes and no file is selected

#### Scenario: Tapping another file

- **GIVEN** the explorer with `shot.png` selected
- **WHEN** the user taps `INDICE.md`
- **THEN** `INDICE.md` is selected and the preview shows it

### Requirement: Each file shows its type's icon

Each file in the explorer's list SHALL show an icon of its type, decided by its name's extension, ignoring letter case: image, video, audio, PDF, Markdown, code, archive, or a generic file for any other name. The icons SHALL be drawings in the style of the panel's other icons, each type in its own colour of the theme, readable in the light and the dark theme, and the generic file in a neutral one; the type SHALL also show in the drawing itself, so no type is told apart by its colour alone. Folders SHALL keep their folder icon.

#### Scenario: A folder of mixed files

- **GIVEN** a folder holding `captura.PNG`, `actual.mp4`, `nota.m4a`, `factura.pdf`, `INDICE.md`, `app.ts`, `backup.tar.gz` and `notas.txt`
- **WHEN** the explorer shows it
- **THEN** each file shows, in that order, the icon of an image, a video, an audio, a PDF, Markdown, code, an archive and a generic file, and the first seven each in a colour of their own

#### Scenario: A file with no extension

- **GIVEN** a folder holding `LICENSE`
- **WHEN** the explorer shows it
- **THEN** `LICENSE` shows the generic file icon, in the neutral colour

#### Scenario: The light theme

- **GIVEN** the panel in the light theme
- **WHEN** the explorer shows `factura.pdf` and `app.ts`
- **THEN** their icons show in two different colours that read against the light background

### Requirement: The explorer tab opens its folder in the file manager

The explorer's tab SHALL have an «Abrir carpeta» button, on every device, that opens the folder it shows in the file manager, inside that folder, on the computer the viewer's «Abrir carpeta» would choose. On macOS, a folder whose name has an extension (a package such as `Shop.xcodeproj`) SHALL show selected in the folder above, so no application starts. The panel SHALL say where it opened, or why not. The folder pickers SHALL have no such button.

#### Scenario: A folder of a Mac, without the extension

- **GIVEN** the explorer's tab showing `~/projects/shop/docs` of a macOS machine called «mac», in a browser without the twb extension
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder on «mac» opens `~/projects/shop/docs`, showing its contents, and the panel says the folder was opened on «mac»

#### Scenario: A folder of a Linux desktop

- **GIVEN** the explorer's tab showing `~/notes` of a Linux machine with a graphical session open, in a browser without the twb extension
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the machine's file manager opens `~/notes` in that session, and the panel says the folder was opened there

#### Scenario: A package folder of a Mac

- **GIVEN** the explorer's tab showing `~/projects/shop/Shop.xcodeproj` of «mac», in a browser without the twb extension
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder on «mac» shows `~/projects/shop` with `Shop.xcodeproj` selected, and no application starts

#### Scenario: The folder the explorer moved to

- **GIVEN** the explorer's tab opened at `~/projects/shop`, where the owner then entered `src`
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the file manager opens `~/projects/shop/src`

#### Scenario: Through the extension on the panel's computer

- **GIVEN** the panel in a browser with the twb extension and its helper on a Mac, and the explorer's tab showing `~/Dropbox/notes` of «linux-box», a folder the Mac also has under its home
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder on the Mac opens `~/Dropbox/notes`, nothing opens on «linux-box», and the panel says the folder was opened on this computer

#### Scenario: A folder only on its machine, through the extension

- **GIVEN** the panel in a browser with the twb extension and its helper, and the explorer's tab showing `~/work` of «linux-box», which this computer does not have
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the panel shows an error saying that `~/work` is not on this computer, and no file manager opens on this computer or on «linux-box»

#### Scenario: From the phone

- **GIVEN** the explorer's tab open on a phone, showing a folder of a macOS machine
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder opens that folder on that machine, not on the phone

#### Scenario: A folder picker

- **GIVEN** Ajustes › Carpetas browsing a machine with the explorer
- **WHEN** the owner looks at the picker's buttons
- **THEN** there is no «Abrir carpeta» among them
