# Spec Delta

## MODIFIED Requirements

### Requirement: The «Tareas» mode is a board with Inbox, Doing and Done

The panel SHALL offer a «Tareas» mode, opened from the «Tareas» button of the list's top bar or with its shortcut, that takes the whole screen with a board of three columns: Inbox, Doing and Done. Each column SHALL list its tasks with their title, their origin with its board, repository or email account, and their machine. The board SHALL show every device the same tasks, updated as the hub changes them. The mode SHALL have a button that takes the panel back to the list.

#### Scenario: Opening the board

- **GIVEN** the panel shows the list on a computer
- **WHEN** the owner taps the «Tareas» button of the top bar
- **THEN** the board takes the whole screen with the columns Inbox, Doing and Done side by side

#### Scenario: Another device

- **GIVEN** the board open on a phone and on a computer
- **WHEN** a task moves from Inbox to Doing
- **THEN** both devices show it in Doing without reloading

#### Scenario: A task on an email

- **GIVEN** a task on the email «Factura de diciembre» of `yo@example.com` for «linux-box»
- **WHEN** the owner opens the board
- **THEN** the task shows «Factura de diciembre» with no number, «Correo · yo@example.com» and «linux-box», and its «Correo» button opens the email's address in a new tab

### Requirement: A task holds its origin, target and launch options

A task SHALL hold its origin (a Trello card, a GitHub issue or an email), its machine, its folder (one of the machine's folders of «Nuevo espacio», whose space is opened or reused at launch), its prompt, whether it runs in a new worktree with its name and base branch, whether it skips permissions, and its agent. The prompt, the worktree name and the base SHALL follow the rules of a launch on that card, issue or email. A task SHALL keep when it was added and, once launched, its window.

#### Scenario: A task from an issue

- **GIVEN** the issue 42 «Arreglar el login en móvil» of «acme/shop», with the label «bug»
- **WHEN** the owner adds it for «linux-box», folder «shop», in a new worktree with base «develop»
- **THEN** the task shows the issue's title, «GitHub · acme/shop», «linux-box», the prompt «Haz el issue https://github.com/acme/shop/issues/42» and the worktree «bugfix/42-arreglar-el-login-en-movil» from «develop»

#### Scenario: A task with Antigravity

- **GIVEN** the card 12 of a Trello board
- **WHEN** the owner adds it for «linux-box», folder «shop», with Antigravity
- **THEN** the task shows Antigravity as its agent, and when the queue launches it the window starts `agy` with the prompt, which still asks first to rename the window after the card and, at the end, to mark the task done

#### Scenario: Editing a task on an email

- **GIVEN** an Inbox task on an email, with the prompt the mail client sent
- **WHEN** the owner opens it with «Editar»
- **THEN** the form shows the email's subject without a number, «Correo · <cuenta>», the prompt the client sent, and «Abrir el correo», which opens the email's address
