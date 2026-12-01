# Design

## Context

`MachineStatsReader` (`server/src/machine-stats.ts`) reads one machine while it is connected: at once, 1 second later, then every `STATS_INTERVAL_MS` (5 s), never two readings at a time; it reports `null` when the machine disconnects or when no reading has succeeded for `STATS_STALE_MS` (30 s, checked when a reading fails). `server/src/index.ts` creates one reader per machine in `attachHost`, stops it in `detachHost`, keeps the last reading of each machine in `lastStats` (sent to a panel when it connects) and broadcasts each reading as `{ t: 'machineStats', host, stats }`.

The hub's settings (`HubSettings`, `server/src/settings.ts`) already carry hub-wide switches such as `limitsInStatusLine`; `Settings.update` keeps only known keys with a value of the right type, and `settings.on('change')` in `index.ts` pushes the new value to every host and to every panel. The web shows them in Ajustes › Máquinas (`MachineWideSettings`), with `Toggle` for switches and the `seg` radio group for a fixed list of values (the dictation's «Tiempo máximo»).

The load line (`.host-load` in `web/src/styles.css`) follows `.host-head`, whose name button (`.host-toggle`) has a 40 px minimum height with the name centred and a 4 px bottom padding; the line's -6 px top margin still leaves about 10 px between the name and the line.

## Goals / Non-Goals

**Goals:**
- The owner turns the reading of every machine on or off, and chooses its interval, for the whole hub.
- Off costs the machines nothing: no SSH command runs.
- The line sits right under the name.

**Non-Goals:**
- A switch per machine, a choice of values, settings per device (see the proposal).

## Decisions

### D1. Two HubSettings keys, not a settings object of their own

`HubSettings` gains `machineStats: boolean` (default `true`) and `machineStatsInterval: number` (default 5), next to `limitsInStatusLine`. The allowed intervals live in `shared/machine-stats.ts` as `MACHINE_STATS_INTERVALS = [2, 5, 10, 30, 60] as const`, so the hub's validation and the web's choice use one list, as `DICTATION_TIMEOUTS` does. `Settings.update` accepts a boolean for the switch and only a listed number for the interval; the load from the file does the same, so a hand-edited file with `machineStatsInterval: 7` falls back to 5.

Alternative: a nested `machineStats: { on, interval }`. Rejected: every other hub switch is a flat key, and a nested object needs a merge rule for partial patches.

### D2. The reader takes its settings through `configure`, and owns what they mean

`MachineStatsReader` gets `configure({ enabled, intervalMs })`, called by `attachHost` right after creating it (with the current settings) and by `settings.on('change')` for every reader. The reader keeps tracking the machine's connection whatever the switch says, so turning the load on needs no new event from the host.

- **Off** (from on): the same as a disconnection without forgetting the connection: bump the generation (a reading under way is dropped), clear the timer, forget the previous sample and report `null` once if the panels show a reading. `broadcastStats(id, null)` removes it from `lastStats`, so a panel that opens later receives nothing.
- **On** (from off) with the machine connected: read at once, as on a connection, which brings the 1 second follow-up.
- **A new interval** while on: when a reading is waiting on the regular timer, it is rescheduled to `lastEnd + intervalMs`, at once when that is past. The 1 second follow-up after a connection is left alone (it is how the CPU use becomes known), and so is a reading under way: its `finally` schedules the next one with the new interval.
- The stale limit becomes `max(STATS_STALE_MS, 2 × intervalMs)`.

`configure` with the same values does nothing, since `settings.on('change')` fires for every other setting too.

Alternative: stop and recreate the readers on each change. Rejected: a new reader would lose the previous sample and the connection state, and would need the host to emit `change` again.

### D3. The load line closes up under the name with a negative margin, without shrinking the name's button

The name button keeps its 40 px minimum height (a touch target). `.host-load` moves up with a larger negative top margin, so that its text starts about 2 px under the name's text; the same holds for `.host-load.solo` under «Espacios», whose head has the same height. The line is later in the document than the head, so it paints above the lower part of the name button, and a tap on it still reaches the line.

Alternative: lower the head's minimum height when the machine has a load line. Rejected: the head would change height as readings come and go, moving the whole list.

### Flow

```
web Ajustes › Máquinas ──{ t:'settings', settings:{ machineStats | machineStatsInterval } }──▶ hub
hub Settings.update → save → emit 'change'
  index.ts settings.on('change') → reader.configure(...) for each machine
                                 → broadcast { t:'settings', settings } to every panel
  reader (off)  → report(null) → broadcastStats(id, null) → { t:'machineStats', host, stats:null }
  reader (on)   → read now over SSH → { t:'machineStats', host, stats }
```

## Risks / Trade-offs

- A 2 second interval doubles the SSH commands of the default on every machine; the owner chooses it, and readings still never overlap.
- `index.ts` changes how the readers are configured at start: a wiring error would not show in the unit tests, so the tasks include a boot smoke test of the hub.
- With a 60 second interval a machine whose readings start failing keeps its last load for up to 2 minutes; that is the trade the stale rule makes to avoid hiding the line on one failure.
