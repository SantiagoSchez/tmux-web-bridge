# Spec Delta

## ADDED Requirements

### Requirement: «Abrir carpeta» shows the file in its machine's file manager

The file viewer SHALL have an «Abrir carpeta» button next to «Abrir aparte», on every device and for every kind of file. It SHALL open the file manager on the machine where the file is: on macOS, Finder showing the file's folder with the file selected; on Linux, the file's folder in the machine's graphical session. When it opens, the panel SHALL say so, naming the machine.

#### Scenario: A file on a Mac

- **GIVEN** the viewer showing `src/app.ts` of a window on a macOS machine called «mac»
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder on that machine shows the folder of `src/app.ts` with the file selected, and the panel says the folder was opened on «mac»

#### Scenario: A file on a Linux desktop

- **GIVEN** the viewer showing `~/notes/plan.md` on a Linux machine with a graphical session open
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the machine's file manager opens `~/notes` in that session, and the panel says the folder was opened there

#### Scenario: From the phone

- **GIVEN** the viewer open on a phone, showing a file of a macOS machine
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder opens on that machine, not on the phone

### Requirement: «Abrir carpeta» says why it could not open

When the file manager cannot be opened, the panel SHALL show an error that says why, and nothing SHALL open. A Linux machine with no graphical session SHALL be reported as having none. A file that no longer exists SHALL be reported as missing on its machine.

#### Scenario: A server with no graphical session

- **GIVEN** the viewer showing a file of a Linux machine that has no graphical session
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the panel shows an error saying that the machine has no graphical session to open the folder in

#### Scenario: The file was deleted

- **GIVEN** the viewer showing a file that has since been deleted on its machine
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the panel shows an error saying that the file does not exist on that machine
