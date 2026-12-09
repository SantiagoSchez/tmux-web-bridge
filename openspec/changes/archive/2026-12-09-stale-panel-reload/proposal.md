# Proposal

GitHub issue: [Issue #176](https://github.com/SantiagoSchez/tmux-web-bridge/issues/176).

## Why

The panel installed as an app on Android keeps running an old build after the hub is updated. The footer shows the hub's new version, which arrives over the websocket, while the screens are those of a build several releases older; a normal Chrome tab on the same phone shows the new build. The hub serves `index.html` with `Cache-Control: no-cache`, and Chrome may reuse such a copy without asking the hub again when it restores a page, as the installed app does with its own; only `no-store` forbids that. The stale copy names the hashed files of the old build, which are still cached as immutable, so the whole old panel comes back. Clearing the app's cache in Android's settings does not touch Chrome's cache, and swiping the app away does not either.

## What Changes

- The hub serves the panel's shell (`index.html`, `sw.js`, `manifest.webmanifest`) with `Cache-Control: no-store`, so no browser keeps a copy of it to reuse. The hashed files under `assets/` stay `public, max-age=31536000, immutable`; the other public files (fonts, icons) stay `no-cache`.
- The panel checks that it runs the build the hub serves. Each time its websocket to the hub opens (the first time and after every reconnection, as a hub restart is when a new build arrives), it asks the hub for the shell without any cache and compares the built files that shell names with those its own page named when it loaded.
- When they differ, the panel loads itself again: at once if the check ran on the first connection after the page loaded, otherwise the next time the page goes to the background (or at once if it already is). It never reloads while the owner has something to lose (a file tab with unsaved changes, an open dialog or panel, the focus in a text field other than the composer and the terminal), and it never reloads again for the build it last reloaded for, so a hub that keeps serving another build cannot start a reload loop.
- A shell that names no built file (the development server, an error page) or a failed request changes nothing.

No contract changes: no API payload, websocket message, stored data or environment variable changes.

## Capabilities

### New Capabilities

- `panel-build`: the panel a device shows is the build the hub serves: how the hub lets browsers cache the panel's files, and how the panel finds and replaces a build that is not the hub's.

### Modified Capabilities

None.

## Impact

- Layers: `server` (the cache headers of the static panel in `server/src/index.ts`, decided by a new pure module with its test; the comparison of two shells in `shared/`, tested from `server/src`) and `web` (the check in `web/src/main.tsx` or a module of its own, hooked to the app websocket's open in `web/src/ws.ts`, reading `editedTabs` of `web/src/windowTabs.ts` and the `dialog`, `sheet` and `taskLayer` signals of `web/src/state.ts`).
- External services: none.
- A phone that already holds the stale copy runs old code without the check: it needs one manual clear of Chrome's cached files (Chrome › Ajustes › Privacidad y seguridad › Borrar datos de navegación › Archivos e imágenes almacenados en caché). From then on the hub's headers and the check keep it current. The changelog entry says so.

## Non-goals

- An offline cache or any fetch handling in the service worker.
- A notice or a button to reload by hand: the reload is automatic, under the conditions above.
- Comparing the hub's version number (`VERSION`) with the panel's: a branch deployed for a trial keeps the release's version while its build changes, so the version cannot tell two builds apart.
