# Spec Delta

## MODIFIED Requirements

### Requirement: The tree shows the open window's project

The «Archivos» tab SHALL show the tree of the open window's selected pane folder, the one the pane's details show, or of another folder the owner moved to with «..» or by entering a folder, with the folder shown's whole path above it, `~` for the home folder, wrapped after a `/` or a `-` where it can be, never cut. Another window or pane SHALL show its own pane's tree. With no window open, the tab SHALL say that a window has to be open to see its project.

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

### Requirement: Folders unfold in place

The tree SHALL list each folder's folders and then its files, each group in name order, ignoring letter case, the files with their type's icon. Tapping a folder's arrow or icon SHALL unfold it under itself, indented, and tapping them again SHALL fold it; to a finger, the arrow and the icon SHALL make one zone at least the panel's tap size wide. Lines SHALL join each row to its folder as the `tree` command draws them, from the folder's arrow down to its last row.

#### Scenario: Unfolding a folder

- **GIVEN** the tree of `~/projects/shop`, which holds the folder `src` and the file `README.md`
- **WHEN** the owner taps the arrow of `src`, which holds `app.ts`
- **THEN** `app.ts` shows under `src`, indented, and `README.md` stays below it

#### Scenario: Unfolding from the icon

- **GIVEN** the tree of `~/projects/shop` with `src` folded
- **WHEN** the owner taps the folder icon of `src`
- **THEN** the contents of `src` show under it, and the tree still shows `~/projects/shop`

#### Scenario: Folding it again

- **GIVEN** `src` unfolded in the tree
- **WHEN** the owner taps the arrow of `src`
- **THEN** its contents are no longer shown

#### Scenario: The zone a finger taps on a phone

- **GIVEN** the tree on a phone
- **WHEN** the owner taps just right of the folder icon of `src`, inside the panel's tap size measured from the row's arrow
- **THEN** `src` unfolds, and the tree still shows the same folder

#### Scenario: The lines of nested folders

- **GIVEN** the tree of `~/shop` with `src` and `src/components` unfolded
- **WHEN** the owner looks at the rows under `src/components`
- **THEN** a vertical line runs down from the arrow of `components`, unbroken, with a horizontal line to each of its rows, and the line from the arrow of `src` runs beside it, on to the next row of `src`

#### Scenario: The last row of a folder

- **GIVEN** `src` unfolded, with `app.ts` as its last entry
- **WHEN** the owner looks at the row of `app.ts`
- **THEN** the vertical line from the arrow of `src` ends at that row, where its horizontal line to `app.ts` starts, and goes no lower

### Requirement: A folder is read when it first unfolds

A folder of the tree SHALL be read from the machine the first time it unfolds, showing «Cargando…» under it meanwhile. A folder that cannot be read SHALL show the error under itself, and SHALL be read again the next time it unfolds. A folder of more than 2000 folders or more than 2000 files SHALL list the first ones and say how many it leaves out, as the explorer does.

#### Scenario: Reading a folder

- **GIVEN** the tree of `~/projects/shop` with `src` never unfolded
- **WHEN** the owner taps the arrow of `src`
- **THEN** «Cargando…» shows under `src` until its contents arrive and take its place

#### Scenario: A folder of thousands of files

- **GIVEN** a project whose folder `frames` holds 18 000 files
- **WHEN** the owner unfolds `frames`
- **THEN** the tree lists its first 2000 files and says 16 000 entries are left out

#### Scenario: A folder that cannot be read

- **GIVEN** the tree of a project whose folder `private` the machine's user cannot open
- **WHEN** the owner taps the arrow of `private`
- **THEN** an error under `private` says there is no permission to open it

### Requirement: A button goes back to the project folder

While the tree shows a folder other than the project folder, above it, below it or beside it, its header SHALL show a «Volver a la carpeta del proyecto» button. Pressing it SHALL show the project folder's tree again, as it was left, its unfolded folders and scroll included. While the tree shows the project folder, the button SHALL not show.

#### Scenario: Back to the project folder

- **GIVEN** the tree of `~/projects/shop` with `src` unfolded, gone up to `~`
- **WHEN** the owner presses «Volver a la carpeta del proyecto»
- **THEN** the tree shows `~/projects/shop` with `src` unfolded, and the button is no longer shown

#### Scenario: Back from a folder beside the project

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects` and into `blog`
- **WHEN** the owner presses «Volver a la carpeta del proyecto»
- **THEN** the tree shows `~/projects/shop` as it was left, and the button is no longer shown

#### Scenario: At the project folder

- **GIVEN** a window whose pane is in `~/projects/shop`
- **WHEN** the owner opens «Archivos»
- **THEN** the header shows no «Volver a la carpeta del proyecto» button

### Requirement: The header's «Nuevo fichero» uses the folder shown

The header's «Nuevo fichero» SHALL ask for a new file inside the folder the tree shows, the project folder or another folder the owner moved to.

#### Scenario: A new file above the project

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects`
- **WHEN** the owner presses the header's «Nuevo fichero» and names the file `notes.md`
- **THEN** `~/projects/notes.md` is created and shows in the tree

