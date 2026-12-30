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

On github.com the extension SHALL add a button to the header of an issue's page, open or closed, and to each row of a repository's issue list, shown on hover in the list. It SHALL add them once GitHub has finished building the page, or after a few seconds when GitHub does not say so. The button SHALL open the task dialog of that issue, with the same fields as on a Trello card. Pull requests SHALL get no button.

#### Scenario: An issue's page

- **GIVEN** the page of the issue 42 of «acme/shop» on github.com
- **WHEN** the owner presses the extension's button in its header
- **THEN** the task dialog opens with the issue's title, its prompt, its worktree name and the machines of the hub

#### Scenario: A press as soon as the button shows

- **GIVEN** the page of an issue that is still loading
- **WHEN** the owner presses the extension's button the moment it appears
- **THEN** the task dialog opens

#### Scenario: GitHub's own work on the page

- **GIVEN** the issue list of a repository, which GitHub sends built and then takes over
- **WHEN** the page loads with the extension on
- **THEN** GitHub does not build the page again because of the buttons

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

While the task dialog is open on a GitHub page, no key the owner presses SHALL reach GitHub's keyboard shortcuts. Every character typed in one of the dialog's text fields SHALL be written into that field. The dialog's own fields and lists SHALL receive every key. Escape SHALL close the open list of a drop-down, or the dialog when no list is open, and Ctrl+Enter (Cmd+Enter on a Mac) SHALL launch the task at once, as «Ejecutar ya» does, once its form is shown, as on Trello.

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

The extension's dialog, on a Trello card or a GitHub issue, SHALL add a task to the «Agentes» board instead of launching one. Its form SHALL hold the folder, then the machine, the agent, the prompt, the new worktree with its name and base, and «Saltar permisos», and SHALL offer «A la cola», which adds the task last in the Inbox, and «Ejecutar ya», which launches it at once. It SHALL say where the task went, or that it is still being launched, and the warnings of its card or issue.

#### Scenario: To the queue from Trello

- **GIVEN** the dialog open on the card 12 of a Trello board
- **WHEN** the owner presses «A la cola»
- **THEN** the dialog closes and says the task's place in the queue of its machine, and the board shows it on top of «En cola»

#### Scenario: Run now from GitHub

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop»
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task launches on «linux-box», the dialog says in which window and that the issue was assigned, and the board shows the task in Doing

#### Scenario: Run now with Antigravity

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop», with Antigravity chosen
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task's window starts `agy`, and its prompt still asks to rename the window after the issue

#### Scenario: Run now on a slow machine

- **GIVEN** the dialog open on a card, for a machine whose shell takes 40 seconds to start
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** within 25 seconds the dialog says that the task is being launched on that machine and that the board will say whether it starts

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

### Requirement: The extension's dialog is twb's shared one

The extension SHALL show, on a Trello card and on a GitHub issue, the hub's dialog of `shared-launch-dialog`, with the agents' mascots always on. It SHALL be dark when the site shows itself dark and light otherwise, and SHALL follow the site when that changes with the dialog open. When the site follows the system's theme, so SHALL the dialog. It SHALL leave the tab's history as it was.

#### Scenario: A dark Trello board

- **GIVEN** a Trello board shown with its dark theme on a computer whose system is light
- **WHEN** the owner opens the dialog on a card
- **THEN** the dialog has twb's dark colours, and each agent of its selector has its mascot

#### Scenario: GitHub follows the system

- **GIVEN** GitHub set to follow the system, the system in light, and the dialog open on an issue
- **WHEN** the system changes to dark
- **THEN** the dialog changes to twb's dark colours and keeps what the owner had filled in

#### Scenario: The tab's history

- **GIVEN** an issue the owner has reached by going back in the tab
- **WHEN** they open the dialog, open and close its folder list, and close the dialog
- **THEN** going forward still leads to the page they came back from

#### Scenario: A hub with no encryption

- **GIVEN** the extension set with a hub on the local network whose address starts with `http://`
- **WHEN** the owner opens the dialog on an issue
- **THEN** the dialog opens and adds the task

### Requirement: The site's scripts cannot use the dialog

While the extension's dialog is open, no script of Trello or GitHub SHALL be able to read its machines, folders or prompt, nor what the extension says of the task, nor add a task by simulating a key or a press.

#### Scenario: A simulated Ctrl+Enter

- **GIVEN** the dialog open on a card with its form shown
- **WHEN** a script of the page simulates Ctrl+Enter
- **THEN** no task is added and the dialog stays as it was

### Requirement: The extension says why the dialog cannot open

When the hub's dialog cannot open, the extension SHALL say why in its place, with a way to close it: the hub's address is not set or not allowed, with «Abrir opciones»; the hub does not answer; the hub does not admit the browser, also with «Abrir opciones»; or the hub is older than the dialog and must be updated. It SHALL NOT take an older hub for a token problem.

