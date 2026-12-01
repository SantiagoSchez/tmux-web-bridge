# Proposal

## Why

The load line that PR #107 added under each machine's name is read every 5 seconds with no way to change that or to turn it off, and it sits too far under the name, separated by the height of the name's button. The owner wants to choose how often the hub reads the machines, to stop the reading altogether, and the line right under the name (Issue #108: https://github.com/SantiagoSchez/tmux-web-bridge/issues/108).

## What Changes

- Two new hub settings, shared by every device: `machineStats` (on by default) and `machineStatsInterval` in seconds, one of 2, 5, 10, 30 or 60 (5 by default). A hub whose settings file lacks them reads every 5 seconds, as today.
- Off, the hub stops reading every machine over SSH and tells every panel that no machine has a load, so the line and its detail go away. On again, it reads each connected machine at once.
- A new interval applies to the reading already waiting: it is due the new interval after the end of the last reading, or at once when that moment has passed.
- The load stops showing after no successful reading for 30 seconds or for two intervals, whichever is longer, so a 30 or 60 second interval does not hide the line on its first failed reading.
- Ajustes › Máquinas, among the settings that hold for every machine and device, gains the switch «Carga de las máquinas» and, while it is on, the choice «Cada cuánto se lee» with the five intervals.
- The load line sits about 2 px under the machine's name, in the list of several machines and under «Espacios» with a single machine.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `machine-stats`: the reading every 5 seconds becomes a reading at the interval the owner chose (renamed requirement); the 30 second rule for failed readings grows with the interval; three new requirements: the switch and the interval in the settings, and when a new interval applies.

## Impact

- Layers: `server` (with `shared/`): `HubSettings`, `server/src/settings.ts`, `MachineStatsReader` and how `server/src/index.ts` creates and updates the readers. `web`: `Settings.tsx`, `styles.css`. No `host-kit` or `trello-extension` change; no external service.
- Message payload: `HubSettings`, which travels in `{ t: 'settings' }` both ways, gains `machineStats: boolean` and `machineStatsInterval: number`. `{ t: 'machineStats' }` keeps its shape.
- Stored data: the hub's settings file gains the two keys; a file without them, or with a value out of range, gets the defaults. No migration.
- No new environment variable.

## Non-goals

- A switch per machine.
- Choosing which values the line shows (CPU, memory, temperature).
- Settings per device: these two hold for the whole hub.
- Any interval outside the five offered.
