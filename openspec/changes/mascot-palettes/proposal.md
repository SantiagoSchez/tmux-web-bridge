# Proposal

GitHub issue: [#219 Paletas de color para las mascotas, por espacio](https://github.com/SantiagoSchez/tmux-web-bridge/issues/219)

## Why

With several spaces open, every Clawd and every Antigravity mascot looks the same, so the owner cannot tell at a glance which space a waiting agent belongs to. Letting each space pick one of a fixed set of colour palettes for its mascots makes the space recognisable wherever its mascots appear: the side tree, the tabs, «Pendientes», the grid, the ⌘K palette and the Stream Deck key.

## What Changes

- 20 fixed, numbered mascot palettes in `shared/mascots.ts`. Palette 1 is today's colours. Each number has a version for each mascot: Clawd changes its body colour, and on dark bodies its eyes; Antigravity changes the gradient of its arch (five stops from the left foot over the top to the right foot) and its eyes. Tools (hammer, anvil), bubbles, shadows, particles and the state colours do not change.
- Each space (a tmux session) has one palette number, 1 when none was chosen. The hub keeps the choice in its settings, per machine and space name, so it survives a reboot of the machine when the space comes back with its name.
- The space menu (and the window menu of a one-window space) gains «Colores de las mascotas», which opens a dialog with the 20 palettes, each with its number, name and both mascots drawn in it, the current one marked. A tap applies it to every device.
- Renaming a space while the hub runs, from the panel or with tmux's own key, carries its palette to the new name, also when the machine was disconnected and the hub sees the new name on reconnection.
- Every mascot the panel draws for a pane, window or space uses its space's palette. The agent selector of a launch, which belongs to no space, keeps palette 1.
- Contract: `HubSettings` gains `mascotPalettes`; a new `ClientMessage` `{ t: 'spacePalette', host, session, palette }` sets one entry; `StatusPane` of `GET /api/status` gains `palette` (an added field, not breaking).
- The Stream Deck «Agente esperando» key draws the pane it shows in that pane's palette, palette 1 when the hub does not give one or when it shows its default mascot asleep.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-mascots`: new requirements for the space's palette (the 20 palettes, the space's choice applied to every mascot of the space, the chooser in the space menu, persistence across devices, reboots and renames).
- `status-api`: the pane listed by `GET /api/status` carries its space's palette.
- `stream-deck-plugin`: the «Agente esperando» key draws the pane's mascot in the pane's palette, and keeps palette 1 with an older hub and for its default mascot asleep.

## Impact

- Layers: `server` (with `shared/`: `shared/mascots.ts`, a new `shared/mascot-palettes.ts`, `shared/types.ts`, `server/src/settings.ts`, `server/src/index.ts`, `server/src/status.ts`), `web` (`Mascot.tsx`, every caller of `StateIcon`, `menus.ts`, `state.ts`, `Dialogs.tsx`, `styles.css`) and `stream-deck-plugin` (`keys.ts`, `svg.ts`). `host-kit` and `browser-extension` do not change.
- Contract changes: a new `HubSettings` field `mascotPalettes` stored in `data/settings.json` (an older file loads with no palettes, no migration); a new websocket `ClientMessage` `spacePalette`; a new `StatusPane.palette` field in `GET /api/status`, documented in the README's «Ruta de estado».
- No new environment variable, no external service.

## Non-goals

- Free or editable palettes: only the 20 fixed ones.
- A different palette for each mascot inside one space: the space holds one number for both.
- The tmux status bar, the page title, the favicon and the notifications keep their emojis.
- Keeping the palette of a space renamed while the hub was down: the choice goes by name, so such a space loses it, and a new space with the name of one that had a palette inherits it.
