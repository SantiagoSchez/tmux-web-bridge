# Spec Delta

## MODIFIED Requirements

### Requirement: The tree shows the open window's project

The «Archivos» tab SHALL show the tree of the open window's selected pane folder, the one the pane's details show, or of a folder above it the owner went up to, with the folder shown's whole path above it, `~` for the home folder, wrapped after a `/` or a `-` where it can be, never cut. Another window or pane SHALL show its own pane's tree. With no window open, the tab SHALL say that a window has to be open to see its project.

#### Scenario: A window with Claude Code in a worktree

- **GIVEN** a window whose selected pane runs Claude Code in `~/projects/shop/.claude/worktrees/feature-12-login`
- **WHEN** the owner opens «Archivos»
- **THEN** the tree shows the contents of `~/projects/shop/.claude/worktrees/feature-12-login`, with that path above it

#### Scenario: A path longer than the column

- **GIVEN** a window whose pane is in `~/worktrees/tmux-web-bridge/feature-172-vista-de-arbol-del-proyecto-y-ficheros-cambiados`, and the right column 300 px wide
- **WHEN** the owner opens «Archivos»
- **THEN** the whole path shows above the tree, on several lines, none of it cut

#### Scenario: Another window

- **GIVEN** «Archivos» showing the tree of `~/projects/shop`
- **WHEN** the owner opens a window whose pane is in `~/projects/blog`
- **THEN** the tree shows the contents of `~/projects/blog`

#### Scenario: Another pane of a split window

- **GIVEN** a window split into a pane in `~/projects/shop` and another in `~/projects/shop/web`, the first one selected
- **WHEN** the owner selects the second pane
- **THEN** the tree shows the contents of `~/projects/shop/web`

#### Scenario: No window open

- **GIVEN** the panel on the list of windows, with no window open
- **WHEN** the owner opens «Archivos»
- **THEN** the tab says that a window has to be open to see its project

### Requirement: The tree keeps what was unfolded for each project

While the panel stays open, the tree SHALL keep for each project the folder its tree shows and, for each folder shown, its unfolded folders and scroll position: going back to a project shows it as it was left, without reading its folders again. A «Volver a mirar» button SHALL read again every unfolded folder of the folder shown, and a folder gone SHALL drop out of the tree. A folded folder read before SHALL be read again when it next unfolds after «Volver a mirar».

#### Scenario: Back to a project

- **GIVEN** the tree of `~/projects/shop` with `src` and `src/components` unfolded
- **WHEN** the owner opens a window in `~/projects/blog` and then goes back to a window in `~/projects/shop`
- **THEN** the tree shows `src` and `src/components` unfolded, without «Cargando…»

#### Scenario: Back to a project shown from above

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects`
- **WHEN** the owner opens a window in `~/projects/blog` and then goes back to the window in `~/projects/shop`
- **THEN** the tree shows `~/projects`, as it was left

#### Scenario: A file created on the machine

- **GIVEN** the tree of `~/projects/shop` with `src` unfolded, and a file `src/new.ts` created on the machine afterwards
- **WHEN** the owner taps «Volver a mirar»
- **THEN** `src/new.ts` shows in the tree, and `src` is still unfolded

#### Scenario: A folded folder after «Volver a mirar»

- **GIVEN** the tree of `~/projects/shop` with `src` read and then folded, and a file `src/new.ts` created on the machine afterwards
- **WHEN** the owner taps «Volver a mirar» and then unfolds `src`
- **THEN** `src/new.ts` shows under `src`

## ADDED Requirements

### Requirement: «..» shows the tree from the folder above

The tree SHALL show a «..» row above the first entry of the folder shown, except at `/`, also while that folder loads or cannot be read. Tapping it SHALL show the tree from the folder that contains the one shown, with the folder it came from unfolded as it was, the folders unfolded inside it included, and its row in view. Entries git ignores and hidden ones SHALL be left out as anywhere in the tree, except the folders on the way down to the project folder, which SHALL show dimmed.

#### Scenario: Going up one level

- **GIVEN** the tree of `~/projects/shop`, with `src` unfolded, and `~/projects` holding `blog` and `shop`
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects` with that path above it, listing `blog` and `shop`, with `shop` unfolded and `shop/src` unfolded inside it, without «Cargando…» under them

#### Scenario: Up to the root

- **GIVEN** the tree of `~/projects`
- **WHEN** the owner taps «..» until it stops offering it
- **THEN** the tree shows the folders above one by one, ending at `/`, which has no «..»

#### Scenario: Out of the repository

- **GIVEN** the tree of `~/projects/shop`, a git repository, and `~/projects`, which is no repository and holds `.cache`, `blog` and `shop`
- **WHEN** the owner taps «..»
- **THEN** the tree lists `blog` and `shop`

#### Scenario: Going up out of an ignored folder

- **GIVEN** the tree of a window in `~/projects/shop/.claude/worktrees/feature-12-login`, in a repository that ignores `.claude/worktrees/`, with «Mostrar ocultos» off
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects/shop/.claude/worktrees` with `feature-12-login` dimmed, unfolded and in view

#### Scenario: Going up out of a hidden folder

- **GIVEN** the tree of that window gone up to `~/projects/shop/.claude`, with «Mostrar ocultos» off
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects/shop` with `.claude` dimmed and unfolded, holding `worktrees` dimmed and unfolded, and no other hidden or ignored entry

#### Scenario: Going up while a folder is loading

- **GIVEN** the tree of `~/projects/shop` on a slow machine, with `src` just unfolded and still showing «Cargando…»
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects` with `shop/src` unfolded, and the contents of `shop/src` show under it once they arrive

#### Scenario: Going up into a folder shown before, from a folder made since

- **GIVEN** the tree of a window in `~/worktrees/repo/feature-1` gone up to `~/worktrees/repo`, and the folder `~/worktrees/repo/feature-2` made on the machine afterwards
- **WHEN** the owner taps «..» in the tree of a window in `~/worktrees/repo/feature-2`
- **THEN** the tree shows `~/worktrees/repo` listing `feature-1` and `feature-2`, with `feature-2` unfolded and in view

#### Scenario: A folder that no longer exists

- **GIVEN** a window whose pane is in `~/projects/shop/.claude/worktrees/old`, deleted on the machine, and the tree showing the error that says so
- **WHEN** the owner taps «..»
- **THEN** the tree shows `~/projects/shop/.claude/worktrees`

### Requirement: A button goes back to the project folder

While the tree shows a folder above the project folder, its header SHALL show a «Volver a la carpeta del proyecto» button. Pressing it SHALL show the project folder's tree again, as it was left, its unfolded folders and scroll included. While the tree shows the project folder, the button SHALL not show.

#### Scenario: Back to the project folder

- **GIVEN** the tree of `~/projects/shop` with `src` unfolded, gone up to `~`
- **WHEN** the owner presses «Volver a la carpeta del proyecto»
- **THEN** the tree shows `~/projects/shop` with `src` unfolded, and the button is no longer shown

#### Scenario: At the project folder

- **GIVEN** a window whose pane is in `~/projects/shop`
- **WHEN** the owner opens «Archivos»
- **THEN** the header shows no «Volver a la carpeta del proyecto» button

### Requirement: The header's «Nuevo fichero» uses the folder shown

The header's «Nuevo fichero» SHALL ask for a new file inside the folder the tree shows, the project folder or the folder above it the owner went up to.

#### Scenario: A new file above the project

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects`
- **WHEN** the owner presses the header's «Nuevo fichero»
- **THEN** it asks for a new file inside `~/projects`
