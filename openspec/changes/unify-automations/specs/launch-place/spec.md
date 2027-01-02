## MODIFIED Requirements

### Requirement: Launch forms choose the folder first

The task form, «Nueva tarea», the automation form and the extension's dialog SHALL ask for the folder before the machine. The folder list SHALL hold the folders of every connected machine as «Nuevo espacio» groups them: folders of one name on several machines are one row, and with several machines each row says its machine, or how many have it. Folders gone from the disk SHALL be left out.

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

### Requirement: What is saved keeps its place

Editing an Inbox task or an automation SHALL show its own folder and machine, also when that machine is not connected or no longer offers the folder, and saving without touching them SHALL keep both. It SHALL show them, and let the owner save, also while the folders of the machines are being read and when they cannot be read. Its machine SHALL count as chosen by hand.

#### Scenario: Its machine is not connected

- **GIVEN** an automation for «shop» of «mac», which is not connected
- **WHEN** the owner edits its time and saves
- **THEN** the form showed «shop» and «mac (sin conexión)», and the automation still launches on «mac»

#### Scenario: Before the folders arrive

- **GIVEN** an automation for «shop» of «mac», connected, and another machine slow to answer with its folders
- **WHEN** the owner opens the automation, changes its time and saves at once
- **THEN** the form showed «shop» and «mac» without «sin conexión», and the automation is saved for «mac»

#### Scenario: The folders cannot be read

- **GIVEN** an automation for «shop» of «linux-box», and a request for the folders that fails
- **WHEN** the owner edits its prompt and saves
- **THEN** the automation is saved for «shop» of «linux-box»

#### Scenario: Moving it to another machine

- **GIVEN** an Inbox task for «shop» of «linux-box», and «shop» also on «mac»
- **WHEN** the owner edits it, chooses «mac» and saves
- **THEN** the task waits in the Inbox for «mac», in the folder «mac» has for «shop»
