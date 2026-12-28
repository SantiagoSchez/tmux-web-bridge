# browser-extension Specification

## Purpose

The browser extension of twb: where it offers to add a Claude task to the board (Trello cards and GitHub issues), how it behaves on those pages, and how the hub and the host kit deliver it to the machines where the owner uses Chrome.

## Requirements

### Requirement: The extension is named after twb, not after Trello

The extension SHALL be listed in Chrome as «twb», with a description that says it sends Trello cards and GitHub issues to twb as Claude tasks. Its options page, its toolbar title and its messages SHALL call it «la extensión de twb». Its token SHALL be an access token of «Ajustes › Tokens de acceso», and the machines that receive it SHALL be set in a «Ajustes › Extensión» section of the panel, apart from «Ajustes › Trello», which keeps the Trello account and its prompt template.

#### Scenario: In Chrome

- **GIVEN** the extension loaded in Chrome
- **WHEN** the owner opens `chrome://extensions`
- **THEN** it is listed as «twb», and its description names Trello and GitHub

#### Scenario: In the panel's settings

- **GIVEN** the panel's settings
- **WHEN** the owner opens them
- **THEN** «Extensión» is a section of its own with the extension's machines and no token, «Tokens de acceso» holds the tokens, and «Trello» holds only the account and the prompt template

#### Scenario: Where its options send the owner

- **GIVEN** the extension with a token the hub does not accept
- **WHEN** the owner opens its options
- **THEN** they say that twb does not accept the token and to make another in «Ajustes › Tokens de acceso»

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

The task dialog SHALL remember, per GitHub repository, the folder and the base branch of the last task it added, as it does per Trello board, and offer them when it opens again on an issue of the same repository. It SHALL NOT remember the machine, which it proposes each time by its load.

#### Scenario: Two issues of one repository

- **GIVEN** a task added on the issue 42 of «acme/shop» for the folder «shop» of «linux-box», base «develop», and «shop» also on «mac», which now has less load
- **WHEN** the owner opens the dialog on the issue 7 of «acme/shop»
- **THEN** the dialog offers the folder «shop», the machine «mac» and the base «develop», while origin still has it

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

### Requirement: The dialog adds a task to the board

The extension's dialog, on a Trello card or a GitHub issue, SHALL add a task to the «Tareas» board instead of launching one. Its form SHALL hold the folder, then the machine, the agent, the prompt, the new worktree with its name and base, and «Saltar permisos», and SHALL offer «A la cola», which adds the task last in the Inbox, and «Ejecutar ya», which launches it at once. It SHALL say where the task went (its place in the queue, or its machine and window) and the warnings of its card or issue.

#### Scenario: To the queue from Trello

- **GIVEN** the dialog open on the card 12 of a Trello board
- **WHEN** the owner presses «A la cola»
- **THEN** the dialog closes and says the task's place in the queue of its machine, and the board shows it last in the Inbox

#### Scenario: Run now from GitHub

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop»
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task launches on «linux-box», the dialog says in which window and that the issue was assigned, and the board shows the task in Doing

#### Scenario: Run now with Antigravity

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop», with Antigravity chosen
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task's window starts `agy`, and its prompt still asks to rename the window after the issue and to mark the task done

### Requirement: The dialog reports what the hub refuses

A card or an issue that already has a task in Inbox or Doing SHALL be refused with the hub's message. A hub older than the board, which still accepts the extension's token, SHALL be reported as such, and SHALL NOT be taken for a token problem. A read-only token SHALL be reported as one, and SHALL NOT be taken for an older hub.

#### Scenario: An issue already on the board

- **GIVEN** the issue 42 has a task in the Inbox
- **WHEN** the owner presses «A la cola» on it in the extension
- **THEN** the dialog says the issue already has a task in Inbox, and no task is added

#### Scenario: A hub without the board

- **GIVEN** a hub of a version before the board, which accepts the extension's token
- **WHEN** the owner presses «A la cola» in the dialog
- **THEN** the dialog says the panel is older than the task board and has to be updated, and does not send the owner to the options for another token

#### Scenario: A read-only token

