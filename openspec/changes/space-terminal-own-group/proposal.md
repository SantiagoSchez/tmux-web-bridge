# Proposal

## Why

Tapping the window of a space in the panel can open the window of another space of the same machine ([Issue #258](https://github.com/SantiagoSchez/tmux-web-bridge/issues/258)). It happens when a space the panel had opened is renamed and another one is then opened with its old name. The harm goes past the wrong view: from that tap on, tmux keeps the windows of both spaces equal, so opening or closing a window in one closes the windows of the other, with the agents running in them.

## What Changes

- The panel's terminal gives each space a tmux session group of its own, whatever names the spaces of the machine have now or had before.
- A space that already shares its group with a different one no longer opens the other's window. The terminal says which space it is mixed with, that opening or closing windows in either closes the other's, and gives the command that separates them without stopping what runs in them, with a button to copy it.
- The panel shows the reason the hub gives when a terminal cannot be opened. The hub already sent one when the terminal's process did not start, and the panel dropped it.

The control message `exit` of `/ws/term` gains the optional field `command` beside its `reason`. No REST payload, stored data or environment variable changes, and no external service is touched.

## Non-goals

- Separating mixed spaces without the owner: it closes one session and opens another, so it stays a command the owner runs.
- Warning in the list of spaces, or refusing the actions that open and close windows, while two spaces are mixed.
- Groups the owner makes on purpose (`tmux new-session -t`), whose sessions show the same windows: they open as before.
- The host kit.

## Capabilities

### New Capabilities

- `space-terminal`: which windows the panel's terminal shows for a space, how it stays apart from the machine's other spaces, and what it says when it cannot be opened.

### Modified Capabilities

None.

## Impact

- Layer `server`: `server/src/terminal.ts` (the command that opens the terminal), `server/src/host.ts` (the poll reads each session's group), a new module for the group's rules, and their tests.
- Layer `web`: the notice of a closed terminal in `web/src/components/TerminalView.tsx` and its styles.
- The fix reaches the machines with the hub: their kit needs no update.