#### Scenario: A new file in a folder entered

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects` and into `blog`
- **WHEN** the owner presses the header's «Nuevo fichero» and names the file `todo.md`
- **THEN** `~/projects/blog/todo.md` is created and shows in the tree

## ADDED Requirements

### Requirement: Tapping a folder's name shows the tree from it

Tapping a folder's name SHALL show the tree from that folder, its path above and «..» over its first entry, with what was unfolded inside it and what was kept of it from before, without reading it again; «..» SHALL merge into the folder above the same way. Of a folder read in both trees, the newer read SHALL win. Reaching the project folder SHALL show its own tree as left. The folders on the way down to it SHALL show even when hidden or ignored, dimmed, unfolded or folded as they were.

#### Scenario: Entering a folder

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects`, which holds `blog` and `shop`
- **WHEN** the owner taps the name `blog`
- **THEN** the tree shows the contents of `~/projects/blog`, with that path above it, «..» above its first entry and the «Volver a la carpeta del proyecto» button in the header

#### Scenario: What was unfolded inside comes along

- **GIVEN** the tree of `~/projects` with `blog` and `blog/src` unfolded
- **WHEN** the owner taps the name `blog`
- **THEN** the tree shows `~/projects/blog` with `src` unfolded, without «Cargando…» under it

#### Scenario: Entering a folder shown before

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects` with `blog` unfolded, then into `blog`, where `posts` was unfolded and `todo.md` created, then back with «Volver a la carpeta del proyecto» and up to `~/projects` again
- **WHEN** the owner taps the name `blog`
- **THEN** the tree shows `~/projects/blog` with `posts` unfolded and `todo.md` listed

#### Scenario: Entering a folder nested in the tree

- **GIVEN** the tree of a window in `~/projects/shop`, gone up to `~/projects`, with `blog` unfolded holding `src`
- **WHEN** the owner taps the name `src` under `blog`, and then taps «..» twice and the name `shop`
- **THEN** the tree shows `~/projects/blog/src`, then `~/projects/blog` and `~/projects`, and last `~/projects/shop` with no «Volver a la carpeta del proyecto» button

#### Scenario: Up again after entering a nested folder

- **GIVEN** the tree of `~/projects` with `blog`, `blog/posts` and `blog/src` unfolded, and `~/projects/blog` shown once before, when `posts` was folded and `posts/new.md` not yet made
- **WHEN** the owner taps the name `src` under `blog`, and then taps «..» twice
- **THEN** the tree shows `~/projects` with `blog/posts` still unfolded and `posts/new.md` listed

#### Scenario: Back down into the project folder

- **GIVEN** the tree of a window in `~/projects/shop` with `src` unfolded, gone up to `~/projects`
- **WHEN** the owner taps the name `shop`
- **THEN** the tree shows `~/projects/shop` with `src` unfolded, and the header shows no «Volver a la carpeta del proyecto» button

#### Scenario: Into a folder of the project and up again

- **GIVEN** the tree of a window in `~/projects/shop`, which holds `src`
- **WHEN** the owner taps the name `src` and then taps «..»
- **THEN** the tree shows `~/projects/shop` again, with `src` unfolded, and the header shows no «Volver a la carpeta del proyecto» button

#### Scenario: Into a hidden folder on the way to the project

- **GIVEN** the tree of a window in `~/projects/shop/.claude/worktrees/feature-12-login`, gone up to `~/projects/shop`, with «Mostrar ocultos» off
- **WHEN** the owner taps the name `.claude`
- **THEN** the tree shows `~/projects/shop/.claude` with `worktrees` dimmed and unfolded, holding `feature-12-login`, as «..» left them

#### Scenario: A folder of the way down folded before entering

- **GIVEN** that tree at `~/projects/shop`, with `.claude/worktrees` folded by the owner
- **WHEN** the owner taps the name `.claude`
- **THEN** the tree shows `~/projects/shop/.claude` with `worktrees` dimmed and folded

#### Scenario: A folder «Volver a mirar» forgot is read again after moving

- **GIVEN** the tree of `~/projects/blog`, entered from `~/projects` after `blog/posts` was read there, with `posts` folded and `posts/new.md` made since
- **WHEN** the owner taps «Volver a mirar», then «..», and unfolds `blog/posts`
- **THEN** `blog/posts` is read again and lists `new.md`

#### Scenario: Up twice after «Volver a mirar»

- **GIVEN** that tree of `~/projects/blog` with «Volver a mirar» tapped, and `~` shown before with `projects/blog/posts` read
- **WHEN** the owner taps «..» twice and unfolds `projects/blog/posts`
- **THEN** `projects/blog/posts` is read again and lists `new.md`
