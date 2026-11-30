# Proposal

## Why

The attach (📎) and dictation (🎤) buttons live in different places on each device: on a phone they are the first two keys of the scrolling key bar, on a computer the 🎤 sits in a bar of its own above the terminal and there is no 📎 at all. Putting both over the terminal, in its bottom right corner, keeps them next to where the owner writes to Claude Code, the same on every device, and frees two places of the key bar. Requested in [Issue #95](https://github.com/SantiagoSchez/tmux-web-bridge/issues/95).

## What Changes

- The 📎 and 🎤 buttons float over the window's terminal, in its bottom right corner, on a phone (above the key bar) and on a computer, half transparent until pointed at or pressed.
- The 📎 shows only on a pane that runs Claude Code. The 🎤 shows on any pane (Claude Code, a shell or any other program), as long as dictation is on. Both hide while the pane is scrolled back (tmux's copy mode or the terminal's own scrollback), where the page buttons already take that corner, except the 🎤 of a dictation of that pane in progress, which stays beside them so it can be stopped or discarded.
- A touch that starts on the 📎 or the 🎤 is theirs: sliding from them near the screen's edge does not open the scratchpads.
- On a computer, the 🎤 leaves the bar above the terminal, which goes away; the dictation shortcut does not change. A computer gains the 📎.
- **BREAKING (stored settings)**: 📎 and 🎤 stop being buttons of the key bar. The default bar loses them, Ajustes › Teclas no longer offers them, and a key bar the hub has saved drops them when it is read; a label the owner gave them in the bar is lost. The owner chose this over keeping them in the bar.
- The 🎤 no longer takes a label from the key bar: idle, it always shows 🎤.

Layers: `web` (the buttons, the terminal view, the window view, Ajustes › Teclas) and `server` (`shared/keybar.ts`, the key bar the hub stores and sanitises). No external service is touched.

Contracts: no API endpoint, websocket message or job payload changes shape. The hub's settings file and the `settings` broadcast carry a `keybar` whose buttons can no longer be of kind `attach` or `mic`; a saved bar with them is sanitised on read, without a migration step.

## Non-goals

- Moving other keys of the key bar, or the page buttons of copy mode, out of where they are.
- Letting the owner choose the corner, hide the buttons or give them labels.
- Changing what attaching or dictating does (uploads, recording modes, sending with Enter).
- Detecting the input box Claude Code draws in the terminal to place the buttons next to it: the panel only sees the terminal's cells.

## Capabilities

### New Capabilities

- `terminal-buttons`: the buttons that float over a window's terminal, where they sit, and on which panes and in which states each one shows.

### Modified Capabilities

- `dictation-button`: the transcribing indicator no longer falls back to a label set in the key bar; idle, the button always shows 🎤.

## Impact

- `web/src/components/TerminalView.tsx`: renders the floating 📎 and 🎤 and drops the key bar's `attach` and `mic` cases.
- `web/src/components/WindowView.tsx`: drops the bar with the 🎤 above the terminal.
- `web/src/components/Mic.tsx`, `web/src/components/Attach.tsx`: used as floating buttons; the `label` prop goes.
- `web/src/components/KeybarSettings.tsx`: no longer offers 📎 and 🎤.
- `web/src/styles.css`: the floating buttons' look and place.
- `shared/keybar.ts`: `SPECIALS` loses `attach` and `mic`, `DEFAULT_KEYBAR` loses them, and `sanitizeKeybar` drops them from saved bars; with its tests in `server/src/keybar.test.ts` and `server/src/settings.test.ts`.
- A shared rule for «this pane runs Claude Code» used by the 📎 (in `shared/`, tested from `server/`).
- Documentation: the feature catalogue (new area, and the dictation button's section), the README's line on the key bar and dictation if it places the buttons, and a changelog entry.
