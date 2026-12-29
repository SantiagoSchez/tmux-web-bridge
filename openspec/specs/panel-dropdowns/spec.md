# panel-dropdowns Specification

## Purpose

How the panel's drop-downs open, look and are operated: the panel's own list on a computer with a mouse, a sheet of the panel on a touch screen, the keyboard, the search on long lists, and where the list shows on screen.

## Requirements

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

### Requirement: Every drop-down of the panel follows this capability

Every drop-down of the panel SHALL be one of these: the machine and folder of the task form and of every form built on the same launch fields, «Rama base», the folder machine of Ajustes › Carpetas, the address of Ajustes › Máquinas, the key of a keybar button, the automations' hours, the changes view's base branch and the agent selector, as well as any drop-down added later.

#### Scenario: Ajustes › Carpetas

- **GIVEN** Ajustes › Carpetas open on a computer with a mouse
- **WHEN** the owner clicks the machine drop-down
- **THEN** the panel's own list opens with the machines and their number of folders

#### Scenario: The agent selector with a mouse

- **GIVEN** «Nuevo espacio» open on a computer with a mouse
- **WHEN** the owner clicks the agent selector
- **THEN** the panel's own list opens with the three agents and the chosen one marked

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

- **GIVEN** the task form open on a computer with «shop» chosen, and its folder list open with the keyboard
- **WHEN** the owner presses Tab
- **THEN** the list closes without choosing and the machine drop-down has the focus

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

### Requirement: Grouped options keep their groups

A drop-down whose options are grouped (the folders of the launch forms, under each folder with subfolders) SHALL show each group's name above its options in the panel's list, and the name SHALL not be an option. A search SHALL keep the name of each group that still has an option listed, and drop the others.

#### Scenario: Searching among groups

- **GIVEN** the folder list of the task form with 12 folders, among them the group «proyectos» (with «shop» and «blog») and the group «clientes» (with «acme»)
- **WHEN** the owner types «shop» in its search field
- **THEN** the list shows «proyectos» with «shop» under it, and nothing of «clientes»

### Requirement: Options that cannot be chosen

An option that cannot be chosen (a placeholder such as «Elige una carpeta…») SHALL show dimmed in the panel's list, SHALL be skipped by the arrows and the letters, and SHALL do nothing when clicked. A drop-down that cannot be used while it loads SHALL not open.

#### Scenario: A machine offline

- **GIVEN** a new task in the task form, with «shop» chosen, which «linux-box», «dev-box» and «mac» have, and «mac» not connected
- **WHEN** the owner moves through the machine list with ↓
- **THEN** it goes from «linux-box» to «dev-box», both can be chosen, and «mac» is not in the list

#### Scenario: The placeholder of the folder list

- **GIVEN** the task form open on a computer, with 5 folders, and «Carpeta temporal», the first that can be chosen, chosen
- **WHEN** the owner opens the folder list and presses ↑
- **THEN** «Carpeta temporal» stays highlighted, «Elige una carpeta…» shows dimmed above it, and clicking it does not choose it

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

### Requirement: Closing the list costs one press

The press outside that closes the list SHALL do nothing else, and the press after it SHALL work as any other, whatever button closed the list and however long it took.

#### Scenario: A right click outside

- **GIVEN** the list of the agent selector open in «Nuevo espacio» on a computer
- **WHEN** the owner right-clicks outside it, closes the browser's menu and then clicks a folder
- **THEN** the list closes on the right click, and the folder opens on that one click

#### Scenario: A right click outside, then the keyboard

- **GIVEN** the list of the agent selector open in «Nuevo espacio» on a computer
- **WHEN** the owner right-clicks outside it, closes the browser's menu, goes to a folder with Tab and presses Enter
- **THEN** the folder opens on that one key press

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

### Requirement: On a touch screen a drop-down opens a sheet

On a device whose main pointer is a finger, every drop-down of the panel SHALL open a sheet of the panel titled with the field's name: from the bottom edge on a phone, centred on a wide screen. It SHALL list the same options as with a mouse, each at least 44 px high, with its drawing if it has one, the chosen one marked and in view. A tap on an option SHALL choose it and close the sheet. While it opens, nothing behind SHALL show through it. The system's own picker SHALL never open.

#### Scenario: The folder on a phone

- **GIVEN** the task form open on a phone, with 30 folders, «shop» chosen in the middle of the list
- **WHEN** the owner taps the folder drop-down
- **THEN** a sheet titled «Carpeta» rises from the bottom with the folders of every connected machine, «shop» marked and in view
- **AND** a tap on «blog» closes it and leaves «blog» chosen

#### Scenario: The sheet while it opens

- **GIVEN** the task form open on a phone, taller than the folder sheet
- **WHEN** the owner taps the folder drop-down
- **THEN** the sheet comes up opaque, and the fields of the form never show through it, neither while it rises nor when it stops, while what is around it darkens
- **AND** with reduced motion asked for in the system, it shows in its place at once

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

### Requirement: What an option adds to its name stands at the right

With a mouse, what an option of the list says after its name (the machines that have a folder, a machine's tasks in course) SHALL show at the right of its row, apart from the name and in line with that of the other options, and neither SHALL be cut. The closed drop-down SHALL show it at its right too, with a mouse and on a touch screen, in one line where a long text ends in «…». A machine with no room left SHALL show its count in the warning colour in both.

#### Scenario: The folders with a mouse

- **GIVEN** the task form open on a computer, with «shop» on two machines and «blog» only on «linux-box»
- **WHEN** the owner opens the folder drop-down
- **THEN** «shop» and «blog» stand at the left of their rows, and «2 máquinas» and «linux-box» end at the same point at the right, before the place of the tick
- **AND** no «·» joins them

#### Scenario: The closed drop-down

- **GIVEN** the task form open, with «shop» chosen, on two machines
- **WHEN** the owner looks at the folder and machine drop-downs, closed
- **THEN** «shop» and «linux-box» show at the left, and «2 máquinas» and «3/10 en curso» at the right, beside the arrow

#### Scenario: A long name with a mouse

- **GIVEN** a folder whose name and machine do not fit in one row of the list
- **WHEN** the owner opens the folder drop-down with a mouse
- **THEN** both show whole, each going on in more lines on its own side

#### Scenario: A long name in the closed drop-down

- **GIVEN** the dialog on a phone 360 px wide, with a folder of a long name that only a machine of a long name has
- **WHEN** the owner chooses it
- **THEN** the closed drop-down keeps one line, each text ends in «…» on its own side, and neither covers the other nor the arrow

#### Scenario: A machine over its limit with a mouse

- **GIVEN** «linux-box» with 12 tasks in course of 10
- **WHEN** the owner opens the machine drop-down with a mouse and chooses «linux-box»
- **THEN** «12/10 en curso» shows in the warning colour at the right, in the list and in the closed drop-down

#### Scenario: An option with only a name

- **GIVEN** the agent selector, whose options say nothing after their names
- **WHEN** the owner opens it with a mouse
- **THEN** each option shows its name and its mascot at the left, as before, and nothing at the right but the tick of the chosen one
