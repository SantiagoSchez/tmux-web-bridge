# Spec Delta

## ADDED Requirements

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