- **GIVEN** the extension set with a read-only token
- **WHEN** the owner presses «A la cola» in the dialog
- **THEN** the dialog says the token is read-only and sends the owner to make a read-write one in «Ajustes › Tokens de acceso», and no task is added

### Requirement: The kit installs the extension's helper

A machine with the extension turned on in «Ajustes › Extensión» SHALL get, with its kit, the extension's native messaging helper, registered for each Chromium browser (Chrome, Chromium, Brave, Edge) that has a profile on it, and for the twb extension only. An update with nothing new SHALL rewrite nothing. Turning the extension off, or uninstalling the kit, SHALL remove it from every browser.

#### Scenario: Turned on in a machine with Chrome and Brave

- **GIVEN** a machine with Chrome and Brave profiles and no Chromium or Edge
- **WHEN** the owner turns the extension on for it in «Ajustes › Extensión»
- **THEN** its kit registers the helper for Chrome and Brave, and for no other browser

#### Scenario: An update with nothing new

- **GIVEN** a machine whose helper is already registered
- **WHEN** its kit updates to the same release again
- **THEN** the helper's registration is left as it was and the kit reports no change for it

#### Scenario: Turned off

- **GIVEN** a machine with the helper registered for Chrome
- **WHEN** the owner turns the extension off for it in «Ajustes › Extensión»
- **THEN** the helper is no longer registered in any browser of that machine

#### Scenario: Kit uninstalled

- **GIVEN** a machine with the helper registered for Chrome
- **WHEN** the owner uninstalls its kit from the panel
- **THEN** the helper is no longer registered in any browser of that machine

### Requirement: The extension serves «Abrir carpeta» only to the panel

The extension SHALL tell the panel, in the browser where it runs, whether its helper answers, and SHALL pass «Abrir carpeta» requests to the helper only from pages of the panel's origin set in its options. A page of any other origin SHALL get no answer and SHALL open nothing.

#### Scenario: The panel with a helper that answers

- **GIVEN** the extension with the panel's address in its options and a helper that answers
- **WHEN** the owner opens the panel in that browser
- **THEN** the panel's «Abrir carpeta» opens folders on this computer

#### Scenario: Another site asks

- **GIVEN** the extension with the panel's address in its options and a helper that answers
- **WHEN** a page of another origin posts an «Abrir carpeta» request
- **THEN** the extension does not answer it and no folder opens

### Requirement: The options page says whether the helper answers

The extension's options page SHALL say whether «Abrir carpeta» can open folders on this computer: that the helper answers, or that it does not and the extension has to be turned on for this machine in «Ajustes › Extensión» with an up-to-date kit.

#### Scenario: A computer without the helper

- **GIVEN** the extension loaded on a computer whose kit has not installed its helper
- **WHEN** the owner opens the extension's options
- **THEN** they say that folders open on the file's machine, and that turning the extension on for this machine in «Ajustes › Extensión», with an up-to-date kit, opens them here

### Requirement: The dialog remembers the agent per folder

The extension's dialog SHALL remember the agent of the last task it added for each machine and folder, and propose it when that folder is chosen again; with none remembered, the machine's default agent. An agent the owner picks by hand SHALL stay chosen when the machine or the folder changes.

#### Scenario: The folder's last agent

- **GIVEN** a task added from the extension with Antigravity for «linux-box», folder «shop»
- **WHEN** the owner opens the dialog on another card and chooses «linux-box», folder «shop»
- **THEN** the dialog proposes Antigravity

#### Scenario: A hand-picked agent stays

- **GIVEN** the dialog open with Claude Code proposed and the owner picking Antigravity
- **WHEN** the owner chooses another folder, or another machine, with nothing remembered and a `claude` command
- **THEN** the dialog keeps Antigravity

#### Scenario: A machine whose command is agy

- **GIVEN** «linux-box», whose «Comando al abrir» is `agy`, and no task added from the extension for folder «api»
- **WHEN** the owner chooses «linux-box», folder «api»
- **THEN** the dialog proposes Antigravity

### Requirement: The dialog offers only the agents the hub launches

