# Spec Delta

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: The least loaded machine is proposed

**Reason**: The dialog now comes from the hub itself, so it never meets a hub that announces less than it knows: the scenario of an older hub cannot happen.

**Migration**: replaced by «The machine with the least load is proposed», which keeps the rest. A hub without the dialog is covered by `browser-extension`, «The extension says why the dialog cannot open».
