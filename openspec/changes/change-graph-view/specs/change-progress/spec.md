# Spec Delta

## MODIFIED Requirements

### Requirement: The open window's header opens each change's tasks

The header of an open window SHALL show one button per active change with progress of the folder of the pane the window works on, as many as fit its width (see «The open window's header fits its width»), labelled «☑» and its progress with its percentage, whose accessible name holds the change's name and its full progress. When the header is narrow, the button SHALL show only «☑» and the percentage. Pressing it SHALL open the window's tab «Cambios» with that change's graph expanded (capability `change-graph`).

#### Scenario: Opening the tasks from the header

- **GIVEN** window «feat/74-estado» of «Local · shop» open, working on a pane whose folder has the change «show-progress» at 7 of 23 tasks
- **WHEN** the owner presses the header's «☑ 7/23 (30 %)» button
- **THEN** the tab «Cambios» opens with the graph of «show-progress» expanded, its task groups among its nodes

#### Scenario: A narrow header shows only the percentage

- **GIVEN** window «feat/74-estado» open on a phone, its header narrow, working on a pane whose folder has the change «show-progress» at 7 of 23 tasks
- **WHEN** its header shows
- **THEN** the change's button reads «☑ 30 %» and its accessible name still holds «show-progress» and «7/23 (30 %)»

#### Scenario: A change with only a proposal

- **GIVEN** an open window whose pane's folder has only the change «add-export», with no `tasks.md`
- **WHEN** its header shows
- **THEN** it shows no change button
