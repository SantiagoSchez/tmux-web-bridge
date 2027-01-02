## MODIFIED Requirements

### Requirement: The dialog reads and sends only through its client

The dialog SHALL ask its client for the machines, the folders and the branches, and SHALL hand it the task to add, with everything the hub needs but its origin, which the client adds. Its only connection to the hub SHALL be the one that carries a dictation, opened with the permission its client hands over (`prompt-dictation`). It SHALL make no other request to the hub, SHALL use no session of the panel and SHALL never receive the access token.

#### Scenario: Adding a task

- **GIVEN** the dialog open for «shop» on «linux-box», with Claude Code chosen
- **WHEN** the owner presses «A la cola»
- **THEN** the client receives the machine, the folder, the prompt, the agent and that it goes to the queue, with no origin, and the dialog has made no request but for its own files

#### Scenario: Branches of the chosen folder

- **GIVEN** the dialog open with «En un worktree nuevo» ticked
- **WHEN** the owner chooses another folder
- **THEN** the dialog asks its client for the branches of that folder on the chosen machine, and offers the ones it answers

#### Scenario: With no session in the panel

- **GIVEN** a browser that has never signed in to the panel
- **WHEN** the owner opens the dialog in a client
- **THEN** the dialog works, and asks for no password

#### Scenario: Dictating the prompt

- **GIVEN** the dialog open in a client that lets it use the microphone, on a hub with dictation on
- **WHEN** the owner dictates the prompt and presses «A la cola»
- **THEN** the dialog has opened the dictation's connection and no other, and the task has reached the hub through the client

### Requirement: The open list closes before the dialog

The client SHALL be told when a list or a sheet of the dialog opens and closes, and SHALL be able to close it. Escape SHALL close the open list and leave the dialog, and the client's own dialog around it, open. With no list open, Escape SHALL ask the client to close the dialog. A dictation SHALL count for the client as something open, from the press that starts it until its last text is in. While it records, Escape and the client's order to close SHALL only discard it (`prompt-dictation`); while the hub finishes it, neither SHALL lose its text.

#### Scenario: Escape inside a client's modal dialog

- **GIVEN** the dialog inside a client's modal dialog, with a list open
- **WHEN** the owner presses Escape twice
- **THEN** the first press closes the list alone, and the second asks the client, once, to close the dialog

#### Scenario: Escape held down

- **GIVEN** the dialog in a client, with a prompt written and a list open
- **WHEN** the owner holds Escape down until the key repeats, and lets it go
- **THEN** the list closes, and the dialog stays open with the prompt

#### Scenario: An Escape whose release is lost

- **GIVEN** the dialog open with a prompt written, after an Escape whose release went to another window
- **WHEN** the owner opens a list and presses Escape
- **THEN** the list closes, and the dialog stays open with the prompt

#### Scenario: The back button of a phone

- **GIVEN** the dialog open in a client on a phone, with the sheet of a drop-down open
- **WHEN** the owner goes back and the client, which knows a sheet is open, asks the dialog to close it
- **THEN** the sheet closes and the dialog stays open

#### Scenario: Escape while dictating

- **GIVEN** the dialog in a client, with a dictation recording
- **WHEN** the owner presses Escape twice
- **THEN** the first press discards the dictation alone, and the second asks the client, once, to close the dialog

#### Scenario: The back button while dictating

- **GIVEN** the dialog open in a client on a phone, with a dictation recording
- **WHEN** the owner goes back and the client, which knows something is open, asks the dialog to close it
- **THEN** the dictation is discarded, and the dialog stays open with its prompt

#### Scenario: The back button while the text is being cleaned

- **GIVEN** the dialog open in a client on a phone, with a dictation just stopped and its cleanup still running
- **WHEN** the client asks the dialog to close what is open
- **THEN** the dialog tells the client that something is still open, and the cleaned text goes in

## ADDED Requirements

### Requirement: The client says whether its dialog can use the microphone

The dialog SHALL offer to dictate only when its client says, as it opens it, that its frame lets it use the microphone, and hands over the dictation of the hub with the machines. Without either, or in a browser that gives the page no microphone, the dialog SHALL show no 🎤, SHALL take no dictation shortcut and SHALL work as before.

#### Scenario: A client from before

- **GIVEN** a client written before the dialog could dictate, on a hub with dictation on
- **WHEN** it opens the dialog
- **THEN** the dialog has no 🎤, and the owner adds a task as before

#### Scenario: Dictation off in the hub

- **GIVEN** a client that lets the dialog use the microphone, on a hub with dictation off
- **WHEN** it opens the dialog
- **THEN** the dialog has no 🎤, and the combination of the dictation shortcut does nothing in it

#### Scenario: A read-only token

- **GIVEN** a client that lets the dialog use the microphone, with a «Solo lectura» token
- **WHEN** it opens the dialog
- **THEN** the dialog has no 🎤

#### Scenario: Choosing a destination

- **GIVEN** a client that opens the dialog only to choose a destination, which has no prompt
- **WHEN** the owner presses the dictation shortcut in it
- **THEN** nothing is recorded
