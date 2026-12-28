# Push notifications

## MODIFIED Requirements

### Requirement: An answer button answers only the request its notice was about

The hub SHALL send the keys of an answer button only while the pane shows the same request the notice was sent for, whatever agent asks it. Two requests SHALL count as the same only when all that their boxes show is the same: what is asked for (the command, the change to a file, the folder), the question, and every option with its whole text and description. The time left that Claude Code counts down in the box does not count. Otherwise the hub SHALL type nothing and answer that the question is no longer there.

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
