# Proposal

GitHub issue: [#147 Redimensionar las columnas laterales y barras de scroll propias](https://github.com/SantiagoSchez/tmux-web-bridge/issues/147)

## Why

On a wide screen the list on the left (340 px) and the scratchpads on the right (320 px) have a fixed width: the owner can only fold them into a 56 px strip. Long window names get cut, and on a large monitor the columns cannot take the room that is spare. The panel's scrollbars are the browser's own, which in the dark theme stand out against the Catppuccin colours.

## What Changes

- Each side column gets a draggable edge on its inner side (the list's right edge, the scratchpads' left edge). Dragging it changes the column's width between a minimum and a maximum, and the window in the middle never gets narrower than it does today at the narrowest wide screen.
- The width is kept on each device, as the folding already is. A double click on the edge brings back the default width.
- Dragging below half the minimum folds the column into its existing strip, as ⌘B and ⌘. do; dragging the strip's edge outwards unfolds it at the width the pointer reaches.
- The edge is a keyboard-operable separator: it takes focus, the arrow keys change the width, and it has a Spanish accessible name.
- While a column is being dragged, the terminal waits to fit itself to the new size until the drag ends, so tmux gets one resize instead of one per pause.
- The panel's scrollbars are themed in CSS: thin, with a rounded thumb in each theme's colours that darkens on hover, in Chrome, Firefox and Safari. Phones keep their system overlay scrollbar, the strips that already hide their scrollbar keep hiding it, and the terminal keeps the scrollbar xterm draws.

## Capabilities

### New Capabilities

- `side-columns`: the width of the list and scratchpads columns on a wide screen: dragging, limits, folding by dragging, keyboard control, reset and per-device memory.
- `panel-scrollbars`: how the panel's scrollable areas draw their scrollbars in each theme and on each kind of device.

### Modified Capabilities

None. The folding requirements of `scratchpads` and `keyboard-shortcuts` keep their behaviour: folding by dragging is one more way into the same folded state.

## Impact

- Layers: `web` (layout in `web/src/components/App.tsx`, a new resize edge component, `web/src/prefs.ts`, `web/src/components/TerminalView.tsx`, `web/src/styles.css`) and `server`/`shared` only for the pure width logic (`shared/column-width.ts`, tested from `server/src/column-width.test.ts`). No external service.
- Contracts: none. No HTTP endpoint, websocket message, hub setting or environment variable changes. Two new per-device preferences in `localStorage` (`listWidth`, `padsWidth`); a device without them uses the defaults.
- Dependencies: none added.

## Non-goals

- Resizing on phones or narrow screens: the drawers keep their width.
- A JavaScript scrollbar component, or auto-hiding scrollbars on a computer.
- Restyling the terminal's scrollbar, which xterm draws itself.
- Sharing the widths between devices through the hub.
- Resizing other panels (the file viewer, the sheets, the «Tareas» board columns).
