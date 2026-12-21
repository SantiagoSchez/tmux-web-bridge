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

## MODIFIED Requirements

### Requirement: A window's changes open in one tab

A window SHALL have at most one tab «Cambios», which lists the changes of the worktree of the pane it was opened from. Opening the graph of a change SHALL show that tab, adding it after the window's tabs when it is not open, with that change's row expanded and in view. While the hub's OpenSpec setting is on, the window's menu SHALL offer «Cambios de OpenSpec», which opens that tab, when its pane is in a git repository.

#### Scenario: Opening a change's graph

- **GIVEN** window «feat/74-estado» of «Local · shop» open, working on a pane whose folder has the change «show-progress»
- **WHEN** the owner opens the graph of «show-progress»
- **THEN** a tab «Cambios» is added after the window's tabs, with the row of «show-progress» expanded and showing its graph

#### Scenario: Opening the tab of a finished worktree

- **GIVEN** window «feat/80-export» working on a worktree whose only change was archived on its branch, so its header has no «☑» button
- **WHEN** the owner chooses «Cambios de OpenSpec» in the window's menu
- **THEN** the tab «Cambios» opens with the archived change's row

#### Scenario: Opening another change of the same window

- **GIVEN** the same window with the tab «Cambios» open, the row of «show-progress» expanded, and the active change «fix-login» in the same folder, its row collapsed
- **WHEN** the owner opens the graph of «fix-login»
- **THEN** no tab is added, the tab «Cambios» shows, and the row of «fix-login» is expanded and in view

#### Scenario: Opening a change from a pane of another worktree

- **GIVEN** a window with two panes, the tab «Cambios» open for the left pane's worktree «feature-74-estado», and the right pane on the worktree «feature-80-export» with the active change «add-export»
- **WHEN** the owner opens the graph of «add-export» from the right pane
- **THEN** the tab «Cambios» lists the changes of «feature-80-export», with the row of «add-export» expanded and in view, and no row or details of «feature-74-estado»

#### Scenario: The pane moves to another worktree

- **GIVEN** the tab «Cambios» open for the pane's worktree «feature-74-estado» and then hidden, and the pane's Claude then working in the worktree «feature-80-export», which has the active change «add-export»
- **WHEN** the owner opens the graph of «add-export» from the window's header
- **THEN** the tab «Cambios» lists the changes of «feature-80-export», with the row of «add-export» expanded and in view

#### Scenario: Opening from another pane of the same worktree

- **GIVEN** the tab «Cambios» open from the left pane, with the row of «show-progress» expanded at 150 %, and the right pane in the same worktree
- **WHEN** the owner opens the graph of «fix-login» from the right pane
- **THEN** the row of «fix-login» is expanded and in view, and the row of «show-progress» stays expanded at 150 %
