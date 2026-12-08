# Spec Delta

## MODIFIED Requirements

### Requirement: Scratchpads sidebar on wide screens

On a wide screen the scratchpads SHALL sit in a sidebar on the right of the panel, on every screen, under the sidebar's «Notas» tab. The sidebar SHALL fold into a narrow strip whose «Notas» button unfolds it on «Notas» showing the scratchpad shown last, as the project tree's requirements say. Whether it is folded SHALL be remembered on each device. The fold scratchpads shortcut (⌘. on a Mac, and Ctrl+Shift+. elsewhere, unless changed in the settings) SHALL fold or unfold it, on the tab it showed last, and the sidebar's fold and unfold buttons SHALL name the shortcut configured on the device.

#### Scenario: Folding with the shortcut

- **GIVEN** a wide screen on a Mac with the sidebar unfolded and the default shortcuts
- **WHEN** the owner presses ⌘.
- **THEN** the sidebar folds into its strip

#### Scenario: A changed shortcut

- **GIVEN** the fold scratchpads shortcut changed to ⌘J on this device
- **WHEN** the owner presses ⌘J, and hovers over the button that unfolds the strip
- **THEN** the sidebar folds, and the button's title names ⌘J

#### Scenario: Unfolding from the strip

- **GIVEN** the sidebar folded while it showed the green scratchpad
- **WHEN** the owner clicks «Notas» in the strip
- **THEN** the sidebar unfolds on «Notas» showing the green scratchpad

#### Scenario: Unfolding from the strip while on the files

- **GIVEN** the sidebar folded while it showed «Archivos», with the orange scratchpad the one shown last under «Notas»
- **WHEN** the owner clicks «Notas» in the strip
- **THEN** the sidebar unfolds on «Notas» showing the orange scratchpad

#### Scenario: The shortcut unfolds on the last tab

- **GIVEN** a wide screen on a Mac with the sidebar folded while it showed «Archivos»
- **WHEN** the owner presses ⌘.
- **THEN** the sidebar unfolds showing «Archivos»

#### Scenario: Remembered per device

- **GIVEN** the sidebar folded on the Mac and unfolded on another computer
- **WHEN** the owner reloads the panel on the Mac
- **THEN** the sidebar is still folded on the Mac and unfolded on the other computer

### Requirement: Scratchpads drawer on phones

On a narrow screen the scratchpads SHALL open in a drawer that slides in from the right edge with a swipe, and closes by swiping it back or tapping outside it, mirroring the list's drawer on the left. The drawer SHALL hold the same «Notas» and «Archivos» tabs as the sidebar of a wide screen, the scratchpads under «Notas», and SHALL open on the tab it showed last.

#### Scenario: Opening from the right edge

- **GIVEN** a phone with a window open
- **WHEN** the owner swipes left from the right edge of the screen
- **THEN** the scratchpads drawer opens

#### Scenario: The drawer opens on the last tab

- **GIVEN** a phone whose drawer showed «Archivos» when it was last closed
- **WHEN** the owner swipes left from the right edge of the screen
- **THEN** the drawer opens showing «Archivos»

#### Scenario: A strip that scrolls sideways keeps its swipe

- **GIVEN** a phone with a window open and the key bar able to scroll further right
- **WHEN** the owner swipes left from the right edge over the key bar
- **THEN** the key bar scrolls and the drawer stays shut; once the key bar reaches its end, the same swipe opens the drawer

#### Scenario: Closing

- **GIVEN** the scratchpads drawer open
- **WHEN** the owner taps outside it, swipes it back to the right edge or presses the phone's back button
- **THEN** the drawer closes and the page under it stays

#### Scenario: Pasting from the drawer

- **GIVEN** a phone with a window open and the scratchpads drawer open over it
- **WHEN** the owner pastes a note
- **THEN** the text is typed into the window's pane and the drawer closes, leaving the terminal in view
