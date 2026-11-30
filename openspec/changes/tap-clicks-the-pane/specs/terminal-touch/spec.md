# Spec Delta

## Purpose

What a tap on the panel's terminal does on a touch device, so that a phone can drive what a computer drives with a mouse click: the programs in the pane, links and the line being typed.

## ADDED Requirements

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

On a touch device, a tap on a link SHALL open it and SHALL NOT send a click. While the owner types (the on-screen keyboard up and the pane at its live end), a tap SHALL move the cursor of the line being typed and SHALL NOT send a click. A tap while text is selected SHALL only drop the selection.

#### Scenario: Tapping a link

- **GIVEN** a URL written in the pane
- **WHEN** the owner taps it on a phone
- **THEN** the URL opens in a new tab and the pane receives no click

#### Scenario: Tapping the line being typed

- **GIVEN** the on-screen keyboard up and the owner typing a prompt at the live end of Claude Code
- **WHEN** the owner taps a word earlier in that prompt
- **THEN** the cursor moves to that word with arrow keys and the pane receives no click

#### Scenario: Tapping with text selected

- **GIVEN** a word selected with a long press
- **WHEN** the owner taps the terminal
- **THEN** the selection goes away and the pane receives no click
