## MODIFIED Requirements

### Requirement: Scratchpads drawer on phones

On a narrow screen the scratchpads SHALL open in a drawer that slides in from the right edge with a swipe, and closes by swiping it back or tapping outside it, mirroring the list's drawer on the left. The drawer SHALL hold the same tabs, «Notas», «Archivos» and «Automatizaciones», as the sidebar of a wide screen, the scratchpads under «Notas», and SHALL open on the tab it showed last.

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

#### Scenario: The automations on a phone

- **GIVEN** a phone whose drawer showed «Automatizaciones» when it was last closed
- **WHEN** the owner swipes left from the right edge of the screen
- **THEN** the drawer opens showing the automations
