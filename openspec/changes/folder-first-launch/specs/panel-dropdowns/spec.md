# Spec Delta

## MODIFIED Requirements

### Requirement: With a mouse a drop-down opens the panel's own list

On a device with a mouse, every drop-down of the panel SHALL open, when clicked, a list drawn by the panel in the style of the «⋯» menus, with its options and the chosen one marked, and SHALL never open the system's list. Choosing an option SHALL close the list and set it. A click outside the list SHALL close it without changing anything. When the drop-down's value matches none of its options, the closed drop-down SHALL show no option and its list SHALL mark none.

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
- **THEN** the drop-down shows «viejo (sin conexión)», its list marks it, and the automation keeps «viejo» until the owner picks another machine

### Requirement: A long list has a search field

The panel's list of a drop-down with more than 10 options SHALL start with a search field, which has the focus when the list opens, but on a touch screen only once tapped. Typing in it SHALL leave only the options whose text contains what was typed, ignoring accents and case, and highlight the first of them; ↑, ↓ and Enter SHALL work from the field. A search that leaves no option SHALL say so. A list of 10 options or fewer SHALL have no search field.

#### Scenario: Searching a folder

- **GIVEN** a machine with 14 folders, among them «Camión» and «camino»
- **WHEN** the owner opens the folder drop-down with a mouse and types «camion»
- **THEN** only «Camión» is listed and highlighted, and Enter chooses it

#### Scenario: Nothing found

- **GIVEN** the folder list of 14 folders open with its search field
- **WHEN** the owner types «zzz»
- **THEN** the list says that no option matches, and Enter chooses nothing

#### Scenario: Searching on a phone

- **GIVEN** the task form open on a phone, with 14 folders, among them «Camión»
- **WHEN** the owner taps the folder drop-down
- **THEN** the sheet opens with its search field and the keyboard stays hidden
- **AND** once the owner taps the field and types «camion», only «Camión» is listed, in sight above the keyboard, and a tap on it chooses it

### Requirement: The list stays on screen

With a mouse, the panel's list SHALL open below its drop-down, as wide as it at least, and above it when there is not enough room below. A list longer than the room it has SHALL scroll inside itself, keeping the highlighted option in view. Scrolling the page under it or resizing the window SHALL close it. The list SHALL show above the dialog or sheet that holds its drop-down, without being cut by its edges.

#### Scenario: A drop-down near the bottom

- **GIVEN** a drop-down at the bottom of a dialog, with little room below it in the window
- **WHEN** the owner opens it with a mouse
- **THEN** the list opens above the drop-down, whole or scrolling inside itself, and nothing of it is cut by the dialog

#### Scenario: Resizing with a mouse

- **GIVEN** a list open on a computer with a mouse
- **WHEN** the owner resizes the window
- **THEN** the list closes without choosing

### Requirement: On a touch screen the panel's list survives the keyboard

On a device whose main pointer is a finger, the open sheet of a drop-down SHALL stay open, whole on the screen, when the size of the window changes, as it does when the on-screen keyboard shows or hides or when the phone is turned.

#### Scenario: Opened with the keyboard up

- **GIVEN** «Nuevo worktree» open on a phone, with the keyboard up for the name
- **WHEN** the owner taps the agent selector
- **THEN** the keyboard hides and the sheet stays open, whole on the screen
- **AND** a tap on «Antigravity» chooses it

#### Scenario: The phone is turned

- **GIVEN** the sheet of the folder drop-down open on a phone
- **WHEN** the owner turns the phone
- **THEN** the sheet stays open, whole on the screen, and nothing is chosen

### Requirement: The open list stays beside its drop-down

With a mouse, when what holds the drop-down moves it with the list open, without the owner scrolling or resizing anything, the list SHALL move with it and stay open.

#### Scenario: The folders arrive with the list open

- **GIVEN** «Nuevo espacio» just opened, with its folders still loading, and the list of the agent selector open
- **WHEN** the folders arrive and the dialog grows
- **THEN** the list stays open right beside the selector on a computer, and the sheet stays open on a phone

### Requirement: The list belongs to its dialog

With a mouse, the panel's list of a drop-down inside a dialog SHALL be part of that dialog for a screen reader. On a touch screen, its sheet SHALL be a dialog of its own, over the other, named as the field.

#### Scenario: A screen reader in «Nuevo espacio»

- **GIVEN** the list of the agent selector open in «Nuevo espacio» on a computer
- **WHEN** a screen reader goes through the dialog
- **THEN** it finds the list with the three agents by their names, the chosen one marked

