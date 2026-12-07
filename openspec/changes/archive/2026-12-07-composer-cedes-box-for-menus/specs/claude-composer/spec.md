# Spec Delta

## ADDED Requirements

### Requirement: The composer cedes the box to Claude Code's menus

When the owner types `/` with the composer empty and no attachment in Claude Code's box, or `@` with the cursor at the end of the text and nothing, a space or a line break before it, the composer SHALL put what was written into Claude Code's box without Enter, then send the character as a typed key, so Claude Code opens its menu. The composer SHALL then step aside, its text and draft emptied, and the terminal SHALL take the keyboard, on a computer and on a phone.

#### Scenario: A command from the empty composer on a computer

- **GIVEN** a computer with the composer showing empty over Claude Code's box
- **WHEN** the owner types `/` and then «com»
- **THEN** Claude Code receives `/` as a key and shows its menu of commands, the composer is hidden, and «com» reaches the terminal and filters the menu

#### Scenario: A file mention on a phone

- **GIVEN** a phone with «revisa » in the composer, the cursor at the end
- **WHEN** the owner types `@` on the on-screen keyboard
- **THEN** Claude Code's box shows «revisa @» with its file menu, the composer is hidden, the keyboard stays up and the next letters reach the terminal

#### Scenario: A file mention after an attachment

- **GIVEN** a computer with `[Image #1]` in Claude Code's box and «mira » in the composer
- **WHEN** the owner types `@`
- **THEN** the box shows `[Image #1]` followed by «mira @» and Claude Code's file menu

#### Scenario: The key arrives outside the paste

- **GIVEN** a computer with «sigue » in the composer over Claude Code waiting
- **WHEN** the owner types `@`
- **THEN** Claude Code gets «sigue » as a paste and `@` after it as a typed key, and opens its file menu

### Requirement: Only a typed menu character cedes the box

The composer SHALL keep as plain text a `/` typed after text or with an attachment in Claude Code's box (Claude Code opens its menu of commands only at the start of its input, and the attachment's marker comes first), an `@` glued to a word or typed with text after the cursor or with text selected, a `/` or `@` over a question's free-text option, one typed while its send is on its way, and any `/` or `@` that was not typed: pasted into the composer, dictated or inserted from a scratchpad.

#### Scenario: A path

- **GIVEN** the composer holding «mira »
- **WHEN** the owner types `/`
- **THEN** the composer holds «mira /» and nothing reaches the pane

#### Scenario: A command after an attachment

- **GIVEN** `[Image #1]` in Claude Code's box and the composer empty
- **WHEN** the owner types `/`
- **THEN** the composer holds «/» and nothing reaches the pane

#### Scenario: An email address

- **GIVEN** the composer holding «escribe a ana»
- **WHEN** the owner types `@`
- **THEN** the composer holds «escribe a ana@» and nothing reaches the pane

#### Scenario: Text after the cursor

- **GIVEN** the composer holding «revisa y dime» with the cursor after «revisa »
- **WHEN** the owner types `@`
- **THEN** the `@` is written in the composer and no menu opens

#### Scenario: A question's free-text option

- **GIVEN** the composer over a question's free-text option
- **WHEN** the owner types `/` or `@`
- **THEN** the character is written in the composer

#### Scenario: Pasted or dictated

- **GIVEN** the composer showing empty
- **WHEN** the owner pastes «/tmp/x» from the clipboard into it, or dictates «@ana»
- **THEN** the text stays in the composer and nothing reaches the pane

### Requirement: Keys typed while the composer cedes keep their order

While the text and the character are on their way, the composer SHALL keep covering the box and hold what the owner types, letters and the keys it sends to Claude Code, Enter included, to send after the character, in the order typed; the tmux prefix goes at once. When the text cannot be pasted, nothing SHALL reach the pane and the composer SHALL hold the text, the character and the letters typed meanwhile, with a notice. An attachment's removal on its way SHALL end first.

#### Scenario: Typing on before the hub answers

- **GIVEN** a slow connection and «revisa » in the composer
- **WHEN** the owner types `@` and then «src» before the hub answers
- **THEN** Claude Code's box shows «revisa @src» with its file menu filtered by «src»

#### Scenario: A key typed on before the hub answers

- **GIVEN** a slow connection and «revisa » in the composer
- **WHEN** the owner types `@`, «src» and Tab before the hub answers
- **THEN** Claude Code gets «revisa », `@`, «src» and Tab in that order

#### Scenario: A hub slower than a send

- **GIVEN** «revisa » pasted into Claude Code's box and the hub answering 6 seconds later
- **WHEN** the owner types «sr» before the 5th second and «c» after it
- **THEN** the composer keeps covering the box until the answer, and Claude Code gets «revisa », `@` and «src» in that order

