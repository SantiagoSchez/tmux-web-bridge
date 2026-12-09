# Spec Delta

## MODIFIED Requirements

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
