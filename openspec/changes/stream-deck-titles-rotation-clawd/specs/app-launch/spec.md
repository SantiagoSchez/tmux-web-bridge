## ADDED Requirements

### Requirement: The installed app takes web+twb links

The panel's web app manifest SHALL register the `web+twb` protocol, so that a browser which registers web app protocol handlers hands a `web+twb:` link to the installed app, whichever browser is the default. A `web+twb:` link SHALL take the app to the place its hash names, as a link to the panel's own address does, and SHALL leave no trace of the protocol in the window's address.

#### Scenario: The app is already open

- **GIVEN** the panel app is installed, and its window shows the list
- **WHEN** another program opens `web+twb://panel/#/h/dev-box/w/3/p/12`
- **THEN** the same window comes to the front and shows pane `%12` of window `@3` of `dev-box`, without reloading and without opening a second window

#### Scenario: The app is closed

- **GIVEN** the panel app is installed, and no window of it is open
- **WHEN** another program opens `web+twb://panel/#/tasks`
- **THEN** the app opens on the «Tareas» board, and its address is the panel's own with that hash

#### Scenario: A web+twb link that names no place

- **GIVEN** the app's window shows pane `%12` of window `@3` of `dev-box`
- **WHEN** another program opens `web+twb://panel/`
- **THEN** the window comes to the front and keeps showing that pane
