# Spec Delta

## ADDED Requirements

### Requirement: The changes are known only while OpenSpec is on

While the hub's OpenSpec setting («Ajustes › OpenSpec») is off, the hub SHALL NOT read any repository's `openspec/changes/` and the panel SHALL know no active change of any pane: no list or «Pendientes» line, no header button, no change in a window's details and no «Propuesta de <change>» entry. Turning it on SHALL read the panes' folders again at once.

#### Scenario: Turning OpenSpec off

- **GIVEN** window «feat/74-estado» of «Local · shop» in the detailed list, its line «☑ 7/23 (30 %) · PR #74», its header button «☑ 7/23 (30 %)» and its menu entry «Propuesta de show-progress»
- **WHEN** the owner turns «Mostrar OpenSpec» off
- **THEN** on every device the line, the button and the menu entry go, and the window's row still shows its worktree

#### Scenario: Nothing is read while it is off

- **GIVEN** «Mostrar OpenSpec» off and a pane in a repository with `.claude/ka.json` and the folder `openspec/changes/show-progress/`
- **WHEN** the hub reads the worktree and branch of that pane's folder
- **THEN** the script it runs on the machine reads nothing under `openspec/` and the pane carries no change

#### Scenario: Turning OpenSpec on again

- **GIVEN** «Mostrar OpenSpec» off and a pane whose folder has the change «show-progress» at 7 of 23 tasks
- **WHEN** the owner turns it on
- **THEN** the window shows «☑ 7/23 (30 %)» again without waiting for the next 15-second reading
