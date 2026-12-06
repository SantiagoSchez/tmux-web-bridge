## MODIFIED Requirements

### Requirement: The explorer lists the boards and repositories the accounts reach

The board SHALL have an «Añadir» button that opens an explorer. The explorer SHALL show the open Trello boards of the panel's Trello account and the GitHub repositories the panel's GitHub token can reach as a grid of tiles, the most recently updated first, grouped by origin. A tile SHALL show the whole name, breaking it only between words or after «/», «-», «.» or «_». An origin without its account SHALL say that the account is missing and where it is added («Ajustes › Trello» or «Ajustes › GitHub»).

#### Scenario: Both accounts

- **GIVEN** a panel with a Trello account and a GitHub account
- **WHEN** the owner opens the explorer
- **THEN** it shows the Trello boards and the GitHub repositories as tiles, each group under its origin

#### Scenario: Without a GitHub account

- **GIVEN** a panel with a Trello account and no GitHub account
- **WHEN** the owner opens the explorer
- **THEN** it shows the Trello boards, and the GitHub group says the account is missing in «Ajustes › GitHub»

#### Scenario: A long repository name

- **GIVEN** the repository «acme/tmux-web-bridge» and a tile narrower than its name
- **WHEN** the owner opens the explorer
- **THEN** the tile shows «acme/», «tmux-», «web-» and «bridge» on as many lines as they need, never a word cut in two

### Requirement: Choosing an item opens the task form

