# Spec Delta

## MODIFIED Requirements

### Requirement: The panel does not reload over what the owner would lose

The panel SHALL NOT load itself again while the owner has something it would lose: a file tab with unsaved changes, an open dialog or panel over the page, the focus in a text field other than the terminal, a text for the agent of a task or a task of «Nueva tarea» written and not sent, even with its form closed, a dictation being recorded or transcribed, files being uploaded, or the file picker open. Once none is left, it SHALL load itself again under the conditions of the requirement above.

#### Scenario: A file with unsaved changes

- **GIVEN** a panel with a file tab holding unsaved changes, whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel does not load itself again, and does it once the changes are saved or discarded and its page next goes to the background

#### Scenario: A dialog being filled in

- **GIVEN** a panel with «Programar mensaje» open and a message typed in it, whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel does not load itself again, and does it once the dialog is closed and its page next goes to the background

#### Scenario: A note being written

- **GIVEN** a panel with the focus in a scratchpad note, whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel does not load itself again while the note keeps the focus

#### Scenario: Typing in the terminal

- **GIVEN** a panel with the focus in the terminal, where the owner typed «revisa» into Claude Code's input box, whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel loads itself again, and Claude Code's input box still holds «revisa», since every key already reached the pane

#### Scenario: A dictation being transcribed

- **GIVEN** a panel whose check found a new build, with a dictation sent to be transcribed
- **WHEN** its page goes to the background before the text comes back
- **THEN** the panel does not load itself again before the text has arrived, and does it then if its page is still in the background

#### Scenario: Picking files on a phone

- **GIVEN** a panel on a phone whose check found a new build
- **WHEN** the owner taps 📎, the file picker sends the page to the background, and the files picked arrive before the page is back in front
- **THEN** the panel does not load itself again, and the files picked are uploaded to the pane

#### Scenario: Files being uploaded

- **GIVEN** a panel whose check found a new build, uploading files to a pane
- **WHEN** its page goes to the background before the upload ends
- **THEN** the panel does not load itself again before every file has been sent, and does it then if its page is still in the background

#### Scenario: An answer half written

- **GIVEN** a panel with a free answer half written on a task's card, whose owner went to another window of the panel, and whose check found a new build
- **WHEN** its page goes to the background
- **THEN** the panel does not load itself again, and does it once the answer is sent or deleted and its page next goes to the background
