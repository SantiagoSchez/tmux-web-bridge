# Spec Delta

## MODIFIED Requirements

### Requirement: The composer steps aside when there is no empty box

The composer SHALL hide, and the keys, taps and keyboard SHALL go to the terminal, while a choice menu (a permission, a question, a plan approval) is on screen, the pane is in copy mode or scrolled back, the pane does not run Claude Code, the window does not fit the terminal, or no box is found. It SHALL show again, with what it held, as soon as the empty box is back. Right after the terminal changes size, a composer that shows SHALL wait for tmux to catch up instead, as «A resize of the terminal does not hide the composer» says. Over a choice menu the composer SHALL show only over its free-text option, as «The composer covers a question's free-text option» says.

#### Scenario: A permission on screen

- **GIVEN** the composer showing «y luego los tests»
- **WHEN** Claude Code shows a permission with options 1, 2 and 3
- **THEN** the composer hides and 1, 2, 3, Esc and the arrows reach Claude Code

#### Scenario: Back after the permission

- **GIVEN** a permission answered while the composer was hidden holding «y luego los tests»
- **WHEN** Claude Code draws its empty input box again
- **THEN** the composer shows again holding «y luego los tests»

#### Scenario: Scrolled back

- **GIVEN** the composer showing
- **WHEN** the owner scrolls the pane back
- **THEN** the composer hides until the pane is back at its live end

### Requirement: A draft per device and pane

What the composer holds SHALL be kept on the device per machine and pane, so leaving the window or reloading the panel keeps it, and SHALL be cleared once sent or pasted. What it holds over a question's free-text option SHALL be kept apart from what it holds over the box, and apart for each question, so none shows in another.

#### Scenario: Back to the window

- **GIVEN** «revisa el login» in the composer of a pane
- **WHEN** the owner opens another window and comes back
- **THEN** the composer holds «revisa el login»

#### Scenario: Another pane

- **GIVEN** «revisa el login» in the composer of the left pane of a split window
- **WHEN** the owner selects the right pane, which also runs Claude Code
- **THEN** the composer of the right pane is empty

#### Scenario: A question while a message is half written

- **GIVEN** «revisa el login» in the composer over Claude Code's box
- **WHEN** Claude Code asks a question and the owner moves its cursor to the free-text option
- **THEN** the composer over the option is empty, and once the question is answered the composer over the box holds «revisa el login»

#### Scenario: From one part's answer to another

- **GIVEN** a question of several parts, the composer over option 4 of «¿Qué frutas te gustan?» holding «kiwi», not sent, and option 4 of «¿Cuál es tu color favorito?» holding «morado»
- **WHEN** the owner taps the tab «Color», whose cursor is on option 4
- **THEN** the composer over it holds «morado», and back on «Frutas» the composer holds «kiwi»

## ADDED Requirements

### Requirement: The options of a choice menu can be tapped

While a choice menu (a question, a permission, a plan approval) is on screen at the pane's live end, each of its numbered options, with the rows of its description, SHALL take a tap or a click on every device and SHALL type its number into the pane. The option's text SHALL stay readable. In a multiple-choice question the row «Submit» («Next» when more parts follow) SHALL take a tap too and SHALL move on to the next part. A numbered list above Claude Code's input box SHALL take no tap.

#### Scenario: A single-choice question on a phone

- **GIVEN** a phone and Claude Code asking «¿Cuál es tu color favorito?» with 1. Rojo, 2. Verde, 3. Azul
- **WHEN** the owner taps the description under «2. Verde»
- **THEN** Claude Code receives 2, takes Verde as the answer and goes on

#### Scenario: A multiple-choice question

- **GIVEN** Claude Code asking «¿Qué frutas te gustan?» with 1. [ ] Manzana, 2. [ ] Pera, 3. [ ] Uva
- **WHEN** the owner taps «1. [ ] Manzana», then «3. [ ] Uva», then «Submit»
- **THEN** Manzana and Uva are checked and Claude Code moves on to the next part of the question

#### Scenario: A permission with a click

- **GIVEN** a computer and Claude Code asking permission with 1. Yes, 2. Yes, and don't ask again, 3. No
- **WHEN** the owner clicks «3. No»
- **THEN** Claude Code receives 3

#### Scenario: The cursor on «Submit»

- **GIVEN** Claude Code asking «¿Qué frutas?» with 1. [ ] Manzana, 2. [ ] Pera, 3. [ ] Type something, and its cursor on the row «Submit»
- **WHEN** the owner taps «2. [ ] Pera»
- **THEN** Claude Code receives 2

#### Scenario: Scrolled back

- **GIVEN** a choice menu on screen
- **WHEN** the owner scrolls the pane back
- **THEN** no option takes a tap until the pane is back at its live end

#### Scenario: A numbered message in the conversation

- **GIVEN** a phone, a message sent to Claude Code that reads «1. Revisa el login» and «2. Añade tests», shown in the conversation with `❯` before its first row, and Claude Code's empty input box under it
- **WHEN** the owner taps those rows
- **THEN** no number reaches Claude Code

### Requirement: The composer covers a question's free-text option

When the cursor of a choice menu is on an option that takes text («Type something.»), the composer SHALL cover that option's text, under the same conditions as over the box, starting with the option's text when it holds some and with the answer's draft otherwise. Sending SHALL empty the option, type the composer's text into it and, in a single-choice question, press Enter, which picks it; in a multiple-choice question only the text, which checks it.

