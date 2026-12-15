## MODIFIED Requirements

### Requirement: «Abrir carpeta» shows the file in its machine's file manager

The file viewer SHALL have an «Abrir carpeta» button next to «Abrir aparte», on every device and for every kind of file. When the panel's browser has no twb extension whose helper answers, it SHALL open the file manager on the machine where the file is: on macOS, Finder showing the file's folder with the file selected; on Linux, the file's folder in the machine's graphical session. When it opens, the panel SHALL say so, naming the machine.

#### Scenario: A file on a Mac

- **GIVEN** the viewer showing `src/app.ts` of a window on a macOS machine called «mac», in a browser without the twb extension
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder on that machine shows the folder of `src/app.ts` with the file selected, and the panel says the folder was opened on «mac»

#### Scenario: A file on a Linux desktop

- **GIVEN** the viewer showing `~/notes/plan.md` on a Linux machine with a graphical session open, in a browser without the twb extension
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the machine's file manager opens `~/notes` in that session, and the panel says the folder was opened there

#### Scenario: From the phone

- **GIVEN** the viewer open on a phone, showing a file of a macOS machine
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder opens on that machine, not on the phone

#### Scenario: The extension without its helper

- **GIVEN** the panel in a browser with the twb extension, on a computer whose kit has not installed the extension's helper
- **WHEN** the owner presses «Abrir carpeta» on a file of «mac»
- **THEN** Finder opens on «mac», and the panel says the folder was opened on «mac»

## ADDED Requirements

### Requirement: «Abrir carpeta» opens on the panel's computer through the extension

When the panel's browser has the twb extension and its helper answers, «Abrir carpeta» SHALL open the folder that holds the file on the computer the browser runs on, and nothing SHALL open on the file's machine. On macOS, Finder SHALL show that folder with the file selected; on Linux, the folder SHALL open in the file manager. The panel SHALL say the folder was opened on this computer, naming it.

#### Scenario: A Linux file opened on the Mac in front of the owner

- **GIVEN** the panel in a browser with the extension and its helper on a Mac, and the viewer showing `~/Dropbox/notes/plan.md` of «linux-box», a file the Mac also has under its home
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder on the Mac shows `~/Dropbox/notes` with `plan.md` selected, nothing opens on «linux-box», and the panel says the folder was opened on this computer

#### Scenario: A Mac file opened on a Linux desktop

- **GIVEN** the panel in a browser with the extension and its helper on a Linux desktop, and the viewer showing a file of «mac» under its home that the Linux desktop also has under its home
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the Linux desktop's file manager opens the folder that holds that file

### Requirement: The panel's computer finds the file under its own home

On the panel's computer, a file under its machine's home SHALL be looked up at the same place under the local home, and any other path SHALL be looked up as it is.

#### Scenario: A path under the home

- **GIVEN** a file `/home/ana/Dropbox/notes/plan.md` of a Linux machine whose home is `/home/ana`, and the panel on a Mac whose home is `/Users/ana`
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the Mac looks for `/Users/ana/Dropbox/notes/plan.md`

#### Scenario: A path outside the home

- **GIVEN** a file `/srv/data/report.pdf` of its machine, and the panel on a computer that has `/srv/data/report.pdf`
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** that computer opens `/srv/data`

### Requirement: «Abrir carpeta» on the panel's computer says when the file is not there

When the file is not on the panel's computer at the path it looks up, the panel SHALL show an error that names that path and says it is not on this computer, and nothing SHALL open on any machine.

When the panel's computer denies access to that path, the error SHALL say that permission is missing, not that the file is not there.

#### Scenario: A file only on its machine

- **GIVEN** the panel in a browser with the extension and its helper, and the viewer showing `~/work/log.txt` of «linux-box», which this computer does not have
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the panel shows an error saying that `~/work/log.txt` is not on this computer, and no file manager opens on this computer or on «linux-box»

#### Scenario: A file the browser has no permission to see

- **GIVEN** the panel in a browser with the extension and its helper on a Mac whose privacy settings deny the browser access to `~/Documents`, and the viewer showing `~/Documents/plan.md` of «linux-box», which the Mac has at the same path
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the panel shows an error saying that macOS does not let the browser see `~/Documents/plan.md` and that access is granted in System Settings › Privacy & Security › Files and Folders, not that the file is missing, and no file manager opens
