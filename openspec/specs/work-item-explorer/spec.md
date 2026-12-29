# work-item-explorer Specification

## Purpose

The «Agentes» board's explorer of work items: the Trello boards and GitHub repositories the panel's accounts reach, their open cards or issues with enough detail to choose one, and the form that turns one into a task.

## Requirements

### Requirement: The explorer lists the boards and repositories the accounts reach

The explorer SHALL show the open Trello boards of the panel's Trello account and the GitHub repositories the panel's GitHub token can reach as a grid of tiles, the most recently updated first, grouped by origin. A tile SHALL show the whole name, breaking it only between words or after «/», «-», «.» or «_». An origin without its account SHALL say that the account is missing and where it is added («Ajustes › Trello» or «Ajustes › GitHub»).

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

### Requirement: The explorer opens on the last board or repository

The explorer SHALL remember, on each device, the last board or repository opened in it, and the link of «Nueva tarea» SHALL open the explorer directly on it, as two steps of the phone's back button: its cards or issues over the boards and repositories.

#### Scenario: Opening on the last repository

- **GIVEN** the owner last opened «acme/shop» in the explorer on this phone
- **WHEN** the owner taps «Añadir» on the board and then the link that brings a card or an issue
- **THEN** the explorer shows the issues of «acme/shop», the phone's back button then shows the boards and repositories, and a second press closes the explorer and shows the board

### Requirement: The explorer shows each card or issue with its details

Opening a board or a repository SHALL show its open cards or issues as a board of columns: a Trello board's open lists in their order, or a GitHub repository's open issues, without pull requests, in a column per label, alphabetically, with an issue in the column of each of its labels and a last «Sin etiqueta» column. Each item SHALL show its title, its number, its labels, its assignees or members, the first lines of its description, and when it was last updated.

#### Scenario: A board's lists as columns

- **GIVEN** the board «Producto» with the lists «Ideas», «Por hacer» and «Hecho»
- **WHEN** the owner opens it in the explorer
- **THEN** it shows the columns «Ideas», «Por hacer» and «Hecho» in that order, each with its open cards

#### Scenario: A repository's issues

- **GIVEN** the repository «acme/shop» with the open issues 42 (labels «bug» and «ui»), 7 (no label) and the pull request 43
- **WHEN** the owner opens it in the explorer
- **THEN** it shows the columns «bug», «ui» and «Sin etiqueta», the issue 42 in «bug» and in «ui», the issue 7 in «Sin etiqueta», each with its labels, its assignees, the first lines of its description and its last update, and the pull request 43 in none

#### Scenario: Searching by number

- **GIVEN** a board open in the explorer
- **WHEN** the owner types «#12» in the search
- **THEN** only the card number 12 is shown, in the column of its list, and the other columns are left out

#### Scenario: An item already on the board

- **GIVEN** the issue 42 has a task in Doing
- **WHEN** the owner opens its repository
- **THEN** the issue 42 says «Ya en marcha», and it cannot be added again

### Requirement: Choosing an item opens the task form

Choosing a card or an issue SHALL open the task form, with the folder, then the machine, the prompt from the template of «Ajustes › Trello» or «Ajustes › GitHub», the new worktree option with its name and base branch, and «Saltarse los permisos», and the actions «A la cola» and «Ejecutar ya». The form SHALL remember the last folder and base branch per Trello board and per GitHub repository, and not the machine. On a computer, the form SHALL be no wider than the grid of boards and repositories.

#### Scenario: A card added to the queue

- **GIVEN** the card 12 «Arreglar el login» of the board «Producto»
- **WHEN** the owner chooses it, picks the folder «shop» and «linux-box», and presses «A la cola»
- **THEN** the card's task is the last of the Inbox, and the next card of «Producto» opens the form with «shop» and, of the machines that have it, the one with the least load

#### Scenario: The form on a computer

- **GIVEN** the explorer open on a computer's wide screen
- **WHEN** the owner chooses an issue
- **THEN** the form is as wide as the grid of boards and repositories, not the whole screen

### Requirement: The owner can hide boards and repositories on every device

Each tile of the explorer SHALL offer to hide its board or repository. A hidden one SHALL leave its group and show in a folded «Ocultos» section at the end of the explorer, from which it can still be opened and «Mostrar» puts it back in its group. Nothing SHALL be hidden by default. The hub SHALL keep what is hidden, so a change made on one device shows on every device.

#### Scenario: Hiding a repository

- **GIVEN** the explorer open on a phone, with the repository «acme/old» in the GitHub group
- **WHEN** the owner hides «acme/old»
- **THEN** «acme/old» leaves the GitHub group and «Ocultos» counts it, and the explorer on the computer shows it in «Ocultos» too

#### Scenario: Showing it again

- **GIVEN** the repository «acme/old» in «Ocultos»
- **WHEN** the owner unfolds «Ocultos» and presses «Mostrar» on «acme/old»
- **THEN** «acme/old» goes back to the GitHub group, in its place by last update

#### Scenario: A new board

- **GIVEN** the owner has hidden some boards
- **WHEN** a new Trello board appears in the account
- **THEN** the explorer shows it in the Trello group

### Requirement: The board of columns scrolls sideways on a phone

On a phone, the board of columns SHALL scroll sideways with the finger, stopping at the start of a column, with each column narrower than the screen so that the next one shows at the edge. Each column SHALL scroll its own cards or issues up and down. On a wide screen, the columns SHALL show side by side, as many as fit.

#### Scenario: Swiping to the next list

- **GIVEN** the board «Producto» open in the explorer on a phone, showing the column «Ideas»
- **WHEN** the owner swipes left on the columns
- **THEN** the column «Por hacer» comes into view, aligned at the start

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

### Requirement: The explorer opens from «Nueva tarea»

The board's form «Nueva tarea» SHALL have a link that opens the explorer in the place of the form. The board SHALL have no other button for it.

#### Scenario: Bringing a card

- **GIVEN** the board on a computer
- **WHEN** the owner presses «Añadir» and then the link that brings a card or an issue
- **THEN** the explorer opens and the form is no longer on the screen

### Requirement: An item of the explorer says it has a task

An item of the explorer whose card or issue already has a task SHALL say «Ya en cola» while the task is in the Inbox and «Ya en marcha» while it is in Doing, and SHALL NOT be added again.

#### Scenario: A queued issue

- **GIVEN** the issue 42 has a task in the Inbox
- **WHEN** the owner opens its repository in the explorer
- **THEN** the issue 42 says «Ya en cola», and it cannot be added again

### Requirement: The explorer's search filters every column

The search field of the explorer SHALL filter the items by title or by number in every column, leaving out the columns with no match.

#### Scenario: Searching by title

- **GIVEN** a board open in the explorer
- **WHEN** the owner types «login» in the search
- **THEN** only the cards with «login» in their title are shown, each in the column of its list
