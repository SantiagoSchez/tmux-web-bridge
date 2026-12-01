# Proposal

GitHub issue: [#123 Uso del disco en la carga de las máquinas y elegir qué valores se muestran](https://github.com/SantiagoSchez/tmux-web-bridge/issues/123)

## Why

The machines' load shows CPU, memory and temperature, but not how full the disks are, which is what most often stops a machine (a full disk breaks builds, Docker and Claude Code alike). The owner also cannot drop a value they do not care about: the line under each name shows all three or nothing.

## What Changes

- The hub reads each machine's local disks in the same script as the rest of the load: the space used and available of each local filesystem, from `df`, with network mounts left out.
- The load line under a machine's name ends with «Disco n %», the use of its main disk: `/` on Linux, the data volume (`/System/Volumes/Data`) on macOS. Above 90 % it is set apart like the CPU and the memory.
- The load's detail (the tooltip) lists each local disk with its mount point, «X GB usados de Y GB» and its use. macOS's internal APFS volumes (Preboot, VM, Update…) and its read-only system volume are left out.
- A new hub setting holds which of the load's values show: CPU, memory, temperature and disk, all four on by default. Ajustes › Máquinas shows the four as checkboxes, with the reading interval under them while at least one is ticked.
- **BREAKING (stored setting)**: the «Carga de las máquinas» switch and its `HubSettings.machineStats` go away; the checkboxes are the only control, and with all four unticked the hub reads nothing. A saved `settings.json` with the load turned off and no choice of values starts with the four unticked; without either, with the four ticked.
- A hidden value leaves both the line and the detail, and the hub stops reading it where it can: no `df` with the disk hidden, no sensors or `macmon` with the temperature hidden, no memory counters with the memory hidden, no CPU counters with the CPU hidden, and no process list with both CPU and memory hidden.
- A value turned visible again is read at once, as on a new connection.
- The machine's state on the line under its name is shorter: the spaces icon and the number («⧉ 3») instead of «3 espacios», with «3 espacios» kept for screen readers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `machine-stats`: the reading gains the disks; the line and the detail gain the disk; new requirements for the values the owner chooses to show, for what the hub stops reading and for a value shown again; the switch's requirement is removed, and those on the reading, the interval, the line, the detail and the high values change accordingly.
- `machine-head`: the state on the line under the name becomes the spaces icon and the number.

## Impact

- Layers: `server` (with `shared/`) and `web`. No external service.
- Message payload: `MachineStats` (`{ t: 'machineStats' }`) gains the list of local disks (`DiskUse`). Producer: `MachineStatsReader` (`server/src/machine-stats.ts`); consumers: the list's load line (`web/src/components/Tree.tsx`) and its detail (`web/src/components/HoverTip.tsx`).
- Settings payload: `HubSettings` gains `machineStatsShow` (`MachineStatsShow`) and loses `machineStats`, saved in the hub's `settings.json` and sent with `{ t: 'settings' }`. Stored data: the hub's own `settings.json` is read once the new way (the old `machineStats: false` becomes the four values hidden) and written without `machineStats` on its next save; nothing outside the repository reads that file.
- Wiring: `statsConfig` in `server/src/index.ts` builds each reader's configuration from the visible values instead of the switch. The readers are already built and reconfigured there; no new service.
- Code: `server/src/machine-stats.ts` (script, parsing, reader), `shared/machine-stats.ts` (line items, detail texts, filtering by the visible values), `shared/types.ts`, `server/src/settings.ts`, `web/src/components/Settings.tsx`, `Tree.tsx`, `HoverTip.tsx`, `icons.tsx`, `web/src/styles.css`.
- Docs: the `machine-stats` and `machine-head` specs, `docs/FEATURES.md`, the server standards' line on what the hub reads of the machine (it names `machineStats`), the README if it quotes the switch or «N espacios», a changelog entry.

## Non-goals

- A breakdown by folder (`du`): slow on a large disk and not asked for.
- A ZFS pool's real use (`zpool list`): a ZFS dataset is listed only when it is mounted at `/`, with the use `df` gives it.
- Per-device choice of the visible values: it is a hub setting, the same for every device.
- Configurable thresholds for setting a value apart.
