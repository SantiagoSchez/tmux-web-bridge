# Spec Delta

## MODIFIED Requirements

### Requirement: Opening a window gives the terminal the focus on a computer

On a computer, whenever the panel opens a window, from any of the places that open one (the list of spaces and windows, its cards, the rail, the grid, the search, the activity, the usage limits bar, the pane tabs, the number shortcuts or a window just created), the terminal SHALL take the keyboard focus, so that the next key typed reaches tmux. When the window's composer shows (see the `claude-composer` capability), the composer SHALL take the focus instead, so that the next key typed goes into it. This SHALL hold for a window of the space already shown as well as for one of another space.

#### Scenario: Another window of the same space

- **GIVEN** the panel on a computer showing window 1 «claude» of «Local · demo», with the focus on the terminal
- **WHEN** the owner clicks window 2 «shell» of «Local · demo» in the list
- **THEN** the panel shows window 2 «shell» and the next key typed reaches its pane

#### Scenario: A window of another space

- **GIVEN** the panel on a computer showing window 1 «claude» of «Local · demo»
- **WHEN** the owner clicks window 1 «api» of «Local · backend» in the list
- **THEN** the panel shows that window and the next key typed reaches its pane

#### Scenario: From the search

- **GIVEN** the panel on a computer with the search open
- **WHEN** the owner picks window 2 «shell» of «Local · demo» and presses Enter
- **THEN** the search closes, the panel shows that window and the next key typed reaches its pane

#### Scenario: A window whose composer shows

- **GIVEN** the panel on a computer showing window 2 «shell» of «Local · demo», and window 1 «claude» with Claude Code waiting for a message
- **WHEN** the owner clicks window 1 «claude» in the list
- **THEN** the panel shows that window, its composer covers Claude Code's input box and the next letter typed appears in the composer

### Requirement: Clicking the window already open gives its terminal the focus

On a computer, clicking the window the panel already shows, from any place that opens a window, or pressing its number shortcut (Ctrl+1…9), SHALL give the focus back to its terminal, or to its composer when it shows, without reloading the window or changing its selected pane.

#### Scenario: Back to the terminal from the list

- **GIVEN** the panel on a computer showing window 1 «claude» of «Local · demo», after the owner clicked a button of the list
- **WHEN** the owner clicks window 1 «claude» of «Local · demo» in the list
- **THEN** the terminal keeps what it shows and the next key typed reaches its pane

#### Scenario: Back to the terminal with the number shortcut

- **GIVEN** the panel on a computer showing the second pane of window 2 «shell» of «Local · demo», after the owner clicked a button of the list
- **WHEN** the owner presses Ctrl+2
- **THEN** the terminal keeps what it shows, the second pane stays selected and the next key typed reaches it

#### Scenario: Back to the composer

- **GIVEN** the panel on a computer showing window 1 «claude» with its composer, after the owner clicked a button of the list
- **WHEN** the owner presses Ctrl+1
- **THEN** the composer keeps what it holds and the next letter typed appears in it
