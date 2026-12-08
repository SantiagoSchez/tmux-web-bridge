# window-tabs Specification

## Purpose

The tabs of an open window: its terminal and the files, diffs, changed files and explorer opened from it, side by side instead of stacked as sheets over the terminal.

## Requirements

### Requirement: Each window has a row of tabs

An open window SHALL show, between its header and its terminal, a row of tabs: the window's own tab, named «tmux» with a terminal's icon, the window's name in its tooltip, and showing its terminal, then one tab per file, diff, «Ficheros cambiados» or explorer opened from it, in the order they were opened, each with the icon of what it holds, its name and a ×. The row SHALL show only while the window has a tab besides its own, and SHALL be a tab list whose tabs the arrow keys move between.

#### Scenario: A file opened from the terminal

- **GIVEN** the window «shop» with no tab besides its own
- **WHEN** the owner taps `docs/plan.md` in its terminal
- **THEN** a row of tabs shows «tmux» and «plan.md», and «plan.md» shows the file rendered where the terminal was

#### Scenario: Back to the terminal

- **GIVEN** the window «shop» showing its tab «plan.md»
- **WHEN** the owner taps the tab «tmux»
- **THEN** the terminal shows as it was, and «plan.md» stays in the row

#### Scenario: No other tab

- **GIVEN** the window «shop» with its tab «plan.md» open
- **WHEN** the owner closes «plan.md» with its ×
- **THEN** the row of tabs is no longer shown and the terminal takes its room

### Requirement: Files, diffs, the changed files and the explorer open as tabs

Opening a file, a file's diff, «Ficheros cambiados» or the explorer, from wherever the panel offers it, SHALL add a tab after the ones open and show it. Opening what a tab of the window already holds SHALL show that tab instead: the same file, the same file's diff, or «Ficheros cambiados» and the explorer, of which a window has one each. A file opened at a line SHALL scroll to it, and something opened from a window's menu in the list SHALL open that window too.

#### Scenario: A diff from the changed files

- **GIVEN** the window «shop» with its tab «Ficheros cambiados» listing `src/app.ts`
- **WHEN** the owner taps `src/app.ts`
- **THEN** a tab with the diff of `app.ts` is added after «Ficheros cambiados» and shown

#### Scenario: The same file twice

- **GIVEN** the window «shop» with a tab «plan.md» and its terminal shown
- **WHEN** the owner taps `docs/plan.md:40` in the terminal
- **THEN** no tab is added, and «plan.md» shows scrolled to line 40

#### Scenario: A second folder link

- **GIVEN** the window «shop» with its explorer tab in `~/shop/docs`
- **WHEN** the owner taps the folder link `~/shop/src/` in the terminal
- **THEN** no tab is added, and the explorer tab shows `~/shop/src`

#### Scenario: From a window's menu in the list

- **GIVEN** the window «blog» open, and «shop» with an OpenSpec change «login»
- **WHEN** the owner picks «Propuesta de login» in the menu of «shop» in the list
- **THEN** «shop» opens, showing a tab «proposal.md»

### Requirement: A tab keeps its state

Moving to another tab and back SHALL show a tab as it was left, without asking the hub again and without «Cargando…»: «Ficheros cambiados» with its files, its search, its mode, the branch picked and its scroll position; a diff and a file with their scroll position; the explorer with its folder, its filter, its selected file and its scroll position. «Volver a mirar» SHALL still read again what its tab shows.

#### Scenario: The list keeps its scroll after a diff

- **GIVEN** «Ficheros cambiados» listing 80 files, scrolled down to the 50th, filtered by «dialog»
- **WHEN** the owner opens a diff and goes back to the tab «Ficheros cambiados»
- **THEN** the list shows the same files filtered by «dialog», with the 50th at the same place, without «Cargando…» and without a new request for the changes

#### Scenario: «Volver a mirar» still refreshes the list

