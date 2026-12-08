# file-editing Specification

## Purpose

Changing the files of a machine from the panel: editing a text file in its tab, creating a file from the project tree or the explorer, and moving a file to its machine's trash.

## Requirements

### Requirement: A text file shown whole can be edited

A file's tab SHALL offer «Editar» when it shows a text file whole: valid UTF-8 text, not cut by the 2 MB the viewer reads. A Markdown or HTML file SHALL offer it from its text view. «Editar» SHALL turn the text into an editor with the same highlighting and line numbers. A file the viewer cannot show as text, or shows only in part, SHALL NOT offer «Editar».

#### Scenario: Editing a source file

- **GIVEN** the tab of `src/app.ts`, 4 KB
- **WHEN** the owner taps «Editar» and types in the text
- **THEN** the text changes where the owner typed, highlighted as TypeScript

#### Scenario: A Markdown file

- **GIVEN** the tab of `README.md` showing it rendered
- **WHEN** the owner looks for «Editar»
- **THEN** it is not there until the owner taps «Ver el texto», and then it is

#### Scenario: A file cut by the size limit

- **GIVEN** the tab of a log of 30 MB, which shows its first 2 MB
- **WHEN** the owner looks at its buttons
- **THEN** there is no «Editar»

### Requirement: Saving keeps the file's line endings

Saving SHALL end every line of the file as the file ended them when it was read, `\n`, `\r\n` or `\r`, the lines the owner types, pastes or drops included, whatever endings the pasted text had, and SHALL keep a UTF-8 byte order mark at the file's start. A file whose lines end in more than one way SHALL NOT offer «Editar».

#### Scenario: A file with Windows line endings

- **GIVEN** the tab of `notes.txt`, whose lines end in `\r\n` and which starts with a UTF-8 byte order mark
- **WHEN** the owner taps «Editar», adds a line and saves
- **THEN** every line of the file on the machine ends in `\r\n`, the new one included, and the file still starts with the byte order mark

#### Scenario: Lines pasted into a Windows file

- **GIVEN** the tab of `notes.txt`, whose lines end in `\r\n`, being edited
- **WHEN** the owner pastes `tres` and `cuatro`, two lines copied from a file whose lines end in `\n`, and saves
- **THEN** the tab shows `tres` and `cuatro` as two lines, and every line of the file on the machine ends in `\r\n`

#### Scenario: Mixed line endings

- **GIVEN** the tab of `mixed.txt`, some of whose lines end in `\r\n` and others in `\n`
- **WHEN** the owner looks at its buttons
- **THEN** there is no «Editar», and the text shows with its line numbers

### Requirement: Saving writes the file on its machine

While editing, «Guardar», and ⌘S on a Mac or Ctrl+S elsewhere, SHALL write the text to the file on its machine, replacing its content and keeping its permissions, and SHALL say that it saved. «Guardar» SHALL be disabled while the text is the same as the file's. A file that cannot be written (no permission, a full disk, the machine offline) SHALL show the error and keep the text being edited.

#### Scenario: Saving with the keyboard

- **GIVEN** the tab of `scripts/deploy.sh`, executable, being edited with a line added
- **WHEN** the owner presses ⌘S on a Mac
- **THEN** the file on the machine holds the line added, it is still executable, and the tab says it saved

#### Scenario: A file without permission to write

- **GIVEN** the tab of `/etc/hosts` being edited, on a machine whose user cannot write it
- **WHEN** the owner taps «Guardar»
- **THEN** the tab says there is no permission to write `/etc/hosts`, and the text keeps the owner's changes

### Requirement: Saving refuses a file changed since it was read

Saving SHALL check that the file on the machine is still what the tab read. When it changed meanwhile (Claude or the owner edited it on the machine), saving SHALL NOT write, and SHALL say that the file changed since it was opened, offering «Recargar», which drops the edits and shows the file as it is now, and «Sobrescribir», which writes the edits over it.

#### Scenario: Claude changed the file