#### Scenario: A screen reader on a phone

- **GIVEN** «Nuevo espacio» open on a phone
- **WHEN** the owner opens the agent selector with a screen reader
- **THEN** it announces a dialog with the field's name, and goes through its options, the chosen one marked, and not through what is behind

## ADDED Requirements

### Requirement: On a touch screen a drop-down opens a sheet

On a device whose main pointer is a finger (a phone, a tablet), every drop-down of the panel SHALL open a sheet of the panel titled with the field's name: from the bottom edge on a phone, centred on a wide screen, as the panel's other sheets. It SHALL list the same options as with a mouse, each at least 44 px high and with its drawing if it has one, the chosen one marked and in view. A tap on an option SHALL choose it and close the sheet. The system's own picker SHALL never open.

#### Scenario: The folder on a phone

- **GIVEN** the task form open on a phone, with 30 folders, «shop» chosen in the middle of the list
- **WHEN** the owner taps the folder drop-down
- **THEN** a sheet titled «Carpeta» rises from the bottom with the folders of every connected machine, «shop» marked and in view
- **AND** a tap on «blog» closes it and leaves «blog» chosen

#### Scenario: A short list

- **GIVEN** the task form open on a phone, with two machines that have the chosen folder
- **WHEN** the owner taps the machine drop-down
- **THEN** the sheet is as high as its title and its two options, with no search field

#### Scenario: The agent selector on a phone

- **GIVEN** «Nuevo espacio» open on a phone, with «Mascotas de los agentes» on
- **WHEN** the owner taps the agent selector
- **THEN** the sheet opens with each agent's mascot beside its name, each option at least 44 px high

### Requirement: The sheet's options are easy to scan

In the sheet, what an option says after its name (the machines that have a folder, a machine's tasks in course) SHALL show apart from the name, smaller, at the right. A name that does not fit SHALL go on in a line aligned with its start and SHALL never be cut. The name of the group being read SHALL stay in view while its options scroll. A machine with no room left SHALL show its count in the warning colour.

#### Scenario: A long folder name

- **GIVEN** two machines connected and, in the group «projects», a folder «2026-12-plan-de-mudanza-de-la-oficina» that only «mac» has
- **WHEN** the owner opens the folder drop-down on a phone 360 px wide
- **THEN** the whole name shows, its second line aligned with the first, with «mac» at its right

#### Scenario: Scrolling a long group

- **GIVEN** the folder sheet open on a phone, with 25 folders under «projects»
- **WHEN** the owner scrolls to the middle of them
- **THEN** «projects» still shows above the options

#### Scenario: A machine over its limit

- **GIVEN** «linux-box» with 12 tasks in course of 10 and «mac» with 1 of 4, both with the chosen folder
- **WHEN** the owner opens the machine drop-down on a phone
- **THEN** «12/10 en curso» shows in the warning colour at the right of «linux-box», which can be chosen, and «1/4 en curso» in the usual one

### Requirement: The sheet closes without choosing

A tap outside the sheet, the phone's back button, Escape or, where it rises from the bottom, dragging it down by its top SHALL close it without changing the drop-down's value and SHALL do nothing else: whatever is behind it stays as it was.

#### Scenario: A tap outside on a phone

- **GIVEN** the sheet of the agent selector open in «Nuevo espacio» on a phone, with Claude Code chosen
- **WHEN** the owner taps outside the sheet, over a folder of the dialog
- **THEN** the sheet closes, Claude Code is still chosen, and no folder opens

#### Scenario: The back button with the sheet open

- **GIVEN** the sheet of the agent selector open in «Nuevo espacio» on a phone
- **WHEN** the owner presses the phone's back button
- **THEN** the sheet closes without choosing and the dialog stays open
- **AND** a second press closes the dialog

#### Scenario: Dragged down

- **GIVEN** the folder sheet open over the task form on a phone
- **WHEN** the owner drags it down by its title
- **THEN** the sheet closes, and the form keeps its folder and its text

## REMOVED Requirements

### Requirement: On a touch screen a drop-down opens the system's picker

**Reason**: The system's picker cannot be styled: with long names, groups and machines its options broke in uneven lines and were hard to read.

**Migration**: «On a touch screen a drop-down opens a sheet».

### Requirement: A drop-down whose options carry a drawing opens the panel's list everywhere

**Reason**: Every drop-down opens the panel's own options on a touch screen, with or without drawings.

**Migration**: «On a touch screen a drop-down opens a sheet» and «The sheet closes without choosing».
