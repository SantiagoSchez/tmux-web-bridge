# Proposal

## Why

Issue #163. In the «Tareas» view the explorer's windows grow from the bottom of a computer's screen, and a tap outside the window on top (a card whole, or the task form opened from it) closes every window of the explorer, losing the columns, their search and their scroll. The phone's back button already goes back one step; the tap outside, Escape and dragging a sheet down do not.

## What Changes

- On a screen 900 px wide or more, every window of the «Tareas» view (the grid of boards and repositories, a board's columns, a card or an issue whole, the explorer's task form and the form of an Inbox task) is a card centred on the screen, as the rest of the panel's sheets are on a computer. On a narrower screen they stay sheets that rise from the bottom and close when dragged down.
- A window opened over another one of the explorer (a card whole over the columns, the task form over the card whole or over the columns) dims the one below with its own shade, so it reads as a window apart.
- A tap outside a window, Escape or dragging it down closes only the window on top and shows the one below as it was left, as the phone's back button does. Over the bottom window of the explorer they close the explorer. Creating a task still closes the whole explorer.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `task-board`: a new requirement for how the windows over the board look on a computer and on a phone, and how a tap outside, Escape and a drag close them one at a time.

## Impact

- Layers: `web` only (`web/src/components/TaskExplorer.tsx`, `web/src/components/TaskForm.tsx`, `web/src/styles.css`). No external service is touched.
- Contracts: none. No API, message, payload, data model or environment variable changes.
- Issue: https://github.com/SantiagoSchez/tmux-web-bridge/issues/163

## Non-goals

- The sheets of the other views (settings, file viewer, dialogs), which already centre on a computer.
- Bottom sheets on the phone: they stay as they are.
- What the phone's back button does over the board, which already goes back one step at a time.
