# Spec Delta

## ADDED Requirements

### Requirement: The changed files show as a tree on demand

«Ficheros cambiados» SHALL have a switch between the list and a tree of folders. Each device SHALL remember the switch across reloads; a device that never used it SHALL show the list. The tree SHALL show the same files as the list, search included, under their folders, folders before files, each group in name order, ignoring letter case. Each file SHALL keep its status, its type's icon and its former path when renamed.

#### Scenario: Switching to the tree

- **GIVEN** «Ficheros cambiados» listing `web/src/app.ts`, `web/src/styles.css` and `README.md`
- **WHEN** the owner turns the tree on
- **THEN** it shows the folder `web/src` holding `app.ts` and `styles.css`, and then `README.md` at the root, each file with its status

#### Scenario: The choice survives a reload

- **GIVEN** the tree turned on in «Ficheros cambiados» on one computer
- **WHEN** the owner reloads the panel and opens «Ficheros cambiados» again
- **THEN** it shows the tree

#### Scenario: Searching in the tree

- **GIVEN** the tree of «Ficheros cambiados» with `web/src/app.ts`, `web/src/styles.css` and `server/src/app.ts`
- **WHEN** the owner types `app` in the search box
- **THEN** the tree shows `web/src` with `app.ts` and `server/src` with `app.ts`, and no `styles.css`

### Requirement: The tree of changed files joins single folders and folds

In the tree of «Ficheros cambiados», a folder whose only content is one folder SHALL show joined to it in one row (`web/src/components`), and each folder row SHALL show how many changed files it holds. Every folder SHALL start unfolded, and tapping a folder row SHALL fold or unfold it. What is folded SHALL be kept going into a diff and back to its tab, and cleared when «Ficheros cambiados» opens again after its tab was closed.

#### Scenario: A chain of single folders

- **GIVEN** the changed files `web/src/components/Files.tsx` and `web/src/components/Tree.tsx`, and no other file under `web`
- **WHEN** the tree shows them
- **THEN** one folder row reads `web/src/components` with «2», holding `Files.tsx` and `Tree.tsx`

#### Scenario: Folding a folder

- **GIVEN** the tree showing the folder `web/src` with 3 files
- **WHEN** the owner taps the `web/src` row
- **THEN** its files are no longer shown, and the row still reads «3»

#### Scenario: A diff keeps the folds

- **GIVEN** the tree with `server/src` folded
- **WHEN** the owner opens the diff of `web/src/app.ts` and goes back to the tab «Ficheros cambiados»
- **THEN** `server/src` is still folded

### Requirement: The tree of changed files shows a line per level

In the tree of «Ficheros cambiados», lines SHALL join each row to its folder as in the project tree: a vertical line down from the folder's arrow, unbroken, a horizontal line to each row, and the vertical line ending at the folder's last row.

#### Scenario: Nested folders

- **GIVEN** the tree of «Ficheros cambiados» with `server/src/app.ts` and `server/src/routes/files.ts` changed
- **WHEN** the owner looks at the row of `files.ts`
- **THEN** a horizontal line joins it to the vertical line from the arrow of `routes`, and the line from the arrow of `server/src` runs beside it only when `server/src` has a row after `routes`

### Requirement: The changed files show in compact rows

The rows of «Ficheros cambiados», in its list and in its tree, SHALL be as tall as the rows of the project tree: on a computer each row SHALL take the height of one line of text and a small margin, and on a touch screen the height a finger needs, no more.

#### Scenario: Many changed files on a computer

- **GIVEN** a window of a computer 800 px tall and 40 changed files
- **WHEN** the owner opens «Ficheros cambiados»
- **THEN** each file's row is as tall as a row of the project tree, and more than 20 files show without scrolling

### Requirement: Text files show highlighted, with their lines wrapped on demand

A text file's tab, a Markdown or HTML file's text view and the explorer's preview of a text file SHALL show the text with line numbers, highlighted by the type its name gives, plain for a name of no known type. An «Ajustar líneas» switch SHALL wrap the long lines to the width shown, remembered by each device across reloads and off on a device that never used it. A file opened at a line SHALL show that line marked and in view.

#### Scenario: A TypeScript file

- **GIVEN** the file `src/app.ts`
- **WHEN** the owner opens it
- **THEN** its keywords, strings and comments show each in a colour of the theme, with the line numbers on the left

#### Scenario: A name of no known type

- **WHEN** the owner opens `LICENSE`
- **THEN** its text shows plain, with its line numbers

#### Scenario: Wrapping a long line

- **GIVEN** the tab of a Markdown file's text whose line 3 is 400 characters long, on a phone
- **WHEN** the owner turns «Ajustar líneas» on
- **THEN** line 3 continues on the following rows within the tab's width, under its single line number, and nothing scrolls sideways

#### Scenario: The switch survives a reload

- **GIVEN** «Ajustar líneas» on, on one computer
- **WHEN** the owner reloads the panel and opens a text file
- **THEN** its long lines are wrapped

#### Scenario: Opened at a line

- **WHEN** the owner taps `src/app.ts:120` in the terminal
- **THEN** the tab shows line 120 marked and in view

## REMOVED Requirements

### Requirement: A file's diff opens over the changed files

**Reason**: A diff opens in a tab of its own, beside «Ficheros cambiados», instead of a sheet over it.

**Migration**: «A tab keeps its state» of `window-tabs` keeps the list as it was when the owner goes back to its tab.

### Requirement: A file opens over its diff

**Reason**: «Ver el fichero» opens the file in a tab of its own.

**Migration**: «A tab keeps its state» of `window-tabs` keeps the diff's scroll position.

### Requirement: Closing the sheet on top goes back one screen

**Reason**: The file viewer has no sheets left: what it showed in sheets opens in the window's tabs.

**Migration**: «Closing a tab» and «The phone's back button closes the tab and goes back to where it was opened» of `window-tabs`.

### Requirement: Only the sheet on top can be used

**Reason**: There are no stacked sheets left to keep apart.

**Migration**: Only the tab shown is on screen; the others are hidden.

### Requirement: Going back gives the focus back to what opened the screen

**Reason**: Going to another tab no longer closes a screen over the one that opened it.

**Migration**: Each tab keeps its state, and the tab row takes the focus with the keyboard.
