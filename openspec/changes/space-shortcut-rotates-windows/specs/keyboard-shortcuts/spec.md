# keyboard-shortcuts delta

## MODIFIED Requirements

### Requirement: The number shortcuts stay fixed

The families Ctrl+1…9 (window N of the space), Ctrl+Shift+1…9 (space N) and Ctrl+Shift+Alt+1…9 (machine N) SHALL keep their keys, and the settings SHALL list them without a way to change them, saying that repeating the one of a space goes round its windows. Space N SHALL be the one with that number in the side list, on any machine, and machine N the one in that place of «Máquinas». A number whose space does not show SHALL open nothing.

#### Scenario: Listed, fixed

- **GIVEN** the «Atajos» section open
- **WHEN** the owner looks at the row of Ctrl+1…9
- **THEN** it shows its keys and has no «Cambiar» button

#### Scenario: A space of another machine

- **GIVEN** the list «1 shop» on «linux-box» and «2 my-app» on «mac», with «shop» open
- **WHEN** the owner presses Ctrl+Shift+2
- **THEN** «my-app» opens

#### Scenario: The number of a space out of reach

- **GIVEN** the list «1 shop», «3 api», since the space numbered 2 is on a machine without connection
- **WHEN** the owner presses Ctrl+Shift+2 and then Ctrl+Shift+3
- **THEN** the first opens nothing and the second opens «api»

## ADDED Requirements

### Requirement: The shortcut of a space opens its first agent

When the open window is not one of space N, Ctrl+Shift+N SHALL open the first window of the space, by its number, that has an agent in any of its panes, or its active window when none has. The windows of space N SHALL be the ones numbered N in the side list, also where they hang from an orchestrator of another space.

#### Scenario: An agent that hangs from another space

- **GIVEN** the space 3 «docs» with the windows 1 «guide», with no agent, and 2 «review», whose agent hangs from an orchestrator of space 1
- **WHEN** the owner presses Ctrl+Shift+3 with a window of space 1 open
- **THEN** «review» opens

#### Scenario: A space with no agent

- **GIVEN** the space 3 «docs» with the windows 1 «guide» and 2 «logs», neither with an agent, «logs» being the active one, and a window of another space open
- **WHEN** the owner presses Ctrl+Shift+3
- **THEN** «logs» opens

### Requirement: Repeating the shortcut of a space goes round its windows

When the open window is one of space N, however it was reached, Ctrl+Shift+N SHALL open the next window of the space by its number, with an agent or without one, and the first after the last. A window SHALL be one stop whatever its panes, and SHALL open at the pane it had selected. Holding the keys down SHALL count as one press.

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
