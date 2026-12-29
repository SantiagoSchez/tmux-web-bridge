# Spec Delta

## ADDED Requirements

### Requirement: The board shows one project when asked

When the cards of the board belong to two or more repositories, its header SHALL offer a choice of project, which leaves only the cards whose folder belongs to that repository, on any machine and in any clone or worktree. The counts of the columns and the jump to who waits SHALL then cover only them. A folder without an `origin` remote SHALL belong to no project. Choosing a project SHALL replace a family filter, and the other way round, and SHALL belong to that device.

#### Scenario: The same repository on two machines

- **GIVEN** agents in «acme/shop» on `linux-box` and in a worktree of it on `mac`, and another in «acme/api»
- **WHEN** the owner chooses «acme/shop»
- **THEN** the board shows the first two, each in its column, and a button to see all again

#### Scenario: Two spellings of one repository

- **GIVEN** a clone on `linux-box` whose remote is `git@github.com:Acme/Shop.git`, and one on `mac` whose remote is `git@work:acme/shop`, where `work` is a name of `github.com` in that machine's SSH configuration
- **WHEN** the owner chooses that project
- **THEN** the board shows the cards of both, and the header offers it once

#### Scenario: An SSH configuration that takes too long

- **GIVEN** a machine with a folder whose remote is `git@slow:acme/api`, where reading the SSH configuration for `slow` takes longer than the hub waits, and others of «acme/shop»
- **WHEN** the hub reads the folders of that machine
- **THEN** every folder shows its branch, those of «acme/shop» belong to their project, and the first one goes by the name written in its remote
- **AND** the next readings do not wait for that name again

#### Scenario: A queued task

- **GIVEN** a task in «En cola» for a folder of «acme/shop»
- **WHEN** the owner chooses «acme/shop»
- **THEN** its card is among the ones shown

#### Scenario: Only one repository

- **GIVEN** every card of the board belongs to «acme/shop» or to no repository
- **WHEN** the owner looks at the header
- **THEN** it offers no choice of project

## MODIFIED Requirements

### Requirement: A task holds its origin, target and launch options

A task SHALL hold its origin (a card, an issue, an email, its owner, an agent or an open session), its machine, its target (a folder of «Nuevo espacio», whose space is opened or reused at launch, or a temporary folder), its prompt, its new worktree with its name and base branch when it has one, whether it skips permissions, and its agent. The prompt, the worktree name and the base SHALL follow the rules of a launch on that origin. It SHALL keep when it was added and, once launched, its window.

#### Scenario: A task from an issue

- **GIVEN** the issue 42 «Arreglar el login en móvil» of «acme/shop», with the label «bug»
- **WHEN** the owner adds it for «linux-box», folder «shop», in a new worktree with base «develop»
- **THEN** the task's detail shows the issue's title, «GitHub · acme/shop #42», «linux-box», the prompt «Haz el issue https://github.com/acme/shop/issues/42» and the worktree «bugfix/42-arreglar-el-login-en-movil» from «develop»

#### Scenario: A task with Antigravity

- **GIVEN** the card 12 of a Trello board
- **WHEN** the owner adds it for «linux-box», folder «shop», with Antigravity
- **THEN** the task shows Antigravity as its agent, and when the queue launches it the window starts `agy` with the prompt, which still asks first to rename the window after the card

#### Scenario: Editing a task on an email

- **GIVEN** an Inbox task on an email, with the prompt the mail client sent
- **WHEN** the owner opens it with «Editar»
- **THEN** the form shows the email's subject without a number, «Correo · <cuenta>», the prompt the client sent, and «Abrir el correo», which opens the email's address

#### Scenario: A task in a temporary folder

- **GIVEN** an email «Factura de diciembre» sent by the mail client with the temporary folder as its target, to the queue
- **WHEN** the owner opens the board
- **THEN** the task's detail shows «Factura de diciembre», «Correo · <cuenta>», «linux-box» and «Carpeta temporal» where a folder's name goes

#### Scenario: A task another agent launched

- **GIVEN** the agent in the window «plan» launched «Pagos» on «linux-box», folder «shop», and the launch was accepted
- **WHEN** the owner opens the task's detail
- **THEN** it shows «Pagos», that «plan» launched it, «linux-box», «shop» and its prompt

### Requirement: Every card has a menu with its other actions

Every card and every detail SHALL have a «⋯» button that opens a menu with the actions they do not show: «Ver ventana» and «Marcar como hecha» for a task in Doing, «Editar» and «Quitar» for one in the queue, and «Ver ventana», «Reabrir» and «Quitar» for one in «Hechas», and «Separar» for one that another agent opened, each only when it can be done. The button SHALL be at least 44 px on a touch screen, say which task it is for to a screen reader, and open no detail.

#### Scenario: A task under way

- **GIVEN** the card of a task whose agent works
- **WHEN** the owner presses its «⋯» button
- **THEN** a menu offers «Ver ventana» and «Marcar como hecha», and no detail opens

#### Scenario: A queued task

- **GIVEN** the card of a task in «En cola»
- **WHEN** the owner presses its «⋯» button
- **THEN** the menu offers «Editar» and «Quitar», and does not offer «Marcar como hecha»

#### Scenario: A task while it launches

- **GIVEN** a task the hub is launching
- **WHEN** the owner looks at its card
- **THEN** it has no «⋯» button, since nothing can be done to it yet

#### Scenario: A task that another agent opened

- **GIVEN** the card of an agent that works and that another agent opened
- **WHEN** the owner presses its «⋯» button
- **THEN** the menu offers «Separar» too

### Requirement: The phone's back button closes what is open over the board

On a phone, the back button SHALL close what is open over the board one step at a time before it leaves the board: the explorer's task form back to its list, a board's cards or a repository's issues back to the boards and repositories, the explorer, the form of an Inbox task, «Nueva tarea», «Límites de la cola», the detail of a task and, last, the filter of a family or a project. What the owner typed in a form SHALL be lost only when that form is closed.

#### Scenario: Back from the explorer's form

- **GIVEN** the board on a phone, with the explorer open on the repository «acme/shop» and the form of its issue 42 shown
- **WHEN** the owner presses the phone's back button twice
- **THEN** the first press shows the issues of «acme/shop» again, the second the boards and repositories, and the board is still open under the explorer

#### Scenario: Back from an Inbox task's form

- **GIVEN** the board on a phone, with the form of an Inbox task open
- **WHEN** the owner presses the phone's back button
- **THEN** the form closes and the board shows the Inbox

#### Scenario: Back from a form opened from the detail

- **GIVEN** the board on a phone, with the detail of an Inbox task open and its form opened over it with «Editar»
- **WHEN** the owner presses the phone's back button twice
- **THEN** the first press shows the detail again, and the second the board

#### Scenario: A project filter

- **GIVEN** the board of a phone filtered to a project, with the detail of a task open
- **WHEN** the owner goes back twice
- **THEN** the first closes the detail and the second shows every card again, still on the board
