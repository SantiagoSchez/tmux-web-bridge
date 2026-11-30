# Proposal

GitHub issue: [#98](https://github.com/SantiagoSchez/tmux-web-bridge/issues/98).

## Why

On a phone, a tap on the terminal never reaches the pane as a mouse click. In Claude Code's fullscreen view, scrolling up pins a preview of the owner's last prompt at the top; on a computer a click on it jumps to that prompt, but on a phone the tap only brings up the on-screen keyboard. The owner cannot get back to the last prompt they wrote from the phone.

The cause is in `bindTouch` of `web/src/components/TerminalView.tsx`: it cancels the compatibility mouse events of a touch (so xterm does not take the focus), and its tap handler only opens a link, brings up the keyboard on the input proxy or moves the cursor with arrow keys. On a computer xterm turns the click into a mouse report for tmux (`mouse on`), and tmux passes it to the program that asked for the mouse; on a phone no report is ever sent.

## What Changes

- A tap on the terminal sends the pane a mouse click (press and release of the left button) at the tapped cell, as a click does on a computer, whenever the terminal reports the mouse (tmux's `mouse on`).
- A tap less than half a second after a click sends no click, so that tmux never takes two quick taps as a double click (which would copy a word or leave copy mode). The rest of what that tap does stays.
- The on-screen keyboard comes up on a tap only when the pane shows its live end. When the owner has scrolled up to read, a tap only clicks.
- Unchanged: a tap on a link opens it and sends no click; while typing (keyboard up, at the live end) a tap moves the cursor of the line being typed with arrow keys and sends no click; a tap with text selected only drops the selection.

## Capabilities

### New Capabilities

- `terminal-touch`: what a tap on the terminal does on a touch device (the click it sends the pane, when a quick second tap sends none, and when it opens a link or moves the cursor instead).

### Modified Capabilities

- `terminal-focus`: «Opening a window leaves the on-screen keyboard as it was on a touch device» says a tap always brings up the keyboard; it now does only at the pane's live end.

## Impact

- Layers: `web` (`web/src/components/TerminalView.tsx`) and `server` only for `shared/` (a pure module with the tap's decision and the mouse report, tested from `server/src/`).
- No external service, no API, message or job payload, no environment variable and no data migration. The click travels as ordinary terminal input (`{ t: 'i', d }`) on the terminal websocket that already carries keys.
- Touch devices only: a computer's mouse is not affected.

## Non-goals

- Long press, drag scrolling and the selection handles stay as they are.
- No click when tmux's mouse is off: the tap then only brings up the keyboard, at the live end as everywhere else.
- Right or middle clicks, double taps as double clicks, and dragging with the mouse button held.
- Telling where Claude Code draws its sticky header: the tap clicks wherever it lands, as a computer's click does.
