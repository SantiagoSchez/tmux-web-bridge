# app-launch Specification

## Purpose

How the panel installed as an app takes a link to the panel opened from outside it (a Stream Deck key, another program), so the owner lands on that place in the window already open instead of a new window or a reloaded page.

## Requirements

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

### Requirement: Opening the app from its icon keeps its place

A launch of the installed app that names no place in the panel (its own address, opened from its icon) SHALL only bring the open window to the front, where it was, without adding an entry to its history.

#### Scenario: The app's own icon

- **GIVEN** the app's window shows pane `%12` of window `@3` of `dev-box`
- **WHEN** the owner opens the app from its icon
- **THEN** the window comes to the front, keeps showing that pane, and its back button still goes where it went before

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

### Requirement: A panel link opens a folder's space

A panel link `#/h/<machine>/open?folder=<path>`, with `sub=<name>` for a subfolder, SHALL open the space of that folder of «Nuevo espacio» on that machine, running the machine's command, or go to it when it is open, as «Nuevo espacio» does, waiting for the hub and the machine to answer. The list SHALL stay before it in the history, and going back SHALL NOT open the space again.

#### Scenario: A folder's space opened from outside

- **GIVEN** the panel, with `dev-box` connected and no space open for its folder `~/shop`
- **WHEN** the link `https://<hub>/#/h/dev-box/open?folder=~%2Fshop` is opened
- **THEN** the panel opens the space «shop» on `dev-box` running its command and shows it, and going back shows the list

#### Scenario: The space is open already

- **GIVEN** the panel, with the space «shop» of `~/shop` open on `dev-box`
- **WHEN** the same link is opened
- **THEN** the panel shows that space and opens no other

#### Scenario: A folder that is not the machine's

- **GIVEN** the panel, with `dev-box` connected and no folder `~/old` among its folders
- **WHEN** the link of `~/old` on `dev-box` is opened
- **THEN** the panel says that the folder is not among those of `dev-box` and stays on the list
