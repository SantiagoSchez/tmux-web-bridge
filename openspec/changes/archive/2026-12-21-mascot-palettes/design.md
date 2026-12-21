# Design

## Context

See proposal.md for the motivation and specs/ for the behaviour.

- The mascots' poses are built once in `shared/mascots.ts` and drawn by two clients: the panel (`web/src/components/Mascot.tsx`, inline SVG) and the Stream Deck plugin (`stream-deck-plugin/src/svg.ts`, an SVG string per key). Both read `mascotPose(agent, state)`; the panel also reads `mascotRestPose(agent)` for the agent selector.
- A pose's frames hold `body` and `eyes` shapes. A shape's `fill` is either a literal colour or a theme token (`@state`, `@ink`, `@shadow`, `@spark`, `@drop`, `@limb`) that each client resolves. Clawd's body is the literal `#d97757` and its eyes `#232634`. Antigravity's arch is `ARCH_MAP`, a grid of about 25 xterm256 colours stamped (scaled, moved) into each frame, with eyes `#232634` too. Bubbles and particles use tokens or their own literals.
- A space is a tmux session. `SessionInfo` carries `id` (`$n`), `name` and `created`; `id` plus `created` tells a session apart from one of a later tmux server.
- `SettingsStore` (`server/src/settings.ts`) keeps `HubSettings` in `data/settings.json`, sends every change to every panel as `{ t: 'settings' }`, and has dedicated methods (`mute`, `setBrowserExtension`, `forgetHost`) for values that must not travel in the generic `update()` patch.
- `GET /api/status` is built by `hubStatus()` (`server/src/status.ts`) from the panel's tree; its README section «Ruta de estado» documents the payload, and the Stream Deck plugin is its only consumer in the repository.

## Goals / Non-Goals

**Goals:**

- One source for the 20 palettes and the recolouring, shared by the panel, the hub and the plugin, so the three draw the same colours.
- No extra work per render: a recoloured pose is built once per agent, state and palette.
- A palette choice that reaches every device at once and survives a machine restart and a rename seen by the hub.

**Non-Goals:**

- Recolouring through CSS variables or SVG filters: the plugin renders outside a browser stylesheet, and a filter cannot map a gradient to another.
- Changing the theme tokens: bubbles, shadows, limbs and particles stay as they are in both themes.

## Decisions

### D1. The palettes live in a new `shared/mascot-palettes.ts`

**Context.** `shared/mascots.ts` already holds 874 lines of pose drawing. The palette table, the colour maths and the lookup of a space's palette are data and pure functions that the hub's status route and the panel also need without the poses.

**Decision.** `shared/mascot-palettes.ts` exports `MASCOT_PALETTES` (20 entries: `name`, `claude: { body, eye }`, `agy: { stops: [5 colours], eye }`; entry 1 is the identity), `PALETTE_COUNT = 20`, `isPalette(n)`, `paletteName(n)`, `spacePalette(palettes, hostId, sessionName): number` (1 when absent), and `gradientAt(stops, u)`, which interpolates the five stops in OKLab at position `u` in 0..1. `shared/mascots.ts` imports it and adds the recolouring of poses (D2). The approved colours are those of the sample page the owner accepted («Valen tal cual»):

