# Proposal

GitHub issue: [#190 Plugin de Stream Deck para la ruta de estado](https://github.com/SantiagoSchez/tmux-web-bridge/issues/190).

## Why

`GET /api/status` (PR #187) already tells a program outside the panel which Claude Code panes wait for the owner, but nothing turns it into something seen at a glance. The Elgato Stream Deck app cannot refresh a key from a loose script (its shell actions run only on a press), so a plugin of our own is the one way to keep a key live, and keeping it in the repository lets it evolve with the route.

## What Changes

- A new layer, `stream-deck-plugin/`: a Stream Deck plugin written with Elgato's official Node.js SDK (`@elgato/streamdeck` 3.x, Stream Deck 7.1 or later), a pnpm workspace package beside `browser-extension/`, released with the hub: `.github/workflows/release.yml` packs `twb-stream-deck-vX.Y.Z.streamDeckPlugin` and attaches it to every GitHub release. It is installed by double-clicking that file; the host kit does not install it.
- The plugin keeps the hub's address and the read-only status token once, in its global settings, and asks `GET /api/status` once a second for all its keys, only while one of them is on screen. When the hub does not answer or refuses the token, every key says so.
- Four actions in the app's category **twb**:
  - **Claude esperando**: the panes that ask (🙋), want attention (💬) or finished unseen (✅), with colour, icon and count and the most urgent window's name, optionally only of one machine or one space. A short press opens the most urgent pane in the panel; a long press opens the next one, going through them.
  - **Tareas**: how many tasks the «Tareas» board holds in Inbox and in Doing; a press opens the board.
  - **Límites de Claude**: the 5-hour and weekly use of a chosen account, coloured by threshold.
  - **Máquina**: one machine per key, red when disconnected; connected, one or two values among CPU, memory, temperature and disk (CPU and memory by default) under its name.
- `GET /api/status` gains, additively, each connected machine's load (CPU, memory, temperature and main disk use) and each account's 5-hour and weekly limits (id, alias, plan, use and reset; no email), with the freshest of the hub's reading and the statuslines', the same numbers the panel's usage strip shows. **Contract**: `HubStatus` gets new optional fields; nothing is renamed or removed.
- The panel's web app manifest gains a launch handler, and the panel takes a link opened from outside (the plugin's, through Chrome's link capturing of the installed app) in the window already open, without reloading it.

## Capabilities

### New Capabilities

- `stream-deck-plugin`: the Stream Deck plugin: its connection to the hub, its four actions, what each key shows and what a press opens, and how it is released.
- `app-launch`: how the installed panel app takes a link to the panel opened from outside it.

### Modified Capabilities

- `status-api`: the status route also reports each machine's load and each account's limits.

## Impact

- **Layers**: a new layer `stream-deck-plugin` (`stream-deck-plugin/**`), registered in `.claude/ka.json` with its standards document, its test and typecheck commands, its changelog scope and the boundaries check; `server` (`server/src/status.ts`, `server/src/index.ts`, `shared/types.ts`, a new pure helper in `shared/` for the account limits the panel and the hub show); `web` (`web/src/components/LimitsBar.tsx` moves to that helper, `web/public/manifest.webmanifest`, the router's launch consumer).
- **API**: `HubStatus` gains `StatusMachine.load` and `HubStatus.accounts` (new types in `shared/types.ts`); the `README.md` section «Ruta de estado» documents them.
- **Release**: `.github/workflows/release.yml` builds, validates and packs the plugin with `@elgato/cli`, and attaches the `.streamDeckPlugin` to the release.
- **Dependencies**: `@elgato/streamdeck` (runtime of the plugin), `@elgato/cli` (dev, packing and validation). No dependency of the hub or the panel changes.
- **External services**: the Stream Deck app on the owner's computer (macOS or Windows); Chrome's link capturing of the installed app on that computer. The plugin talks only to the hub.

## Non-goals

- Actions that act on the hub (mute notifications, answer the pending question, launch an automation or a task): they need a token that can write, and will be designed separately.
- Shortcuts the Elgato app already covers with its «Atajo de teclado» action (open the board, find a window, dictation).
- A global «some machine is down» alert: each key is of one machine, so the owner leaves out the machines that are off most of the time.
- Linux: Elgato's app runs only on macOS and Windows. A Linux app that loads Stream Deck plugins (OpenDeck) may run it, but that is neither promised nor tested.
- Dials and touch strips (Stream Deck +): only keys.
- Publishing on the Elgato Marketplace, and installing or updating the plugin from the host kit.
- Opening the panel in an installed app of a browser other than Chrome: elsewhere the link opens in the default browser.
