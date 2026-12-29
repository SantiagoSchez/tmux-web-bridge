# top-bar-views Specification

## Purpose

Defines the buttons of the panel's top bar of the list and the menu that holds what does not fit in it (the windows view, «Actividad», «Conexiones» and «Ajustes»), and how the bar shows that the windows view is open.

## Requirements

### Requirement: The bar has four buttons and the «Más» menu holds the rest

The list's top bar SHALL show, in this order and on every device, «Agentes», the magnifier «Buscar», the bell and the «Más» chevron. The menu of the chevron SHALL list «Vista de ventanas», «Actividad», «Conexiones» with how many devices have the panel open, and «Ajustes», and choosing one SHALL open it. The four buttons SHALL have the same width, and their icons the same size, at every width of the bar. «Agentes» SHALL stand out from the others with a colour and a background of its own.

#### Scenario: The bar

- **GIVEN** the panel shows the list, with a Trello account set up
- **WHEN** the owner looks at the top bar
- **THEN** it shows «Agentes», the magnifier «Buscar», the bell and the «Más» chevron, in that order, and no button for the windows view, the connections, the settings or Trello

#### Scenario: Opening the windows view

- **GIVEN** the panel shows the list
- **WHEN** the owner taps the chevron and chooses «Vista de ventanas»
- **THEN** the windows view opens

#### Scenario: Opening the board

- **GIVEN** the panel shows the list
- **WHEN** the owner taps the «Agentes» button of the bar
- **THEN** the «Agentes» board opens

#### Scenario: Opening «Actividad»

- **GIVEN** the panel shows the list
- **WHEN** the owner taps the chevron and chooses «Actividad»
- **THEN** «Actividad» opens

#### Scenario: Opening the connections and the settings

- **GIVEN** the panel shows the list and is open on 2 devices
- **WHEN** the owner taps the chevron
- **THEN** the menu offers «Conexiones» with a 2, which opens the list of connections, and «Ajustes», which opens the settings

#### Scenario: The bar on a narrow phone

- **GIVEN** the panel on a phone 360 px wide, with something pending
- **WHEN** the owner looks at the top bar
- **THEN** every button of the bar shows whole

#### Scenario: The list at its narrowest on a computer

- **GIVEN** the list's column on a computer at its narrowest, with something pending
- **WHEN** the owner looks at the top bar
- **THEN** every button of the bar shows whole, and the pending count shows whole without covering any button

#### Scenario: Buttons of one width

- **GIVEN** the panel shows the list, on a phone or in the list's column on a computer
- **WHEN** the owner looks at the top bar
- **THEN** «Agentes», the magnifier, the bell and the chevron are the same width, and their icons the same size

### Requirement: The open windows view shows in the bar and in the menu

While the windows view is open beside the list, the «Más» chevron SHALL be highlighted and announced as pressed, and the first entry of its menu SHALL read «Cerrar la vista de ventanas». Choosing it SHALL close the windows view, take the panel back to where it was, and leave the chevron no longer highlighted.

#### Scenario: The windows view is open

- **GIVEN** the windows view is open on a computer, beside the list
- **WHEN** the owner looks at the top bar and taps the chevron
- **THEN** the chevron is highlighted, and the menu lists «Cerrar la vista de ventanas» first and the other entries as before

#### Scenario: Closing it from the menu

- **GIVEN** the owner opened the windows view from the list on a computer
- **WHEN** the owner chooses «Cerrar la vista de ventanas» in the menu
- **THEN** the panel shows the list again, and the chevron is not highlighted

#### Scenario: On a phone

- **GIVEN** the panel on a phone
- **WHEN** the owner opens the windows view from the menu
- **THEN** the windows view takes the whole screen, over the top bar, and its own «Volver a la lista» button takes the owner back to the list

### Requirement: The magnifier opens the search

The list's top bar SHALL show a magnifier named «Buscar», right after «Agentes», that opens the search on its tab «Ventanas», as the search's shortcut does.

#### Scenario: Opening the search on a phone

- **GIVEN** the panel on a phone shows the list
- **WHEN** the owner taps the magnifier
- **THEN** the search opens on «Ventanas»

### Requirement: The icon of «Agentes» moves a little

The robot of the «Agentes» button SHALL blink and light its antenna now and then, with no change in the size nor in the place of the button, on every device. It SHALL stay still when the system asks for reduced motion.

#### Scenario: Watching the bar

- **GIVEN** the panel shows the list
- **WHEN** the owner looks at the top bar for some seconds
- **THEN** the robot of «Agentes» blinks, and nothing else of the bar moves

#### Scenario: With reduced motion

- **GIVEN** a device that asks for reduced motion
- **WHEN** the owner looks at the top bar
- **THEN** the robot of «Agentes» stays still

### Requirement: Another connected device shows on the chevron

While more than one device has the panel open, the «Más» chevron SHALL carry a dot, its name SHALL say how many connections there are, and «Conexiones» SHALL stand out in its menu.

#### Scenario: A second device connects

- **GIVEN** the panel open on one device, with no dot on the chevron
- **WHEN** the owner opens it on another one
- **THEN** the chevron of both shows the dot, and a screen reader announces the 2 connections with its name

#### Scenario: The second device leaves

- **GIVEN** the panel open on 2 devices
- **WHEN** one of them closes it
- **THEN** the chevron of the other shows no dot

### Requirement: The mouse over a button of the bar colours its icon and names it

With a mouse, resting on a button of the list's top bar SHALL colour its icon and show under it a tip with its name and its shortcut, when it has one. The tip SHALL replace the browser's own, and SHALL close when the mouse leaves or the button is pressed. A touch SHALL show no tip.

#### Scenario: Resting on a button

- **GIVEN** the panel on a computer, with the default shortcuts
- **WHEN** the owner rests the mouse on «Agentes»
- **THEN** a tip under the button says «Agentes» and its shortcut, and no tip of the browser shows

#### Scenario: The colour of each button

- **GIVEN** the panel on a computer
- **WHEN** the owner moves the mouse over the magnifier, the bell and the chevron
- **THEN** the icon under the mouse takes a colour, and gets back its own when the mouse leaves

#### Scenario: A muted bell

- **GIVEN** the notifications muted until 18:00
- **WHEN** the owner rests the mouse on the bell
- **THEN** the tip says until when they are muted, and that a press turns them on

#### Scenario: On a phone

- **GIVEN** the panel on a phone
- **WHEN** the owner taps the chevron
- **THEN** its menu opens and no tip shows
