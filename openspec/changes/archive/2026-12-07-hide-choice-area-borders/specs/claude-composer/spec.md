## ADDED Requirements

### Requirement: The areas over a choice menu show only on hover or press

The areas that take a tap over a choice menu's options, its «Submit» or «Next» row and a question's tabs and arrows SHALL show no border and no background at rest, so the menu looks as Claude Code draws it. On a device whose pointer hovers, a hovered area SHALL show a faint tint without a border; a pressed area SHALL show a stronger tint. On a device whose pointer does not hover (a phone) a tap SHALL leave no mark once the finger lifts. A focused area SHALL keep a visible focus outline.

#### Scenario: A question at rest on a computer

- **GIVEN** a computer and Claude Code asking a question with two options, a free-text option and the tabs «Plantilla», «Cierre» and «Submit»
- **WHEN** the pointer is outside the menu
- **THEN** no border and no tint shows over the options, the «Next» row or the tabs

#### Scenario: Hovering an option with the mouse

- **GIVEN** a computer and Claude Code asking permission with 1. Yes, 2. Yes, and don't ask again, 3. No
- **WHEN** the owner moves the pointer over «3. No»
- **THEN** «3. No» shows a faint tint without a border, and the other options show nothing

#### Scenario: A tap on a phone

- **GIVEN** a phone and Claude Code asking «¿Qué frutas te gustan?» with 1. [ ] Manzana, 2. [ ] Pera, 3. [ ] Uva
- **WHEN** the owner taps «1. [ ] Manzana» and lifts the finger
- **THEN** Manzana is checked and no tint or border stays over it

#### Scenario: Keyboard focus

- **GIVEN** a computer and a choice menu on screen
- **WHEN** an area takes the keyboard focus
- **THEN** that area shows a focus outline

### Requirement: The send button sits on the box's row

On a phone the composer's send button SHALL be drawn on the row of Claude Code's box it covers (the last one when the composer holds several lines), no taller than that row, so it never covers the box's rules or the conversation above. It SHALL still take a tap a finger can hit, at least 32 pixels tall, centred on that row.

#### Scenario: The send button on a phone

- **GIVEN** a phone with the composer showing over Claude Code's empty box
- **WHEN** the owner looks at the box
- **THEN** the send button sits inside the box's row, between its top and bottom rules, at the right of the text

#### Scenario: A tap just above the button

- **GIVEN** a phone with «revisa el login» in the composer
- **WHEN** the owner taps a few pixels above the send button, on the box's top rule
- **THEN** «revisa el login» is sent

### Requirement: Sending when the pane cannot take an Enter pastes without Enter

When the pane is not in a state that takes an Enter (a permission the kit has marked, Claude Code working without its input box on screen before the paste or right before the Enter, copy mode, a poll that failed), sending SHALL paste the text without Enter and the panel SHALL say that it was not sent. The text SHALL leave the composer and its draft, the composer SHALL step aside because the box now holds text, and the terminal SHALL take the keyboard.

#### Scenario: A permission not marked yet

- **GIVEN** Claude Code working (🔨), a permission on screen that the kit has not marked yet, and «y añade un test» in the composer
- **WHEN** the owner sends
- **THEN** «y añade un test» is pasted without Enter, so the permission is not answered, and the panel says it was not sent

#### Scenario: A permission shows during the paste

- **GIVEN** Claude Code working (🔨) with its input box on screen and «y añade un test» in the composer
- **WHEN** the owner sends, and a permission takes the box's place after the text is pasted and before the Enter
- **THEN** no Enter is pressed, so the permission is not answered, and the panel says it was not sent

## MODIFIED Requirements

### Requirement: Sending the composer

Sending SHALL paste the whole text of the composer into the pane at once, as one bracketed paste after the box's markers, and SHALL press Enter only when the pane, polled right before, runs Claude Code not in copy mode and either marked waiting or finished, or marked working with its input box on screen, read from the pane right before the paste and again right before the Enter. A sent text SHALL leave the composer and its draft as soon as it is sent, before the hub answers, and SHALL come back only if the paste fails, without replacing what was written meanwhile.

#### Scenario: Three lines sent

- **GIVEN** Claude Code waiting and three lines in the composer
- **WHEN** the owner sends
- **THEN** Claude Code receives the three lines as one message and the composer is empty

#### Scenario: The box empties before the hub answers

- **GIVEN** Claude Code waiting, «revisa el login» in the composer, and a slow network
- **WHEN** the owner sends, and Claude Code takes the message and empties its box before the hub's answer arrives
- **THEN** the composer shows again empty, and «revisa el login» is not sent a second time

#### Scenario: Sent with an image

- **GIVEN** `[Image #1]` fixed at the start of the composer and «mira esto» written after it
- **WHEN** the owner sends
- **THEN** Claude Code receives the image and «mira esto» in one message

#### Scenario: Sent while Claude Code works

- **GIVEN** Claude Code working (🔨) with its input box on screen and «y añade un test» in the composer
- **WHEN** the owner sends
- **THEN** «y añade un test» is pasted into Claude Code's box and Enter is pressed, so Claude Code queues it as the next message, and the composer is empty

#### Scenario: Sent while Claude Code works, under a numbered message

- **GIVEN** Claude Code working (🔨), the owner's last message a numbered list shown right above the empty input box, and «y el 3 también» in the composer
- **WHEN** the owner sends
- **THEN** «y el 3 también» is sent with Enter: a numbered message is not a menu

### Requirement: A resize of the terminal does not hide the composer

When the terminal changes size (the phone keyboard comes up or goes away, the screen rotates, a side column is resized), a composer that shows SHALL stay, with its text and the keyboard, until the box (or the free-text option it covers) is found again, for at most 3 seconds after the change: while tmux's window, as the panel last knows it, does not have the terminal's new size yet, and while Claude Code draws its screen again at the new size. It SHALL stay inside the terminal's screen meanwhile, and SHALL move over the box once the box is found at its new place. A box read holding text (pasted without Enter, typed from another device) SHALL make it step aside at once, within those 3 seconds too.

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

#### Scenario: Claude Code redraws a question slowly

- **GIVEN** a phone and Claude Code asking a question with the composer over its free-text option
- **WHEN** the on-screen keyboard comes up, tmux's window takes the new size, Claude Code clears its screen and takes a second to draw the question again, and the owner types «morado» meanwhile
- **THEN** the composer stays with the keyboard, holds «morado» over the free-text option once it is drawn again, and nothing reaches the pane

#### Scenario: Pasted without Enter right after the keyboard comes up

- **GIVEN** a phone with «sí» in the composer, the on-screen keyboard just come up
- **WHEN** the owner long-presses the send button and «sí» shows in Claude Code's box
- **THEN** the composer steps aside at once and the next key reaches the terminal

## REMOVED Requirements

### Requirement: Sending while Claude Code works pastes without Enter

**Reason**: Claude Code queues a message sent while it works, so the composer now sends it with Enter (see «Sending the composer»); only a pane that cannot take an Enter still gets the text without it.

**Migration**: «Sending when the pane cannot take an Enter pastes without Enter» keeps the paste without Enter for a permission, a working Claude Code without its input box on screen before the paste or right before the Enter, copy mode and a failed poll.
