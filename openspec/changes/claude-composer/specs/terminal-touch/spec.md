# Spec Delta

## MODIFIED Requirements

### Requirement: A tap on a link or while typing sends no click

On a touch device, a tap on a link SHALL open it and SHALL NOT send a click. While the owner types in the terminal (the on-screen keyboard up on the terminal and the pane at its live end), a tap SHALL move the cursor of the line being typed and SHALL NOT send a click. Typing in the composer is not typing in the terminal: a tap on the terminal outside the composer SHALL do what it does with the keyboard hidden. A tap while text is selected SHALL only drop the selection.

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

#### Scenario: Tapping with text selected

- **GIVEN** a word selected with a long press
- **WHEN** the owner taps the terminal
- **THEN** the selection goes away and the pane receives no click

## ADDED Requirements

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
