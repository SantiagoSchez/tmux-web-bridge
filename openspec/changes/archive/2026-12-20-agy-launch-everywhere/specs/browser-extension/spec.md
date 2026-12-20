# Spec Delta

## MODIFIED Requirements

### Requirement: The dialog adds a task to the board

The extension's dialog, on a Trello card or a GitHub issue, SHALL add a task to the «Tareas» board instead of launching one. Its form SHALL hold the machine, the folder, the agent, the prompt, the new worktree with its name and base, and «Saltar permisos», and SHALL offer «A la cola», which adds the task last in the Inbox, and «Ejecutar ya», which launches it at once. It SHALL say where the task went (its place in the Inbox, or its machine and window) and the warnings of its card or issue.

#### Scenario: To the queue from Trello

- **GIVEN** the dialog open on the card 12 of a Trello board
- **WHEN** the owner presses «A la cola»
- **THEN** the dialog closes and says that the card's task is in the Inbox, and the board shows it last in the Inbox

#### Scenario: Run now from GitHub

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop»
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task launches on «linux-box», the dialog says in which window and that the issue was assigned, and the board shows the task in Doing

#### Scenario: Run now with Antigravity

- **GIVEN** the dialog open on the issue 42 of «acme/shop», for «linux-box», folder «shop», with Antigravity chosen
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task's window starts `agy`, and its prompt still asks to rename the window after the issue and to mark the task done

## ADDED Requirements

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

### Requirement: The dialog says when the hub cannot launch Antigravity

When the hub does not say which agent each machine launches, as a hub older than this change does, the dialog SHALL keep Antigravity out of its choices and say that the hub must be updated to launch it, instead of adding a task that would start Claude Code.

#### Scenario: An older hub

- **GIVEN** the extension of this change and a hub older than it
- **WHEN** the owner opens the dialog on a card
- **THEN** the agent choice offers only Claude Code and says that the hub must be updated to launch Antigravity
