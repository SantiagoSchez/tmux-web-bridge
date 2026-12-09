# Spec Delta

## ADDED Requirements

### Requirement: A tap on a link or on the line being typed sends no click

On a touch device, a tap on a link SHALL open it and SHALL NOT send a click. While the owner types in the terminal (the keyboard up on it, the pane at its live end), a tap SHALL move the cursor of the line being typed and SHALL NOT send a click, except a tap outside Claude Code's input box and its rules while the box shows, which SHALL do what it does with the keyboard hidden. A tap while text is selected SHALL only drop the selection.

#### Scenario: Tapping a link

- **GIVEN** a URL written in the pane
- **WHEN** the owner taps it on a phone
- **THEN** the URL opens in a new tab and the pane receives no click

#### Scenario: Tapping the line being typed

- **GIVEN** the on-screen keyboard up and the owner typing a prompt at the live end of Claude Code
- **WHEN** the owner taps a word earlier in that prompt
- **THEN** the cursor moves to that word with arrow keys and the pane receives no click

#### Scenario: Tapping the line being typed right after the page loads

- **GIVEN** the panel just loaded on a phone, and a tap at the live end brought up the on-screen keyboard
- **WHEN** the owner taps a word earlier in the line being typed
- **THEN** the cursor moves to that word with arrow keys and the pane receives no click

#### Scenario: Tapping Claude Code's menu while typing on the terminal

- **GIVEN** a phone typing «/com» on the terminal, Claude Code in its fullscreen view showing its menu of commands above the box, and tmux's mouse on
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

## REMOVED Requirements

### Requirement: A tap on a link or while typing sends no click
**Reason**: Its composer scenarios and wording go with the composer (Issue #182), and OpenSpec keeps every scenario of a modified requirement: the requirement comes back, without them, as «A tap on a link or on the line being typed sends no click».
**Migration**: None: «A tap on a link or on the line being typed sends no click» keeps the rest of the behaviour unchanged.

### Requirement: The keyboard comes up in the composer
**Reason**: The composer is removed (Issue #182): no field covers Claude Code's input box, so the keyboard has only the terminal to come up on.
**Migration**: None: a tap that brings up the on-screen keyboard brings it up on the terminal, as it did whenever no composer showed, and what is typed reaches Claude Code.
