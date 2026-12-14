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
- **THEN** the app opens on the «Tareas» board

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
