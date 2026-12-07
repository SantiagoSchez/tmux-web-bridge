# Spec Delta

## ADDED Requirements

### Requirement: The X removes an attachment

Each attachment in the row above the composer SHALL have an X that removes that attachment's marker, and only it, from Claude Code's box, wherever Claude Code's cursor was, leaving the cursor at the end of the box and the keyboard where it was. The composer SHALL delete nothing until it has seen Claude Code's cursor right after that marker. A press of an X that comes before the last removal shows on screen SHALL do nothing, for up to ten seconds after that removal's keys went.

#### Scenario: Removing an attachment in the middle

- **GIVEN** `[Image #1]`, an uploaded `notas.txt` and `[Image #2]` above the composer
- **WHEN** the owner clicks the X of `notas.txt`
- **THEN** Claude Code's box holds `[Image #1]` and `[Image #2]`, without the path, and the row shows those two

#### Scenario: Removing the first image

- **GIVEN** `[Image #1]` and `[Image #2]` above the composer
- **WHEN** the owner taps the X of `[Image #1]` on a phone
- **THEN** Claude Code's box holds `[Image #2]` only, and the keyboard stays as it was

#### Scenario: The cursor moved from the terminal

- **GIVEN** `[Image #1]`, an uploaded `notas.txt` and `[Image #2]` above the composer, with Claude Code's cursor moved left into the path from the terminal
- **WHEN** the owner clicks the X of `[Image #1]`
- **THEN** Claude Code's box holds the path and `[Image #2]`, and its cursor is at the end of the box

#### Scenario: An image pushed to the next row of a narrow box

- **GIVEN** a phone whose box wraps `[Image #1]` and an uploaded `notas.txt` on its first rows and moves `[Image #2]` whole to the row under them
- **WHEN** the owner taps the X of `notas.txt`
- **THEN** Claude Code's box holds `[Image #1]` and `[Image #2]` only

#### Scenario: A slow connection

- **GIVEN** `[Image #1]`, an uploaded `notas.txt` and `[Image #2]` above the composer, and a connection whose round trip is longer than a second
- **WHEN** the owner clicks the X of `notas.txt`
- **THEN** only `notas.txt` is removed, or, when the screen has not shown Claude Code's cursor move within two seconds, nothing is

#### Scenario: Another pane before the removal ends

- **GIVEN** a removal of `[Image #1]` on its way in a pane
- **WHEN** the owner switches to another pane whose box also holds `[Image #1]` before the first box shows it gone
- **THEN** nothing is removed from the other pane's box

#### Scenario: Two clicks before the screen changes

- **GIVEN** `[Image #1]` and an uploaded `notas.txt` above the composer
- **WHEN** the owner clicks the X of `notas.txt` twice before the box shows it gone
- **THEN** only `notas.txt` is removed

#### Scenario: A removal that shows late

- **GIVEN** `[Image #1]` and `[Image #2]` above an empty composer, and a connection whose screen shows Claude Code's Backspace more than two seconds after it went
- **WHEN** the owner presses Backspace twice before the box shows `[Image #2]` gone
- **THEN** only `[Image #2]` is removed

### Requirement: The composer's keys wait for a removal

While the removal of an attachment is on its way, the keys the composer sends to Claude Code, its send included, SHALL wait for its end. When the box then shows the attachment gone, they SHALL go in the order they came, the keys for the terminal only while the same pane is on screen. Otherwise they SHALL be dropped, and the send's text SHALL stay in the composer with a notice that the attachment was not removed. A redraw on which Claude Code's box cannot be read SHALL NOT count as the box showing the attachment gone.

#### Scenario: Sending right after an X

- **GIVEN** `[Image #1]` and an uploaded `notas.txt` above the composer, holding «mira esto»
- **WHEN** the owner clicks the X of `notas.txt` and presses Enter before the box shows it gone
- **THEN** Claude Code receives `[Image #1]` and «mira esto» in one message, without the path

#### Scenario: Enter right after an X with the composer empty

- **GIVEN** `[Image #1]` and an uploaded `notas.txt` above an empty composer
- **WHEN** the owner clicks the X of `notas.txt` and presses Enter before the box shows it gone
- **THEN** Claude Code sends `[Image #1]` alone

#### Scenario: Sending after a removal that gave up

- **GIVEN** `[Image #1]` and an uploaded `notas.txt` above the composer, holding «mira esto», and a connection whose round trip is longer than two seconds
- **WHEN** the owner clicks the X of `notas.txt` and presses Enter before the box shows it gone, and the removal gives up
- **THEN** nothing is sent, «mira esto» stays in the composer, and a notice says the attachment was not removed

#### Scenario: A redraw without the box right after an X

- **GIVEN** an uploaded `notas.txt` alone above the composer, holding «mira esto»
- **WHEN** the owner clicks the X of `notas.txt` and presses Enter, and a redraw on which Claude Code's box cannot be read comes before the box shows it gone
- **THEN** nothing is sent on that redraw, and «mira esto» goes once the box shows no attachment