#### Scenario: The machine is offline

- **GIVEN** «mira » in the composer and the pane's machine offline
- **WHEN** the owner types `@`
- **THEN** the panel shows the error, the composer holds «mira @» and nothing reaches the pane

#### Scenario: Right after an X

- **GIVEN** the owner just clicked the X of an attachment and the removal is on its way
- **WHEN** the owner types `@` after «mira »
- **THEN** the text and the key wait for the attachment to go, and nothing is pasted if it does not go

### Requirement: A cede that ends on another pane types nowhere

When the terminal no longer shows the pane whose composer ceded by the time the hub answers, nothing typed meanwhile SHALL reach any pane, and the letters SHALL stay in that pane's draft.

#### Scenario: Another pane opened before the hub answers

- **GIVEN** a slow connection and «revisa » in the composer of pane A
- **WHEN** the owner types `@` and «x», then opens pane B, whose composer holds a draft, before the hub answers
- **THEN** pane B's composer keeps its draft and shows, nothing of it or of «x» reaches any pane, and «x» is in pane A's draft

### Requirement: The composer stays aside until the box has held text

After ceding, the composer SHALL stay hidden while Claude Code's box still reads empty, until the box has been read holding text or 3 seconds have passed. From then on it SHALL show again, as before, once the box is empty: the command was sent, or the character deleted on the terminal.

#### Scenario: A slow redraw

- **GIVEN** a slow connection where Claude Code draws the `/` a second after the composer ceded
- **WHEN** the box still reads empty meanwhile
- **THEN** the composer does not show again, and the owner's letters reach the terminal

#### Scenario: The command is sent

- **GIVEN** the composer ceded after `/` and the owner picked `/clear` on the terminal
- **WHEN** the owner presses Enter and Claude Code's box empties
- **THEN** the composer shows again, empty, and takes the keyboard

#### Scenario: The character deleted

- **GIVEN** the composer ceded after `/`
- **WHEN** the owner deletes the `/` on the terminal
- **THEN** the composer shows again, empty

## MODIFIED Requirements

### Requirement: The send button sits on the box's row

On a phone the composer's send button SHALL be drawn on the row of Claude Code's box it covers (the last one when the composer holds several lines), no taller than that row, so it never covers the box's rules or the conversation above. It SHALL still take a tap a finger can hit, at least 32 pixels tall, centred on that row, and only around the button: a tap on the composer's text SHALL reach the text.

#### Scenario: The send button on a phone

- **GIVEN** a phone with the composer showing over Claude Code's empty box
- **WHEN** the owner looks at the box
- **THEN** the send button sits inside the box's row, between its top and bottom rules, at the right of the text

#### Scenario: A tap just above the button

- **GIVEN** a phone with «revisa el login» in the composer
- **WHEN** the owner taps a few pixels above the send button, on the box's top rule
- **THEN** «revisa el login» is sent

#### Scenario: A tap on the composer's text

- **GIVEN** a phone with the composer showing over Claude Code's box, empty or holding «revisa el login», and the keyboard down
- **WHEN** the owner taps the composer's text or its placeholder
- **THEN** the keyboard comes up in the composer, the cursor goes there, and nothing is sent

### Requirement: The paste route

The hub SHALL take a composer's text for a pane of a machine in one request, refuse a missing machine, a pane id that is not one or a text that is empty or over its limit (400), a pane that no longer exists (404) and a paste the machine fails (502), and answer whether Enter was pressed. When the request names a key, `/` or `@`, the hub SHALL send it as a typed key after the paste, never with Enter: a key with Enter asked for, or any other key, SHALL be refused (400). The text SHALL never reach the hub's logs.

#### Scenario: Over the limit

- **GIVEN** a composer holding more characters than the limit
- **WHEN** the owner sends
- **THEN** the hub refuses it with a message that says the limit, nothing is pasted and the composer keeps the text

#### Scenario: The pane is gone

- **GIVEN** a composer whose pane was closed from another device
- **WHEN** the owner sends
- **THEN** the panel says the pane no longer exists and the composer keeps the text

#### Scenario: A key after the paste

- **GIVEN** a pane whose program asked for bracketed paste
- **WHEN** the panel asks for «mira » with the key `@`
- **THEN** the program gets «mira » inside the paste's brackets and `@` after them, and no Enter

#### Scenario: A key with Enter

- **GIVEN** a request with the key `/` and Enter asked for, or with the key `!`
- **WHEN** it reaches the hub
- **THEN** the hub refuses it (400) and nothing is pasted
