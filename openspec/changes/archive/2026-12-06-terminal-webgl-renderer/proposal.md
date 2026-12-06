# Proposal

GitHub issue: [Issue #146 — Pintar el terminal con el renderer WebGL de xterm.js](https://github.com/SantiagoSchez/tmux-web-bridge/issues/146)

## Why

The panel's terminal paints with xterm.js's default DOM renderer. With a lot of output (a long Claude Code conversation, a `git log`, a build) it paints slower, and typing feels it too. xterm.js ships a WebGL renderer (`@xterm/addon-webgl`) that draws the same screen on a `<canvas>` with the GPU.

## What Changes

- The terminal of `TerminalView` loads `@xterm/addon-webgl` right after `term.open()` and paints with WebGL when the browser supports WebGL2, on a computer and on a phone.
- A browser without WebGL2 (loading the addon throws) keeps the DOM renderer, with no visible error.
- When the WebGL context is lost and not restored (a phone puts the tab in the background), the addon is disposed and the terminal goes on with the DOM renderer. WebGL is tried again when the page is in front (at once if it already is, else when it comes back); only 3 losses in a row, with less than a minute of WebGL between them, leave the terminal on the DOM.
- When the terminal is unmounted (a change of space), its WebGL context is released explicitly, so that switching spaces many times never reaches the browser's limit of live WebGL contexts.
- The decision of when to try WebGL is pure logic in `shared/`, tested from `server`.
- New dependency: `@xterm/addon-webgl` `^0.19.0` in `web/package.json`.

## Capabilities

### New Capabilities

- `terminal-renderer`: how the panel's terminal is painted (WebGL when the browser allows it, the DOM renderer otherwise) and how it falls back to and recovers from a lost WebGL context.

### Modified Capabilities

None. Selection, links and touch (`terminal-touch`, `terminal-links`) keep their requirements: the touch selection and the loupe read the box of `.xterm-screen` and the buffer, never rows of the DOM, and both exist under WebGL.

## Impact

- Layers: `web` (`web/src/components/TerminalView.tsx`, `web/package.json`) and `server` only for the test of the new `shared/` module (`shared/renderer.ts`, `server/src/renderer.test.ts`). No external service.
- Contracts: no HTTP, message, payload, data or environment variable change.
- UI: the same terminal, painted on a `<canvas>`. tmux's borders (`│`) are drawn by the renderer's own glyphs.
- The windows view is not affected: its thumbnails are HTML from `renderAnsi`, not xterm instances, and only one `TerminalView` is mounted at a time.

## Non-goals

- A setting to choose the renderer.
- The canvas or WebGPU renderers.
- Changing the windows view's thumbnails.
