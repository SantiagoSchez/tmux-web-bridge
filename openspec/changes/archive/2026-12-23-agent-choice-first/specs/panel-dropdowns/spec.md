# Spec Delta

## ADDED Requirements

### Requirement: A drop-down whose options carry a drawing opens the panel's list everywhere

A drop-down whose options carry a drawing (the agent selector with «Mascotas de los agentes» on) SHALL open the panel's own list on a touch screen too, with each drawing beside its option's text, each option at least 44 px high, and SHALL show the chosen option's drawing when closed. On a phone, the back button SHALL close only the open list. With no drawing to show, it SHALL follow the rule of every other drop-down.

#### Scenario: The agent selector on a phone

- **GIVEN** «Nuevo espacio» open on a phone, with «Mascotas de los agentes» on
- **WHEN** the owner taps the agent selector
- **THEN** the panel's own list opens with each agent's mascot beside its name, each option at least 44 px high
- **AND** a tap on one chooses it and closes the list

#### Scenario: A tap outside on a phone

- **GIVEN** the list of the agent selector open on a phone, with Claude Code chosen
- **WHEN** the owner taps a folder of the dialog, outside the list
- **THEN** the list closes, Claude Code is still chosen, and no folder opens

#### Scenario: The back button with the list open

- **GIVEN** the list of the agent selector open in «Nuevo espacio» on a phone
- **WHEN** the owner presses the phone's back button
- **THEN** the list closes without choosing and the dialog stays open
- **AND** a second press closes the dialog

#### Scenario: Without mascots on a phone

- **GIVEN** «Mascotas de los agentes» off on the phone
- **WHEN** the owner taps the agent selector
- **THEN** the phone's own picker opens with the three names

### Requirement: On a touch screen the panel's list survives the keyboard

On a device whose main pointer is a finger, the panel's open list SHALL stay open beside its drop-down when the height of the window changes, as it does when the on-screen keyboard shows or hides, or when what holds the drop-down scrolls by itself. It SHALL close when the width of the window changes or the drop-down leaves the window.

#### Scenario: Opened with the keyboard up

- **GIVEN** «Nuevo worktree» open on a phone, with the keyboard up for the name and «Mascotas de los agentes» on
- **WHEN** the owner taps the agent selector
- **THEN** the keyboard hides and the list stays open beside the selector, whole on the screen
- **AND** a tap on «Antigravity» chooses it

#### Scenario: The phone is turned

- **GIVEN** the list of the agent selector open on a phone
- **WHEN** the owner turns the phone
- **THEN** the list closes without choosing

### Requirement: The open list stays beside its drop-down

When what holds the drop-down moves it with the list open, without the owner scrolling or resizing anything, the list SHALL move with it and stay open.

#### Scenario: The folders arrive with the list open

- **GIVEN** «Nuevo espacio» just opened, with its folders still loading, and the list of the agent selector open
- **WHEN** the folders arrive and the dialog grows
- **THEN** the list stays open right beside the selector, on a computer and on a phone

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

The panel's list of a drop-down inside a dialog SHALL be part of that dialog for a screen reader.

#### Scenario: A screen reader in «Nuevo espacio»

- **GIVEN** the list of the agent selector open in «Nuevo espacio»
- **WHEN** a screen reader goes through the dialog
- **THEN** it finds the list with the three agents by their names, the chosen one marked

## MODIFIED Requirements

### Requirement: The list stays on screen

The panel's list SHALL open below its drop-down, as wide as it at least, and above it when there is not enough room below. A list longer than the room it has SHALL scroll inside itself, keeping the highlighted option in view. With a mouse, scrolling the page under it or resizing the window SHALL close it. The list SHALL show above the dialog or sheet that holds its drop-down, without being cut by its edges.

#### Scenario: A drop-down near the bottom

- **GIVEN** a drop-down at the bottom of a dialog, with little room below it in the window
- **WHEN** the owner opens it with a mouse
- **THEN** the list opens above the drop-down, whole or scrolling inside itself, and nothing of it is cut by the dialog

#### Scenario: Resizing with a mouse

- **GIVEN** a list open on a computer with a mouse
- **WHEN** the owner resizes the window
- **THEN** the list closes without choosing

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

### Requirement: On a touch screen a drop-down opens the system's picker

On a device whose main pointer is a finger (a phone, a tablet), every drop-down of the panel SHALL open the system's own picker, with the same options, the same chosen one and the same effect as the panel's list. The one exception SHALL be a drop-down whose options carry a drawing, which the system's picker cannot show.

#### Scenario: On a phone

- **GIVEN** the task form open on a phone
- **WHEN** the owner taps the folder drop-down
- **THEN** the phone's own picker opens with the machine's folders
