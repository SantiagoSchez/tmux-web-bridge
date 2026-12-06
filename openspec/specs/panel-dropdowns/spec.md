# panel-dropdowns Specification

## Purpose

How the panel's drop-downs open, look and are operated: the panel's own list on a computer with a mouse, the system's picker on a touch screen, the keyboard, the search on long lists, and where the list shows on screen.

## Requirements

### Requirement: With a mouse a drop-down opens the panel's own list

On a device with a mouse, every drop-down of the panel SHALL open, when clicked, a list drawn by the panel in the style of the «⋯» menus, with its options and the chosen one marked, and SHALL never open the system's list. Choosing an option SHALL close the list and set it. A click outside the list SHALL close it without changing anything. When the drop-down's value matches none of its options, the closed drop-down SHALL show no option and its list SHALL mark none, as the system's picker does.

#### Scenario: The machine of a task

- **GIVEN** the task form open on a computer with a mouse, with the machines «mac» and «linux-box»
- **WHEN** the owner clicks the machine drop-down and then «linux-box»
- **THEN** the panel's own list opens with «mac» marked, closes on the click, and the form's machine is «linux-box»

#### Scenario: Closing without choosing

- **GIVEN** a drop-down's list open on a computer, with «mac» chosen
- **WHEN** the owner clicks outside the list
- **THEN** the list closes and «mac» is still chosen

#### Scenario: A machine removed since

- **GIVEN** an automation saved for the machine «viejo», removed since, open for editing on a computer with a mouse, with the machines «mac» and «linux-box»
- **WHEN** the owner looks at its machine drop-down and opens it
- **THEN** the drop-down shows no machine, its list marks none, and the automation keeps «viejo» until the owner picks a machine

### Requirement: Every drop-down of the panel follows this capability

Every drop-down of the panel SHALL be one of these: the machine and folder of the task form and of every form built on the same launch fields, «Rama base», the folder machine of Ajustes › Carpetas, the address of Ajustes › Máquinas, the key of a keybar button, the automations' hours and the changes view's base branch, as well as any drop-down added later.

#### Scenario: Ajustes › Carpetas

- **GIVEN** Ajustes › Carpetas open on a computer with a mouse
- **WHEN** the owner clicks the machine drop-down
- **THEN** the panel's own list opens with the machines and their number of folders

### Requirement: On a touch screen a drop-down opens the system's picker

On a device whose main pointer is a finger (a phone, a tablet), every drop-down of the panel SHALL open the system's own picker, with the same options, the same chosen one and the same effect as the panel's list.

#### Scenario: On a phone

- **GIVEN** the task form open on a phone
- **WHEN** the owner taps the folder drop-down
- **THEN** the phone's own picker opens with the machine's folders

### Requirement: The list is operated with the keyboard

A drop-down with the focus SHALL open its list with Enter, Space, Alt+↓ or ↓. In the open list, ↑ and ↓ SHALL move to the previous or next option that can be chosen, Home and End to the first and last, a letter to the next option that starts with it, Enter to choose the highlighted option, and Escape and Tab to close the list without choosing. Escape SHALL close only the list, not the dialog or the screen it is in.

#### Scenario: Choosing with the arrows

- **GIVEN** the folder drop-down with the focus and «shop» chosen, followed by «blog»
- **WHEN** the owner presses ↓ to open it, ↓ again and Enter
- **THEN** «blog» is chosen and the drop-down keeps the focus

#### Scenario: Escape inside a dialog

- **GIVEN** the list of a drop-down open inside the task form
- **WHEN** the owner presses Escape
- **THEN** the list closes, the form stays open, and the drop-down keeps its value

#### Scenario: Escape beside a file preview

- **GIVEN** Ajustes › Carpetas with a file of the explorer in preview and the machine list open
- **WHEN** the owner presses Escape
- **THEN** the list closes and the preview stays

### Requirement: The focus goes back to the drop-down

When the panel's list closes, by a choice, Escape or a click outside, the focus SHALL go back to its drop-down. A Tab SHALL close the list and move the focus on to the next field.

#### Scenario: Tab out of the list

- **GIVEN** the machine list open with the keyboard in the task form
- **WHEN** the owner presses Tab
- **THEN** the list closes without choosing and the folder drop-down has the focus

### Requirement: A long list has a search field

The panel's list of a drop-down with more than 10 options SHALL start with a search field that has the focus when the list opens. Typing in it SHALL leave only the options whose text contains what was typed, ignoring accents and case, and SHALL highlight the first of them; ↑, ↓ and Enter SHALL keep working from the field. A search that leaves no option SHALL say so. A list of 10 options or fewer SHALL have no search field.

#### Scenario: Searching a folder

- **GIVEN** a machine with 14 folders, among them «Camión» and «camino»
- **WHEN** the owner opens the folder drop-down with a mouse and types «camion»
- **THEN** only «Camión» is listed and highlighted, and Enter chooses it

#### Scenario: Nothing found

- **GIVEN** the folder list of 14 folders open with its search field
- **WHEN** the owner types «zzz»
- **THEN** the list says that no option matches, and Enter chooses nothing

### Requirement: Grouped options keep their groups

A drop-down whose options are grouped (the folders of a machine, under each folder with subfolders) SHALL show each group's name above its options in the panel's list, and the name SHALL not be an option. A search SHALL keep the name of each group that still has an option listed, and drop the others.

#### Scenario: Searching among groups

- **GIVEN** the folder list of a machine with 12 folders, among them the group «proyectos» (with «shop» and «blog») and the group «clientes» (with «acme»)
- **WHEN** the owner types «shop» in its search field
- **THEN** the list shows «proyectos» with «shop» under it, and nothing of «clientes»

### Requirement: Options that cannot be chosen

An option that cannot be chosen (a machine that is not connected, a placeholder such as «Elige una carpeta…») SHALL show dimmed in the panel's list, SHALL be skipped by the arrows and the letters, and SHALL do nothing when clicked. A drop-down that cannot be used while it loads SHALL not open.

#### Scenario: A machine offline

- **GIVEN** the task form with «mac», not connected, between two connected machines
- **WHEN** the owner moves through the machine list with ↓
- **THEN** «mac» is skipped, and clicking it does not choose it

### Requirement: The list stays on screen

The panel's list SHALL open below its drop-down, as wide as it at least, and above it when there is not enough room below. A list longer than the room it has SHALL scroll inside itself, keeping the highlighted option in view. Scrolling the page under it or resizing the window SHALL close it. The list SHALL show above the dialog or sheet that holds its drop-down, without being cut by its edges.

#### Scenario: A drop-down near the bottom

- **GIVEN** a drop-down at the bottom of a dialog, with little room below it in the window
- **WHEN** the owner opens it with a mouse
- **THEN** the list opens above the drop-down, whole or scrolling inside itself, and nothing of it is cut by the dialog
