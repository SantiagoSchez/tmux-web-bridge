# Spec Delta

## ADDED Requirements

### Requirement: Attachments show with their icon and a short name

The composer SHALL draw each attachment marker it shows fixed at its start with the icon of the attachment's type, the icons the file explorer gives those types: an image for `[Image #N]`, a generic file for `[Pasted text #N +M lines]`, and the type of the file for a path the panel uploaded. An uploaded path SHALL show only the file's original name, with its whole path on hover with a mouse; the other markers SHALL keep their text as is. Claude Code's box SHALL not change.

#### Scenario: An uploaded screenshot

- **GIVEN** the owner uploaded `captura.png` from the panel and Claude Code's box holds `/tmp/twb-uploads/20261017-190512-3fa2-captura.png`
- **WHEN** the composer shows over the box
- **THEN** the attachment shows as an image icon and `captura.png`, and hovering it shows `/tmp/twb-uploads/20261017-190512-3fa2-captura.png`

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
- **THEN** the attachment shows as the PDF icon and `informe.pdf`, and the text written after it starts right after the name

### Requirement: The text starts after the attachments

The composer's text SHALL start right after the attachments, on their row, while they leave room on it; when they take the whole row or more, the text SHALL start on the row under them. What is written SHALL always show inside the composer, never under the attachments nor scrolled sideways.

#### Scenario: Attachments that fill the row

- **GIVEN** a phone whose pane is 53 columns wide and `[Image #1]` to `[Image #4]` fixed at the start of the composer, wider than its text area
- **WHEN** the owner writes «mira estas»
- **THEN** «mira estas» shows on the row under the attachments, the composer is one row higher, and nothing scrolls sideways

#### Scenario: Attachments that nearly fill the row on a computer

- **GIVEN** a computer screen of pixel ratio 1 or 2 and attachments that take a few columns less than the composer's row, as the terminal counts them, but more than its row in the composer's own font
- **WHEN** the owner writes «mira»
- **THEN** «mira» shows on the row under the attachments and nothing scrolls sideways

#### Scenario: An attachment that arrives under written text

- **GIVEN** the composer holding a line that fills its row
- **WHEN** an attachment arrives at its start and the line wraps
- **THEN** the composer grows to show the wrapped line at once, without waiting for the next key

### Requirement: The attachments leave taps to the composer

The attachments fixed at the start of the composer SHALL never take a tap or a click meant for the send button, even when they reach under it, nor widen the page past the composer's right edge, and on a touch screen a tap on them SHALL reach the composer's text, as a tap on its text would.

#### Scenario: Attachments wider than the composer

- **GIVEN** a phone whose pane is 53 columns wide and `[Image #1]` to `[Image #4]` fixed at the start of the composer, reaching under the send button
- **WHEN** the owner taps the send button
- **THEN** the send button takes the tap and the attachments go to Claude Code, and the attachments past the composer's right edge are cut there without widening the page

#### Scenario: A tap on an attachment on a phone

- **GIVEN** a phone with `[Image #1]` fixed at the start of the composer and the keyboard down
- **WHEN** the owner taps `[Image #1]`
- **THEN** the tap reaches the composer's text, which takes the keyboard as a tap on its text would

### Requirement: The composer covers the box while its send is on its way

From the moment the owner sends until the hub answers, within a limit of a few seconds, and after an answer that it was sent until Claude Code's box is found empty again or a short limit passes, the composer SHALL keep covering the box even while the box holds the text being sent, so the text never shows in the box. A paste without Enter, a send that was not sent and a failed paste SHALL end the cover at once.

#### Scenario: Sent without showing in the box

- **GIVEN** Claude Code waiting and «hola» in the composer
- **WHEN** the owner sends
- **THEN** Claude Code receives «hola» and its box never shows «hola» from under the composer

#### Scenario: Sent while Claude Code works

- **GIVEN** Claude Code working and «y añade un test» in the composer
- **WHEN** the owner sends and the hub answers that it pasted without Enter
- **THEN** the composer steps aside and «y añade un test» shows in Claude Code's box

#### Scenario: A hub slower than the limit

- **GIVEN** a machine whose paste takes the hub longer than the limit to answer
- **WHEN** the owner sends «hola» and the limit passes before the answer
- **THEN** the composer steps aside, «hola» shows in Claude Code's box until Claude Code takes it, and the composer shows again once the box is empty

#### Scenario: A choice menu during the send

- **GIVEN** a send on its way
- **WHEN** a choice menu shows on the screen
- **THEN** the composer hides as it does with no send

## MODIFIED Requirements

### Requirement: The composer never takes the box's text

The composer SHALL never copy the text of Claude Code's box into itself nor send a deleting key on its own. While the box holds text after its markers (pasted without Enter, recalled from the history, typed from another device), the composer SHALL hide, keeping its own text, and the keys SHALL go to the terminal, except while its own send is on its way (see «The composer covers the box while its send is on its way»). It SHALL show again, with its text, when the box is empty again.

#### Scenario: Text typed on another device

- **GIVEN** the composer showing on a computer, holding «plan B»
- **WHEN** «hola» is typed into Claude Code's box from a phone with its composer turned off
- **THEN** the composer hides, «hola» shows in the box and the computer's keys reach the terminal

#### Scenario: The box is emptied

- **GIVEN** the composer hidden because the box holds «hola», with «plan B» kept
- **WHEN** «hola» is sent from the terminal
- **THEN** the composer shows again holding «plan B»

#### Scenario: Opening a window whose box has text

- **GIVEN** a pane whose Claude Code box holds «revisa el login», typed from another device
- **WHEN** the owner opens its window
- **THEN** «revisa el login» shows in the box, no composer covers it and the next key reaches the terminal

#### Scenario: History recalled

- **GIVEN** the composer showing empty on a computer
- **WHEN** the owner presses ↑
- **THEN** ↑ reaches Claude Code, which shows the previous prompt in its box, the composer hides, and further ↑ and ↓ browse the history

### Requirement: Attachment markers stay in the box

The attachment markers in Claude Code's box (`[Image #N]`, `[Pasted text #N]` and the paths of files the panel uploaded) SHALL stay there and SHALL show fixed at the start of the composer, before what is written. With the composer empty, Backspace SHALL go to the terminal and delete the last marker, and a held Backspace SHALL keep going to the terminal, so it deletes the text and then the markers one by one.

#### Scenario: A screenshot then text

- **GIVEN** the composer showing «mira esto»
- **WHEN** the owner pastes a screenshot
- **THEN** `[Image #1]` shows fixed at the start of the composer, followed by «mira esto»

#### Scenario: A file's path in a narrow box

- **GIVEN** a phone whose pane is 48 columns wide
- **WHEN** the owner attaches a PDF and Claude Code wraps its uploaded path over two rows of the box
- **THEN** the attachment shows fixed at the start of the composer, and the composer shows

#### Scenario: A held Backspace

- **GIVEN** `[Image #1]` and `[Image #2]` fixed at the start of the composer, holding «ab»
- **WHEN** the owner holds Backspace down
- **THEN** «ab» is deleted, and then Claude Code deletes `[Image #2]` and `[Image #1]`

#### Scenario: Removing the image

- **GIVEN** `[Image #1]` fixed at the start of an empty composer
- **WHEN** the owner presses Backspace
- **THEN** Claude Code deletes `[Image #1]` and the composer shows no marker
