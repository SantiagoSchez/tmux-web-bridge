# Spec Delta

## ADDED Requirements

### Requirement: A row of the tree shows its entry in its folder

On a device with a mouse, each row of the tree, file or folder, SHALL show a button while the mouse is over the row or the row holds the keyboard focus. Pressing it SHALL show the entry in its containing folder, where the viewer's «Abrir carpeta» opens: on macOS, Finder with the entry selected; on Linux, the containing folder. The panel SHALL say where it opened, or why it could not. Touch screens SHALL never show the button.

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
- **WHEN** the mouse is over no row and no row holds the keyboard focus
- **THEN** no row shows the button

#### Scenario: On a phone

- **GIVEN** the drawer of the right column open on «Archivos» on a phone
- **WHEN** the owner looks at the rows of the tree
- **THEN** no row, file or folder, shows the button

#### Scenario: A server with no graphical session

- **GIVEN** the tree of a Linux machine that has no graphical session, in a browser without the twb extension
- **WHEN** the owner presses the button of a file
- **THEN** the panel shows an error saying that the machine has no graphical session to open the folder in, and nothing opens
