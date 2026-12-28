## MODIFIED Requirements

### Requirement: A link opened from outside reuses the installed app's window

When a browser that captures links for the installed panel app opens a link to the panel from outside it, and a window of that app is already open, that window SHALL come to the front and go to the link's place (a window, a pane, the task board) without reloading the page. With no window of the app open, the app SHALL open on the link's place.

#### Scenario: The app is already open

- **GIVEN** the panel app is installed, link capturing is on for it, and its window shows the list
- **WHEN** another program opens `https://hub.example/#/h/dev-box/w/3/p/12`
- **THEN** the same window comes to the front and shows pane `%12` of window `@3` of `dev-box`, without reloading and without opening a second window

#### Scenario: The app is closed

- **GIVEN** the panel app is installed, link capturing is on for it, and no window of it is open
- **WHEN** another program opens `https://hub.example/#/tasks`
- **THEN** the app opens on the «Agentes» board

#### Scenario: The same place again

- **GIVEN** the app's window already shows pane `%12` of window `@3` of `dev-box`
- **WHEN** another program opens the link to that same pane
- **THEN** the window comes to the front and keeps showing that pane

### Requirement: The installed app takes web+twb links

The panel's web app manifest SHALL register the `web+twb` protocol, so that a browser which registers web app protocol handlers hands a `web+twb:` link to the installed app, whichever browser is the default. A `web+twb:` link SHALL take the app to the place its hash names, as a link to the panel's own address does, and SHALL leave no trace of the protocol in the window's address.

#### Scenario: The app is already open

- **GIVEN** the panel app is installed, and its window shows the list
- **WHEN** another program opens `web+twb://panel/#/h/dev-box/w/3/p/12`
- **THEN** the same window comes to the front and shows pane `%12` of window `@3` of `dev-box`, without reloading and without opening a second window

#### Scenario: The app is closed

- **GIVEN** the panel app is installed, and no window of it is open
- **WHEN** another program opens `web+twb://panel/#/tasks`
- **THEN** the app opens on the «Agentes» board, and its address is the panel's own with that hash

#### Scenario: A web+twb link that names no place

- **GIVEN** the app's window shows pane `%12` of window `@3` of `dev-box`
- **WHEN** another program opens `web+twb://panel/`
- **THEN** the window comes to the front and keeps showing that pane
