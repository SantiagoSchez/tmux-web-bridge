# Design

## Context

A machine's load is read by `MachineStatsReader` (`server/src/machine-stats.ts`) with one shell script per reading over the machine's SSH connection. The script prints one tagged line per value (`O`, `N`, `C`, `M`, `T`, `J`, `P`); `parseStats` turns them into a `StatsSample` and `computeStats` diffs two samples into the `MachineStats` sent to the panels. The reader takes a `StatsConfig` (`enabled`, `intervalMs`) that `statsConfig` in `server/src/index.ts` builds from `HubSettings` (`machineStats`, the «Carga de las máquinas» switch, and `machineStatsInterval`) at the start and on every settings change. In the panel, `statsItems` (`shared/machine-stats.ts`) gives the line's values, laid out by `HostLine` in `web/src/components/Tree.tsx` after the machine's state («3 espacios»), and `statsTip` in `web/src/components/HoverTip.tsx` draws the detail.

See proposal.md for the motivation and the specs for the required behaviour.

## Goals / Non-Goals

**Goals:**

- The disk is one more tagged line of the same script, parsed and filtered in the hub where it can be unit-tested.
- One function decides which fields of a `MachineStats` a choice of visible values keeps, used by the hub before it sends a reading and by the panel before it draws one.
- The script holds only the commands the visible values need.

**Non-Goals:**

- No second script or second SSH command per reading.
- No change to the reading's schedule beyond what the specs ask (a value shown again is read as on a connection).

## Flow

```
Ajustes › Máquinas (web)
  └─ hub.send({ t: 'settings', settings: { machineStatsShow } })
       └─ SettingsStore.update → 'change' (server/src/index.ts)
            ├─ reader.configure(statsConfig(value))   per machine: new script; read at once if a value was added
            └─ broadcast({ t: 'settings' })            panels: hubSettings → line and detail filter at once

MachineStatsReader.read (server)
  └─ host.exec.shell(statsScript('', show))  →  parseStats  →  computeStats  →  visibleStats(stats, show)
       └─ report → broadcastStats → { t: 'machineStats', host, stats }  →  machineStats signal (web)
            └─ HostLine: statsItems(visibleStats(s, show))    statsTip: the same, plus the disks
```

## Decisions

### D1. The script prints `df`'s lines as they are; the hub parses and picks the disks

**Context.** The disks to list differ by system (a device-backed filesystem on Linux; the data volume and `/Volumes` on macOS), and a mount point can hold spaces.

**Decision.** The script runs `df -P -k -l` and prints each line after the header as `D\t<line>`. `parseStats` reads each with `^(.*?)\s+(\d+)\s+(\d+)\s+(\d+)\s+\d+%\s+(/.*)$` (source, 1 KiB blocks of total, used and available, mount point), so a space inside the source or the mount point survives. A new pure function `pickDisks(os, rows)` applies the rules of the spec: on Linux, `/` (whatever its source, so a ZFS or overlay root counts) plus each row whose source starts with `/dev/` and not `/dev/loop`, one per source, keeping the shortest mount point; on macOS (`Darwin`), `/System/Volumes/Data` as the main disk (else `/`) plus each mount point under `/Volumes/` whose name does not start with `.` and does not hold `com.apple.TimeMachine`. The main disk goes first, the others by mount point. The result is `StatsSample.disks`, copied into `MachineStats.disks` as `DiskUse[]` (`mount`, `total`, `used`, `avail` in bytes, `main`).

**Alternatives.** Filtering in `awk` inside the script: two dialects to test only by running shell, and the rules are easier to read and test in TypeScript. `df -T` or `/proc/mounts` for the filesystem type: macOS's `df` has no `-T`, and the device-backed rule gives the same answer without it.

**Consequences.** A ZFS pool mounted elsewhere than `/` is not listed (its source has no `/dev/`), which the proposal's non-goals accept.

### D2. Only local filesystems, with a 2 second cap on Linux

**Context.** `df` calls `statfs` on every mount it lists; a hung network mount blocks it, and the whole reading then fails at its 4 second limit.

**Decision.** `-l` leaves network filesystems out on both systems (GNU `df` counts a source with `:` or `//` and the SMB types as remote). On Linux the script runs `timeout 2 df …` when `timeout` exists, so a hung local FUSE mount costs the disks only. macOS has no `timeout` in its base system; there `df -l` alone.

**Alternatives.** Reading `/proc/mounts` and calling `stat -f` per mount: more commands for the same result.

### D3. `MachineStatsShow` in the hub's settings, and `visibleStats` to apply it

**Context.** The choice is a hub setting (the same for every device), and hiding has to act at once in the panels even though the last reading sent still carries the value.

