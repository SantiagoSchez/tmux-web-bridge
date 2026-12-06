# Spec Delta

## MODIFIED Requirements

### Requirement: A GitHub issue offers to launch a task

On github.com the extension SHALL add a button to the header of an issue's page, open or closed, and to each row of a repository's issue list, shown on hover in the list. The button SHALL open the task dialog of that issue, with the same fields as on a Trello card. Pull requests SHALL get no button.

#### Scenario: An issue's page

- **GIVEN** the page of the issue 42 of «acme/shop» on github.com
- **WHEN** the owner presses the extension's button in its header
- **THEN** the task dialog opens with the issue's title, its prompt, its worktree name and the machines of the hub

#### Scenario: The issue list

- **GIVEN** the issue list of «acme/shop»
- **WHEN** the owner moves the pointer over the row of the issue 7 and presses its button
- **THEN** the task dialog of the issue 7 opens, without opening the issue's page

#### Scenario: A pull request

- **GIVEN** the page of a pull request, or a pull request listed in a search
- **WHEN** the page is shown
- **THEN** no button is added

### Requirement: The dialog remembers its choices per repository

The task dialog SHALL remember, per GitHub repository, the machine, the folder and the base branch of the last task it added, as it does per Trello board, and offer them when it opens again on an issue of the same repository.

#### Scenario: Two issues of one repository

- **GIVEN** a task added on the issue 42 of «acme/shop» for «linux-box», folder «shop», base «develop»
- **WHEN** the owner opens the dialog on the issue 7 of «acme/shop»
- **THEN** the dialog offers «linux-box», folder «shop» and the base «develop», while origin still has it

### Requirement: The open dialog keeps the keyboard from GitHub

While the task dialog is open on a GitHub page, no key the owner presses SHALL reach GitHub's keyboard shortcuts. Every character typed in one of the dialog's text fields SHALL be written into that field. Escape SHALL close the dialog, and Ctrl+Enter (Cmd+Enter on a Mac) SHALL launch the task at once, as «Ejecutar ya» does, once its form is shown, as on Trello.

#### Scenario: Letters that are GitHub shortcuts

- **GIVEN** the dialog open on an issue's page, with the focus in its prompt field
- **WHEN** the owner types `s`, `c`, `g`, `i`, `/` and `?`
- **THEN** the prompt field ends with «scgi/?», and GitHub opens no search, no new issue form and no shortcuts help

#### Scenario: Escape

- **GIVEN** the dialog open on an issue's page
- **WHEN** the owner presses Escape
- **THEN** the dialog closes, and GitHub does not act on that Escape

## ADDED Requirements

### Requirement: The dialog adds a task to the board

The extension's dialog, on a Trello card or a GitHub issue, SHALL add a task to the «Tareas» board instead of launching one. Its form SHALL hold the machine, the folder, the prompt, the new worktree with its name and base branch, and «Saltar permisos», and SHALL offer «A la cola», which adds the task last in the Inbox, and «Ejecutar ya», which launches it at once. It SHALL say where the task went (its place in the Inbox, or its machine and window) and the warnings of its card or issue.

#### Scenario: To the queue from Trello

- **GIVEN** the dialog open on the card 12 of a Trello board
- **WHEN** the owner presses «A la cola»
- **THEN** the dialog closes and says that the card's task is in the Inbox, and the board shows it last in the Inbox

#### Scenario: Run now from GitHub

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop»
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task launches on «linux-box», the dialog says in which window and that the issue was assigned, and the board shows the task in Doing

### Requirement: The dialog reports what the hub refuses

A card or an issue that already has a task in Inbox or Doing SHALL be refused with the hub's message. A hub older than the board, which still accepts the extension's token, SHALL be reported as such, and SHALL NOT be taken for a token problem.

#### Scenario: An issue already on the board

- **GIVEN** the issue 42 has a task in the Inbox
- **WHEN** the owner presses «A la cola» on it in the extension
- **THEN** the dialog says the issue already has a task in Inbox, and no task is added

#### Scenario: A hub without the board

- **GIVEN** a hub of a version before the board, which accepts the extension's token
- **WHEN** the owner presses «A la cola» in the dialog
- **THEN** the dialog says the panel is older than the task board and has to be updated, and does not send the owner to the options for another token
