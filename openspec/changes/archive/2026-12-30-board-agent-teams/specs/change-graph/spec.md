# Spec Delta

## MODIFIED Requirements

### Requirement: A change's row expands and collapses its graph

Each row SHALL show the change's name and its progress and review state as text («7/23 (30 %) · PR #74 · ronda 2/3 · 1 bloqueante»). Tapping a row SHALL expand its graph under it, or collapse it. When the tab opens, only the row of the change it was opened for SHALL be expanded, or the only row when there is one.

#### Scenario: Two changes in the worktree

- **GIVEN** the tab «Cambios» opened for «show-progress», in a worktree that also has «fix-login»
- **WHEN** the owner taps the row of «fix-login»
- **THEN** the graph of «fix-login» shows under its row, and the graph of «show-progress» stays expanded

### Requirement: The tab stays current while it shows

While the tab shows and the page is visible, the panel SHALL read the changes again every 15 seconds and as soon as the progress or review state the hub reports for the pane changes. A failed reading SHALL keep the last rows and say that they could not be read. A change archived on the branch SHALL stay, as archived; a change neither active nor archived on the branch SHALL leave the list.

#### Scenario: Claude ticks a task

- **GIVEN** the graph of «show-progress» showing group 3 at «2/5», and the bar «7/23» of that change in the list
- **WHEN** the change's Claude ticks a task of group 3 and the bar in the list becomes «8/23»
- **THEN** the graph shows group 3 at «3/5» without waiting for the next 15-second reading

#### Scenario: The change is archived

- **GIVEN** the tab «Cambios» with the graph of «show-progress» expanded, in a worktree branched from `master`
- **WHEN** the change is archived on the branch
- **THEN** its row says «Archivado» with the date and its graph stays expanded
