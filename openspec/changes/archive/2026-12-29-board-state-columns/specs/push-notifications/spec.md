# Push notifications

## MODIFIED Requirements

### Requirement: An answer button types nothing into a window that takes no answer

While the pane is in tmux's copy mode, or the hub is typing something else into it, an answer button SHALL type nothing and SHALL open the pane in the panel. When the option would send or join a text of the owner half written in the question, that text SHALL stay unsent and the pane SHALL open too. With the cursor on the row to answer in one's own words, the hub SHALL take it off that row before it types an option's number.

#### Scenario: A window in copy mode

- **GIVEN** a notice of a permission still on screen, in a pane the owner scrolled back in the terminal
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types nothing into the pane, and the panel opens on it

#### Scenario: While the board answers

- **GIVEN** a notice of a question, whose answer the hub is typing from the «Agentes» board
- **WHEN** the owner presses a button of the notice
- **THEN** the hub types nothing more into the pane

#### Scenario: A note half written

- **GIVEN** a Copilot CLI permission whose «No» holds a note the owner started in the terminal
- **WHEN** the owner presses «No» on its notice
- **THEN** the hub sends no Enter, and the note stays there, unsent

#### Scenario: The cursor on the row to write in

- **GIVEN** a Claude Code question with the cursor on its last row, «Type something else», with nothing written
- **WHEN** the owner presses the first option on the notice
- **THEN** the hub presses Up and then types `1`, and Claude Code goes on with that option

### Requirement: Claude Code's notices offer only options

A notice of a Claude Code question with one answer SHALL offer as answer buttons its own options, and SHALL leave out the row to answer in one's own words. A question that does not fit in its pane SHALL be read whole, as for the «Agentes» board; when it cannot be, the notice SHALL have no answer buttons.

#### Scenario: The row to write in

- **GIVEN** a Claude Code question with the options «Rojo», «Verde» and the row «Type something else»
- **WHEN** the notice is sent
- **THEN** its buttons are «Rojo» and «Verde»

#### Scenario: A question too tall for its pane

- **GIVEN** a Claude Code question of five options in a low pane that no terminal shows, which shows the first two and that there are three more
- **WHEN** the notice is sent, and the owner presses the button of the last option
- **THEN** Claude Code goes on with the fifth option, and the pane has its size again

#### Scenario: A question too tall for a pane that a terminal shows

- **GIVEN** that same question in a pane that a terminal shows
- **WHEN** the notice is sent
- **THEN** it has no answer buttons

### Requirement: An answer button answers only the request its notice was about

The hub SHALL send the keys of an answer button only while the pane shows the same request the notice was sent for, whatever agent asks it. Two requests SHALL count as the same only when their boxes show the same: what is asked for (the command, the change to a file, the folder), the question, and every option whole, with its description. The time left that a box counts down does not count. Otherwise the hub SHALL type nothing and answer that the question is no longer there.

#### Scenario: Another command with the same question

- **GIVEN** a notice of a Claude Code permission to run `touch uno.txt`, which the owner answered in the terminal, and a second permission on screen, to run `touch dos.txt`, with the same question and the same options
- **WHEN** the owner presses «Yes» on the first notice
- **THEN** the hub types nothing into the pane, and `touch dos.txt` keeps waiting

#### Scenario: Another command asked by the other agents

- **GIVEN** a notice of an `agy` or a Copilot CLI permission, and another permission of the same agent on screen that differs only in its command, its file's content or its folder
- **WHEN** the owner presses a button of the notice
- **THEN** the hub sends no key to the pane

#### Scenario: Commands that differ in spaces

- **GIVEN** a notice of a permission to run `rm -r build/tmp`, and a permission on screen to run `rm -r build /tmp`, with the same question and options
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types nothing into the pane

#### Scenario: A command that draws a line

- **GIVEN** two permissions whose commands have a row of `─` in their text and differ only above that row
- **WHEN** the owner presses a button of the first one's notice while the second is on screen
- **THEN** the hub types nothing into the pane

#### Scenario: A question whose text draws a line

- **GIVEN** a notice of a Claude Code question whose text has a row of `─` from the first column, shorter than the pane or as long as it, and another question on screen with the same options that differs only above that row
- **WHEN** the owner presses a button of the notice
- **THEN** the hub types nothing into the pane

#### Scenario: Options that differ only at their end

- **GIVEN** a notice of a menu, and another menu on screen whose options differ from the first one's only past their first 90 characters
- **WHEN** the owner presses a button of the notice
- **THEN** the hub sends no key to the pane

#### Scenario: A box that does not fit in the pane

- **GIVEN** a notice of a permission in a pane too low for its box, which shows its last rows and «↑ 79 more lines», and a second permission later in the same pane that shows other rows or another number of hidden lines
- **WHEN** the owner presses a button of the first one's notice while the second is on screen
- **THEN** the hub types nothing into the pane

### Requirement: An answer button works while its request waits

A request SHALL count as the same one while it waits, though the cursor moves over its options, the conversation above its box changes and the time left it counts down goes by, so its notice's buttons keep answering it, unless its window takes no answer then.

#### Scenario: The conversation above goes on

- **GIVEN** a notice of a permission still on screen, while Claude Code counts the seconds of a tool and adds rows above the permission's box
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

#### Scenario: The conversation goes on in a narrow pane

- **GIVEN** a notice of an `agy` permission still on screen, in a pane of 60 columns or fewer, where the line `agy` draws above the owner's message is as long as the box's
- **WHEN** the conversation between that message and the box changes, and the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

#### Scenario: The cursor is on another option

- **GIVEN** a notice of a permission still on screen, whose cursor the owner moved to another option in the terminal
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

#### Scenario: The cursor moves to an option that starts with the cursor's sign

- **GIVEN** a notice of a Copilot CLI question whose options are «5 GB» and «> 10 GB», with the cursor on the first
- **WHEN** the owner moves the cursor to «> 10 GB» in the terminal and then presses the button of «5 GB» on the notice
- **THEN** the hub sends `Up` and `Enter` to the pane

#### Scenario: The time left goes by

- **GIVEN** a notice of a Claude Code permission still on screen, whose box says that it will be blocked in 0:46
- **WHEN** 20 seconds pass and the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane
