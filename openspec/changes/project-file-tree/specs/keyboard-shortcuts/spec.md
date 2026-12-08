# Spec Delta

## MODIFIED Requirements

### Requirement: The panel's shortcuts and their defaults

The panel SHALL answer these shortcuts, before the terminal sees the key, with these defaults:

| Shortcut | Mac | Elsewhere |
|---|---|---|
| Search | ⌘K | Ctrl+Shift+K |
| Fold the list | ⌘B | Ctrl+Shift+B |
| Fold the scratchpads | ⌘. | Ctrl+Shift+. |
| Quick note | ⌃⌥N | Ctrl+Alt+N |
| «Tareas» board | ⌃⌥T | Ctrl+Shift+L |
| Next tab of the window | Ctrl+Tab | Ctrl+Tab |
| Previous tab of the window | Ctrl+Shift+Tab | Ctrl+Shift+Tab |
| Dictation | Ctrl+Shift+Space | Ctrl+Shift+Space |

The «Tareas» board shortcut SHALL open the board, or close it when it is open, closing the search first when it is open. It SHALL do nothing while a dialog, a sheet, or the explorer or a task form over the board is open, so nothing typed in them is lost. The tab shortcuts SHALL move between the open window's tabs as `window-tabs` says; a browser that keeps Ctrl+Tab for its own tabs never hands it to the panel, so there the owner sets another combination.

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
- **THEN** the «Tareas» board opens, and nothing is typed into the terminal

#### Scenario: The board shortcut closes the board

- **GIVEN** the «Tareas» board open on a Mac, opened from a window with the default shortcuts
- **WHEN** the owner presses ⌃⌥T
- **THEN** the board closes and the panel shows that window again

#### Scenario: The board shortcut over the search

- **GIVEN** the search open on a Mac with the default shortcuts
- **WHEN** the owner presses ⌃⌥T
- **THEN** the search closes and the «Tareas» board opens

#### Scenario: The board shortcut with a task form open

- **GIVEN** the «Tareas» board on a Mac with the default shortcuts, and a task form open over it with a prompt being written
- **WHEN** the owner presses ⌃⌥T
- **THEN** nothing happens: the form stays open with its prompt, over the board

#### Scenario: The next tab with the default shortcut

- **GIVEN** the panel installed as an app on a Linux computer with the default shortcuts, and a window with the tabs «tmux» and «plan.md», its terminal shown
- **WHEN** the owner presses Ctrl+Tab
- **THEN** «plan.md» shows, and nothing is typed into the terminal
