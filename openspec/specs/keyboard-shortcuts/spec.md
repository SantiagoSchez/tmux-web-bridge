# keyboard-shortcuts Specification

## Purpose

The panel's keyboard shortcuts: which ones there are, their defaults on a Mac and elsewhere, which ones the owner can change and where each is kept, the combinations refused, and the «Atajos» section of the settings that lists and changes them.

## Requirements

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

The settings SHALL have an «Atajos» section that lists every shortcut of the panel with its current combination, as the device's keyboard names it. Search, fold the list, fold the scratchpads, quick note, the «Agentes» board, the next and the previous tab of the window, and dictation SHALL each change by pressing «Cambiar» and then the new combination. «Restablecer» SHALL bring back the default of any shortcut. The dictation section SHALL name the dictation shortcut and lead to «Atajos».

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

#### Scenario: Back to the default modifiers

- **GIVEN** the shortcut of a space changed to Ctrl+Alt+1…9
- **WHEN** the owner presses «Restablecer» on its row
- **THEN** it is Ctrl+Shift+1…9 again

### Requirement: Waiting for a new combination

While the «Atajos» section waits for a new combination, no shortcut SHALL act, and Escape SHALL stop waiting without changing anything.

#### Scenario: Cancelling

- **GIVEN** the «Atajos» section waiting for the quick note's new combination
- **WHEN** the owner presses Escape
- **THEN** the quick note keeps its combination and the section stops waiting

#### Scenario: Waiting does not trigger shortcuts

- **GIVEN** the «Atajos» section waiting for a new combination
- **WHEN** the owner presses the current quick note shortcut
- **THEN** the dialog does not open, and that combination is taken as the new one, or refused if it clashes

### Requirement: Where each shortcut is kept

The search, fold, quick note, «Agentes» board, next tab and previous tab shortcuts, and the modifiers of the number shortcuts, SHALL be kept on each device, so one computer can use different keys from another; a device that never changed them SHALL use the defaults of its kind (Mac or not). The dictation shortcut SHALL be kept by the hub and SHALL be the same on every device, as before this capability.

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

#### Scenario: The number shortcuts per device

- **GIVEN** the shortcut of a space changed to Ctrl+Alt+1…9 on the Linux computer
- **WHEN** the owner opens the panel on the Mac
- **THEN** the shortcut of a space there is still Ctrl+Shift+1…9

### Requirement: Combinations that are refused

A new combination SHALL be refused, with the reason shown and the previous one kept, when it would type into the terminal (no Ctrl, Alt or Cmd, F1–F12 aside), is Ctrl with only a letter (the terminal's) or with a number (kept for the number shortcuts), is Alt with only 1 to 5 (the quick note's colours), or another shortcut of the panel uses it on this device, the dictation's and the number ones included. «Restablecer» SHALL be refused the same way when another shortcut uses the default.

#### Scenario: Clash with another shortcut

- **GIVEN** the «Atajos» section on a Mac with the default shortcuts
- **WHEN** the owner sets the quick note to ⌘B
- **THEN** it is refused because ⌘B already folds the list, and the quick note keeps ⌃⌥N

#### Scenario: A combination that would type

- **GIVEN** the «Atajos» section waiting for a combination
- **WHEN** the owner presses Shift+N
- **THEN** it is refused because it would type into the terminal, and the section keeps waiting

#### Scenario: Clash with the dictation

- **GIVEN** the dictation shortcut Ctrl+Shift+Space
- **WHEN** the owner sets the search to Ctrl+Shift+Space
- **THEN** it is refused because the dictation already uses it

#### Scenario: A quick note colour

- **GIVEN** the «Atajos» section waiting for the search's new combination
- **WHEN** the owner presses Alt+2
- **THEN** it is refused because Alt+2 chooses the green scratchpad in the quick note

#### Scenario: Restoring a default another shortcut took

- **GIVEN** a Mac with fold the list changed to ⌘J and the quick note changed to ⌘B
- **WHEN** the owner presses «Restablecer» on fold the list
- **THEN** it is refused because ⌘B is the quick note's, and fold the list keeps ⌘J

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

### Requirement: The number shortcuts

