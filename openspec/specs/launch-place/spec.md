# launch-place Specification

## Purpose
How the forms that launch an agent later (the board's task forms, automations, scheduled messages and the browser extension's dialog) let the owner choose where it goes: the folder first, among those of every connected machine, then one of the machines that have it.

## Requirements

### Requirement: Launch forms choose the folder first

The task form, «Nueva tarea», the automation form, the scheduled message form and the extension's dialog SHALL ask for the folder before the machine. The folder list SHALL hold the folders of every connected machine as «Nuevo espacio» groups them: folders of one name on several machines are one row, and with several machines each row says its machine, or how many have it. Folders gone from the disk SHALL be left out.

#### Scenario: A folder on two machines

- **GIVEN** «linux-box» and «mac», both with the folder «shop» inside «projects», and «blog» only on «mac»
- **WHEN** the owner opens the folder list of the task form
- **THEN** under «projects» it offers «blog», with «mac» at its right, and «shop» once, with «2 máquinas»

#### Scenario: Kept in different places

- **GIVEN** «shop» inside «projects» on «linux-box», and «shop» added on its own on «mac»
- **WHEN** the owner opens the folder list of the extension's dialog
- **THEN** «shop» shows once, for both machines

#### Scenario: Two folders of one name on one machine

- **GIVEN** «linux-box» with «shop» inside «projects» and another «shop» inside «old»
- **WHEN** the owner opens the folder list
- **THEN** each one shows under its own heading, and choosing one never takes the other

#### Scenario: One machine

- **GIVEN** a panel with «linux-box» alone
- **WHEN** the owner opens the folder list
- **THEN** its rows show the folders' names with no machine beside them

### Requirement: The machine list holds the machines that have the folder

Once a folder is chosen, the machine field SHALL offer the connected machines that have it, in the panel's order, each with its load, and SHALL offer no other. Under it, the form SHALL show where the chosen machine keeps the folder. With no folder chosen, the field SHALL offer none and ask to choose the folder first.

#### Scenario: Only the machines that have it

- **GIVEN** the connected machines «linux-box», «mac» and «dev-box», and «shop» on the first two
- **WHEN** the owner chooses «shop»
- **THEN** the machine field offers «linux-box» and «mac», with their tasks in course, and not «dev-box»

#### Scenario: The path

- **GIVEN** «shop» in `/home/dev/shop` on «linux-box» and in `/Users/dev/code/shop` on «mac»
- **WHEN** the owner chooses «shop» and then «mac»
- **THEN** the form shows `/Users/dev/code/shop`, and the task launches there

#### Scenario: No folder yet

- **GIVEN** the automation form of a new automation
- **WHEN** the owner looks at the machine field before choosing a folder
- **THEN** it says to choose the folder first, and the form cannot be saved

### Requirement: A machine chosen by hand stays

Once the owner chooses by hand another machine than the one shown, the form SHALL keep it when another folder is chosen, as long as that machine has it; else it SHALL propose the least loaded again. The agent proposed SHALL follow the folder and the machine shown.

#### Scenario: Another folder of the same machine

- **GIVEN** «mac» chosen by hand for «shop», with «linux-box» less loaded
- **WHEN** the owner chooses «blog», which both have
- **THEN** «mac» stays chosen

#### Scenario: A folder it does not have

- **GIVEN** «mac» chosen by hand
- **WHEN** the owner chooses «api», which only «linux-box» and «dev-box» have
- **THEN** the form proposes the less loaded of those two

### Requirement: A remembered folder is found on any machine

A folder a form remembers SHALL be proposed again while a connected machine has it, also when the machine it was last used on is not connected or no longer has it: the row that holds that machine's folder, else the row of its name. The machine SHALL be proposed by load. What a device or the extension remembered before this change SHALL still be read.

#### Scenario: The other machine

- **GIVEN** a task added from the board «Producto» for «shop» of «linux-box», which is now without connection, and «shop» also on «mac»
- **WHEN** the owner opens the form on another card of «Producto»
- **THEN** it proposes «shop» and «mac»

#### Scenario: Nowhere to be found

- **GIVEN** a remembered folder that no connected machine has
- **WHEN** the owner opens the form on another card of the board
- **THEN** no folder is chosen

#### Scenario: Remembered by an earlier version

