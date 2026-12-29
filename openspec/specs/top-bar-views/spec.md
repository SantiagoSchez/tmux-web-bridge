# top-bar-views Specification

## Purpose

Defines the buttons of the panel's top bar of the list and the menu that holds what does not fit in it (the windows view, «Actividad», «Conexiones» and «Ajustes»), and how the bar shows that the windows view is open.

## Requirements

### Requirement: The views are in the «Más vistas» menu

The list's top bar SHALL show the «Más vistas» chevron, with no button for the windows view, on a phone and on a computer. Its menu SHALL list «Vista de ventanas» first and «Actividad» second, and choosing one SHALL open it. The search, «Tareas» (right before the bell), the bell, the connections and the settings SHALL have their own buttons; there SHALL be no Trello button. The bar's six buttons SHALL have the same width, at every width of the bar.

#### Scenario: The bar

- **GIVEN** the panel shows the list, with a Trello account set up
- **WHEN** the owner looks at the top bar
- **THEN** it shows the magnifier «Buscar», the «Más vistas» chevron, the «Tareas» button, the bell, the connections and the settings, in that order, and no windows view button and no Trello button

#### Scenario: Opening the windows view

- **GIVEN** the panel shows the list
- **WHEN** the owner taps the chevron and chooses «Vista de ventanas»
- **THEN** the windows view opens

#### Scenario: Opening the board

- **GIVEN** the panel shows the list
- **WHEN** the owner taps the «Tareas» button of the bar
- **THEN** the «Tareas» board opens

#### Scenario: Opening «Actividad»

- **GIVEN** the panel shows the list
- **WHEN** the owner taps the chevron and chooses «Actividad»
- **THEN** «Actividad» opens

#### Scenario: The bar on a narrow phone

- **GIVEN** the panel on a phone 360 px wide, with something pending
- **WHEN** the owner looks at the top bar
- **THEN** every button of the bar shows whole, the magnifier and the «Tareas» button included

#### Scenario: The list at its narrowest on a computer

- **GIVEN** the list's column on a computer at its narrowest, with something pending
- **WHEN** the owner looks at the top bar
- **THEN** every button of the bar shows whole, and the pending count shows whole in the place of the app's name, without covering any button

#### Scenario: Buttons of one width

- **GIVEN** the panel shows the list, on a phone or in the list's column on a computer, with 2 connections
- **WHEN** the owner looks at the top bar
- **THEN** the magnifier, the chevron, «Tareas», the bell, the connections and the settings are the same width, and the connections button shows its count inside that width

### Requirement: The open windows view shows in the bar and in the menu

While the windows view is open beside the list, the «Más vistas» chevron SHALL be highlighted and announced as pressed, and the first entry of its menu SHALL read «Cerrar la vista de ventanas». Choosing it SHALL close the windows view, take the panel back to where it was, and leave the chevron no longer highlighted.

#### Scenario: The windows view is open

- **GIVEN** the windows view is open on a computer, beside the list
- **WHEN** the owner looks at the top bar and taps the chevron
- **THEN** the chevron is highlighted, and the menu lists «Cerrar la vista de ventanas» and «Actividad»

#### Scenario: Closing it from the menu

- **GIVEN** the owner opened the windows view from the list on a computer
- **WHEN** the owner chooses «Cerrar la vista de ventanas» in the menu
- **THEN** the panel shows the list again, and the chevron is not highlighted

#### Scenario: On a phone

- **GIVEN** the panel on a phone
- **WHEN** the owner opens the windows view from the menu
- **THEN** the windows view takes the whole screen, over the top bar, and its own «Volver a la lista» button takes the owner back to the list

### Requirement: The magnifier opens the search

The list's top bar SHALL show a magnifier named «Buscar», first among its buttons, that opens the search on its tab «Ventanas», as the search's shortcut does. On a device with a mouse, its tip SHALL show the shortcut.

#### Scenario: Opening the search on a phone

- **GIVEN** the panel on a phone shows the list
- **WHEN** the owner taps the magnifier
- **THEN** the search opens on «Ventanas»
