# Proposal

GitHub issue: [#106 Uso de CPU, memoria y temperatura bajo cada máquina](https://github.com/SantiagoSchez/tmux-web-bridge/issues/106)

## Why

The panel shows what runs on each machine but not how loaded the machine is: the owner finds out that a machine is short of CPU, memory or cooling only when something gets slow, and then has to open a terminal and run `top` to see which process is to blame. A small reading under each machine's name, with the detail one hover or tap away, answers that from the list itself.

## What Changes

- The hub reads each connected machine's CPU use, memory use, temperature, core count and heaviest processes every 5 seconds, with one script of its own over the SSH connection it already keeps (the hub's own machine runs it locally). No host-kit release is needed.
- Linux reads `/proc/stat`, `/proc/meminfo`, `/proc/<pid>/stat` and the CPU sensors of `/sys/class/hwmon` (falling back to `/sys/class/thermal`). macOS reads `sysctl`, `vm_stat` and `ps`, and its CPU temperature from `macmon` when it is installed; without it, a Mac shows no temperature.
- Under each machine's name in the side list, a small line shows «CPU 23 % · Mem 61 % · 54 °C». A value over its threshold (CPU or memory above 90 %, temperature above 80 °C) is set apart by colour and bold. The line also shows in the reduced header of a single machine, and never while the machine is not connected. A value the machine cannot give is left out alone.
- Resting the mouse on the line (or tapping it on a touch screen) shows its detail: the 5 processes using the most CPU with their percentage, the 5 using the most memory with their size in GB, the available memory over the total in GB, and the number of cores.
- **Contract**: a new websocket message from the hub to the panel, `ServerMessage` `{ t: 'machineStats', host, stats }`, sent on every reading, with `stats: null` when the machine stops being read, and in the initial snapshot of `/ws`. A new `MachineStats` type in `shared/types.ts`. `HostInfo` does not change. No REST endpoint, environment variable, `config.yaml` option or stored data changes.

## Capabilities

### New Capabilities

- `machine-stats`: the load reading of each machine (CPU, memory, temperature, cores, heaviest processes), how often it is taken, what the list shows under the machine's name and what its detail shows.

### Modified Capabilities

None. The hover tooltip of `window-details` is reused as a component, but its requirements, which cover windows, spaces and pending panes, do not change.

## Impact

- Layers: `server` (a new module `server/src/machine-stats.ts`, its wiring and broadcast in `server/src/index.ts`, and the pure logic and type in `shared/`) and `web` (`web/src/state.ts`, `web/src/ws.ts`, the machine header of `web/src/components/Tree.tsx`, `web/src/components/HoverTip.tsx` and `web/src/styles.css`). `host-kit` and `trello-extension` are not touched.
- External: one extra SSH command per connected machine every 5 seconds, over the existing multiplexed connection. `macmon` on a Mac is optional and installed by the owner.
- Dependencies: none added.

## Non-goals

- A history or chart of the readings.
- GPU, disk or network use.
- Acting on a process (killing it, renicing it).
- Installing `macmon` from the host kit, or a temperature on an Intel Mac or a Mac without `macmon`.
- A setting to change the 5-second interval or the thresholds.
