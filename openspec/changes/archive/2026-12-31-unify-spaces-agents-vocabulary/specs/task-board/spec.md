# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: «Ver ventana» is in the corner of the detail's screen`
- TO: `### Requirement: «Ver agente» is in the corner of the detail's screen`

## MODIFIED Requirements

### Requirement: The owner launches, ends and reopens tasks

The owner SHALL be able to launch an Inbox task at once («Ejecutar ya»), edit it or remove it, end a Doing task before its window closes («Marcar como hecha»), reopen a Done one («Reabrir»), and remove a Done one. The board SHALL NOT move a task back to the Inbox. Removing a task SHALL change nothing in its card or issue. A Done task whose window is open with an agent SHALL NOT be removed, and its detail SHALL say why.

#### Scenario: Ending a task with its window open

- **GIVEN** a task in Doing on the issue 42, whose window is open
- **WHEN** the owner chooses «Marcar como hecha» in the «⋯» menu of its card
- **THEN** the task goes to «Hechas», its window stays open, and the issue 42 is closed as when its window closes

#### Scenario: Back to Doing

- **GIVEN** a task in Done whose window is still open
- **WHEN** the owner presses «Reabrir»
- **THEN** it shows in the column of its agent's state, and counts against its machine's limit again

#### Scenario: Removing a queued task

- **GIVEN** a task in the Inbox on the issue 42
- **WHEN** the owner removes it
- **THEN** it leaves the board, and the issue 42 is neither assigned nor commented

#### Scenario: Removing a done task with its window open

- **GIVEN** a task in Done whose agent is still open in its window
- **WHEN** the owner opens its detail
- **THEN** it offers no «Quitar», says that its window is still open and offers «Ver agente»

### Requirement: A task in Doing shows the state of its window

Every task in Doing SHALL say in words the state of its window, and for how long when the hub knows it: working, asking a question, asking for permission, asking nothing any more, turn finished, or «Abierta» with no agent state. One just launched SHALL say «Lanzando» while its agent starts. A task whose window the hub cannot find, or whose machine does not answer, SHALL say so instead. Tapping the task SHALL open its detail, whose «Ver agente» button SHALL open its window in the terminal mode.

#### Scenario: Waiting for an answer

- **GIVEN** a task in Doing whose Claude has been asking a question for 3 minutes
- **WHEN** the owner looks at the board
- **THEN** the task shows «Te pregunta» and that it has been so for 3 minutes

#### Scenario: Asking for a permission

- **GIVEN** a task in Doing whose Claude waits for the permission to run a command
- **WHEN** the owner looks at the board
- **THEN** the task shows «Pide permiso»

#### Scenario: A finished turn already seen

- **GIVEN** a task in Doing whose agent finished its turn, and whose window the owner has already looked at
- **WHEN** the owner looks at the board
- **THEN** the task still shows «Turno terminado», and does not count as waiting for the owner

#### Scenario: Just launched

- **GIVEN** a task launched five seconds ago, whose agent has begun no turn
- **WHEN** the owner looks at the board
- **THEN** the task shows «Lanzando», with neither «Abierta» nor «Turno terminado»

#### Scenario: Opening the window

- **GIVEN** a task in Doing on «linux-box»
- **WHEN** the owner taps it and presses «Ver agente»
- **THEN** the panel opens its window in the terminal mode

#### Scenario: A machine that does not answer

- **GIVEN** a task in Doing on «linux-box», which is not connected
- **WHEN** the owner looks at the board
- **THEN** the task says that «linux-box» is not connected, shows no state, and does not count as waiting for the owner

### Requirement: «Ver agente» is in the corner of the detail's screen

The button that opens the window, «Ver agente», or «Ver terminal» once it runs no agent, SHALL be in the top right corner of the screen of the task's detail, with only the icon of a terminal and its name for a screen reader and on hover, and SHALL stay there while the screen scrolls.

#### Scenario: Opening the window from its screen

- **GIVEN** the detail of a task in Doing with its screen scrolled to the end
- **WHEN** the owner presses the terminal icon in the top right corner of the screen
- **THEN** the panel opens the window in the terminal mode

### Requirement: Each fact of a card takes one line, and the detail shows them whole

The machine and the space, the branch, and each change's progress SHALL take one line each, across the whole width of the card, below the mascot too, and a line that does not fit SHALL be cut with «…». The detail SHALL show whole the origin, with its service («GitHub · acme/shop #42») or «Agente», the machine, the space, the folder when it is not named as the space, the branch and the progress.

#### Scenario: A branch that does not fit

- **GIVEN** a task in Doing whose branch is longer than the card is wide
- **WHEN** the owner looks at the card and opens its detail
- **THEN** the card cuts the branch with «…» in its one line, from the left edge of the card, and the detail shows it whole

#### Scenario: A space that is not named as its folder

- **GIVEN** a task in Doing in the space «plataforma-de-pedidos», launched in the folder «shop» of «linux-box»
- **WHEN** the owner opens its detail
- **THEN** it shows «linux-box · plataforma-de-pedidos» whole, and «shop»

### Requirement: Every card has a menu with its other actions

Every card and every detail SHALL have a «⋯» button that opens a menu with the actions they do not show: «Ver agente» and «Marcar como hecha» for a task in Doing, «Editar» and «Quitar» for one in the queue, and «Ver agente», «Reabrir» and «Quitar» for one in «Hechas», and «Separar» for one that another agent opened, each only when it can be done. The button SHALL be at least 44 px on a touch screen, say which task it is for to a screen reader, and open no detail.

#### Scenario: A task under way

- **GIVEN** the card of a task whose agent works
- **WHEN** the owner presses its «⋯» button
- **THEN** a menu offers «Ver agente» and «Marcar como hecha», and no detail opens

#### Scenario: A queued task

- **GIVEN** the card of a task in «En cola»
- **WHEN** the owner presses its «⋯» button
- **THEN** the menu offers «Editar» and «Quitar», and does not offer «Marcar como hecha»

#### Scenario: A task while it launches

- **GIVEN** a task the hub is launching
- **WHEN** the owner looks at its card
- **THEN** it has no «⋯» button, since nothing can be done to it yet

#### Scenario: A task that another agent opened

- **GIVEN** an agent at work in the team of the one that opened it
- **WHEN** the owner presses its row and then the «⋯» button of its detail
- **THEN** the menu offers «Separar» too
