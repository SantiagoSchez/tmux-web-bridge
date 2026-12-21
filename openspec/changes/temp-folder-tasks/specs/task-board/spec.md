# Spec Delta

## MODIFIED Requirements

### Requirement: A task holds its origin, target and launch options

A task SHALL hold its origin (a Trello card, a GitHub issue or an email), its machine, its target (one of the machine's folders of «Nuevo espacio», whose space is opened or reused at launch, or the machine's temporary folder), its prompt, whether it runs in a new worktree with its name and base branch, whether it skips permissions, and its agent. The prompt, the worktree name and the base SHALL follow the rules of a launch on that card, issue or email. A task SHALL keep when it was added and, once launched, its window.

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

#### Scenario: A task in a temporary folder

- **GIVEN** an email «Factura de diciembre» sent by the mail client with the temporary folder as its target, to the queue
- **WHEN** the owner opens the board
- **THEN** the task shows «Factura de diciembre», «Correo · <cuenta>», «linux-box» and «Carpeta temporal» where a folder's name goes

## ADDED Requirements

### Requirement: A task in a temporary folder opens a new temporary space when it launches

A task whose target is the temporary folder SHALL make no folder while it waits in the Inbox. When it launches, the hub SHALL make a new temporary folder on its machine, open a `tmp-xxxx` space there whose window is marked as temporary, and start the task's agent with its prompt, its instructions and its permissions choice, as for any task. The task SHALL then follow the board's rules as any other: it reaches Done when its window closes.

#### Scenario: Launched from the queue

- **GIVEN** a task on an email in the Inbox, for «linux-box», with the temporary folder as its target
- **WHEN** the queue launches it
- **THEN** a space `tmp-xxxx` opens on «linux-box» in a new temporary folder, the agent starts with the prompt, the instruction to rename the window after the subject and the instruction to mark the task done, and the task shows in Doing

#### Scenario: Closing its window

- **GIVEN** a task in a temporary folder, in Doing on «linux-box», which answers
- **WHEN** its window is closed
- **THEN** the task moves to Done and its temporary folder is removed

#### Scenario: Any connected machine

- **GIVEN** «dev-box», connected, with no folders of «Nuevo espacio» and no «Comando al abrir»
- **WHEN** a task with Claude Code in a temporary folder launches on «dev-box»
- **THEN** Claude Code starts in a new temporary folder of «dev-box»

#### Scenario: Its machine left the panel

- **GIVEN** a task in a temporary folder in the Inbox, whose machine was removed from the panel
- **WHEN** the queue checks the Inbox
- **THEN** the task shows that its machine is no longer in the panel, and the queue launches the next task

### Requirement: A task in a temporary folder has no worktree

The hub SHALL refuse, with 400 and a message that says a task in a temporary folder does not go in a worktree, a new task or an edit whose target is the temporary folder and that names a worktree or a base branch, and SHALL keep nothing.

#### Scenario: A worktree in a temporary folder

- **WHEN** a client sends a task with the temporary folder as its target and the worktree «feature/12-informe»
- **THEN** the hub answers 400 saying that a task in a temporary folder does not go in a worktree, and the board is unchanged

### Requirement: The task form offers the temporary folder

The panel's task form SHALL offer «Carpeta temporal» beside the folders of the chosen machine, on every connected machine. While it is chosen, the form SHALL hide the new worktree and its base branch. Editing an Inbox task SHALL move it from a folder to the temporary folder and back. The form SHALL remember the temporary folder per board, repository or email account as it remembers a folder.

#### Scenario: Adding a task to a temporary folder

- **GIVEN** the form of the issue 42 of «acme/shop», for «linux-box», with «En un worktree nuevo» checked
- **WHEN** the owner chooses «Carpeta temporal»
- **THEN** the worktree box and its name and base are hidden, and «A la cola» adds the task with the temporary folder and no worktree

#### Scenario: Editing a task into a temporary folder

- **GIVEN** an Inbox task in the folder «shop»
- **WHEN** the owner edits it, chooses «Carpeta temporal» and saves
- **THEN** the task shows «Carpeta temporal», has no worktree, and waits in its place of the Inbox

#### Scenario: Editing a temporary task into a folder

- **GIVEN** an Inbox task in the temporary folder
- **WHEN** the owner edits it, chooses the folder «shop» and saves
- **THEN** the task shows «shop» and launches there

#### Scenario: The form remembers the choice

- **GIVEN** a task added from the repository «acme/shop» to a temporary folder of «linux-box»
- **WHEN** the owner opens the form on another issue of «acme/shop»
- **THEN** the form proposes «linux-box» and «Carpeta temporal»