#### Scenario: Typing an answer on a phone

- **GIVEN** a phone and Claude Code asking «¿Cuál es tu color favorito?» with «4. Type something.»
- **WHEN** the owner taps «4. Type something.», writes «morado oscuro» in the composer and taps its send button
- **THEN** Claude Code takes «morado oscuro» as the answer and goes on

#### Scenario: Free text in a multiple-choice question

- **GIVEN** Claude Code asking «¿Qué frutas te gustan?» with its cursor on «4. [ ] Type something»
- **WHEN** the owner writes «kiwi» in the composer and sends it
- **THEN** the option reads «4. [✔] kiwi», nothing else is pressed, and the composer over it holds «kiwi»

#### Scenario: Editing an answer typed before

- **GIVEN** Claude Code asking «¿Cuál es tu color favorito?» whose option 4 already holds «morado», typed on the terminal
- **WHEN** the owner moves the cursor to option 4, the composer shows holding «morado», and the owner changes it to «morado oscuro» and sends it
- **THEN** the option is emptied before the paste and Claude Code takes «morado oscuro», not «moradomorado oscuro», as the answer

#### Scenario: The option cannot be emptied

- **GIVEN** the composer over option 4, which holds «morado», with «morado oscuro» written
- **WHEN** the owner sends it and the option still holds text a second after the panel tried to empty it
- **THEN** nothing is pasted, the panel says the answer could not be replaced, and the composer keeps «morado oscuro»

#### Scenario: From «Chat about this» to the free-text option

- **GIVEN** Claude Code asking «¿Qué frutas?» with «3. [ ] Type something», its row «Submit», and its cursor on «4. Chat about this»
- **WHEN** the owner taps «3. [ ] Type something»
- **THEN** the cursor moves to option 3, past the row «Submit», and the composer covers it

#### Scenario: The cursor leaves the option

- **GIVEN** the composer over «4. Type something.» holding «mor»
- **WHEN** the owner presses ↑ on the key bar
- **THEN** the cursor moves to option 3, the composer hides, and «mor» comes back when the cursor returns to the empty option

### Requirement: The tabs of a question can be tapped

While a question with several parts shows its tabs (`←  ☐ Color  ☐ Frutas  ✔ Submit  →`) at the pane's live end, each tab SHALL take a tap or a click on every device and SHALL move Claude Code to that part, and `←` and `→` SHALL move to the previous and the next part. It SHALL work also while the cursor is on a free-text option that holds text, where Claude Code's own Tab does nothing.

#### Scenario: Back to an earlier part

- **GIVEN** a phone and Claude Code on the third part of a question whose tabs read `←  ☒ Color  ☒ Frutas  ☐ Animal  ✔ Submit  →`
- **WHEN** the owner taps «Color»
- **THEN** Claude Code shows the part «¿Cuál es tu color favorito?» with the answer given before

#### Scenario: Straight to the review

- **GIVEN** Claude Code on the first part of a question with three parts
- **WHEN** the owner clicks «✔ Submit»
- **THEN** Claude Code shows «Review your answers»

#### Scenario: From a free-text answer

- **GIVEN** the cursor on option 4 of the first part, which holds «morado»
- **WHEN** the owner taps `→`
- **THEN** Claude Code shows the second part, and option 4 of the first still holds «morado»

### Requirement: A resize of the terminal does not hide the composer

When the terminal changes size (the phone keyboard comes up or goes away, the screen rotates, a side column is resized), a composer that shows SHALL stay, with its text and the keyboard, while tmux's window, as the panel last knows it, does not have the terminal's new size yet, for at most 3 seconds. It SHALL stay inside the terminal's screen meanwhile, and SHALL move over the box once the box is found at its new place.

#### Scenario: The keyboard comes up

- **GIVEN** a phone with the composer showing «revisa»
- **WHEN** the owner taps the composer, the on-screen keyboard comes up and the owner types « el login» as Claude Code redraws at the new height
- **THEN** the composer stays over the input box, holds «revisa el login», and nothing reaches Claude Code's box

#### Scenario: The keyboard goes away

- **GIVEN** a phone typing «revisa» in the composer with the keyboard up
- **WHEN** the owner puts the keyboard away
- **THEN** the composer stays over the input box, at its new place, holding «revisa»

#### Scenario: tmux keeps another size

- **GIVEN** a phone with the composer showing, on a window that a computer's tmux client, typed into last, keeps at its own size
- **WHEN** the phone's terminal changes size and tmux's window keeps the computer's size
- **THEN** the composer hides 3 seconds later and the keys go to the terminal

### Requirement: The hub reads a window's new size right away

The hub SHALL read the machine's tmux again shortly after one of its web terminals changes size, switches to another window or attaches, instead of waiting for its next poll, so the panel knows the window's new size within one call to the machine. A read the hub asks for while another is running SHALL be a new one, started after the running one ends.

#### Scenario: A window opened on a phone

- **GIVEN** a window where Claude Code waits with an empty input box, last sized by a computer's tmux client to 120 columns
- **WHEN** the owner opens it on a phone, whose terminal is 53 columns wide
- **THEN** the composer covers the input box without waiting for the hub's next poll

#### Scenario: A read asked for during a poll

- **GIVEN** a poll of a machine that read tmux before a web terminal changed size and has not ended yet
- **WHEN** the hub asks to read the machine again
- **THEN** the panel receives the window's new size from a read started after that poll ended