| n | Name | Clawd body | Clawd eye | Antigravity stops (left foot → top → right foot) | Antigravity eye |
|---|---|---|---|---|---|
| 1 | Original | `#d97757` | `#232634` | today's arch, unchanged | `#232634` |
| 2 | Fuego | `#e8452c` | `#232634` | `#ffd23f` `#ff9f1c` `#ff5e2b` `#d62828` `#9d0208` | `#232634` |
| 3 | Océano | `#2a9df4` | `#232634` | `#90e0ef` `#48cae4` `#00b4d8` `#0077b6` `#023e8a` | `#232634` |
| 4 | Bosque | `#4caf50` | `#232634` | `#d8f3dc` `#95d5b2` `#52b788` `#2d6a4f` `#1b4332` | `#232634` |
| 5 | Lavanda | `#a78bfa` | `#232634` | `#f3e8ff` `#d8b4fe` `#c084fc` `#9333ea` `#6b21a8` | `#232634` |
| 6 | Chicle | `#f472b6` | `#232634` | `#ffe4f1` `#fbcfe8` `#f472b6` `#db2777` `#9d174d` | `#232634` |
| 7 | Limón | `#e5d13a` | `#232634` | `#fff9c4` `#fff176` `#ffeb3b` `#fbc02d` `#f57f17` | `#232634` |
| 8 | Menta | `#5eead4` | `#232634` | `#ccfbf1` `#99f6e4` `#2dd4bf` `#0d9488` `#115e59` | `#232634` |
| 9 | Medianoche | `#3b4a8c` | `#e6e9ff` | `#a5b4fc` `#6366f1` `#4338ca` `#312e81` `#1e1b4b` | `#e6e9ff` |
| 10 | Carbón | `#4a4a4a` | `#f5f5f5` | `#d4d4d4` `#a3a3a3` `#737373` `#525252` `#262626` | `#f5f5f5` |
| 11 | Nieve | `#f1f5f9` | `#232634` | `#ffffff` `#f1f5f9` `#e2e8f0` `#cbd5e1` `#94a3b8` | `#232634` |
| 12 | Atardecer | `#ff7e5f` | `#232634` | `#feb47b` `#ff7e5f` `#eb5e83` `#a4508b` `#5f0a87` | `#232634` |
| 13 | Aurora | `#34d399` | `#232634` | `#a7f3d0` `#34d399` `#22d3ee` `#818cf8` `#c084fc` | `#232634` |
| 14 | Cobre | `#b87333` | `#232634` | `#f6d5b0` `#e0a96d` `#b87333` `#8c4a1f` `#5a2e12` | `#232634` |
| 15 | Oro | `#d4af37` | `#232634` | `#fff1a8` `#f5d76e` `#d4af37` `#a67c00` `#6b4f00` | `#232634` |
| 16 | Cereza | `#c2185b` | `#fff0f5` | `#ff8fab` `#fb6f92` `#e11d48` `#9f1239` `#5c0a24` | `#fff0f5` |
| 17 | Neón | `#39ff14` | `#232634` | `#00f5d4` `#00bbf9` `#9b5de5` `#f15bb5` `#fee440` | `#232634` |
| 18 | Pastel | `#ffb5a7` | `#232634` | `#cdb4db` `#ffc8dd` `#ffafcc` `#bde0fe` `#a2d2ff` | `#232634` |
| 19 | Desierto | `#c19a6b` | `#232634` | `#e9d8a6` `#ee9b00` `#ca6702` `#bb3e03` `#9b2226` | `#232634` |
| 20 | Hielo | `#9fd8ef` | `#232634` | `#e0fbfc` `#c2dfe3` `#9db4c0` `#5c6b73` `#253237` | `#232634` |

**Consequences.** The table has one home; tests of the maths do not need to build poses.

### D2. `mascotPose` and `mascotRestPose` take a palette and memoise the recoloured pose

**Context.** The panel draws dozens of mascots and re-renders them often; the plugin redraws a key at every frame.

**Decision.** `mascotPose(agent, state, palette = 1)` and `mascotRestPose(agent, palette = 1)` return the existing pose object for palette 1 or an unknown number, and otherwise a copy whose frames' `body` and `eyes` shapes have their literal `fill` mapped, cached in a `Map` keyed by `agent:state:palette`. Tokens, particles and the bubble are left as they are. The mapping:

- Clawd: `#d97757` becomes the palette's `claude.body`, `#232634` its `claude.eye`; every other literal (hammer, anvil) stays.
- Antigravity: each colour of `ARCH_MAP` gets a position `u` along the arch, computed once at load as the mean, over the cells of that colour, of `1 - atan2(10 - (row + 0.5), (col + 0.5) - 6) / π` (0 the left foot, 0.5 the top, 1 the right foot), and becomes `gradientAt(agy.stops, u)`; `#232634` becomes `agy.eye`; every other literal stays.

