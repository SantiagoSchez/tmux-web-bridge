# Spec Delta

## ADDED Requirements

### Requirement: An empty column says when its agents are in a team

A column with no card SHALL say so, and SHALL say instead how many agents in its state are in the teams of the board when there are any.

#### Scenario: A team at work

- **GIVEN** «plan» in «En reposo», whose three agents work, and no other agent at work
- **WHEN** the owner looks at «Trabajando»
- **THEN** it has no card, its count is 0 and it says that three agents work in their teams
- **AND** the header says that three work

#### Scenario: Nobody at work

- **GIVEN** a board where no agent works
- **WHEN** the owner looks at «Trabajando»
- **THEN** it says that nobody is working now

## MODIFIED Requirements

### Requirement: On a phone the columns are tabs

On a phone the board SHALL show one column at a time, with a tab for each column that shows its name and its number of cards. The five tabs SHALL fit in the width of the screen without scrolling. A tap on a tab SHALL show its column, and a sideways swipe on the columns SHALL show the next or the previous one, which follows the finger. Each column SHALL keep the place it was scrolled to.

#### Scenario: Swiping to the next column

- **GIVEN** the board open on a phone on the «En cola» tab
- **WHEN** the owner swipes a finger to the left over the cards
- **THEN** «En reposo» comes in from the right with the finger, and its tab is the selected one

#### Scenario: Swiping past the last one

- **GIVEN** the board open on a phone on the «Hechas» tab
- **WHEN** the owner swipes a finger to the left over the cards
- **THEN** the board stays on «Hechas»

#### Scenario: Scrolling down is no swipe

- **GIVEN** the board open on a phone on the «Te esperan» tab, with more tasks than fit in it
- **WHEN** the owner scrolls its cards down and then swipes to «Trabajando» and back
- **THEN** scrolling changes no tab, and «Te esperan» shows the same cards as before the swipe

#### Scenario: On a phone

- **GIVEN** the board open on a phone, with two tasks in the queue and one whose agent works
- **WHEN** the owner looks at it
- **THEN** it shows one column at a time, with tabs for the five columns, «En cola» with 2, «Trabajando» with 1 and the others with 0

#### Scenario: A task waiting in another tab

- **GIVEN** the board open on a phone on the «En cola» tab, with one task whose agent asks a question
- **WHEN** the owner looks at the tabs
- **THEN** the «Te esperan» tab shows 1 and stands out from the others, and its name says what it means without the colour

### Requirement: A task's stage and its agent's state decide its column

A task in the Inbox SHALL be in «En cola», one in Done in «Hechas», and one in Doing in the column of its agent's state: «Trabajando» while it works or asks nothing any more, «Te esperan» while it waits for the owner, and «En reposo» otherwise. A task that could not launch SHALL be in «Te esperan». A task whose machine stops answering SHALL stay in the column it was in, or be in «En reposo» when the panel does not know which. One drawn in its team (`agent-families`) SHALL have no card there.

#### Scenario: An agent at work

- **GIVEN** a task in Doing whose agent works
- **WHEN** the owner looks at the board
- **THEN** its card is in «Trabajando»

#### Scenario: A finished turn

- **GIVEN** a task in «Trabajando»
- **WHEN** its agent finishes its turn and nobody is looking at its window
- **THEN** its card goes to «Te esperan», and to «En reposo» once the owner opens its window or its detail

#### Scenario: An agent that has done nothing yet

- **GIVEN** a session whose agent has just started, with no turn yet
- **WHEN** the owner looks at the board
- **THEN** its card is in «En reposo»

#### Scenario: A launch under way

- **GIVEN** a task of the queue
- **WHEN** the hub is launching it
- **THEN** its card stays in «En cola» and says that it is launching, until its window opens

#### Scenario: A machine that stops answering

- **GIVEN** a task in «Trabajando» on «linux-box»
- **WHEN** «linux-box» stops answering
- **THEN** its card stays in «Trabajando» and says that «linux-box» is not connected

#### Scenario: Opening the panel with a machine down

- **GIVEN** a task in Doing on «linux-box», which does not answer, and no column remembered for its card
- **WHEN** the owner opens the panel
- **THEN** its card is in «En reposo» and says that «linux-box» is not connected

### Requirement: A card says what its task is and where it runs

Each column SHALL list its tasks with their title, their state, their machine and beside it their space, or the folder it will open in while they have none, and the branch or the worktree they work in when the hub knows it. In Doing, the card SHALL also show the progress of each OpenSpec change of the task's repository that the hub knows.

#### Scenario: A task written by hand

- **GIVEN** a task written by hand, «Quita los avisos del build», for the folder «shop» of «linux-box»
- **WHEN** the owner opens the board
- **THEN** the task shows «Quita los avisos del build» and «linux-box · shop», with no number and no link to an issue, a card or an email
- **AND** its detail shows «Escrita por ti» too

#### Scenario: A task in a worktree

- **GIVEN** a task in Doing on the issue 42 of «acme/shop», in the space «shop», in a worktree with the branch «bugfix/42-arreglar-el-login-en-movil»
- **WHEN** the owner looks at the board
- **THEN** its card shows the issue's title, «linux-box · shop», that branch in one line and the link «Issue #42»
- **AND** its detail shows «GitHub · acme/shop #42», «shop» and the whole branch

#### Scenario: A Trello card with its pull request

- **GIVEN** a task in Doing on the card 613 of the board «Web», in the space «shop», whose change has 75 of 78 tasks done, the pull request 380 and its second review round of three
- **WHEN** the owner looks at the board and the task has the links «Web #613» and «PR #380»
- **THEN** its card shows its machine and «shop» beside it, its branch, and the bar «75/78» with «ronda 2/3»
- **AND** its detail shows «Trello · Web #613» and the bar «75/78» with «PR #380 · ronda 2/3»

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

- **GIVEN** an agent at work in the team of the one that opened it
- **WHEN** the owner presses its row and then the «⋯» button of its detail
- **THEN** the menu offers «Separar» too