- **GIVEN** the owner back on «Ficheros cambiados» after a diff, and a file changed on the machine meanwhile
- **WHEN** the owner taps «Volver a mirar»
- **THEN** the list shows the changed file

#### Scenario: Back to the explorer

- **GIVEN** the explorer tab in `~/videos`, filtered by `mp4`, with `actual.mp4` selected
- **WHEN** the owner taps «Abrir», then goes back to the explorer tab
- **THEN** it shows `~/videos`, filtered by `mp4`, with `actual.mp4` selected and its preview

### Requirement: Closing a tab

The × of a tab, and a click on it with the middle button on a computer, SHALL close that tab. Closing the tab shown SHALL show the tab to its left, the window's own tab when there is no other. The window's own tab SHALL have no × and SHALL NOT close. A file tab with changes not saved SHALL ask before closing, as the file editor says.

#### Scenario: Closing the tab shown

- **GIVEN** the window «shop» with the tabs «tmux», «Ficheros cambiados» and the diff of `app.ts`, the diff shown
- **WHEN** the owner taps the diff's ×
- **THEN** the diff's tab is gone and «Ficheros cambiados» shows

#### Scenario: Closing another tab

- **GIVEN** the window «shop» with the tabs «tmux», «plan.md» and «README.md», «README.md» shown
- **WHEN** the owner taps the × of «plan.md»
- **THEN** «plan.md» is gone and «README.md» stays shown

### Requirement: The phone's back button closes the tab and goes back to where it was opened

With a tab other than the window's own shown, the phone's back button SHALL close that tab and show where it was opened from: the tab shown when it was opened, while that tab is still open; the project tree or the window list, their drawer opened again as it was left; the window's own tab otherwise. When the explorer tab shows a file's preview, the back button SHALL close the preview first. With the window's own tab shown, the back button SHALL do what it did before the tabs.

#### Scenario: Back from a file opened from a diff

- **GIVEN** a phone in the window «shop», with «Ficheros cambiados» opened from the header, the diff of `app.ts` opened from it, and `app.ts` opened from the diff with «Ver el fichero»
- **WHEN** the owner presses the back button three times
- **THEN** the first press closes `app.ts` and shows the diff, the second closes the diff and shows «Ficheros cambiados», and the third closes «Ficheros cambiados» and shows the terminal

#### Scenario: Back to the project tree

- **GIVEN** a phone showing `README.md`, opened from the tree of «Archivos» in the right drawer
- **WHEN** the owner presses the back button
- **THEN** the tab of `README.md` closes and the drawer opens again on «Archivos», with the folders unfolded as they were

#### Scenario: Back from the explorer with a preview

- **GIVEN** a phone showing the explorer tab, opened from the terminal, with `INDICE.md` selected and its preview shown
- **WHEN** the owner presses the back button twice
- **THEN** the first press closes the preview, and the second closes the explorer tab and shows the terminal

### Requirement: Going to another page forgets where the tabs were opened from

Going to another page of the panel (another window, another pane of the same window, the list, the grid) SHALL forget where every tab was opened from, and a tab opened in another window from the list SHALL count as opened from the terminal: the back button SHALL then take the tab shown, closed or kept with changes not saved, straight to the window's own tab, and leave the other tabs in the row.

#### Scenario: Back after another window

- **GIVEN** a phone in the window «shop», showing the diff of `app.ts` opened from «Ficheros cambiados»
- **WHEN** the owner opens the window «blog», comes back to «shop» and presses the back button
- **THEN** the diff closes and the terminal of «shop» shows, with «Ficheros cambiados» still in the row

#### Scenario: Back after another pane of the window

- **GIVEN** a phone in the window «shop», showing the diff of `app.ts` opened from «Ficheros cambiados»
- **WHEN** the owner opens the list and taps another pane of «shop», and then presses the back button
- **THEN** the diff closes and the terminal shows, with «Ficheros cambiados» still in the row

#### Scenario: Closing a layer is not another page

