# Proposal

## Why

Since version 2.1.354, Claude Code no longer wraps the tables and code blocks wider than its fullscreen view: it cuts them with «…» and scrolls them sideways with the mouse. The panel never sends a sideways scroll, neither from a finger nor from a trackpad, so on a phone the columns past the edge cannot be read at all.

## What Changes

- A sideways finger drag on the panel's terminal scrolls sideways what is under the finger, one terminal column for each column the finger moves.
- On a computer, a sideways wheel or trackpad gesture, and the wheel with Shift, do the same at the mouse's cell.
- A finger drag takes one direction, up and down or sideways, and keeps it until the finger lifts.

## Non-goals

- Making Claude Code wrap its tables again (`CLAUDE_CODE_HORIZONTAL_SCROLL=0` on each machine): the owner chose the gesture, and the two exclude each other.
- Scrolling sideways a program that does not take the mouse, or that ignores a sideways wheel.
- A sideways scroll that goes on by itself after the finger lifts, buttons or keys for it, or a hint on the screen that there is more to the side.
- The edge swipes that open the side drawers: they keep the drags that start at the edge of the screen.

## Capabilities

### New Capabilities

- `terminal-side-scroll`: how a finger, a trackpad or a wheel scrolls sideways what a program shows in the panel's terminal.

### Modified Capabilities

None. A tap, a link and the line being typed (`terminal-touch`) behave as before.

## Impact

- Layers: `web` (`web/src/components/TerminalView.tsx`) and `server` (its `shared/**` part: a new module of pure logic, with its test in `server/src/`).
- External programs: tmux, which passes the sideways wheel on to the program in the pane, and Claude Code, which scrolls with it.
- No contract changes: no API, message, stored data, environment variable or host kit change. It works in sessions already open, once the hub runs the new panel.
- GitHub issue: none; the owner reported it in the chat.
