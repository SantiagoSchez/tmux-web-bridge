## MODIFIED Requirements

### Requirement: The open dialog keeps the keyboard from GitHub

While the task dialog is open on a GitHub page, no key the owner presses SHALL reach GitHub's keyboard shortcuts. Every character typed in one of the dialog's text fields SHALL be written into that field. The dialog's own fields and lists SHALL receive every key. Escape SHALL discard a dictation that records, else close the open list, else close the dialog, and Ctrl+Enter (Cmd+Enter on a Mac) SHALL launch the task at once, as «Ejecutar ya» does, once its form is shown, as on Trello.

#### Scenario: Letters that are GitHub shortcuts

- **GIVEN** the dialog open on an issue's page, with the focus in its prompt field
- **WHEN** the owner types `s`, `c`, `g`, `i`, `/` and `?`
- **THEN** the prompt field ends with «scgi/?», and GitHub opens no search, no new issue form and no shortcuts help

#### Scenario: Escape

- **GIVEN** the dialog open on an issue's page
- **WHEN** the owner presses Escape
- **THEN** the dialog closes, and GitHub does not act on that Escape

#### Scenario: Escape with a list open

- **GIVEN** the dialog open on an issue's page, with the list of the folder drop-down open
- **WHEN** the owner presses Escape
- **THEN** only the list closes, and GitHub does not act on that Escape

#### Scenario: Searching in a list

- **GIVEN** the dialog open on an issue's page, with a folder list long enough to have a search field
- **WHEN** the owner opens it, types `s` and `h`, and presses ↓ and Enter
- **THEN** the list shows the folders that match «sh», the highlighted one is chosen, and GitHub opens no search

#### Scenario: The dictation shortcut

- **GIVEN** the dialog open on an issue's page, on a hub with dictation on and its default shortcut
- **WHEN** the owner presses Ctrl+Shift+Espacio
- **THEN** the dialog starts to record, and GitHub does not act on those keys

## ADDED Requirements

### Requirement: The extension's dialog can dictate

On a Trello card and on a GitHub issue, the extension SHALL let its dialog use the microphone, so that the owner dictates the prompt as `prompt-dictation` says. No script of the site SHALL receive the sound, the dictated text or the permission to dictate.

#### Scenario: Dictating on a Trello card

- **GIVEN** the dialog open on a card, on a hub with dictation on served over HTTPS
- **WHEN** the owner presses the 🎤, accepts the microphone and says «revisa los tests»
- **THEN** «revisa los tests» is in the prompt, after the card's own text

#### Scenario: Dictating on a GitHub issue

- **GIVEN** the dialog open on an issue, on a hub with dictation on served over HTTPS
- **WHEN** the owner holds the dictation shortcut, says «empieza por el servidor» and releases it
- **THEN** «empieza por el servidor» is in the prompt, and the dialog stays open

#### Scenario: A hub from before

- **GIVEN** this extension with a hub whose release cannot dictate into a form
- **WHEN** the owner opens the dialog
- **THEN** it has no 🎤, and the task is added as before
