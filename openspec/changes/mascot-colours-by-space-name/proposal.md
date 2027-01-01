# Proposal

## Why

The owner reported that the agents launched by other agents do not keep the colours of the mascots. An agent often launches another in the same project on another machine, and the hub keeps the palette of a space by machine and name: the space of that name on the other machine has none, so its mascot comes out in the original colours. In a team of several levels spread over machines, most of the mascots of one project lose its colour.

There is no GitHub issue: the owner reported it in the chat and chose there that the colour belongs to the name of the space, on every machine.

## What Changes

- A palette belongs to the name of a space: every space of that name, on any machine, wears it. An agent launched in another project wears that project's.
- «Colores de las mascotas» changes the spaces of that name on every machine, and says so when the panel shows several.
- A space that is renamed takes its palette along. The spaces of other machines that keep the old name keep it too, and a name another machine already gave a palette keeps that one.
- Removing a machine from the hub no longer removes the palettes of its spaces.
- The palettes already chosen pass to the new form. When two machines had different ones for the same name, the one of the machine whose palettes changed last stays, and the other is lost.

### Contract changes

- `HubSettings.mascotPalettes` (machine, then name) gives way to `HubSettings.spacePalettes` (name). The hub's `settings.json` changes its key the same way.
- The `spacePalette` message of the panel loses `host`.
- `GET /api/status` keeps its shape: `palette` of each pane, with the new rule.

## Non-goals

- Telling apart two different projects with the same name: they share their colour.
- Giving the agents of a team the colour of whoever launched them.
- A palette by machine, as an option or an exception.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-mascots`: whose palette a mascot wears, what the dialog changes, how the hub keeps the palettes and how the earlier ones pass.
- `status-api`: the palette of a pane is that of its space's name.

## Impact

- **server** layer: `shared/mascot-palettes.ts`, `shared/types.ts`, `server/src/settings.ts`, `server/src/mascot-palette-renames.ts`, `server/src/space-order.ts`, `server/src/index.ts`, `server/src/status.ts` and their tests.
- **web** layer: `web/src/state.ts`, `web/src/menus.ts`, `web/src/components/Dialogs.tsx`, and every caller of `spacePaletteOf`, which no longer names a machine.
- **stream-deck-plugin**, **browser-extension** and **host-kit**: nothing. The plugin takes the number the hub gives for each pane.
- No external service.