## MODIFIED Requirements

### Requirement: Attachment markers stay in the box

The attachment markers in Claude Code's box (`[Image #N]`, `[Pasted text #N]` and the paths of files the panel uploaded) SHALL stay there and SHALL show as a row of attachments right above the composer, in the box's order, outside the composer's text, which starts at its first column. With the composer empty, Backspace SHALL remove the last attachment whole, an uploaded path included, as its X does (see «The X removes an attachment»); with no attachment it SHALL go to the terminal as a Backspace. A held Backspace SHALL delete the composer's text and then remove the attachments one by one, and a press that comes before the last removal shows on screen SHALL send nothing, for up to ten seconds after that removal's keys went, so a press never removes more than one attachment while the screen shows the last removal within that time.

#### Scenario: A screenshot then text

- **GIVEN** the composer showing «mira esto»
- **WHEN** the owner pastes a screenshot
- **THEN** `[Image #1]` shows in the row above the composer, and «mira esto» stays at the start of the composer

#### Scenario: A file's path in a narrow box

- **GIVEN** a phone whose pane is 48 columns wide
- **WHEN** the owner attaches a PDF and Claude Code wraps its uploaded path over two rows of the box
- **THEN** the attachment shows in the row above the composer, and the composer shows

#### Scenario: An image broken over two rows of a narrow box

- **GIVEN** a phone whose box breaks `[Image #7]`, glued to an uploaded path, at its space, `[Image` at the end of one row and `#7]` at the start of the next
- **WHEN** the composer shows over the box
- **THEN** `[Image #7]` shows as one attachment in the row above the composer, and its X removes it whole

#### Scenario: A held Backspace

- **GIVEN** `[Image #1]` and `[Image #2]` above the composer, holding «ab»
- **WHEN** the owner holds Backspace down
- **THEN** «ab» is deleted, and then Claude Code deletes `[Image #2]` and `[Image #1]`

#### Scenario: Removing the image

- **GIVEN** `[Image #1]` above an empty composer
- **WHEN** the owner presses Backspace
- **THEN** Claude Code deletes `[Image #1]` and the row of attachments goes

#### Scenario: Removing an uploaded file

- **GIVEN** the owner uploaded `informe.txt` from the panel, so Claude Code's box holds its path and a space, and the composer is empty
- **WHEN** the owner presses Backspace once
- **THEN** Claude Code's box loses the whole path, and the row of attachments goes

#### Scenario: A held Backspace over uploaded files

- **GIVEN** `[Image #1]` and an uploaded `notas.txt` above an empty composer
- **WHEN** the owner holds Backspace down
- **THEN** `notas.txt` goes whole, and then `[Image #1]`, each on a press of its own

### Requirement: Attachments show with their icon and a short name

The composer SHALL draw each attachment of the row with the icon of its type, the icons the file explorer gives those types: an image for `[Image #N]`, a generic file for `[Pasted text #N +M lines]`, and the type of the file for a path the panel uploaded. An uploaded path SHALL show only the file's original name; the other markers SHALL keep their text as is. With a mouse, resting on `[Image #N]` or on an uploaded path SHALL show the preview the terminal shows for it (the image Claude Code saved, the uploaded file), and a click SHALL open it in the file viewer, as in the terminal; on a touch screen a tap SHALL open it in the file viewer. `[Pasted text #N +M lines]` has no file: it SHALL show no preview and open nothing. Claude Code's box SHALL not change.

#### Scenario: An uploaded screenshot

- **GIVEN** the owner uploaded `captura.png` from the panel and Claude Code's box holds `/tmp/twb-uploads/20261017-190512-3fa2-captura.png`
- **WHEN** the composer shows over the box
- **THEN** the attachment shows as an image icon and `captura.png`

#### Scenario: An image placeholder

- **GIVEN** Claude Code's box holds `[Image #1]`
- **WHEN** the composer shows over the box
- **THEN** the attachment shows as an image icon and `[Image #1]`

#### Scenario: A collapsed paste

- **GIVEN** Claude Code's box holds `[Pasted text #1 +50 lines]`
- **WHEN** the composer shows over the box
- **THEN** the attachment shows as a generic file icon and `[Pasted text #1 +50 lines]`

#### Scenario: An uploaded PDF

- **GIVEN** the owner uploaded `informe.pdf` from the panel
- **WHEN** the composer shows over the box
- **THEN** the attachment shows as the PDF icon and `informe.pdf`

#### Scenario: Resting the mouse on an image

- **GIVEN** a computer with `[Image #1]` above the composer, an image Claude Code saved
- **WHEN** the owner rests the mouse on `[Image #1]`
- **THEN** the image's preview shows next to it, as over `[Image #1]` in the terminal, and goes when the mouse leaves

#### Scenario: Resting the mouse on an uploaded file

- **GIVEN** a computer with an uploaded `informe.txt` above the composer
- **WHEN** the owner rests the mouse on `informe.txt`
- **THEN** the preview of `informe.txt` shows next to it, with its first lines

