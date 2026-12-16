# Proposal

GitHub issue: [#204](https://github.com/SantiagoSchez/tmux-web-bridge/issues/204)

## Why

A space with a single window shows in the list as one row that is both. That row puts the space's name in the large, bold place and the window's name in the small line after it, and only when the two differ; the header of that window, once open, does the same. The window's name is the one that changes with the work (the title Claude Code gives its window, a name set by hand), so it is the one the owner needs to read at a glance, while the space's name rarely changes and mostly repeats the folder.

## What Changes

- The row of a one-window space in the list shows the window's name in the large place, with the mark of a pinned name when it has one. In the detailed list the space's name starts the second line, before the branch or folder, so a long window name never hides it; in the condensed list it leads the small line after the window's name.
- The header of that window shows the window's name as its title and the space's name in the line under it, before the machine's name.
- When the window and the space have the same name, the name shows once, in the large place.
- When tmux names the window on its own (a shell's «zsh», or «[tmux]» while scrolled back), the space's name keeps leading, so a list of shells does not become a column of «zsh». The hub reads that from tmux and sends it with each window.
- The window's menu «⋯» and the palette name a one-window space the same way, and the «tmux» tab's tooltip shows the window's name, as `window-tabs` already requires.
- Nothing else of the row changes: its number, its icon, its buttons and their accessible names, the drag of the space, its tooltip, and a space of several windows.

## Non-goals

- The tooltip of the row (`window-details`) keeps showing the space's full name above the window's details.
- The grid of open windows keeps its tiles as they are: they already show both names.
- A space of several windows, and the setting that turns one-window rows off, are unchanged.

## Capabilities

### New Capabilities

- `one-window-spaces`: how the list and the window header present a space that has a single window, shown as one row.

### Modified Capabilities

None.

## Impact

- Layer `web`: `web/src/components/Tree.tsx` (`SoloSession`, `WhereLine`), `web/src/components/WindowView.tsx` (the header and the tab row), `web/src/menus.ts` (`windowMenu`), `web/src/components/Palette.tsx` and `web/src/styles.css`.
- Layer `server`: the poll of `server/src/host.ts` reads tmux's `automatic-rename` window option; the rule in `shared/space-names.ts`, tested from `server/src/space-names.test.ts`.
- Contract: `WindowInfo` (`shared/types.ts`) gains `autoName: boolean`, sent in the websocket's hosts state. The change is additive; only `web` reads it.
- No API, stored data or environment variable changes. No external service is touched.