Shapes are not merged again after recolouring: two neighbouring rectangles that end up the same colour stay two rectangles.

**Alternatives.** Recolouring in each client at paint time would duplicate the mapping in the panel and the plugin and run it on every render. Building 20 sets of poses at load would cost memory for palettes nobody uses.

### D3. The hub keeps `mascotPalettes` by machine and space name, set by its own message

**Context.** The choice must reach every device and survive a machine restart, when tmux ids start over but continuum brings the spaces back with their names.

**Decision.** `HubSettings.mascotPalettes: Record<string, Record<string, number>>` (machine id, then space name, then 2..20; palette 1 is stored as no entry). The panel sends `{ t: 'spacePalette'; host: string; session: string; palette: number }`, `session` being the space's name. `spacePaletteChoice(msg, knownHost)` of `server/src/mascot-palette-renames.ts` gives `{ host, session, palette }` only when `knownHost(host)` holds, `session` is a non-empty string of at most 256 characters and `isPalette(palette)`, and null otherwise; the `/ws` handler of `index.ts` passes `hosts.has` and calls `settings.setSpacePalette(host, session, palette)` with what it gives, which saves and emits `change` as `mute` does. `update()` ignores `mascotPalettes`, and loading sanitises it (entries with a non-empty name and a number in 2..20 kept, the rest dropped). The maps are written as own properties, so a space named `__proto__` keeps its entry across a reload and a rename. `forgetHost` drops the machine's entry.

**Alternatives.** The generic `{ t: 'settings' }` patch would replace the whole map, so two devices choosing at the same time would undo each other. A tmux option on the session (`@space_palette`, like `@space_num`) would survive neither a continuum restore nor a machine without the current kit, and would need a kit update and an SSH write per choice.

**Consequences.** A palette change goes through the settings `change` listener, which also refreshes every host as any settings change does. A new space with the name of one that had a palette inherits it (recorded as a non-goal).

### D4. The hub carries a palette across a rename it sees in two consecutive snapshots

**Context.** A space can be renamed from the panel (`renameSession` action) or with tmux's own key (`prefix R`, `host-kit/tmux.conf`). Both change the name and keep `id` and `created`.

**Decision.** A pure function `renamedSpaces(before: SessionInfo[], after: SessionInfo[]): { from: string; to: string }[]` in `server/src/mascot-palette-renames.ts` pairs sessions by `id` and `created` and lists those whose name changed. A `SpaceRenames` tracker in the same module keeps each machine's last connected snapshot, also across a disconnection; its `see(info)` takes a machine's new `HostInfo` and gives the pairs since the last connected one (none for a snapshot that is not connected, or for the first). The host `change` listener in `index.ts` only calls it and passes every pair of that snapshot at once to `settings.renameSpacePalettes(host, pairs)`. That method builds the machine's new map from its entries before the snapshot: each renamed space takes the palette its old name had (or none), a name no renamed space left keeps its own, and it saves once. Applying the pairs one by one would let a chain (`a→b`, `b→c`) or a swap overwrite a palette that has yet to move.

Keeping the tracking and the message check in that module, not in `index.ts`, lets `node:test` cover a rename across a disconnection and every invalid choice.

**Alternatives.** Moving the entry inside the `renameSession` action handler covers only the panel's rename and needs the old name before the action and the sanitised new name after it.

**Consequences.** A rename made while the machine is disconnected is caught when it reconnects, since the snapshot outlives the disconnection; a new tmux server changes `created`, so it never pairs with the old one. A rename made while the hub itself is down is missed and the palette stays under the old name (a non-goal): the snapshot lives in memory.

### D5. The status route gives each pane its space's palette