#### Scenario: A click on an attachment

- **GIVEN** a computer with `[Image #1]` above the composer
- **WHEN** the owner clicks `[Image #1]`
- **THEN** the image opens in the file viewer

#### Scenario: A tap on an uploaded PDF on a phone

- **GIVEN** a phone with an uploaded `informe.pdf` above the composer
- **WHEN** the owner taps `informe.pdf`, outside its X
- **THEN** the PDF opens in the file viewer

#### Scenario: A collapsed paste under the mouse

- **GIVEN** a computer with `[Pasted text #1 +50 lines]` above the composer
- **WHEN** the owner rests the mouse on it and clicks it
- **THEN** no preview shows and nothing opens

### Requirement: The attachments leave taps to the composer

The row of attachments SHALL never cover the composer's text or its send button, and SHALL never widen the page past the composer's right edge: attachments that do not fit on one row SHALL go on to the next row of the row of attachments, which grows upward over the terminal. On a touch screen each attachment and its X SHALL be at least as large as the panel's other touch targets.

#### Scenario: Attachments wider than the composer

- **GIVEN** a phone whose pane is 53 columns wide and `[Image #1]` to `[Image #4]` in Claude Code's box
- **WHEN** the composer shows
- **THEN** the attachments take as many rows as they need above the composer, nothing scrolls sideways, and the send button takes the owner's tap

#### Scenario: A tap on an attachment on a phone

- **GIVEN** a phone with `[Image #1]` above the composer and the keyboard down
- **WHEN** the owner taps `[Image #1]`, outside its X
- **THEN** the image opens in the file viewer, and the composer does not take the keyboard

#### Scenario: Writing with attachments

- **GIVEN** `[Image #1]` above the composer on a computer
- **WHEN** the owner writes «mira estas»
- **THEN** «mira estas» starts at the composer's first column

### Requirement: Sending the composer

Sending SHALL paste the whole text of the composer into the pane at once, as one bracketed paste after the box's markers, and SHALL press Enter only when the pane, polled right before, runs Claude Code marked waiting or finished and not in copy mode. A sent text SHALL leave the composer and its draft as soon as it is sent, before the hub answers, and SHALL come back only if the paste fails, without replacing what was written meanwhile.

#### Scenario: Three lines sent

- **GIVEN** Claude Code waiting and three lines in the composer
- **WHEN** the owner sends
- **THEN** Claude Code receives the three lines as one message and the composer is empty

#### Scenario: The box empties before the hub answers

- **GIVEN** Claude Code waiting, «revisa el login» in the composer, and a slow network
- **WHEN** the owner sends, and Claude Code takes the message and empties its box before the hub's answer arrives
- **THEN** the composer shows again empty, and «revisa el login» is not sent a second time

#### Scenario: Sent with an image

- **GIVEN** `[Image #1]` above the composer and «mira esto» written in it
- **WHEN** the owner sends
- **THEN** Claude Code receives the image and «mira esto» in one message

### Requirement: Sending with the composer empty

With the composer empty, sending SHALL press Enter in the terminal instead of pasting, so that the attachments in Claude Code's box go alone. The send button SHALL be enabled while the box holds an attachment marker, even with the composer empty.

#### Scenario: Only an image

- **GIVEN** `[Image #1]` above an empty composer
- **WHEN** the owner presses Enter, or taps the send button on a phone
- **THEN** Claude Code receives Enter and sends the image alone

### Requirement: Pasting without Enter

The owner SHALL be able to paste the composer's text without Enter: with Alt+Enter on a computer, and with a long press of the send button on any device. The text SHALL go into Claude Code's box, the composer SHALL step aside and the terminal SHALL take the keyboard, so the owner reviews it in the pane and sends it there. A text Claude Code collapses into a `[Pasted text #N]` marker leaves the box with only a marker, so the composer shows again with it in the row of attachments above it.

#### Scenario: Alt+Enter

- **GIVEN** a computer with «revisa el login» in the composer
- **WHEN** the owner presses Alt+Enter
- **THEN** «revisa el login» shows in Claude Code's box, nothing is sent, the composer is hidden and the next key reaches the terminal

#### Scenario: A long text collapsed by Claude Code

- **GIVEN** fifty lines in the composer
- **WHEN** the owner presses Alt+Enter and Claude Code collapses them into `[Pasted text #1 +50 lines]`
- **THEN** the composer shows again empty with `[Pasted text #1 +50 lines]` in the row above it, and Enter sends it

#### Scenario: Long press on a phone

- **GIVEN** a phone with «revisa el login» in the composer
- **WHEN** the owner holds the send button
- **THEN** «revisa el login» shows in Claude Code's box without being sent and the panel says it was pasted without sending

## REMOVED Requirements

### Requirement: The text starts after the attachments

**Reason**: The attachments no longer share a row with the composer's text: they show in their own row above it, so the text always starts at the composer's first column.

**Migration**: None; «Attachment markers stay in the box» places the attachments above the composer.