**Decision.** `HubSettings.machineStatsShow: MachineStatsShow`, with `MachineStatsShow = { cpu: boolean; mem: boolean; temp: boolean; disk: boolean }` in `shared/types.ts`, all `true` by default; `HubSettings.machineStats` is removed. `SettingsStore` sanitises it on load and on update with a shared `sanitizeStatsShow(raw, current)` that keeps each key only when it is a boolean. On load, the base it falls back to is all four visible, or all four hidden when the saved file has `machineStats: false` and no `machineStatsShow`, so a hub that had the load off does not start reading after the update. The loader drops the old `machineStats` key from the state, so the next save writes the file without it. `shared/machine-stats.ts` gains `visibleStats(stats, show)`: CPU hidden drops `cpu`, `topCpu` and `cores`; memory hidden drops `memTotal`, `memAvailable` and `topMem`; temperature hidden drops `temp`; disk hidden drops `disks`. The reader applies it before it reports, so a hidden value never leaves the hub (macOS's CPU use comes from the processes, which the memory still needs). The panel applies it before `statsItems` and in `statsTip`, so a value hides at once, before the next reading.

**Alternatives.** A list of visible keys (`['cpu', 'mem']`): an unknown or repeated entry needs more sanitising than four booleans. Filtering only in the panel: the hub would keep reading what is hidden, against the spec. Keeping the switch beside the checkboxes: two controls for one state (all four unticked is already «off»), which the owner asked to drop.

### D4. The script is built from the visible values

**Decision.** `statsScript(root, show)` leaves out the commands of the hidden values: `N` and `C` without the CPU, `M` without the memory, the sensors and `macmon` without the temperature, the `P` processes without both CPU and memory, `D` without the disk. `O` always stays. The reader builds the script in `configure` when `show` changes, not on every reading.

**Alternatives.** One fixed script with shell flags passed on each run: the same commands in the end, and a script that always holds everything is harder to check against the spec.

### D5. The reader is off with every value hidden, and reads a value shown again as on a connection

**Decision.** `StatsConfig` becomes `{ show, intervalMs }`: `enabled` goes away with the switch, and the reader's `active` is «connected, at least one value visible and not stopped». In `configure`: a change that leaves nothing visible stops the reading as a disconnection does (`null` to the panels); a change that adds a visible value while active bumps the generation, drops the waiting timer and reads at once, without sending `null`, keeping the previous sample when the CPU showed before and still shows (its counters are in it, so the immediate reading gives the CPU use) and dropping it otherwise, so that the reading with no sample is followed 1 second later as after a connection, so the values already shown stay until that reading; a change that only removes values rebuilds the script and keeps the schedule.

**Consequences.** Showing the CPU again gives no CPU use on the immediate reading (no previous sample with the ticks); the follow-up a second later brings it, as after a connection. Showing another value while the CPU shows keeps the CPU use in the immediate reading, computed over the time since the last one, and needs no follow-up.

### D6. The settings and the detail in the panel

**Decision.** Ajustes › Máquinas replaces the «Carga de las máquinas» switch with a section «Carga de las máquinas» holding four `kb-check` checkboxes, «CPU», «Memoria», «Temperatura» and «Disco», and a description saying that with none ticked the hub stops reading the machines. Each sends the whole `machineStatsShow` with the changed key, built from `hubSettings` as it is when the box changes, and writes it into `hubSettings` right before sending, as `KeybarSettings.tsx` does, only while `wsStatus` is open (`hub.send` drops a message otherwise): with no connection the box goes back to its value and an error toast says that nothing changed, as the bell does. Writing it first matters because without it two boxes changed before the hub's broadcast comes back would send the first one's old value with the second and undo it. The hub's broadcast then confirms it. «Cada cuánto se lee» follows it while at least one is ticked. In the detail, a «Discos» list follows the process lists: one row per disk, the mount point and «45,0 GB usados de 78,2 GB · 61 %», the value set apart above 90 %. `ProcList` takes an optional `high` per row for it. `statsItems` gains the `disk` item, «Disco n %», from the main disk, after the temperature. `diskUse(d)` and `diskText(d)` in `shared/machine-stats.ts` give the use and the row's text.

### D7. The spaces count is an icon and a number

**Context.** «3 espacios» takes eleven characters of a line that now holds up to four load values, in a sidebar a few hundred pixels wide.

**Decision.** `HostLine` writes the connected state as a new `IconSpaces` (`web/src/components/icons.tsx`: two overlapping windows on the 24px grid, `currentColor`, `aria-hidden`), sized to the line's text, followed by the number, with «3 espacios» («1 espacio») in a `visually-hidden` span for screen readers, as the web standards ask of a glyph that carries meaning. «conectando…» and «sin conexión» stay as words: they are rare and need to be read.

The line also starts under the fold chevron (4 px in) rather than under the name (28 px in), as it already did under «Espacios». With the icon alone, the four values were still cut with «…» on a desktop sidebar (about 340 px); the 24 px gained fit them while each value has one or two digits. A wider line is still cut with «…», and its tooltip keeps the whole reading.

**Alternatives.** The Unicode «⧉»: its shape and width change with the font, and on some phones it is missing. «3 esp.»: shorter by five characters only. Dropping the count while load values show: the folded machine would lose it.

### D8. A boot smoke test for the wiring

**Context.** `statsConfig` in `server/src/index.ts` changes, and a wiring error does not show in the typecheck or the unit tests.

**Decision.** The tasks include starting an isolated hub (its own `TMUX_TMPDIR`, a `local` machine with `tmux -f /dev/null`), waiting for its ready line, checking that a panel's websocket receives a `machineStats` with `disks`, and stopping it.

## Risks / Trade-offs

- [A hung local mount on a Mac blocks `df`, and the reading fails at 4 seconds] → The last reading stays shown, as for any failed reading; the owner can hide «Disco» on that hub.
- [BusyBox `df` without `-l`] → `df` fails, its errors are dropped, and the reading carries no disk (the spec's «value left out alone»).
- [APFS: the data volume's total is the container's size, and the system volume and swap use part of it] → The use counts used / (used + available) of the data volume, which is what fills up; «X GB usados de Y GB» can look low against the container's size, as Finder shows it per volume.
- [Payload change: `MachineStats` and `HubSettings`] → The tasks audit every producer and consumer; the adversarial review applies.

## Migration Plan

No step by hand: the hub reads its own `settings.json` the new way on its first start (D3) and the panel ships with it. Rolling back leaves `machineStatsShow` in `settings.json` and no `machineStats`; the previous hub carries the first along unread and takes the missing switch as on, so a hub that had every value hidden starts reading again after a rollback.
