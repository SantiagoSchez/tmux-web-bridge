# Proposal

## Why

The detail of a machine's load says its memory the other way round from the line it opens from: the line reads «Mem 61 %», the share in use, while the detail reads «6,2 GB disponibles de 16,0 GB», the part still free. The owner finds it counter-intuitive and asked for the used memory over the total instead. See [Issue #110](https://github.com/SantiagoSchez/tmux-web-bridge/issues/110).

## What Changes

- The load detail shows the memory in use over the total, «9,8 GB usados de 16,0 GB», in place of «6,2 GB disponibles de 16,0 GB».
- The memory in use is the total minus the available memory, the same figure the «Mem n %» of the line is computed from, so both agree.
- The sentence keeps its place in the detail and is still left out when the machine gives no total or no available memory.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `machine-stats`: the requirement «The load line's detail» states the memory as used over total.

## Impact

- Layers: `web` (the load detail of `web/src/components/HoverTip.tsx`) and `server` only for `shared/machine-stats.ts`, where the panel's load formats live, and its test in `server/src/machine-stats.test.ts`.
- Contracts: none. The `MachineStats` payload already carries the total and the available memory; no API, message, migration or environment variable changes.
- External services: none.
- Documentation: the feature catalogue's sections «Uso de memoria» and «El detalle de la carga» quote the old sentence.

## Non-goals

- The load line under the machine's name and its percentages.
- The rest of the detail: the processes, their sizes and the cores.
- Reading the memory differently on the machines.
