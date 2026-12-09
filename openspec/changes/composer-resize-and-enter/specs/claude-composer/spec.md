## MODIFIED Requirements

### Requirement: Typing on a phone

On a touch device the composer SHALL use the keyboard's autocorrection and a capital first letter, and the keyboard's Enter key SHALL show the send icon. Enter SHALL do what it does on a computer: send the composer's text, or go to the terminal with the composer empty, also when the keyboard delivers it while it is still composing a word; a send button inside the composer SHALL send as well. With a hardware keyboard, Shift+Enter SHALL add a new line. Pasted text SHALL keep its line breaks. The key bar SHALL send its keys to the terminal without taking the keyboard from the composer.

#### Scenario: Intro on a phone

- **GIVEN** a phone typing «revisa el login» in the composer
- **WHEN** the owner presses Intro on the on-screen keyboard
- **THEN** «revisa el login» is sent as with the send button, and the composer is empty with the keyboard still up

#### Scenario: Intro while the keyboard is composing a word

- **GIVEN** a phone typing «revisa el log» in the composer, with the keyboard still composing «log» (underlined)
- **WHEN** the owner presses Intro
- **THEN** the composer sends «revisa el log» and no new line is added

#### Scenario: Intro with the composer empty

- **GIVEN** a phone with the composer empty over a question's free-text option or the input box
- **WHEN** the owner presses Intro
- **THEN** Claude Code receives Enter, as on a computer

#### Scenario: A new line from a tablet's keyboard

- **GIVEN** a tablet with a hardware keyboard typing «revisa» in the composer
- **WHEN** the owner presses Shift+Enter
- **THEN** the composer gets a new line and nothing is sent

#### Scenario: Pasting several lines

- **GIVEN** a phone with the composer focused
- **WHEN** the owner pastes a text of three lines
- **THEN** the composer holds the three lines and nothing is sent

#### Scenario: Esc from the key bar

- **GIVEN** a phone typing in the composer while Claude Code works
- **WHEN** the owner taps Esc on the key bar
- **THEN** Claude Code receives Esc and the keyboard stays up in the composer

### Requirement: A resize of the terminal does not hide the composer

When the terminal changes size (the phone keyboard comes up or goes away, the screen rotates, a side column is resized), a composer that shows SHALL keep its text, the focus and the keyboard until the box (or the free-text option it covers) is found again, for at most 3 seconds after the change: while tmux's window, as the panel last knows it, does not have the terminal's new size yet, and while Claude Code draws its screen again at the new size. Meanwhile it SHALL NOT be drawn, so it never shows over other text, and it SHALL stay inside the terminal's screen, so the page does not scroll to it. It SHALL show again over the box once the box is found at its new place, and what was typed meanwhile SHALL be in it. A box read holding text (pasted without Enter, typed from another device) SHALL make it step aside at once, within those 3 seconds too.

#### Scenario: The keyboard comes up

- **GIVEN** a phone with the composer showing «revisa»
- **WHEN** the owner taps the composer, the on-screen keyboard comes up and the owner types « el login» as Claude Code redraws at the new height
- **THEN** the composer shows over the input box once it is drawn at its new place, holds «revisa el login», and nothing reaches Claude Code's box

#### Scenario: The keyboard goes away

- **GIVEN** a phone typing «revisa» in the composer with the keyboard up
- **WHEN** the owner puts the keyboard away
- **THEN** the composer shows over the input box at its new place, holding «revisa», and is not seen anywhere else meanwhile

#### Scenario: tmux keeps another size

- **GIVEN** a phone with the composer showing, on a window that a computer's tmux client, typed into last, keeps at its own size
- **WHEN** the phone's terminal changes size and tmux's window keeps the computer's size
- **THEN** the composer is not seen, hides 3 seconds later, and the keys go to the terminal

#### Scenario: Claude Code redraws a question slowly

- **GIVEN** a phone and Claude Code asking a question with the composer over its free-text option
- **WHEN** the on-screen keyboard comes up, tmux's window takes the new size, Claude Code clears its screen and takes a second to draw the question again, and the owner types «morado» meanwhile
- **THEN** the composer keeps the keyboard, shows holding «morado» over the free-text option once it is drawn again, and nothing reaches the pane

#### Scenario: A question cut short by the keyboard

- **GIVEN** a phone with the composer over a question's free-text option, on a machine whose tmux the hub reads two seconds after a change
- **WHEN** the on-screen keyboard comes up and Claude Code draws the question again cut short («↑ 9 more lines»), with the free-text option higher up
- **THEN** the composer is not seen on the terminal's last row nor anywhere else until the hub reports the new size, and then shows over the free-text option

#### Scenario: The terminal scrolled back during the wait

- **GIVEN** a phone typing «morado» in the composer over a question's free-text option
- **WHEN** the keyboard goes away and the terminal is scrolled back before the option is found again
- **THEN** the composer is not seen over the scrolled-back text, and shows holding «morado» over the option once the terminal is back at its end and the option is found

#### Scenario: Pasted without Enter right after the keyboard comes up

- **GIVEN** a phone with «sí» in the composer, the on-screen keyboard just come up
- **WHEN** the composer shows over the box again within the 3 seconds, the owner long-presses the send button and «sí» shows in Claude Code's box
- **THEN** the composer steps aside at once and the next key reaches the terminal

### Requirement: Keys on a computer

On a computer, with the composer focused: Enter SHALL send, Shift+Enter SHALL add a new line and Alt+Enter SHALL paste without Enter. Esc, Tab, Shift+Tab, Ctrl with a letter and ↑ or ↓ with the composer empty SHALL go to the terminal. Select all, copy and cut with a selection, paste and undo (Cmd on a Mac, Ctrl elsewhere) SHALL stay in the composer. A letter typed while the terminal has the focus SHALL go into the composer.

#### Scenario: Esc reaches Claude Code

- **GIVEN** Claude Code working and the composer focused, holding «luego»
- **WHEN** the owner presses Esc
- **THEN** Claude Code receives Esc and the composer keeps «luego»

#### Scenario: Ctrl+C without a selection

- **GIVEN** the composer focused on Linux with nothing selected
- **WHEN** the owner presses Ctrl+C
- **THEN** Claude Code receives Ctrl+C

#### Scenario: Ctrl+C with a selection

- **GIVEN** the composer focused on Linux with a word selected
- **WHEN** the owner presses Ctrl+C
- **THEN** the word is copied and nothing reaches the pane

#### Scenario: Ctrl+A selects the composer's text

- **GIVEN** the composer focused on Linux, holding «revisa el login»
- **WHEN** the owner presses Ctrl+A
- **THEN** the whole text is selected and nothing reaches the pane

#### Scenario: A letter typed on the terminal

- **GIVEN** a computer with the composer showing and the terminal focused after a click on it
- **WHEN** the owner types «h»
- **THEN** «h» appears in the composer, which takes the focus, and nothing reaches the pane

#### Scenario: A held Enter from an empty composer

- **GIVEN** a computer with the composer empty over Claude Code's input box
- **WHEN** the owner holds Enter down
- **THEN** Claude Code receives one Enter and the composer stays empty, with no new lines
