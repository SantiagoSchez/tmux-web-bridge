# browser-extension Specification

## Purpose
The browser extension of twb: where it offers to launch a Claude task (Trello cards and GitHub issues), how it behaves on those pages, and how the hub and the host kit deliver it to the machines where the owner uses Chrome.

## Requirements

### Requirement: The extension is named after twb, not after Trello

The extension SHALL be listed in Chrome as «twb», with a description that says it sends Trello cards and GitHub issues to twb as Claude tasks. Its options page, its toolbar title and its messages SHALL call it «la extensión de twb». Its token and the machines that receive it SHALL be set in a «Ajustes › Extensión» section of the panel, apart from «Ajustes › Trello», which keeps the Trello account and its prompt template.

#### Scenario: In Chrome

- **GIVEN** the extension loaded in Chrome
- **WHEN** the owner opens `chrome://extensions`
- **THEN** it is listed as «twb», and its description names Trello and GitHub

#### Scenario: In the panel's settings

- **GIVEN** the panel's settings
- **WHEN** the owner opens them
- **THEN** «Extensión» is a section of its own, with the extension's token and its machines, and «Trello» holds only the account and the prompt template

### Requirement: A GitHub issue offers to launch a task

On github.com the extension SHALL add a launch button to the header of an issue's page, open or closed, and to each row of a repository's issue list, shown on hover in the list. The button SHALL open the launch dialog of that issue, with the same fields as on a Trello card. Pull requests SHALL get no button.

#### Scenario: An issue's page

- **GIVEN** the page of the issue 42 of «acme/shop» on github.com
- **WHEN** the owner presses the extension's button in its header
- **THEN** the launch dialog opens with the issue's title, its prompt, its worktree name and the machines of the hub

#### Scenario: The issue list

- **GIVEN** the issue list of «acme/shop»
- **WHEN** the owner moves the pointer over the row of the issue 7 and presses its button
- **THEN** the launch dialog of the issue 7 opens, without opening the issue's page

#### Scenario: A pull request

- **GIVEN** the page of a pull request, or a pull request listed in a search
- **WHEN** the page is shown
- **THEN** no launch button is added

### Requirement: The dialog remembers its choices per repository

The launch dialog SHALL remember, per GitHub repository, the machine, the space, the folder and the base branch of its last launch, as it does per Trello board, and offer them when it opens again on an issue of the same repository.

#### Scenario: Two issues of one repository

- **GIVEN** a task launched on the issue 42 of «acme/shop» in «linux-box», folder «shop», base «develop»
- **WHEN** the owner opens the dialog on the issue 7 of «acme/shop»
- **THEN** the dialog offers «linux-box», folder «shop» and the base «develop», while origin still has it

### Requirement: The open dialog keeps the keyboard from GitHub

While the launch dialog is open on a GitHub page, no key the owner presses SHALL reach GitHub's keyboard shortcuts. Every character typed in one of the dialog's text fields SHALL be written into that field. Escape SHALL close the dialog, and Ctrl+Enter (Cmd+Enter on a Mac) SHALL launch it once its form is shown, as on Trello.

#### Scenario: Letters that are GitHub shortcuts

- **GIVEN** the dialog open on an issue's page, with the focus in its prompt field
- **WHEN** the owner types `s`, `c`, `g`, `i`, `/` and `?`
- **THEN** the prompt field ends with «scgi/?», and GitHub opens no search, no new issue form and no shortcuts help

#### Scenario: Escape

- **GIVEN** the dialog open on an issue's page
- **WHEN** the owner presses Escape
- **THEN** the dialog closes, and GitHub does not act on that Escape

### Requirement: The kit delivers the extension

A machine with the extension turned on in «Ajustes › Extensión» SHALL get, on every kit update, the extension of the kit's release in `~/.local/share/tmux-web-bridge/browser-extension`, replaced in place so Chrome keeps loading it from there. A failed download SHALL not stop the kit's update and SHALL be tried again on the next one.

#### Scenario: Turned on in a machine

- **GIVEN** a machine whose kit is up to date
- **WHEN** the owner turns the extension on for it in «Ajustes › Extensión»
- **THEN** its kit downloads the extension of its release into `~/.local/share/tmux-web-bridge/browser-extension`, and the panel shows that folder to load it in Chrome

#### Scenario: A release without the extension yet

- **GIVEN** a machine with the extension turned on and a release whose extension cannot be downloaded
- **WHEN** its kit updates
- **THEN** the kit updates, says the extension could not be downloaded, and tries again on the next update

### Requirement: A machine with the Trello extension moves to the renamed one

A machine whose kit had the earlier Trello extension turned on SHALL have the renamed extension turned on after its first update to this version. Its kit SHALL download it into the new folder, leave the old folder where it was, and say once that Chrome must remove the old extension, load the new folder and get its options again. The hub SHALL show those machines as turned on, from what it kept before.

#### Scenario: The first update after the rename

- **GIVEN** a machine whose kit had the Trello extension turned on, in `~/.local/share/tmux-web-bridge/trello-extension`
- **WHEN** its kit updates to this version
- **THEN** the extension is in `~/.local/share/tmux-web-bridge/browser-extension`, the old folder is still there, and the update says to load the new folder in Chrome and fill in its options again

#### Scenario: The hub's settings from before

- **GIVEN** a hub whose settings had the Trello extension turned on for «mac»
- **WHEN** the hub starts with this version
- **THEN** «Ajustes › Extensión» shows the extension turned on for «mac», and its kit's next update turns it on there and gives the hub the new folder
