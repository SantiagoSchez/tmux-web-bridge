# terminal-touch Specification

## Purpose

What a tap on the panel's terminal does on a touch device, so that a phone can drive what a computer drives with a mouse click: the programs in the pane, links and the line being typed.

## Requirements

### Requirement: A tap clicks the pane

On a touch device, a tap on the terminal SHALL send the pane a left-button click (press and release) at the tapped cell, as a mouse click does on a computer, when tmux reports the mouse to the terminal. The click SHALL reach the program in the pane that asked for the mouse, or tmux itself otherwise.

#### Scenario: Tapping Claude Code's sticky prompt

- **GIVEN** Claude Code in its fullscreen view in window 1 «claude» of «Local · demo», scrolled up so that the preview of the owner's last prompt is pinned at the top
- **WHEN** the owner taps that preview on a phone
- **THEN** Claude Code receives a click on that cell and shows the owner's last prompt

#### Scenario: Tapping another pane of a split window

- **GIVEN** window 2 «shell» of «Local · demo» split in two panes, the left one selected
- **WHEN** the owner taps the right pane on a phone
- **THEN** tmux selects the right pane

#### Scenario: tmux's mouse is off

- **GIVEN** a machine whose tmux has `mouse off`, its pane at the live end
- **WHEN** the owner taps the terminal on a phone
- **THEN** no click is sent and the on-screen keyboard comes up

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

### Requirement: A quick second tap sends no click

On a touch device, a tap that comes less than half a second after the terminal sent a click SHALL NOT send another click, so that tmux never takes two taps as a double click. The rest of what the tap does (opening a link, bringing up the keyboard, moving the cursor) SHALL NOT change.

#### Scenario: Two quick taps on a shell

- **GIVEN** window 2 «shell» of «Local · demo», whose program does not ask for the mouse
- **WHEN** the owner taps the same word twice within 150 ms on a phone
- **THEN** the pane receives one click and stays out of copy mode

#### Scenario: Two taps a moment apart

- **GIVEN** Claude Code in its fullscreen view
- **WHEN** the owner taps the terminal, and taps it again 700 ms later
- **THEN** Claude Code receives two separate clicks

### Requirement: The keyboard comes up in the composer

On a touch device, when the composer shows, a tap on it SHALL bring up the on-screen keyboard in the composer, and a tap on the terminal that brings up the keyboard SHALL bring it up in the composer instead of the terminal. When the composer does not show, the keyboard SHALL come up on the terminal as before.

#### Scenario: Tapping Claude Code's input box

- **GIVEN** a phone showing a pane where Claude Code waits, with its composer covering the input box and the keyboard hidden
- **WHEN** the owner taps the input box
- **THEN** the keyboard comes up in the composer, with the keyboard's autocorrection and a capital first letter

#### Scenario: Tapping the terminal at its live end

- **GIVEN** a phone showing a pane where Claude Code waits, with its composer and the keyboard hidden, and tmux's mouse off
- **WHEN** the owner taps the conversation above the input box
- **THEN** the keyboard comes up in the composer

#### Scenario: A permission on screen

- **GIVEN** a phone showing a pane where Claude Code asks for a permission, so no composer shows
- **WHEN** the owner taps the terminal at its live end with tmux's mouse off
- **THEN** the keyboard comes up on the terminal and what is typed reaches Claude Code
