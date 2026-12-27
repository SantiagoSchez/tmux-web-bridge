## MODIFIED Requirements

### Requirement: agy's notices offer the options on screen as buttons

A notice of an `agy` question with one answer or tool confirmation SHALL offer the numbered options `agy` shows as answer buttons, as for Claude Code, leaving out its free-text option «Write-in...». A button SHALL send the option's number key to the pane only while the same menu is on screen.

#### Scenario: Answering a question from the notice

- **GIVEN** an `agy` question with the options «1. PostgreSQL», «2. SQLite» and «3. Write-in...»
- **WHEN** the hub sends its notice
- **THEN** the notice offers «PostgreSQL» and «SQLite» and no «Write-in...»
- **AND** pressing «SQLite» types `2` into the pane, and `agy` picks SQLite

#### Scenario: A stale button

- **GIVEN** a notice of an `agy` question that the owner already answered in the terminal
- **WHEN** the owner presses one of its buttons
- **THEN** the hub types nothing into the pane

### Requirement: copilot's notices offer the options on screen as buttons

A notice of a Copilot CLI question with one answer or permission SHALL offer the options on screen as answer buttons, as for Claude Code, leaving out its last row, «Other (type your answer)». An option or a question wrapped over several rows SHALL count as one text. The hub SHALL answer a permission with the option's number, followed by Enter for «No», and a question with the arrow keys and Enter, only while the same menu is on screen.

#### Scenario: Answering a question from the notice

- **GIVEN** a Copilot CLI question with the options «rojo», «verde» and «Other (type your answer)», with the cursor on «rojo»
- **WHEN** the owner presses «verde» on the notice
- **THEN** the hub presses Down and Enter in the pane, and Copilot CLI goes on with «verde»

#### Scenario: An option of its own that starts with «Other»

- **GIVEN** a Copilot CLI question with the options «Mantener la cookie», «Other framework», «Usar un token» and «Other (type your answer)», with the cursor on the first
- **WHEN** the owner presses «Usar un token» on the notice
- **THEN** the hub presses Down twice and Enter, and Copilot CLI goes on with «Usar un token»

#### Scenario: A numbered list above the question

- **GIVEN** a Copilot CLI question with the options «rojo» and «verde», with the cursor on «rojo», under a message of the owner that lists «1. lee el código» and «2. pregúntame el color» and is still on screen
- **WHEN** Copilot CLI asks it, and the owner presses «verde» on the notice
- **THEN** the notice offers «rojo» and «verde», not the lines of the message, and the hub presses Down and Enter in the pane

#### Scenario: Options with a number in their text

- **GIVEN** a Copilot CLI question with the options «1. rojo», «2. verde» and «3. azul», with the cursor on the first
- **WHEN** the owner presses «3. azul» on the notice
- **THEN** the hub presses Down twice and Enter, and types no digit

#### Scenario: A question with one option of its own

- **GIVEN** a Copilot CLI question whose only options are «rojo» and «Other (type your answer)», with the cursor on «rojo», under a numbered list still on screen
- **WHEN** the owner presses the notice's only button, «rojo»
- **THEN** the hub presses Enter, and types no digit

#### Scenario: A question the hub cannot read

- **GIVEN** a Copilot CLI question on screen whose options the hub cannot tell, under a numbered list
- **WHEN** the notice is sent
- **THEN** it has no answer buttons

#### Scenario: A question in a narrow pane

- **GIVEN** a pane of 60 columns where a Copilot CLI question and its first option take two rows each
- **WHEN** Copilot CLI asks it
- **THEN** the notice carries the whole question and offers its options as buttons, each with its whole text up to the notice's limit

#### Scenario: Answering a permission from the notice

- **GIVEN** a Copilot CLI permission with the options «1. Yes» and «2. No»
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

#### Scenario: A stale button

- **GIVEN** a notice of a Copilot CLI question the owner already answered in the terminal
- **WHEN** the owner presses one of its buttons
- **THEN** the hub sends no key to the pane

#### Scenario: Refusing a permission from the notice

- **GIVEN** a Copilot CLI permission with the options «1. Yes» and «2. No», whose «No» also takes a note
- **WHEN** the owner presses «No» on the notice
- **THEN** the hub types `2`, and Enter once the screen shows the cursor on it with no note written

### Requirement: An answer button works while its request waits

A request SHALL count as the same one while it waits, though the cursor moves over its options and the conversation above its box changes, so its notice's buttons keep answering it, unless its window takes no answer then.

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

## ADDED Requirements

### Requirement: An answer button types nothing into a window that takes no answer

While the pane is in tmux's copy mode, or the hub is typing something else into it, an answer button SHALL type nothing and SHALL open the pane in the panel. When the option would send or join a text of the owner half written in the question, that text SHALL stay unsent and the pane SHALL open too. With the cursor on the row to answer in one's own words, the hub SHALL take it off that row before it types an option's number.

#### Scenario: A window in copy mode

- **GIVEN** a notice of a permission still on screen, in a pane the owner scrolled back in the terminal
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types nothing into the pane, and the panel opens on it

#### Scenario: While the board answers

- **GIVEN** a notice of a question, whose answer the hub is typing from the «Tareas» board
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

### Requirement: A notice of a question with several answers has no answer buttons

A question that takes several answers SHALL give a notice with the question and no answer buttons, whatever its agent, since one button could only tick a box or send whatever is ticked. The owner answers it on the board or in its window, where the notice opens.

#### Scenario: Several answers in each agent

- **GIVEN** a question that takes several answers, of Claude Code, of Antigravity or of Copilot CLI
- **WHEN** the notice is sent
- **THEN** it carries the question and has no answer buttons

### Requirement: Claude Code's notices offer only options

A notice of a Claude Code question with one answer SHALL offer as answer buttons its own options, and SHALL leave out the row to answer in one's own words. A question that does not fit in its pane SHALL be read whole, as for the «Tareas» board; when it cannot be, the notice SHALL have no answer buttons.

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
