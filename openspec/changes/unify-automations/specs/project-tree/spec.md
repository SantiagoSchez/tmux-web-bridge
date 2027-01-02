## RENAMED Requirements

- FROM: `### Requirement: The right column has a «Notas» tab and an «Archivos» tab`
- TO: `### Requirement: The right column has the tabs «Notas», «Archivos» and «Automatizaciones»`
- FROM: `### Requirement: The folded column opens on the files`
- TO: `### Requirement: The folded column opens on any of its tabs`

## MODIFIED Requirements

### Requirement: The right column has the tabs «Notas», «Archivos» and «Automatizaciones»

The right column, the sidebar on a wide screen and the drawer on a phone, SHALL show three tabs at its top: «Notas», which holds the scratchpads; «Archivos», which holds the project tree; and «Automatizaciones», which holds what `automations` says. Choosing a tab SHALL show its content in the whole column. Each device SHALL remember the tab it showed last, across reloads; a device that never chose one SHALL show «Notas».

#### Scenario: Switching to the files

- **GIVEN** a wide screen with the right column unfolded on «Notas»
- **WHEN** the owner clicks the «Archivos» tab
- **THEN** the column shows the project tree instead of the scratchpads

#### Scenario: Switching to the automations

- **GIVEN** a phone with the drawer open on «Notas»
- **WHEN** the owner taps the «Automatizaciones» tab
- **THEN** the drawer shows the automations, and «Notas» holds only the scratchpads

#### Scenario: The tab survives a reload

- **GIVEN** the right column on «Automatizaciones» on one computer
- **WHEN** the owner reloads the panel on that computer
- **THEN** the column shows «Automatizaciones»

#### Scenario: A new device starts on the notes

- **GIVEN** a device that never chose a tab of the right column
- **WHEN** the owner opens the panel on it
- **THEN** the column shows «Notas»

### Requirement: The folded column opens on any of its tabs

On a wide screen, the strip of the folded right column SHALL show three buttons, one above the other, with the icons of the column's tabs: «Notas», with the total of notes as its tab shows it, which unfolds the column on «Notas» showing the scratchpad shown last; «Archivos», which unfolds it on «Archivos»; and «Automatizaciones», which unfolds it on «Automatizaciones».

#### Scenario: Unfolding on the files

- **GIVEN** a wide screen with the right column folded into its strip
- **WHEN** the owner clicks the strip's «Archivos» button
- **THEN** the column unfolds showing the project tree

#### Scenario: The strip of a folded column

- **GIVEN** a wide screen with 5 notes in all the scratchpads
- **WHEN** the owner folds the right column
- **THEN** its strip shows the three circles with «5» and, below, the icons of «Archivos» and «Automatizaciones», and no colour of a single scratchpad

#### Scenario: Unfolding on the automations

- **GIVEN** a wide screen with the right column folded into its strip
- **WHEN** the owner clicks the strip's «Automatizaciones» button
- **THEN** the column unfolds showing the automations