The hub SHALL say in `ExtTargets` which agents it launches, and the dialog SHALL offer those the extension knows, no other. With a hub that says only which agent each machine launches, the dialog SHALL offer Claude Code and Antigravity; with one that says neither, only Claude Code. When an agent the extension knows is left out, the dialog SHALL say that the hub must be updated to launch it.

#### Scenario: An up-to-date hub

- **GIVEN** a hub that launches Claude Code, Antigravity and Copilot CLI
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers the three, with no note

#### Scenario: A hub without Copilot CLI

- **GIVEN** the extension of this change and a hub that says each machine's agent but not which agents it launches
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers Claude Code and Antigravity and says that the hub must be updated to launch GitHub Copilot CLI

#### Scenario: An older hub

- **GIVEN** the extension of this change and a hub that does not say which agent each machine launches
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers only Claude Code and says that the hub must be updated to launch Antigravity and GitHub Copilot CLI

#### Scenario: An agent the extension does not know

- **GIVEN** a hub newer than the extension that launches one agent more
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers the agents the extension knows, with no note

### Requirement: The options page says when the token cannot add tasks

When the hub accepts the extension's token, its options page SHALL say whether the token can add tasks: connected, or connected with a read-only token that cannot add them and has to be replaced by a read-write one of «Ajustes › Tokens de acceso».

#### Scenario: A read-only token

- **GIVEN** the extension set with a read-only token
- **WHEN** the owner opens its options
- **THEN** they say that twb is connected but the token is read-only, so the extension cannot add tasks

#### Scenario: A read-write token

- **GIVEN** the extension set with a read-write token
- **WHEN** the owner opens its options
- **THEN** they say that twb is connected, with no warning

### Requirement: The dialog offers the temporary folder

The task dialog SHALL offer «Carpeta temporal» beside the folders when the hub says it accepts tasks in a temporary folder and a machine is connected, and SHALL NOT offer it otherwise. While it is chosen, the dialog SHALL hide the new worktree, its name and its base branch, and SHALL send the task with the temporary folder as its target and no worktree. The dialog SHALL remember the choice per board or repository as it remembers a folder.

#### Scenario: A task to a temporary folder

- **GIVEN** the dialog open on the issue 42 of «acme/shop», with a hub that accepts temporary tasks
- **WHEN** the owner chooses «Carpeta temporal» and presses «A la cola»
- **THEN** the worktree fields are hidden, and the board shows the issue's task in the Inbox with «Carpeta temporal» and no worktree

#### Scenario: A hub without temporary tasks

- **GIVEN** a hub of a version before temporary tasks
- **WHEN** the owner opens the dialog on a Trello card
- **THEN** the folder list holds only the machines' folders, as before

#### Scenario: Remembered per repository

- **GIVEN** a task added from the repository «acme/shop» to a temporary folder of «linux-box»
- **WHEN** the owner opens the dialog on another issue of «acme/shop»
- **THEN** the dialog proposes «Carpeta temporal» and the connected machine with the least load

### Requirement: The dialog shows the load of each machine

The extension's dialog SHALL show, for each machine it offers, its tasks in course against its limit, as the hub gives them when the dialog opens. When the chosen machine is at its limit or over it, the dialog SHALL show the count in red and say so in words, and SHALL still let the owner press «A la cola» and «Ejecutar ya». With a hub that does not give those numbers, it SHALL show only the machine's name.

#### Scenario: Choosing a machine

- **GIVEN** «linux-box» with 3 tasks in course and a limit of 10
- **WHEN** the owner chooses a folder of «linux-box» in the dialog of a Trello card
- **THEN** the machine field offers «linux-box · 3/10 en curso»

#### Scenario: Over the limit

- **GIVEN** «linux-box» with 12 tasks in course and a limit of 10, chosen in the dialog
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** «12/10 en curso» was shown in red before, and the task launches

#### Scenario: An older hub

- **GIVEN** a hub that gives no load
- **WHEN** the owner chooses a folder of «linux-box» in the dialog
- **THEN** the machine field offers «linux-box» alone, and nothing says that a number is missing
