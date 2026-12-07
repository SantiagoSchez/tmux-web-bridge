# claude-composer Specification

## Purpose
The panel's own text field over Claude Code's input box, the composer, where a message is written in the browser without a network round trip per key and sent to the pane in one paste.

## Requirements

### Requirement: The composer covers Claude Code's empty input box

The panel SHALL show the composer exactly over Claude Code's input box, covering it with the terminal's font, size, line height and background, when the device's preference is on, the active pane runs Claude Code at its live end, the window fits the terminal, no choice menu is on screen and the box, drawn in a form the panel knows, holds nothing after its attachment markers. It SHALL follow the box when the lines around it move.

#### Scenario: Claude Code waiting

- **GIVEN** a pane where Claude Code waits with an empty input box drawn as `❯` between two rules
- **WHEN** the owner opens its window
- **THEN** the composer covers the input box, at its position, and only one field shows

#### Scenario: The older box form

- **GIVEN** a pane where an older Claude Code draws its input box as `╭─╮`, `│ > │` and `╰─╯`
- **WHEN** the owner opens its window
- **THEN** the composer covers that box

#### Scenario: Lines under the box change

- **GIVEN** the composer over the input box, with the task list under the box
- **WHEN** Claude Code adds two tasks to the list, which moves the box up two rows
- **THEN** the composer moves up with the box and keeps what it holds

#### Scenario: A box drawn another way

- **GIVEN** a pane where Claude Code draws its input box in a form the panel does not know
- **WHEN** the owner opens its window
- **THEN** no composer shows and what is typed reaches the terminal as before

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

### Requirement: A redraw does not hide the composer

The composer SHALL hide only once no empty box has been found for about 100 ms, so that a redraw Claude Code writes in two parts does not hide it, and what is typed meanwhile SHALL stay in the composer.

#### Scenario: A redraw in two parts

- **GIVEN** the composer focused, holding «revisa», while Claude Code works
- **WHEN** Claude Code redraws its screen in two writes, the first without the input box, and the owner types « el login» meanwhile
- **THEN** the composer stays, holds «revisa el login», and nothing reaches Claude Code's box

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

### Requirement: Only the active pane's box is covered

In a window split into several panes, the composer SHALL cover only the input box of the active pane, and only while that pane runs Claude Code.

#### Scenario: Two Claude Code panes

- **GIVEN** a window with two panes running Claude Code, the left one active
- **WHEN** the owner looks at the terminal
- **THEN** only the left pane's input box is covered by the composer

#### Scenario: The other pane becomes active

- **GIVEN** a window with two panes running Claude Code, the left one active with the composer over its box
- **WHEN** the owner selects the right pane
- **THEN** the composer moves to the right pane's box, with that pane's draft

### Requirement: The composer grows with its text

With several lines the composer SHALL grow upwards over the conversation, keeping its bottom on the box's bottom, up to a height cap, and then SHALL scroll inside.

#### Scenario: Three lines

- **GIVEN** the composer over an input box of one line
- **WHEN** the owner writes three lines
- **THEN** the composer is three lines high, growing upwards, and its last line stays where the box's line was

#### Scenario: Longer than the cap

- **GIVEN** the composer at its height cap
- **WHEN** the owner writes another line
- **THEN** the composer keeps its height and scrolls to show the line being written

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

- **GIVEN** `[Image #1]` above the composer and «mira esto» written in it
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

### Requirement: A failed send keeps the text

When the paste fails (the machine does not answer, the pane is gone, the text is over the limit), the panel SHALL show the error and the composer SHALL keep its text and its draft.

#### Scenario: The machine is offline

- **GIVEN** a machine that has lost its connection and «revisa el login» in the composer
- **WHEN** the owner sends
- **THEN** the panel shows an error and the composer still holds «revisa el login»

#### Scenario: Written while the send fails

- **GIVEN** «revisa el login» sent to a machine that does not answer
- **WHEN** the owner writes «y el logout» before the error arrives
- **THEN** the panel shows an error and the composer holds «y el logout», with «revisa el login» kept for the owner to send again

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

