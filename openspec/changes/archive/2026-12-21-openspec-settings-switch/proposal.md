# Proposal

GitHub issue: [#221 Sección de Ajustes para OpenSpec, con interruptor](https://github.com/SantiagoSchez/tmux-web-bridge/issues/221)

## Why

The panel shows OpenSpec in five places (the «☑» lines of the list and of «Pendientes», the «☑» buttons of a window's header, the «Propuesta de <cambio>» and «Cambios de OpenSpec» entries of the window menu, and the «Cambios» tab with each change's graph), and nothing turns them off: the only limit is that the repository has `.claude/ka.json`. The owner wants everything about OpenSpec gathered in a settings section of its own, with a switch that turns it on or off.

## What Changes

- A new hub setting, `openspec`, on by default, so nothing changes for whoever updates.
- A new section «Ajustes › OpenSpec» in the second block, right after «Antigravity», with one switch under «En todos los dispositivos». Its row shows «Activado» or «Desactivado».
- With the setting off:
  - the hub stops reading `openspec/changes` on the machines: the git scanner's script leaves out the changes part, and no pane carries `changes`, so the list and «Pendientes» lines, the header buttons, the window details and the «Propuesta de <cambio>» entries go;
  - the window menu leaves out «Cambios de OpenSpec»;
  - every «Cambios» tab open in the panel closes;
  - `GET /api/openspec/changes` answers 409 «OpenSpec está desactivado en Ajustes».
- Turning it on again reads the changes at once, without waiting for the next 15-second reading.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `settings-screen`: the blocks gain «OpenSpec» after «Antigravity»; the section's content and its scope label; its row shows «Activado» or «Desactivado».
- `change-progress`: the active changes are found only while the OpenSpec setting is on; turning it on reads them at once.
- `change-graph`: the window menu offers «Cambios de OpenSpec» only while the setting is on; turning it off closes the «Cambios» tabs; the changes' route refuses while it is off.

## Impact

- Layers: `server` (with `shared`) and `web`. The browser extension, the Stream Deck plugin and the host kit do not use OpenSpec changes and stay as they are. No external service is touched.
- Data: `HubSettings.openspec: boolean` in `settings.json`; a file without it reads as on. No migration.
- Messages: the existing `settings` client message and `settings` broadcast carry the new field; every producer and consumer of `HubSettings` is audited.
- HTTP: `GET /api/openspec/changes` gains a 409 answer while the setting is off. Only the panel calls it.
- `PaneInfo.changes` is left out of the tree while the setting is off; `GET /api/status` does not carry it, so its readers see no difference.
- No environment variable changes.

## Non-goals

- A switch per place (list, «Pendientes», header, menu, tab).
- A per-device setting.
- Changing what each place shows while the setting is on.
- Turning off the ka harness's detection (`.claude/ka.json`), which stays as it is.
