# Spec Delta

## MODIFIED Requirements

### Requirement: A tap on a link or while typing sends no click

On a touch device, a tap on a link SHALL open it and SHALL NOT send a click. While the owner types in the terminal (the on-screen keyboard up on the terminal and the pane at its live end), a tap SHALL move the cursor of the line being typed and SHALL NOT send a click, except when the screen shows Claude Code's input box and the tap falls outside it, its rules included: that tap SHALL do what it does with the keyboard hidden, so a tap on Claude Code's menu next to the box reaches the menu. Typing in the composer is not typing in the terminal: a tap on the terminal outside the composer SHALL do what it does with the keyboard hidden. A tap while text is selected SHALL only drop the selection.

#### Scenario: Tapping a link

- **GIVEN** a URL written in the pane
- **WHEN** the owner taps it on a phone
- **THEN** the URL opens in a new tab and the pane receives no click

#### Scenario: Tapping the line being typed

- **GIVEN** the on-screen keyboard up and the owner typing a prompt at the live end of Claude Code, with the composer turned off
- **WHEN** the owner taps a word earlier in that prompt
- **THEN** the cursor moves to that word with arrow keys and the pane receives no click

#### Scenario: Tapping the line being typed right after the page loads

- **GIVEN** the panel just loaded on a phone with the composer turned off, and a tap at the live end brought up the on-screen keyboard
- **WHEN** the owner taps a word earlier in the line being typed
- **THEN** the cursor moves to that word with arrow keys and the pane receives no click

#### Scenario: Tapping the conversation while typing in the composer

- **GIVEN** the owner typing in the composer on a phone, with the on-screen keyboard up
- **WHEN** the owner taps a word of the conversation above the composer, with tmux's mouse on
- **THEN** the pane receives a click there, no arrow key is sent and the keyboard stays up in the composer

#### Scenario: Tapping Claude Code's menu while typing on the terminal

- **GIVEN** a phone typing «/com» on the terminal after the composer ceded the box, Claude Code in its fullscreen view showing its menu of commands above the box, and tmux's mouse on
- **WHEN** the owner taps the row of `/compact`
- **THEN** the pane receives a click on that row, no arrow key is sent and the keyboard stays up

#### Scenario: Tapping a shell's line while typing

- **GIVEN** a phone typing a command on a shell at its live end, with no Claude Code box on screen
- **WHEN** the owner taps a word earlier in that command
- **THEN** the cursor moves to that word with arrow keys and the pane receives no click

#### Scenario: Tapping with text selected

- **GIVEN** a word selected with a long press
- **WHEN** the owner taps the terminal
- **THEN** the selection goes away and the pane receives no click