- **GIVEN** a phone in the window «shop», showing the diff of `app.ts` opened from «Ficheros cambiados»
- **WHEN** the owner opens the list's drawer, closes it with the back button, and presses the back button again
- **THEN** the diff closes and «Ficheros cambiados» shows

#### Scenario: A tab opened in another window from the list

- **GIVEN** a phone in the window «shop» with the list open in its drawer
- **WHEN** the owner opens «Ficheros cambiados» of the window «blog» from its menu in the list, and then presses the back button
- **THEN** «Ficheros cambiados» of «blog» closes and the terminal of «blog» shows

### Requirement: A tab with changes not saved stays open on back

The phone's back button SHALL NOT close a tab whose file has changes not saved: it SHALL show where the tab was opened from and leave the tab in the row, with its mark of changes not saved, so nothing written is lost.

#### Scenario: Back from a file being edited

- **GIVEN** a phone showing `plan.md`, opened from the terminal, with changes not saved
- **WHEN** the owner presses the back button
- **THEN** the terminal shows, and the row still holds «plan.md» with its mark, its changes kept

### Requirement: Each window keeps its own tabs

Each window SHALL have its own tabs: opening another window SHALL show that window's tabs, and going back to a window SHALL show its tabs as they were left, with the tab that was shown. The tabs SHALL last while the panel stays open; reloading the panel SHALL leave each window with its own tab only. When a window closes, its tabs SHALL close with it.

#### Scenario: Two windows

- **GIVEN** the window «shop» showing its tab «plan.md», and the window «blog» with no tab besides its own
- **WHEN** the owner opens «blog» and then goes back to «shop»
- **THEN** «blog» shows its terminal with no row of tabs, and «shop» shows «plan.md» again

#### Scenario: A reload

- **GIVEN** the window «shop» with the tabs «plan.md» and «Ficheros cambiados»
- **WHEN** the owner reloads the panel
- **THEN** «shop» shows its terminal with no row of tabs

### Requirement: The row of tabs scrolls when it does not fit

When the tabs do not fit in the window's width, the row SHALL scroll sideways, with a swipe on the phone, and SHALL scroll the tab shown into view whenever it changes. A tab's name SHALL be cut with «…» beyond a width, and its whole path SHALL show in its tooltip.

#### Scenario: Many tabs on a phone

- **GIVEN** a phone 390 px wide with the window «shop» and six files open as tabs
- **WHEN** the owner opens a seventh file
- **THEN** the row scrolls so that the seventh tab is in view, and the page does not scroll sideways

### Requirement: The keyboard moves between a window's tabs

With a window's tabs shown, Ctrl+Tab SHALL show the next tab of the open window and Ctrl+Shift+Tab the previous one, from the last tab to «tmux» and from «tmux» to the last, whether the terminal or a tab has the focus, before the terminal sees the key. Both SHALL do nothing while a dialog or a sheet is open, and while the window has no tab besides its own. Both SHALL be panel shortcuts the owner can change in Ajustes › Atajos.

#### Scenario: From the terminal to the next tab

- **GIVEN** the window «shop» with the tabs «tmux», «plan.md» and «README.md», its terminal shown and focused
- **WHEN** the owner presses Ctrl+Tab
- **THEN** «plan.md» shows, and nothing is typed into the terminal

#### Scenario: Round from the last tab

- **GIVEN** the same tabs with «README.md» shown
- **WHEN** the owner presses Ctrl+Tab
- **THEN** «tmux» shows the terminal

#### Scenario: The previous tab

- **GIVEN** the same tabs with «tmux» shown
- **WHEN** the owner presses Ctrl+Shift+Tab
- **THEN** «README.md» shows

#### Scenario: A window with no other tab

- **GIVEN** the window «blog» with no tab besides its own, its terminal focused
- **WHEN** the owner presses Ctrl+Tab
- **THEN** nothing changes and nothing is typed into the terminal
