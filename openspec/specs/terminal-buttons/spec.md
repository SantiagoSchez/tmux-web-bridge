# terminal-buttons Specification

## Purpose

Defines the buttons that float over a window's terminal in the panel: where they sit, which ones show on which panes and in which states, and how they relate to the key bar and to the window's header.

## Requirements

### Requirement: The attach and dictation buttons float over the terminal

The panel SHALL show the 📎 and 🎤 buttons floating over a window's terminal, in its bottom right corner, the 🎤 nearest the corner and the 📎 above it, on a phone and on a computer. On a phone they SHALL sit above the key bar, never over it. Idle, they SHALL be half transparent, and fully opaque while the pointer is over them, while pressed and while the 🎤 records or transcribes.

#### Scenario: On a phone

- **GIVEN** a window with Claude Code open in the panel on a phone, with dictation on
- **WHEN** the window shows
- **THEN** the 🎤 floats in the terminal's bottom right corner, just above the key bar, and the 📎 floats above the 🎤

#### Scenario: On a computer

- **GIVEN** a window with Claude Code open in the panel on a computer, with dictation on
- **WHEN** the window shows
- **THEN** the 📎 and the 🎤 float in the terminal's bottom right corner, and no bar with a 🎤 shows above the terminal

#### Scenario: Recording in tap mode

- **GIVEN** the 🎤 floating over the terminal, with the recording mode «Tocar y volver a tocar»
- **WHEN** the owner taps it and it starts recording
- **THEN** the recording clock and the ✕ that discards show in its place, fully opaque, still in that corner

### Requirement: Which panes show each button

The 📎 SHALL show only while the window's selected pane runs Claude Code. The 🎤 SHALL show on any pane (Claude Code, a shell or any other program) as long as dictation is on in Ajustes. While the pane is scrolled back, in tmux's copy mode or in the panel's own scrollback, the page buttons SHALL take that corner and neither SHALL show, except the 🎤 of a dictation of that pane in progress (see «The 🎤 stays while it dictates»); they SHALL come back when the pane is back at its end.

#### Scenario: A terminal

- **GIVEN** dictation on, and a window whose pane runs a shell
- **WHEN** the window shows
- **THEN** the 🎤 floats over the terminal and the 📎 does not show

#### Scenario: Dictation off

- **GIVEN** dictation off in Ajustes, and a window whose pane runs Claude Code
- **WHEN** the window shows
- **THEN** the 📎 floats over the terminal and the 🎤 does not show

#### Scenario: Scrolled back

- **GIVEN** a window with Claude Code showing the 📎 and the 🎤, and no dictation of that pane in progress
- **WHEN** the owner scrolls the pane back into copy mode
- **THEN** both buttons hide and the page buttons show in that corner, and both come back once the pane returns to its end

#### Scenario: Another pane of the window

- **GIVEN** a window with two panes, one running Claude Code and one a shell, with the Claude Code one selected
- **WHEN** the owner selects the shell's pane
- **THEN** the 📎 hides and the 🎤 stays

### Requirement: The 🎤 stays while it dictates

While a dictation of the selected pane is recorded or transcribed, its 🎤 (with the clock and the ✕, or the ring) SHALL stay over the terminal even when the pane is scrolled back, to the left of the page buttons, so the dictation can still be stopped or discarded.

#### Scenario: Scrolled back while dictating

- **GIVEN** a dictation of the pane recording, started from the 🎤 or with the shortcut
- **WHEN** the owner scrolls the pane back
- **THEN** the page buttons show in the corner, the 🎤 with its clock stays to their left, and stopping or discarding the dictation from it still works

### Requirement: A touch on the floating buttons stays theirs

A touch that starts on the 📎 or the 🎤 SHALL belong to that button: sliding from it SHALL not open the scratchpads drawer from the screen's edge.

#### Scenario: Sliding off the 🎤 near the edge

- **GIVEN** the 🎤 floating over the terminal on a phone, with the recording mode «Mantener pulsado»
- **WHEN** the owner presses it near the screen's right edge, then slides the finger to the left, off the button, to discard
- **THEN** the dictation is discarded and the scratchpads drawer stays closed

### Requirement: The key bar no longer holds attach and dictation

The key bar SHALL NOT offer the 📎 and the 🎤 as buttons: the default bar SHALL not include them, Ajustes › Teclas SHALL not offer them to add, and a key bar the hub saved with them SHALL be read without them, keeping its other buttons in their order.

#### Scenario: A saved bar with them

- **GIVEN** a hub whose saved key bar is 📎, 🎤, ↑, Enter
- **WHEN** the hub starts and a phone opens a window
- **THEN** the key bar shows ↑, Enter, and the 📎 and 🎤 float over the terminal instead

#### Scenario: Adding a button in Ajustes

- **GIVEN** Ajustes › Teclas open
- **WHEN** the owner looks for a button to add
- **THEN** neither 📎 nor 🎤 is offered
