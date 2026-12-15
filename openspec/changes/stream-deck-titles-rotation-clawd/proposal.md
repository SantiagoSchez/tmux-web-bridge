# Proposal

GitHub issue: [#193](https://github.com/SantiagoSchez/tmux-web-bridge/issues/193)

## Why

The Stream Deck keys draw their own image, so the «Title» field the Stream Deck app offers on every key does nothing today: the owner cannot rename a key («Mac» instead of the machine's long name, «Cola» instead of «Tareas»). The limits key follows one account only, so seeing every account takes a key each. A press opens the panel in a browser tab when the panel app was installed with a Chromium browser that does not capture links coming from another program (Brave, the owner's), which defeats the point of jumping straight to a pane. And the owner wants a lighter key: Claude Code's mascot, Clawd, animated after what the panes are doing.

## What Changes

- Every key reads the title the owner types in the Stream Deck app's «Title» field and draws it in place of its own label: the machine's name on «Máquina», «Tareas» on «Tareas», the account's alias on «Límites de Claude». «Claude esperando», which has no label, draws it small above the count. An empty title keeps today's label.
- The account picker of «Límites de Claude» gains «Todas»: the key then shows every account of the hub in turn, a new one every 5 seconds, each by its alias.
- A new key action, «Clawd» (`dev.twb.status.clawd`): a pixel-art Clawd, animated while the key is on screen, whose animation follows the panes: at work while a pane is busy, calling while a pane waits for the owner, asleep when no Claude does anything. A press opens the panel. It reads the same status as the other keys: no new request.
- A plugin-wide setting, «Abrir en», next to the hub's address and token: «Navegador» (today's behaviour, the default) or «App instalada». With «App instalada», a press opens a `web+twb:` link, which the operating system hands to the installed panel app.
- The panel's web app manifest registers the `web+twb` protocol, and the panel, launched through it, goes to the place the link names, in the window already open.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `stream-deck-plugin`: the keys draw the owner's title; the limits key can rotate through every account; a fifth action, «Clawd»; the keys can open the panel through the `web+twb` protocol.
- `app-launch`: the installed app takes a `web+twb:` link as it takes a link to its own address.

## Impact

- Layers: `stream-deck-plugin` (keys, actions, manifest, property inspector pages, README), `web` (`public/manifest.webmanifest`, `src/launch.ts`), `server` through `shared/panel-links.ts` (where a launch goes, tested from `server`).
- Contracts: no HTTP route or payload changes. The plugin's stored settings gain the global `openIn` and the account value `*` («Todas»); both default when missing, so settings saved by 1.44.0 load as they are. The web app manifest gains `protocol_handlers`, which a browser applies when it installs or updates the app.
- External services: the Stream Deck app (title events, a new action UUID), the operating system's handler for the `web+twb` scheme, registered by the Chromium browser that installed the panel app.

## Non-goals

- Drawing the title with the font, size, colour or position the owner picks in the Stream Deck app: the key keeps its own style.
- Choosing which accounts «Todas» rotates through, or its pace.
- Safari web apps and Firefox, which do not register web app protocol handlers.
- Telling apart several hubs installed as apps in the same browser: `web+twb:` opens whichever the browser registered.
