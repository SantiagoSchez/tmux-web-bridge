# Spec Delta

## MODIFIED Requirements

### Requirement: The explorer lists a folder's contents

The file explorer SHALL list the folders and then the files of the folder it shows, each group in name order, ignoring letter case, with each file's size. It SHALL show the folder's whole path, with `~` for the home folder. A folder with more than 2000 folders or more than 2000 files SHALL list the first 2000 of each kind in name order and say how many entries it leaves out. A folder that is there but that the machine's user cannot open SHALL show an error that says so, not that the folder is missing.

#### Scenario: Folders first, then files with their size

- **GIVEN** a folder `~/videos` holding the folder `frames`, the file `actual.mp4` of 284 MB and the file `INDICE.md` of 2 KB
- **WHEN** the explorer shows `~/videos`
- **THEN** it lists `frames` first, then `actual.mp4` with «284 MB» and `INDICE.md` with «2 KB»
- **AND** its title shows `~/videos`

#### Scenario: A folder of thousands of frames

- **GIVEN** a folder `~/videos/frames` holding 18 000 files `f00001.png` to `f18000.png`
- **WHEN** the explorer shows it
- **THEN** it lists `f00001.png` to `f02000.png` with their sizes
- **AND** it says 16 000 entries are left out

#### Scenario: Empty folder

- **GIVEN** an empty folder
- **WHEN** the explorer shows it
- **THEN** it says the folder is empty

#### Scenario: Folder that does not exist

- **GIVEN** a path that is no folder of the machine
- **WHEN** the explorer is asked to show it
- **THEN** it shows an error that names the path and the machine

#### Scenario: A folder the machine's user cannot open

- **GIVEN** a folder `~/shop/private` that exists but that the machine's user has no permission to open
- **WHEN** the explorer is asked to show it
- **THEN** it shows an error saying there is no permission to open `~/shop/private` on that machine, not that it does not exist