- **GIVEN** the tab of `src/app.ts` being edited, and Claude writing to `src/app.ts` afterwards
- **WHEN** the owner taps «Guardar»
- **THEN** the file keeps Claude's version, and the tab says it changed since it was opened, with «Recargar» and «Sobrescribir»

#### Scenario: Overwriting

- **GIVEN** that same warning
- **WHEN** the owner taps «Sobrescribir»
- **THEN** the file holds the owner's text, and the tab says it saved

### Requirement: Edits are not lost by closing

Closing a file's tab with edits not saved, or reloading or leaving the panel, SHALL ask first. In the panel the question SHALL offer «Descartar los cambios», which closes the tab, and «Seguir editando», which keeps it.

#### Scenario: Closing with edits

- **GIVEN** the tab of `src/app.ts` with edits not saved
- **WHEN** the owner taps its ×
- **THEN** the panel asks whether to discard the changes, and the tab stays until the owner taps «Descartar los cambios»

### Requirement: A new file from the project tree or the explorer

The project tree's header and the explorer SHALL have «Nuevo fichero», which asks for a name from the project folder or from the folder the explorer shows, creating the missing folders a name with `/` gives. The file SHALL be created empty, open in a tab ready to edit and show in the tree or the explorer. A name that exists SHALL be refused, leaving that file untouched, and so SHALL an empty name, an absolute path and a name with a `..` part.

#### Scenario: A file in a new folder

- **GIVEN** the project tree of `~/shop`, which has no folder `docs/notes`
- **WHEN** the owner taps «Nuevo fichero» and writes `docs/notes/ideas.md`
- **THEN** `~/shop/docs/notes/ideas.md` exists and is empty, its tab opens ready to edit, and the tree shows it under `docs/notes` once unfolded

#### Scenario: A name that exists

- **GIVEN** the explorer in `~/shop`, which holds `README.md`
- **WHEN** the owner taps «Nuevo fichero» and writes `README.md`
- **THEN** the panel says that `README.md` already exists, and the file keeps its content

#### Scenario: A name that leaves the folder

- **GIVEN** the project tree of `~/shop`
- **WHEN** the owner taps «Nuevo fichero» and writes `../secret.txt`
- **THEN** the panel refuses the name and creates nothing

### Requirement: Each folder of the tree has its own «Nuevo fichero»

Each folder row of the project tree SHALL have a «Nuevo fichero» button that asks for a name from that folder, and creates and opens the file as the header's «Nuevo fichero» does. The button SHALL show while the pointer is over the row with a mouse, and always on a touch screen.

#### Scenario: A file in a folder of the tree

- **GIVEN** the project tree of `~/shop` with `docs` unfolded
- **WHEN** the owner taps the «Nuevo fichero» of the `docs` row and writes `notes.md`
- **THEN** `~/shop/docs/notes.md` exists and is empty, its tab opens ready to edit, and the tree shows it under `docs`

### Requirement: A file goes to its machine's trash

A file's tab SHALL have «Borrar», which asks for confirmation naming the file and its machine, and then moves the file to that machine's trash: the user's trash on a Mac, and on Linux the desktop's trash, also when the machine has no desktop running. A file of the same name already in the trash SHALL NOT be overwritten. After it, the tab SHALL close and the project tree and the explorer SHALL stop showing the file. Only files SHALL be moved to the trash, never folders.

#### Scenario: Moving a file to the trash

- **GIVEN** the tab of `~/shop/notes.txt` on the machine «mac»
- **WHEN** the owner taps «Borrar» and confirms
- **THEN** `notes.txt` is in the trash of «mac» and no longer in `~/shop`, its tab is closed, and the tree no longer lists it

#### Scenario: Cancelling

- **GIVEN** the confirmation of «Borrar» for `notes.txt`
- **WHEN** the owner cancels
- **THEN** the file stays where it was and its tab stays open

#### Scenario: A machine without a desktop

- **GIVEN** a Linux machine with no desktop session, and the tab of `~/notes.txt` on it
- **WHEN** the owner taps «Borrar» and confirms
- **THEN** `notes.txt` is in `~/.local/share/Trash/files`, with its note of where it came from in `~/.local/share/Trash/info`