Choosing a card or an issue SHALL open the task form, with the machine and the folder (each machine's folders of «Nuevo espacio»; a machine that is not connected cannot be chosen), the prompt from the template of «Ajustes › Trello» or «Ajustes › GitHub», the new worktree option with its name and base branch, and «Saltarse los permisos», and the actions «A la cola» and «Ejecutar ya». The form SHALL remember the last machine, folder and base branch per Trello board and per GitHub repository. On a computer, the form SHALL be no wider than the grid of boards and repositories.

#### Scenario: A card added to the queue

- **GIVEN** the card 12 «Arreglar el login» of the board «Producto»
- **WHEN** the owner chooses it, picks «linux-box» and the folder «shop», and presses «A la cola»
- **THEN** the card's task is the last of the Inbox, and the next card of «Producto» opens the form with «linux-box» and «shop»

#### Scenario: The form on a computer

- **GIVEN** the explorer open on a computer's wide screen
- **WHEN** the owner chooses an issue
- **THEN** the form is as wide as the grid of boards and repositories, not the whole screen

## ADDED Requirements

### Requirement: The explorer keeps what it read on the device

Each device SHALL keep what the explorer read from Trello and GitHub: the boards, the repositories, and the cards or issues of each board or repository opened. What is kept SHALL show at once when the explorer opens it again. When it is more than one hour old, it SHALL still show, and the explorer SHALL read it again in the background and replace it. What was read with another Trello or GitHub account SHALL NOT be shown.

#### Scenario: Reopening a board within the hour

- **GIVEN** the owner opened the board «Producto» on this phone 10 minutes ago
- **WHEN** the owner opens «Producto» again
- **THEN** its columns show at once, and the panel asks Trello nothing

#### Scenario: Reopening after an hour

- **GIVEN** the owner opened the repository «acme/shop» on this computer two hours ago
- **WHEN** the owner opens it again
- **THEN** the issues read two hours ago show at once, and they are replaced by the ones GitHub gives now, without the owner doing anything

#### Scenario: Another account

- **GIVEN** the boards were kept on this phone with one Trello account, and the panel's Trello account changed since
- **WHEN** the owner opens the explorer
- **THEN** the boards of the old account are not shown, and the boards of the new one are read

### Requirement: Logging out drops what the explorer kept

Logging out of the panel SHALL drop everything the explorer kept on that device, since it holds titles and descriptions of private boards and repositories.

#### Scenario: Logging out

- **GIVEN** boards, repositories and cards kept on a shared computer
- **WHEN** the owner logs out of the panel
- **THEN** nothing the explorer kept is left on that computer

### Requirement: The owner can read the explorer again by hand

The grid and the columns SHALL each have a «Volver a leer» button that reads them again from Trello or GitHub at any time, whatever their age. The sheet SHALL say how long ago what it shows was read. When a new reading fails, what is kept SHALL stay, and the sheet SHALL say the reading failed and why; when Trello or GitHub cannot be reached to name the account either, what the device read with the account it last saw SHALL stay.

#### Scenario: Reading again by hand

- **GIVEN** the grid of boards and repositories read 5 minutes ago, and the sheet saying so
- **WHEN** the owner presses «Volver a leer»
- **THEN** the boards and repositories are read again from Trello and GitHub, and the sheet says they were read just now

#### Scenario: A reading that fails

- **GIVEN** the board «Producto» kept on this phone two hours ago, and Trello not answering
- **WHEN** the owner opens it
- **THEN** its kept columns stay, and the sheet says the new reading failed and why

#### Scenario: Trello down, account included

- **GIVEN** the board «Producto» kept on this phone, and Trello answering neither the board nor the account
- **WHEN** the owner opens it
- **THEN** its kept columns stay, and the sheet says the new reading failed and why

### Requirement: The owner can open a card or an issue whole

Each card or issue of the columns SHALL have a button that opens it whole as a step of the explorer, also when it already has a task on the board. The phone's back button SHALL leave the step for the columns as they were left: the same search and the same column in view. From the step, the owner SHALL be able to open the item in Trello or GitHub, and to create its task unless it already has one in Inbox or Doing; going back from that form SHALL return to the step.

#### Scenario: Creating the task from the detail

- **GIVEN** the issue 42 open whole, with no task on the board
- **WHEN** the owner presses «Crear tarea»
- **THEN** the task form of the issue 42 opens, and the phone's back button returns to the issue 42 whole

#### Scenario: Back to the columns

- **GIVEN** the card 12 open whole on a phone, found by searching «login» with the third list in view
- **WHEN** the owner presses the phone's back button
- **THEN** the board's columns show again with the search «login» and the third list in view

### Requirement: A card or an issue whole shows all it holds

The step of a card or an issue SHALL show its title, number, labels, members or assignees and last update; its whole description, with its Markdown format; its comments, oldest first, each with its author and date (at most 100); its attachments as links; and a Trello card's checklists, each item ticked or not. Images in the description and the comments SHALL show as links that open apart, and nothing in them SHALL load a file or restyle the panel.

#### Scenario: A Trello card whole

- **GIVEN** the card 12 of «Producto» with a long description, the checklist «Pasos» with one item of three ticked, the attachment «captura.png» and two comments
- **WHEN** the owner opens it whole
- **THEN** the step shows the whole description, «Pasos» with its three items and which one is ticked, «captura.png» as a link, and the two comments with their authors and dates, the oldest first

#### Scenario: An issue with an image

- **GIVEN** the issue 42 of «acme/shop» whose description holds an image «pantalla» and a list in Markdown
- **WHEN** the owner opens it whole
- **THEN** the list shows formatted, and the image shows as a link «pantalla» that opens apart

#### Scenario: An image pasted in GitHub's editor

- **GIVEN** the issue 42 whose description holds a screenshot pasted in GitHub's editor, written as an HTML image
- **WHEN** the owner opens it whole
- **THEN** the screenshot shows as a link that opens apart, and the panel does not download it

#### Scenario: HTML that would load a file or restyle the panel

- **GIVEN** the card 12 whose description holds a `<style>` block, a video with a poster, an SVG image and a table with a background image
- **WHEN** the owner opens it whole
- **THEN** the panel downloads none of those files, and its own look does not change

#### Scenario: An image inside a link

- **GIVEN** the issue 42 whose description holds a badge, an image «build» inside a link to the build's page
- **WHEN** the owner opens it whole
- **THEN** «build» shows as one link to the build's page
