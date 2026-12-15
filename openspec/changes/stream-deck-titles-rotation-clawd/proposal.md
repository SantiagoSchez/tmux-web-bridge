# Proposal

GitHub issue: [#193](https://github.com/SantiagoSchez/tmux-web-bridge/issues/193)

## Why

The Stream Deck keys draw their own image, so the «Title» field the Stream Deck app offers on every key competes with the key's own label: the owner cannot rename a key («Mac» instead of the machine's long name, «Cola» instead of «Tareas») and place, colour and size that name as the app allows. The limits key follows one account only, so seeing every account takes a key each. A press on a machine key opens the panel's home instead of that machine. A press opens the panel in a browser tab when the panel app was installed with a Chromium browser that does not capture links coming from another program (Brave, the owner's), which defeats the point of jumping straight to a pane. Opening a project's space from the Stream Deck takes the panel, its machine, «Nuevo espacio» and the folder, every time. And the owner wants the Claude key livelier: Claude Code's mascot, Clawd, animated after what the panes are doing, with the count of the panes that wait.

## What Changes

- The owner's title is the Stream Deck app's own («Mostrar título»), drawn by the app with the font, size, colour and position the owner picks. While a key's title is set and shown, the key leaves out its own label: the machine's name on «Máquina», «Tareas» on «Tareas», the account's alias on «Límites de Claude» set to one account. It keeps its values. The plugin draws no title itself.
- The account picker of «Límites de Claude» gains «Todas»: the key then shows every account of the hub in turn, a new one every 5 seconds, each by its alias. A press moves it to the next account at once; with one account chosen, a press opens the panel as today.
- A press on «Máquina» opens the first window of that machine's first space, in the panel's order. The status route gives each connected machine that link, as a new field; with an older hub, or a machine with no window, the press opens the panel's home as today.
- «Claude esperando» shows Clawd, in pixel art, animated while the key is on screen: calling over the most urgent state's colour, with the count in a badge and the window name below, while panes wait; at work while one of its panes is busy; asleep otherwise. It replaces the state icon and the «0» at rest. It reads the same status as the other keys: no new request.
- A fifth key action, «Atajo» (`dev.twb.status.shortcut`): it is set to a machine and one of that machine's folders of «Nuevo espacio» (a subfolder, for a folder with subfolders), and shows the folder's name and the machine's. A press opens the folder's space on that machine, running the machine's command, or goes to it when it is already open, as «Nuevo espacio» does. The plugin's token stays read-only: the key opens a panel link, and the panel, with the owner's session, opens the space. The status route lists each machine's folders, as a new field, for the key's picker.
- The hub's address, the token and «Abrir en» survive a reinstall of the plugin: the Stream Deck app deletes a plugin's global settings with it, so the plugin also keeps them in a file of the owner's own folder (`twb/stream-deck.json` under `~/Library/Application Support`, `%APPDATA%` on Windows), readable only by the owner, and takes them from there when it starts with none.
- A plugin-wide setting, «Abrir en», next to the hub's address and token: «Navegador» (today's behaviour, the default) or «App instalada». With «App instalada», a press opens a `web+twb:` link, which the operating system hands to the installed panel app.
- The panel's web app manifest registers the `web+twb` protocol, and the panel, launched through it, goes to the place the link names, in the window already open.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `stream-deck-plugin`: the keys leave their label to the owner's title; the limits key can rotate through every account, by itself and on a press; the machine key opens its machine; the Claude key shows Clawd; the keys can open the panel through the `web+twb` protocol.
- `status-api`: each connected machine carries the link of its first window, and every machine its folders of «Nuevo espacio».
- `app-launch`: the installed app takes a `web+twb:` link as it takes a link to its own address; a panel link can open a folder's space.

## Impact

- Layers: `stream-deck-plugin` (keys, actions, manifest, property inspector pages, README), `server` (`status.ts`: the machine's link; `shared/types.ts`; `shared/panel-links.ts`: where a launch goes, tested from `server`), `web` (`public/manifest.webmanifest`, `src/launch.ts`, `src/router.ts` and a module that opens a folder's space from a link).
- Contracts: `GET /api/status` gains the optional fields `link` and `folders` on each machine; no field is renamed or removed, so its other readers are unaffected. The plugin's stored settings gain the global `openIn` and the account value `*` («Todas»); both default when missing, so settings saved by 1.44.0 load as they are. The keys' manifest state shows the title by default. The web app manifest gains `protocol_handlers`, which a browser applies when it installs or updates the app.
- External services: the Stream Deck app (title events and their «Mostrar título»), the operating system's handler for the `web+twb` scheme, registered by the Chromium browser that installed the panel app.

## Non-goals

- Moving the key's values out of the way of the title: the owner places the title where it fits (top, middle or bottom).
- Choosing which accounts «Todas» rotates through, or its pace.
- Safari web apps and Firefox, which do not register web app protocol handlers.
- Telling apart several hubs installed as apps in the same browser: `web+twb:` opens whichever the browser registered.
- A separate Clawd key: the mascot lives on «Claude esperando».
- Choosing, from the «Atajo» key, a worktree or a new folder: it opens the folder itself, as «Nuevo espacio» does for a folder that is not a repository.
- Listing a folder's subfolders in the key's picker: the hub reads them from the machine, which the status route never asks; the key takes the subfolder's name as text.
