## MODIFIED Requirements

### Requirement: The panel's shortcuts and their defaults

The panel SHALL answer these shortcuts, before the terminal sees the key, with these defaults:

| Shortcut | Mac | Elsewhere |
|---|---|---|
| Search | ⌘K | Ctrl+Shift+K |
| Fold the list | ⌘B | Ctrl+Shift+B |
| Fold the scratchpads | ⌘. | Ctrl+Shift+. |
| Quick note | ⌃⌥N | Ctrl+Alt+N |
| «Agentes» board | ⌃⌥T | Ctrl+Shift+L |
| Next tab of the window | Ctrl+Tab | Ctrl+Tab |
| Previous tab of the window | Ctrl+Shift+Tab | Ctrl+Shift+Tab |
| Dictation | Ctrl+Shift+Space | Ctrl+Shift+Space |
#### Scenario: Search outside the Mac

- **GIVEN** the panel on a Linux computer with the default shortcuts
- **WHEN** the owner presses Ctrl+Shift+K
- **THEN** the search opens, and nothing is typed into the terminal

#### Scenario: Quick note on a Mac

- **GIVEN** the panel on a Mac with the default shortcuts and the terminal with the focus
- **WHEN** the owner presses ⌃⌥N
- **THEN** the quick note dialog opens and nothing is typed into the terminal

#### Scenario: The ñ on a Mac

- **GIVEN** the panel on a Mac with the default shortcuts and the terminal with the focus
- **WHEN** the owner types ⌥N and then N
- **THEN** «ñ» is typed into the terminal

#### Scenario: The board from the terminal

- **GIVEN** the panel on a Linux computer with the default shortcuts, a window open and the terminal with the focus
- **WHEN** the owner presses Ctrl+Shift+L
- **THEN** the «Agentes» board opens, and nothing is typed into the terminal

#### Scenario: The board shortcut closes the board

- **GIVEN** the «Agentes» board open on a Mac, opened from a window with the default shortcuts
- **WHEN** the owner presses ⌃⌥T
- **THEN** the board closes and the panel shows that window again

#### Scenario: The board shortcut over the search

- **GIVEN** the search open on a Mac with the default shortcuts
- **WHEN** the owner presses ⌃⌥T
- **THEN** the search closes and the «Agentes» board opens

#### Scenario: The board shortcut with a task form open

- **GIVEN** the «Agentes» board on a Mac with the default shortcuts, and a task form open over it with a prompt being written
- **WHEN** the owner presses ⌃⌥T
- **THEN** nothing happens: the form stays open with its prompt, over the board

#### Scenario: The next tab with the default shortcut

- **GIVEN** the panel installed as an app on a Linux computer with the default shortcuts, and a window with the tabs «tmux» and «plan.md», its terminal shown
- **WHEN** the owner presses Ctrl+Tab
- **THEN** «plan.md» shows, and nothing is typed into the terminal

### Requirement: The «Atajos» settings section

The settings SHALL have an «Atajos» section that lists every shortcut of the panel with its current combination, as the device's keyboard names it. Search, fold the list, fold the scratchpads, quick note, the «Agentes» board, the next and the previous tab of the window, and dictation SHALL each change by pressing «Cambiar» and then the new combination, and «Restablecer» SHALL bring back its default. The dictation section SHALL name the dictation shortcut and lead to «Atajos».

#### Scenario: Changing a shortcut

- **GIVEN** the «Atajos» section open on a Mac
- **WHEN** the owner presses «Cambiar» next to the quick note and then ⌘⇧U
- **THEN** the row shows ⇧⌘U, the Mac's order of the symbols, and from then on ⌘⇧U opens the quick note and ⌃⌥N does nothing

#### Scenario: Back to the default

- **GIVEN** the fold the list shortcut changed to ⌘J
- **WHEN** the owner presses «Restablecer» on its row
- **THEN** it is ⌘B again

#### Scenario: Dictation lives in Atajos

- **GIVEN** Ajustes › Dictado open
- **WHEN** the owner looks for the dictation shortcut
- **THEN** the section names it and links to «Atajos», where it is changed

#### Scenario: Changing the board shortcut

- **GIVEN** the «Atajos» section open on a Linux computer
- **WHEN** the owner presses «Cambiar» next to the «Agentes» board and then Ctrl+Alt+Y
- **THEN** the row shows Ctrl+Alt+Y, and from then on Ctrl+Alt+Y opens the board and Ctrl+Shift+L does nothing

#### Scenario: Changing the next tab shortcut

- **GIVEN** the «Atajos» section open in a browser tab on a Linux computer, where the browser keeps Ctrl+Tab
- **WHEN** the owner presses «Cambiar» next to the next tab of the window and then Ctrl+Alt+→
- **THEN** the row shows Ctrl+Alt+→, and from then on Ctrl+Alt+→ shows the window's next tab

### Requirement: Where each shortcut is kept

The search, fold, quick note, «Agentes» board, next tab and previous tab shortcuts SHALL be kept on each device, so one computer can use different keys from another; a device that never changed them SHALL use the defaults of its kind (Mac or not). The dictation shortcut SHALL be kept by the hub and SHALL be the same on every device, as before this capability.

#### Scenario: Per device

- **GIVEN** the quick note shortcut changed on the Mac
- **WHEN** the owner opens the panel on the Linux computer
- **THEN** the quick note there is still Ctrl+Alt+N

#### Scenario: The tab shortcuts per device

- **GIVEN** the next tab shortcut changed to Ctrl+Alt+→ on the Linux computer
- **WHEN** the owner opens the panel on the Mac
- **THEN** the next tab there is still Ctrl+Tab

#### Scenario: Dictation on every device

- **GIVEN** the dictation shortcut changed to Ctrl+Shift+D on the Mac
- **WHEN** the owner opens «Atajos» on the Linux computer
- **THEN** the dictation shortcut there is Ctrl+Shift+D

## ADDED Requirements

### Requirement: The board's shortcut opens and closes the board

The «Agentes» board shortcut SHALL open the board, or close it when it is open, closing the search first when it is open. It SHALL do nothing while a dialog, a sheet, or the explorer or a task form over the board is open, so nothing typed in them is lost.

#### Scenario: The shortcut with the explorer open

- **GIVEN** the «Agentes» board with the explorer of boards and repositories open over it
- **WHEN** the owner presses the board's shortcut
- **THEN** nothing happens: the explorer stays open, over the board

### Requirement: The tab shortcuts move between the open window's tabs

The tab shortcuts SHALL move between the open window's tabs as `window-tabs` says. In a browser that keeps Ctrl+Tab for its own tabs, which never hands it to the panel, they SHALL work with another combination the owner sets.

#### Scenario: A browser that keeps Ctrl+Tab

- **GIVEN** the panel in a tab of a browser that keeps Ctrl+Tab, and the owner set another combination for «next tab»
- **WHEN** the owner presses that combination
- **THEN** the next tab of the open window shows
