# Spec Delta

## ADDED Requirements

### Requirement: The changes' tab exists only while OpenSpec is on

While the hub's OpenSpec setting is off, the window menu SHALL NOT offer «Cambios de OpenSpec», every tab «Cambios» open in the panel SHALL close, as closing it by hand does, and the hub SHALL refuse to read a pane's changes for the tab with a 409 that says OpenSpec is off.

#### Scenario: Turning OpenSpec off with the tab open

- **GIVEN** window «feat/74-estado» showing its tab «Cambios», opened from its terminal
- **WHEN** the owner turns «Mostrar OpenSpec» off on another device
- **THEN** the tab «Cambios» closes and the window shows its terminal

#### Scenario: The window menu while OpenSpec is off

- **GIVEN** «Mostrar OpenSpec» off and window «feat/80-export», whose pane is in a git repository
- **WHEN** the owner opens its ··· menu
- **THEN** the menu has no «Cambios de OpenSpec»

#### Scenario: A reading asked while OpenSpec is off

- **GIVEN** «Mostrar OpenSpec» off
- **WHEN** the hub is asked for the changes of a pane's worktree for the tab
- **THEN** it answers 409 with «OpenSpec está desactivado en Ajustes» and runs nothing on the machine