The panel SHALL have three families of shortcuts, each made of its modifiers and a number from 1 to 9: window N of the space (Ctrl by default), space N (Ctrl+Shift) and machine N (Ctrl+Alt+Shift). The settings SHALL say that repeating the one of a space goes round its windows. Space N SHALL be the one with that number in the side list, on any machine, and machine N the one in that place of «Máquinas». A number whose space does not show SHALL open nothing.

#### Scenario: A space of another machine

- **GIVEN** the list «1 shop» on «linux-box» and «2 my-app» on «mac», with «shop» open
- **WHEN** the owner presses Ctrl+Shift+2
- **THEN** «my-app» opens

#### Scenario: The number of a space out of reach

- **GIVEN** the list «1 shop», «3 api», since the space numbered 2 is on a machine without connection
- **WHEN** the owner presses Ctrl+Shift+2 and then Ctrl+Shift+3
- **THEN** the first opens nothing and the second opens «api»

### Requirement: The shortcut of a space opens its first agent

When the open window is not one of space N, its shortcut SHALL open the first window of the space, by its number, that the panel calls «agente», or its active window when it calls none so. The windows of space N SHALL be the ones numbered N in the side list, also where they hang from an orchestrator of another space.

#### Scenario: An agent that hangs from another space

- **GIVEN** the space 3 «docs» with the windows 1 «guide», with no agent, and 2 «review», whose agent hangs from an orchestrator of space 1
- **WHEN** the owner presses Ctrl+Shift+3 with a window of space 1 open
- **THEN** «review» opens

#### Scenario: A space with no agent

- **GIVEN** the space 3 «docs» with the windows 1 «guide» and 2 «logs», neither with an agent, «logs» being the active one, and a window of another space open
- **WHEN** the owner presses Ctrl+Shift+3
- **THEN** «logs» opens

#### Scenario: An agent known only by its state

- **GIVEN** the space 3 «docs» with the windows 1 «guide», with no agent and active, and 2 «review», on a machine whose kit does not mark the panes, where tmux names the shell that started the agent of «review» and the pane shows that the agent is working
- **WHEN** the owner presses Ctrl+Shift+3 with a window of another space open
- **THEN** «review» opens

### Requirement: Repeating the shortcut of a space goes round its windows

When the open window is one of space N, however it was reached, the shortcut of that space SHALL open the next window of the space by its number, with an agent or without one, and the first after the last. A window SHALL be one stop whatever its panes, and SHALL open at the pane it had selected. Holding the keys down SHALL count as one press.

#### Scenario: The first agent, then round the windows

- **GIVEN** the space 2 «api» with the windows 1 «shell», with no agent, 2 «plan» and 3 «tests», each with an agent, and a window of another space open
- **WHEN** the owner presses Ctrl+Shift+2 four times
- **THEN** «plan», «tests», «shell» and «plan» open, in that order

#### Scenario: From a window reached with a click

- **GIVEN** the same space, with «tests» opened from the list
- **WHEN** the owner presses Ctrl+Shift+2
- **THEN** «shell» opens

#### Scenario: A space with one window

- **GIVEN** the one-window space 4 «web», open on a computer at its second pane, with the focus on a button of the list
- **WHEN** the owner presses Ctrl+Shift+4
- **THEN** the window stays open at its second pane, and the next key typed reaches it

#### Scenario: Keys held down

- **GIVEN** a space with three windows, and one of another space open
- **WHEN** the owner holds the keys of its shortcut down until they repeat
- **THEN** its first agent opens and the panel stays there

### Requirement: The modifiers of a number shortcut change, not its numbers

Each family of number shortcuts SHALL change by pressing «Cambiar» and then the new modifiers with any number from 1 to 9: only the modifiers SHALL be kept, for its nine numbers. Another key SHALL be refused with the reason, and the section SHALL keep waiting.

#### Scenario: New modifiers for the spaces

- **GIVEN** the «Atajos» section open on a Linux computer with the default shortcuts
- **WHEN** the owner presses «Cambiar» next to the shortcut of a space and then Ctrl+Alt+4
- **THEN** the row shows Ctrl+Alt+1…9, and from then on Ctrl+Alt+2 goes to the space 2 and Ctrl+Shift+2 does nothing