- **GIVEN** a device that remembers «linux-box» and its folder «shop» for «acme/shop», from before this change
- **WHEN** the owner opens the form on an issue of «acme/shop»
- **THEN** it proposes «shop»

### Requirement: What is saved keeps its place

Editing an Inbox task, an automation or a scheduled message SHALL show its own folder and machine, also when that machine is not connected or no longer offers the folder, and saving without touching them SHALL keep both. It SHALL show them, and let the owner save, also while the folders of the machines are being read and when they cannot be read. Its machine SHALL count as chosen by hand.

#### Scenario: Its machine is not connected

- **GIVEN** an automation for «shop» of «mac», which is not connected
- **WHEN** the owner edits its time and saves
- **THEN** the form showed «shop» and «mac (sin conexión)», and the automation still launches on «mac»

#### Scenario: Before the folders arrive

- **GIVEN** an automation for «shop» of «mac», connected, and another machine slow to answer with its folders
- **WHEN** the owner opens the automation, changes its time and saves at once
- **THEN** the form showed «shop» and «mac» without «sin conexión», and the automation is saved for «mac»

#### Scenario: The folders cannot be read

- **GIVEN** a scheduled message for «shop» of «linux-box», and a request for the folders that fails
- **WHEN** the owner edits its prompt and saves
- **THEN** the message is saved for «shop» of «linux-box»

#### Scenario: Moving it to another machine

- **GIVEN** an Inbox task for «shop» of «linux-box», and «shop» also on «mac»
- **WHEN** the owner edits it, chooses «mac» and saves
- **THEN** the task waits in the Inbox for «mac», in the folder «mac» has for «shop»

### Requirement: The form says which folders are missing

Under the folder list, the form SHALL name the machines whose folders it does not offer: those without connection and those whose folders could not be read, with the reason. With no folder on any connected machine it SHALL say so and where they are added, and with no machine connected it SHALL say that.

#### Scenario: A machine without connection

- **GIVEN** «mac» without connection
- **WHEN** the owner opens «Nueva tarea»
- **THEN** the form says that the folders of «mac» are not listed because it is not connected

#### Scenario: Folders that could not be read

- **GIVEN** «linux-box» connected, whose folders could not be read in time
- **WHEN** the owner opens the extension's dialog
- **THEN** it names «linux-box» with the reason, and offers the folders of the other machines

### Requirement: The machine with the least load is proposed

When a folder is chosen, the form SHALL propose, of the machines it offers, the one with the smallest share of its limit in course; between equal shares, the one with fewer tasks in course, then the first in the panel's order. A machine whose load is not known SHALL come after those whose load is, and one that lost the folder of what is being edited, last. The proposal SHALL be made when the folder is chosen or first shown and SHALL NOT move while the form is open because the loads change.

#### Scenario: Different limits

- **GIVEN** «shop» on «linux-box», with 3 of 10 in course, and on «mac», with 2 of 4
- **WHEN** the owner chooses «shop»
- **THEN** the form proposes «linux-box»

#### Scenario: The same share

- **GIVEN** «shop» on «linux-box» and «mac», both with nothing in course
- **WHEN** the owner chooses «shop»
- **THEN** the form proposes the first of the two in the panel's order

#### Scenario: A machine over its limit is the only one

- **GIVEN** «blog» only on «mac», with 5 of 4 in course
- **WHEN** the owner chooses «blog»
- **THEN** the form proposes «mac» with its count in red, and «Ejecutar ya» launches there

#### Scenario: A task ends while the form is open

- **GIVEN** a form of the panel with «linux-box» proposed
- **WHEN** «mac», which also has the folder, becomes the least loaded
- **THEN** the counts change and «linux-box» stays chosen

#### Scenario: A task ends while the dialog of another program is open

- **GIVEN** the dialog open in the extension, with «linux-box» proposed at 3 of 10
- **WHEN** a task of «linux-box» ends
- **THEN** the dialog keeps the counts it read when it opened, and «linux-box» stays chosen

#### Scenario: The folder is gone from its machine

- **GIVEN** an Inbox task for «shop» of «linux-box», connected and with no load, where that folder was deleted, and «shop» also on «mac»
- **WHEN** the owner edits it, chooses «mac», then «api», which only «linux-box» has, and then «shop» again
- **THEN** the form proposes «mac»