#### Scenario: No address

- **GIVEN** the extension with no hub address saved
- **WHEN** the owner presses the button of a card
- **THEN** the extension says that the address is missing and offers «Abrir opciones», which opens the extension's options

#### Scenario: The hub does not answer

- **GIVEN** a computer that cannot reach the hub
- **WHEN** the owner presses the button of a card
- **THEN** the extension says that it could not reach twb, and Escape closes that message

#### Scenario: The hub does not admit the browser

- **GIVEN** a hub that answers the dialog's page with 401 or 403, as one behind Tailscale does at an address that does not say who asks
- **WHEN** the owner presses the button of a card
- **THEN** the extension says that twb has not admitted the browser and to check that the address is the one the panel opens at, and offers «Abrir opciones»

#### Scenario: An older hub

- **GIVEN** a hub of a version before the shared dialog, which accepts the extension's token
- **WHEN** the owner presses the button of an issue
- **THEN** the extension says that the panel must be updated, and does not send the owner to the options

### Requirement: The extension's dialog leads to the options

When adding the task or reading the machines fails for something set in the extension's options, the dialog SHALL say what is wrong and offer «Abrir opciones». When the kit has left a newer version of the extension on the computer, the dialog SHALL say so and offer «Recargar».

#### Scenario: A token the hub refuses

- **GIVEN** the extension with a token that has been revoked
- **WHEN** the owner opens the dialog on a card
- **THEN** the dialog says that twb does not accept the token and offers «Abrir opciones», which opens the extension's options

#### Scenario: A newer version on the computer

- **GIVEN** the kit has left a newer version of the extension on this computer
- **WHEN** the owner opens the dialog on a card
- **THEN** the dialog names that version and offers «Recargar», and the task can still be added

### Requirement: The dialog says why a task was refused

A card or an issue that already has a task in Inbox or Doing SHALL be refused with the hub's message. A read-only token SHALL be reported as one.

#### Scenario: An issue already on the board

- **GIVEN** the issue 42 has a task in the Inbox
- **WHEN** the owner presses «A la cola» on it in the extension
- **THEN** the dialog says «El issue ya tiene una tarea en cola», and no task is added

#### Scenario: A read-only token

- **GIVEN** the extension set with a read-only token
- **WHEN** the owner presses «A la cola» in the dialog
- **THEN** the dialog says the token is read-only and sends the owner to make a read-write one in «Ajustes › Tokens de acceso», and no task is added

### Requirement: The dialog offers the agents of its hub

The hub SHALL say in `ExtTargets` which agents it launches, and the extension's dialog SHALL offer those, no other.

#### Scenario: Every agent

- **GIVEN** a hub that launches Claude Code, Antigravity and Copilot CLI
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers the three

#### Scenario: An extension older than its hub

- **GIVEN** a hub updated to a version that launches one agent more, and an extension not yet updated
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers the new agent too

### Requirement: The dialog offers a temporary folder of a connected machine

The task dialog SHALL offer «Carpeta temporal» beside the folders when a machine is connected, and SHALL NOT offer it otherwise. While it is chosen, the dialog SHALL hide the new worktree, its name and its base branch, and SHALL send the task with the temporary folder as its target and no worktree. The dialog SHALL remember the choice per board or repository as it remembers a folder.

#### Scenario: A task to a temporary folder

- **GIVEN** the dialog open on the issue 42 of «acme/shop»
- **WHEN** the owner chooses «Carpeta temporal» and presses «A la cola»
- **THEN** the worktree fields are hidden, and the board shows the issue's task in the Inbox with «Carpeta temporal» and no worktree

#### Scenario: Remembered per repository

- **GIVEN** a task added from the repository «acme/shop» to a temporary folder of «linux-box»
- **WHEN** the owner opens the dialog on another issue of «acme/shop»
- **THEN** the dialog proposes «Carpeta temporal» and the connected machine with the least load

### Requirement: The dialog shows the tasks in course of each machine

The extension's dialog SHALL show, for each machine it offers, its tasks in course against its limit, as the hub gives them when the dialog opens. When the chosen machine is at its limit or over it, the dialog SHALL show the count in red and say so in words, and SHALL still let the owner press «A la cola» and «Ejecutar ya».

#### Scenario: Choosing a machine

- **GIVEN** «linux-box» with 3 tasks in course and a limit of 10
- **WHEN** the owner chooses a folder of «linux-box» in the dialog of a Trello card
- **THEN** the machine field offers «linux-box», with «3/10 en curso» at its right

#### Scenario: Over the limit

- **GIVEN** «linux-box» with 12 tasks in course and a limit of 10, chosen in the dialog
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** «12/10 en curso» was shown in red before, and the task launches