#### Scenario: A key that is not a number

- **GIVEN** the «Atajos» section waiting for the new modifiers of the shortcut of a window
- **WHEN** the owner presses Ctrl+Alt+J
- **THEN** it is refused because a number is missing, and the shortcut keeps Ctrl+1…9

### Requirement: Modifiers that are refused

The new modifiers of a number shortcut SHALL be refused, with the reason shown and the previous ones kept, when the number would type (no modifier, Shift alone and, on a Mac, Option with or without Shift), when another number shortcut has them, or when a shortcut of the panel, the dictation's included, uses them with a number. Alt alone SHALL be accepted outside a Mac, and inside the quick note Alt with 1 to 5 SHALL still choose the colour.

#### Scenario: Modifiers of another family

- **GIVEN** the default shortcuts
- **WHEN** the owner sets the shortcut of a window to Ctrl+Shift with a number
- **THEN** it is refused because the shortcut of a space already uses it

#### Scenario: A shortcut of the panel on a number

- **GIVEN** the search changed to Alt+Shift+7 on a Linux computer
- **WHEN** the owner sets the shortcut of a space to Alt+Shift with a number
- **THEN** it is refused because the search already uses Alt+Shift+7

#### Scenario: Option alone on a Mac

- **GIVEN** the «Atajos» section on a Mac, waiting for the new modifiers of the shortcut of a window
- **WHEN** the owner presses ⌥2
- **THEN** it is refused because on a Mac it types a character, as «@»

#### Scenario: Alt alone and the colours of the quick note

- **GIVEN** the shortcut of a window changed to Alt+1…9 on a Linux computer, and the quick note open
- **WHEN** the owner presses Alt+2, closes the quick note and presses Alt+2 again
- **THEN** the first chooses the green scratchpad and the second opens the window 2 of the space

### Requirement: The dictation gives way to another shortcut with its combination

The dictation's combination is the hub's and can be another shortcut's on one device, since each device has its own. There only the other shortcut, a number one included, SHALL act: the dictation SHALL NOT start, and «Atajos» SHALL say so. In a window too narrow for the columns, where folding the list or the scratchpads does nothing, the dictation SHALL act on their combinations.

#### Scenario: A number shortcut with the dictation's combination

- **GIVEN** the shortcut of a window changed to Alt+Shift+1…9 on this device, the dictation set to Alt+Shift+3 from another one, and the dictation turned on
- **WHEN** the owner presses Alt+Shift+3 in a space with three windows
- **THEN** its window 3 opens, and no dictation starts

#### Scenario: A shortcut of the panel with the dictation's combination

- **GIVEN** the search changed to Ctrl+Alt+Y on this device, the dictation set to Ctrl+Alt+Y from another one, and the dictation turned on
- **WHEN** the owner presses Ctrl+Alt+Y with a window open
- **THEN** the search opens, and no dictation starts

#### Scenario: Folding with the dictation's combination in a narrow window

- **GIVEN** fold the list changed to Ctrl+Alt+Y on this device, the dictation set to Ctrl+Alt+Y from another one and turned on, and the browser window 700 px wide
- **WHEN** the owner presses Ctrl+Alt+Y with a window open, and then opens «Atajos»
- **THEN** the dictation starts, and «Atajos» does not say that fold the list is the one that acts

### Requirement: AltGr with a number types

AltGr with a number SHALL type its character into the terminal, whatever the modifiers of the number shortcuts, and SHALL be refused, with the reason, as the new modifiers of one.

#### Scenario: AltGr types

- **GIVEN** the shortcut of a space changed to Ctrl+Alt+1…9 on a Windows computer with a Spanish keyboard, where AltGr arrives with Ctrl and Alt, and the terminal with the focus
- **WHEN** the owner presses AltGr+2
- **THEN** «@» is typed into the terminal and no space opens

#### Scenario: AltGr as the new modifiers

- **GIVEN** the «Atajos» section on that computer, waiting for the new modifiers of the shortcut of a space
- **WHEN** the owner presses AltGr+2
- **THEN** it is refused because AltGr types characters, and the section keeps waiting
