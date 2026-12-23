# Design

## Context

See proposal.md for the motivation. What was checked on Claude Code 2.1.357 and tmux 3.8, in an isolated tmux 52 columns wide:

- A sideways wheel report (SGR mouse buttons 66, left, and 67, right) written by tmux's client reaches Claude Code, and each one scrolls the table under its cell by one column. The cell decides what scrolls.
- With `CLAUDE_CODE_HORIZONTAL_SCROLL=0` a table that does not fit shows as a list of «label: value» lines instead.

What the panel does today:

- `bindTouch` in `web/src/components/TerminalView.tsx` turns only the vertical part of a drag into synthetic `wheel` events for xterm.
- xterm.js 6 drops a `wheel` event whose `deltaY` is 0, and one with Shift, so no sideways gesture of a computer reaches the pane either.
- `Drawer.tsx` watches the drags from the edges of the screen in the capture phase and stops them before the terminal sees them, once they have moved 8px.

## Goals / Non-Goals

**Goals:** the decisions of the gesture (its direction, how many columns, what is written to the pane) are pure functions with tests; the component only carries them out.

**Non-Goals:** knowing whether the program under the finger can scroll sideways. The panel sends the steps, and a program that does not want them ignores them, as a real terminal does.

## Decisions

### D1. Sideways steps are written as SGR mouse reports, not as wheel events for xterm

`sideReports()` returns the reports and `TerminalView` sends them through `sendRaw`, as `clickReport` of `shared/tap.ts` does for a tap. The alternative, a synthetic `wheel` event with `deltaX`, is what xterm drops. tmux always asks its client terminal for the SGR encoding, so no other encoding is needed.

They are sent only while `term.modes.mouseTrackingMode` is not `none`, the same condition as a tap's click: with the mouse off, tmux would take them as typed text. With `mouse off` in tmux, a program that asks for the mouse itself, as Claude Code does, still turns that mode on and gets them.

### D2. A drag chooses its direction once

`dragAxis(dx, dy)` answers nothing until the finger has moved 10px, the distance the vertical drag already waited for, and then the direction it has moved more in. `bindTouch` keeps the answer until the finger lifts. Following both directions at once would shake a table sideways during every vertical drag, since a thumb moves in an arc.

### D3. The steps go to the cell where the drag started

Claude Code scrolls what is under the report's cell. The finger drifts a few rows during a sideways drag, so the current cell could leave the table halfway; the starting cell is what the owner put the finger on. On a computer the mouse does not move during the gesture, and the cell is the mouse's.

### D4. A sideways drag leaves the keyboard up

A vertical drag hides the on-screen keyboard, because the owner is reading back. Hiding it makes the terminal taller, which moves the rows: the starting cell of D3 would point at another row. A sideways drag keeps it. It does cancel the long press and drop the text selection, as a vertical one does, since the text under the selection moves.

### D5. The computer's gesture is read in xterm's custom wheel handler

`attachCustomWheelEventHandler` runs before xterm's own handling. `sideDelta()` gives the sideways distance in pixels of the event, or 0 when it moves more up and down; with Shift the larger of the two distances counts as sideways, since Firefox leaves it in `deltaY` and Chrome turns it into `deltaX`. When it is not 0, the handler adds it to what is left of the previous events, sends the whole columns, cancels the event (so that macOS's back gesture does not start) and answers `false`, which keeps xterm out. Otherwise it answers `true` and xterm scrolls as before. xterm ignores a wheel with Shift today, so nothing is lost there.

`takeColumns(px, width)` splits a distance into whole columns and what is left, for both the finger and the wheel. `carriedPx(rest, delta)` drops what the wheel left when the gesture reverses or an event moves nothing sideways, so an old rest never counts for a new gesture.

## Risks / Trade-offs

- [An old tmux takes any wheel button but «up» as a wheel down, so a sideways drag in its copy mode could scroll down] → from memory of tmux's source, not checked against an old version; the drag has to be sideways and in copy mode, and it moves the view, not data. Accepted.
- [A sideways drag in a program that ignores it does nothing, where before its vertical drift scrolled a little] → the owner lifts the finger and drags again.
- [A drag that starts within 36px of a side of the screen (`EDGE` of `Drawer.tsx`) opens a drawer instead of scrolling the table] → the drawers keep that strip, as today.
- [Claude Code may change how it answers the sideways wheel] → the reports are the standard ones a terminal sends, so the panel stays as good as any terminal.