### Requirement: The tmux prefix and the key after it

The tmux prefix of the pane's machine SHALL reach tmux from the composer, even when it is a key the composer otherwise keeps (Ctrl+A off a Mac). The keys typed after the prefix, from the composer, from the terminal or from the key bar's prefix button, SHALL go to the terminal, and none SHALL be written into the composer. The key bar's sticky Ctrl and Alt SHALL send only the next key to the terminal, and the composer SHALL take the keyboard back once it is sent.

#### Scenario: The prefix from the composer

- **GIVEN** a computer off a Mac with the composer focused holding «revisa», on a machine whose tmux prefix is Ctrl+A
- **WHEN** the owner presses Ctrl+A and then «c»
- **THEN** tmux opens a new window, and back on Claude Code's window the composer still holds «revisa» and has the focus again

#### Scenario: The prefix typed on the terminal

- **GIVEN** a computer with the composer showing and the terminal focused
- **WHEN** the owner presses Ctrl+B and then «n»
- **THEN** tmux moves to the next window and «n» is not written into the composer

#### Scenario: The key bar's Ctrl on a phone

- **GIVEN** a phone typing in the composer
- **WHEN** the owner taps the key bar's Ctrl and then types «r» on the on-screen keyboard
- **THEN** Claude Code receives Ctrl+R, the composer holds what it held, and the keyboard stays up in the composer

### Requirement: The terminal keeps the keyboard after the prefix

After the tmux prefix the terminal SHALL keep the keyboard, so a tmux binding that asks for text (a `command-prompt`, a `confirm-before`, a popup) gets it, until the terminal receives Enter or Esc, the owner taps or clicks the composer, or the composer shows again after hiding. Meanwhile the composer SHALL show dimmed. Then it SHALL take the keyboard back if it had it.

#### Scenario: A tmux binding that asks for text

- **GIVEN** a computer with the composer focused holding «revisa», on a machine whose prefix+R opens tmux's `command-prompt` to rename the session
- **WHEN** the owner presses the prefix, «R», types «trabajo» and presses Enter
- **THEN** «trabajo» goes to tmux's prompt and the session is renamed, nothing is sent to Claude Code, the composer shows dimmed until Enter, and then it holds «revisa» and has the focus again

#### Scenario: Back to the composer without Enter

- **GIVEN** the terminal keeping the keyboard after the prefix and a binding that leaves the composer on screen (prefix+z)
- **WHEN** the owner clicks the composer
- **THEN** the composer is no longer dimmed, has the focus, and the next letter goes into it

### Requirement: Typing on a phone

On a touch device the composer SHALL use the keyboard's autocorrection and a capital first letter; Intro SHALL add a new line and a send button inside the composer SHALL send. The key bar SHALL send its keys to the terminal without taking the keyboard from the composer.

#### Scenario: Intro on a phone

- **GIVEN** a phone typing in the composer
- **WHEN** the owner presses Intro on the on-screen keyboard
- **THEN** the composer gets a new line and nothing is sent

#### Scenario: Esc from the key bar

- **GIVEN** a phone typing in the composer while Claude Code works
- **WHEN** the owner taps Esc on the key bar
- **THEN** Claude Code receives Esc and the keyboard stays up in the composer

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

### Requirement: The preference turns the composer off

Ajustes SHALL offer the per-device preference «Campo de texto propio», on until the owner turns it off. Off, no composer SHALL show and the owner types straight into the terminal as before; the dictation and the scratchpads' paste go into the pane.

#### Scenario: Turned off

- **GIVEN** «Campo de texto propio» off on this device
- **WHEN** the owner opens a window where Claude Code waits
- **THEN** no composer shows and each key reaches the terminal

#### Scenario: Another device

- **GIVEN** «Campo de texto propio» turned off on the phone
- **WHEN** the owner opens the same window on the computer
- **THEN** the computer shows the composer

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
