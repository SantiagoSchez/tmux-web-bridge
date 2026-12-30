# task-board delta

## MODIFIED Requirements

### Requirement: The «Agentes» mode is a board of five columns

The panel SHALL offer an «Agentes» mode, opened from the «Agentes» button of the list's top bar or with its shortcut, that takes the whole screen with a board of five columns: «En cola», «En reposo», «Trabajando», «Te esperan» and «Hechas». The board SHALL show every device the same tasks, updated as the hub changes them. The mode SHALL have a button that always takes the panel to the list of spaces, wherever it was opened from. Each column SHALL scroll on its own, with its name in view.

#### Scenario: Opening the board

- **GIVEN** the panel shows the list on a computer
- **WHEN** the owner taps the «Agentes» button of the top bar
- **THEN** the board takes the whole screen with the five columns side by side, in that order

#### Scenario: Back from the board opened over a window

- **GIVEN** the board opened with a window on the screen, on a phone or on a computer
- **WHEN** the owner taps the button that closes the board
- **THEN** the panel shows the list of spaces, and not that window
- **AND** going back in the browser does not open the board again

#### Scenario: The phone's own back button

- **GIVEN** the board on a phone, opened with a window on the screen, with nothing open over the board
- **WHEN** the owner presses the phone's back button
- **THEN** the panel shows the list of spaces, and not that window
- **AND** going back again does not open that board

#### Scenario: Scrolling one column

- **GIVEN** the board on a screen 1440 px wide, with more tasks in «Trabajando» and in «Hechas» than fit in it
- **WHEN** the owner scrolls «Trabajando» down
- **THEN** only the cards of «Trabajando» move, the names of the five columns stay in view, and «Hechas» stays where it was

#### Scenario: Another device

- **GIVEN** the board open on a phone and on a computer
- **WHEN** a task in «En cola» launches
- **THEN** both devices show it in «Trabajando» without reloading

#### Scenario: A task on an email

- **GIVEN** a task in «En cola» on the email «Factura de diciembre» of `yo@example.com` for the folder «cuentas» of «linux-box»
- **WHEN** the owner opens the board
- **THEN** the task shows «Factura de diciembre» with no number and «linux-box · cuentas», its detail shows `yo@example.com`, and its «Correo» link, on both, opens the email's address in a new tab

#### Scenario: An empty column

- **GIVEN** a board with no agent at work
- **WHEN** the owner opens it
- **THEN** «Trabajando» says that nobody is working right now

## ADDED Requirements

### Requirement: The phone's back button leaves the board for the list

On a phone, with nothing open over the board, the back button SHALL take the panel to the list of spaces, wherever the board was opened from, without showing on the way the window it was opened over. On a computer, going back in the browser SHALL return to where the board was opened, and so SHALL the board's shortcut on any screen.

#### Scenario: The board opened from the list

- **GIVEN** the board on a phone, opened from the list of spaces
- **WHEN** the owner presses the phone's back button
- **THEN** the panel shows the list of spaces

#### Scenario: A window opened from the board

- **GIVEN** the board on a phone, opened over the window «shop», and the window «blog» opened from one of its tasks
- **WHEN** the owner presses the phone's back button twice
- **THEN** the first press shows the board, and the second the list of spaces

#### Scenario: A window's address opened over the board

- **GIVEN** the board on a phone
- **WHEN** the owner opens the address of the window «blog» in the same tab, pasted or from a bookmark, and then presses the phone's back button twice
- **THEN** «blog» opens, the first press shows the board, and the second the list of spaces

#### Scenario: The open window's own address opened again

- **GIVEN** the window «shop» on a phone, opened from the list, and a menu over it opened and closed by hand
- **WHEN** the owner opens the address of «shop» again in the same tab, then the board, and presses the phone's back button
- **THEN** the panel shows the list of spaces

#### Scenario: Going back on a computer

- **GIVEN** the board on a computer, opened with a window on the screen
- **WHEN** the owner goes back in the browser
- **THEN** the panel shows that window again