**Decision.** `StatusPane` gains `palette: number`, always present (1 when the space chose none). `hubStatus()` takes the palettes map as a new last parameter and sets it with `spacePalette(palettes, host.id, session.name)`. It is an added field, as the route's convention allows; the README's «Ruta de estado» documents it.

### D6. The panel resolves the palette at each call site from `hubSettings`

**Decision.** `Mascot` and `StateIcon` gain an optional `palette` prop (default 1) passed to `mascotPose`. A helper `spacePaletteOf(hostId, sessionName)` in `web/src/state.ts` reads `hubSettings.value?.mascotPalettes` through `spacePalette`. Every caller of `StateIcon` has the host and the session at hand or reaches them (`findWindow` returns the session; `pending` entries carry it; the hover tip finds it) and passes the palette. `AgentPicker` passes nothing, so palette 1. The SVG's `key` stays `agent:state`: a palette change only changes fills, which does not put the frames out of step.

**Alternatives.** Putting `palette` on `SessionInfo` in the tree would need a tree broadcast on each choice and would mix a hub setting into what the machines report.

### D7. «Colores de las mascotas» opens a dialog of its own

**Decision.** `sessionMenu` and the one-window branch of `windowMenu` gain «Colores de las mascotas» (icon 🎨), which sets `dialog.value = { kind: 'mascotPalette', host, session }`. `Dialogs.tsx` renders it as a titled dialog with a grid of 20 buttons, each with the number, the name and the two mascots drawn standing (`mascotRestPose`) in that palette, `aria-label` «Paleta <n>: <name>» and `aria-pressed` on the current one. A tap sends `{ t: 'spacePalette' }` with `hub.send` when the socket is open (a toast otherwise, as the bell does) and closes the dialog.

With «Mascotas de los agentes» off, the options show only their number and name, as the agent selector does.

### D8. The Stream Deck key passes the pane's palette

**Decision.** `KeyMascot` gains `palette: number`. `agentView` sets it from the pane it shows (`pane.palette ?? 1`, for a hub without the field) and to 1 for the default mascot asleep. `svg.ts` passes it to `mascotPose`.

### Flow across the layers

1. The owner taps a palette in the dialog: the panel sends `{ t: 'spacePalette', host, session, palette }` over `/ws`.
2. The hub validates it, `SettingsStore.setSpacePalette` saves `data/settings.json` and emits `change`; the listener broadcasts `{ t: 'settings', settings }` to every panel.
3. Each panel's `hubSettings` signal updates; every `StateIcon` of that space re-renders with the new palette.
4. The Stream Deck plugin's next `GET /api/status` poll (once a second) reads `palette` on each pane and redraws the key.
5. On a rename, the next snapshot of the machine shows the new name under the same `id` and `created`; the hub moves the entry and the same broadcast follows.

No dependency wiring or bootstrap changes: the new message is one more `case` in the existing websocket handler, and the store gains methods. No boot smoke test is needed.

## Risks / Trade-offs

- [The light palette 11 «Nieve» shows little contrast on the light theme's panels] → Accepted by the owner when approving the sample; the dialog shows it on the current theme so the owner sees it before choosing.
- [Eyes vanishing on a body of similar lightness] → A test checks, for every palette, agent and pose, the WCAG contrast ratio between the eye and each body cell next to it, with a floor of 2.5. Today's Antigravity already sits at 2.94, and the approved palettes go down to 2.62 (14 «Cobre» on Antigravity), so a floor of 3 would refuse colours the owner approved.
- [A rename missed while the hub is down] → Recorded as a non-goal; choosing again takes one tap. A rename while only the machine was disconnected is caught on reconnection.
- [Memory of cached poses] → At most 2 agents × 6 poses × 19 palettes, built only when drawn.
- [An older plugin reading the new field] → It ignores unknown fields; a newer plugin with an older hub falls back to palette 1.

## Migration Plan

No migration: an older `settings.json` loads with `mascotPalettes: {}`. An older hub keeps the field it does not know (it spreads the saved object), so rolling back shows palette 1 everywhere and rolling forward again brings the choices back.
