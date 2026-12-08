# Spec Delta

## MODIFIED Requirements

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

### Requirement: The selected file shows its preview

Tapping a file in the explorer SHALL select it and show its preview next to the list: to the right of the list when the explorer is at least 720 px wide (its tab on a computer), below the list when it is narrower (the phone, and the folder pickers of Ajustes and «Nueva carpeta» on any screen). The preview SHALL show what the file's tab shows for that kind of file. In the explorer's tab the preview SHALL have an «Abrir» button; the folder pickers' preview SHALL have none.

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

### Requirement: The folder pickers browse with the explorer

Ajustes › Carpetas and «Nueva carpeta» SHALL browse the machine with the file explorer, files and preview included. Their confirming button SHALL use the folder the explorer shows, never a selected file. While a picker's explorer shows a preview, the phone's back button and Escape SHALL close the preview first, and the next press SHALL do what it does with no preview: close «Nueva carpeta», or leave Ajustes › Carpetas.

#### Scenario: Adding a folder in Ajustes › Carpetas

- **GIVEN** Ajustes › Carpetas browsing `~/projects/shop`, with `README.md` selected
- **WHEN** the user taps the button that adds the folder
- **THEN** the folder added is `~/projects/shop`

#### Scenario: Files in «Nueva carpeta»

- **GIVEN** «Nueva carpeta» browsing a folder that holds files
- **WHEN** the user looks at the list and taps one of the files
- **THEN** the files are listed with their sizes and the one tapped is previewed

#### Scenario: Opening a file from a picker

- **GIVEN** «Nueva carpeta» browsing `~/projects` with `notes.md` selected
- **WHEN** the user looks at its preview
- **THEN** it shows `notes.md` with no «Abrir», and «Nueva carpeta» stays on `~/projects`

#### Scenario: Back in a picker with a preview open

- **GIVEN** «Nueva carpeta» on a phone, browsing `~/projects` with `notes.md` selected and its preview shown
- **WHEN** the user presses the phone's back button twice
- **THEN** the first press closes the preview and leaves «Nueva carpeta» on `~/projects`, and the second closes «Nueva carpeta»

## RENAMED Requirements

- FROM: `### Requirement: «Abrir» opens the whole file over the explorer`
- TO: `### Requirement: «Abrir» opens the whole file in a tab`

## REMOVED Requirements

### Requirement: Each window opens the explorer in its folder

**Reason**: The «Archivos» tab of the right column shows the project of the open window, so the header's folder button repeats it and takes room the header lacks on a phone.

**Migration**: The project tree of `project-tree`; the explorer still opens from a folder link, a folder opened as a file and the folder pickers.

### Requirement: The explorer goes back one screen at a time

**Reason**: The explorer opens in a tab of the window instead of a screen of the file viewer's stack of sheets.

**Migration**: «Closing a tab» and «The phone's back button closes the tab and goes back to where it was opened» of `window-tabs`, which closes the explorer's preview first.
