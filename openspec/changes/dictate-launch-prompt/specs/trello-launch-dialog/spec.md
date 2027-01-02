## MODIFIED Requirements

### Requirement: The open dialog keeps the keyboard from Trello

While the task dialog is open, no key the owner presses SHALL reach Trello's keyboard shortcuts nor make Trello move the focus: every character typed in a text field of the dialog SHALL be written into it, and Tab, the arrows and the keys of its lists SHALL work as on any page. Escape SHALL discard a dictation that records, else close the open list, else close the dialog. Ctrl+Enter (Cmd+Enter on a Mac) SHALL launch the task at once, as «Ejecutar ya» does, once its form is shown.

#### Scenario: Letters that are Trello shortcuts are typed into the prompt

- **GIVEN** the task dialog open on a Trello board, with the focus in its prompt field
- **WHEN** the owner types `q`, `f`, `b`, `t`, `w`, `l`, `m`, `d`, `a`, `c` and a space
- **THEN** the prompt field ends with «qfbtwlmdac », the focus stays in the field, and the board does not change: no filter opens, no card list is filtered and no menu opens

#### Scenario: Escape closes the dialog without reaching Trello

- **GIVEN** the task dialog open on a Trello board, with no list open
- **WHEN** the owner presses Escape
- **THEN** the dialog closes, the focus returns to where it was before the dialog opened, and Trello does not act on that Escape

#### Scenario: Escape closes the open list first

- **GIVEN** the task dialog open on a Trello board, with the list of the folder drop-down open
- **WHEN** the owner presses Escape
- **THEN** only the list closes, the drop-down has the focus, and Trello does not act on that Escape

#### Scenario: Escape discards a dictation first

- **GIVEN** the task dialog open on a Trello board, with a dictation recording into its prompt
- **WHEN** the owner presses Escape twice
- **THEN** the first press discards the dictation alone, the second closes the dialog, and Trello acts on neither

#### Scenario: The arrows move through the open list

- **GIVEN** the task dialog open on a Trello board, with the list of the machine drop-down open
- **WHEN** the owner presses ↓ and Enter
- **THEN** the next machine is chosen, and Trello selects no other card

#### Scenario: Ctrl+Enter launches from a field

- **GIVEN** the task dialog open with its form shown and the focus in the prompt field
- **WHEN** the owner presses Ctrl+Enter (Cmd+Enter on a Mac)
- **THEN** the dialog launches the task as its «Ejecutar ya» button does, and no line break is added to the prompt

#### Scenario: Trello's shortcuts work again once the dialog is closed

- **GIVEN** the task dialog was open and the owner closed it
- **WHEN** the owner presses `f` on the board
- **THEN** Trello acts on it as it does without the extension
