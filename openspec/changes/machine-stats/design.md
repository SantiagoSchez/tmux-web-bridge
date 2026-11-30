# Design

## Context

See proposal.md for the motivation and specs/machine-stats/spec.md for the behaviour.

- `HostMonitor` (`server/src/host.ts`) polls each machine's tmux every second over SSH (ControlMaster) and emits `'change'` with a `HostInfo`. `index.ts` turns each change into a `{ t: 'host' }` broadcast of the whole machine, sessions included.
- Shell scripts run on a machine through `host.exec.shell(script, timeoutMs)`, which uses `/bin/sh -c` locally and `ssh … sh -c` remotely. Script output is parsed as tab-separated lines with a one-letter tag (server standards).
- Services that follow a machine attach to its `'change'` event in `attachHost` (`new TempFolders(host)`). `detachHost` calls `host.removeAllListeners()`, so anything with a timer of its own must be stopped there explicitly.
- The list's tooltip is `useHoverTip(key, render)` of `HoverTip.tsx`: mouse only, after a 0.2 s rest, closed by a `pointerdown` anywhere (captured), Escape, scroll, resize or blur. Its `render` reads the signals again on every render.
- The machine header in `Tree.tsx` has two forms: the full one (several machines, or one not connected) and the reduced «Espacios» one (a single connected machine).
- Machines are Linux (some of them containers, where `/sys/class/hwmon` shows the host's sensors and `/proc/meminfo` the container's limit) and macOS on Apple Silicon.

## Goals / Non-Goals

**Goals:**
- One SSH command per machine and reading, no sleep inside it, never blocking the tmux poll.
- A CPU use that reflects the last interval, not a since-boot average, for the machine and for each process.
- Pure parsing and computing, testable without a machine; the Linux script run for real in the tests.

**Non-Goals:**
- Reading through the host kit, or any change to it.
- Persisting readings or keeping a history on the hub.

## Decisions

### D1. The load travels in its own websocket message, not in HostInfo

**Context.** `HostInfo` changes trigger a `{ t: 'host' }` broadcast of the whole machine, sessions and limits included, and feed the limits check and the account rotation in `attachHost`.

**Decision.** A new `ServerMessage` variant `{ t: 'machineStats'; host: string; stats: MachineStats | null }`, sent on every reading of a machine, with `null` when the machine stops being read (disconnected, removed, or no successful reading for 30 s). `index.ts` keeps the last `MachineStats` of each machine in a map and sends one message per machine with a reading in the `/ws` snapshot, after the tree. `MachineStats` lives in `shared/types.ts`:

```ts
interface MachineStats {
  /** When the hub read it (ms). */
  at: number;
  /** Share of the whole machine's CPU time worked since the previous reading, 0–100. Absent on the first reading. */
  cpu?: number;
  memTotal?: number;      // bytes
  memAvailable?: number;  // bytes
  /** Hottest CPU sensor, °C. */
  temp?: number;
  cores?: number;
  /** Top 5 by CPU, share of the whole machine (0–100). Absent on the first reading. */
  topCpu?: { name: string; cpu: number }[];
  /** Top 5 by resident memory, bytes. */
  topMem?: { name: string; bytes: number }[];
}
```

**Alternatives.** A field of `HostInfo`: rejected, it would resend every machine's whole tree every 5 s and run the limits check and the rotation each time. A REST endpoint the panel polls: rejected, the panel's live state comes over the websocket.

**Consequences.** A new payload: its producer (`index.ts`) and consumer (`web/src/ws.ts`) change in the same commit, and the adversarial review applies.

### D2. A reader per machine, started and stopped by the machine's state

`server/src/machine-stats.ts` exports `MachineStatsReader`, constructed in `attachHost` with the `HostMonitor` and a callback `(stats: MachineStats | null) => void`, and kept in a map so that `detachHost` calls its `stop()` before `removeAllListeners()`.

- It listens to the host's `'change'`. When the host becomes `ok`, it reads at once; after the first reading it reads again 1 s later (so the CPU use is known), then every 5 s. It schedules the next reading with `setTimeout` only after the current one ends, so readings never overlap.
- When the host stops being `ok`, it cancels the timer, forgets the previous sample and reports `null`.
- A reading runs `host.exec.shell(script, 4_000)`. A failure keeps the last reading; once 30 s pass since the last successful one, it reports `null` (and keeps trying every 5 s).

**Alternative.** A step inside `HostMonitor.poll()`: rejected, the poll runs every second and its latency is what the tree's responsiveness depends on; the git scanner already sits apart for the same reason (server standards).

### D3. CPU use comes from cumulative counters diffed on the hub

The script prints cumulative counters, and the hub diffs them against the previous sample. No `sleep` and no `top -n 2` on the machine.

- **Linux.** The `cpu` line of `/proc/stat` gives the machine's busy and total ticks (busy = total − idle − iowait; guest time is already inside user). For each process, `/proc/<pid>/stat` gives `utime + stime` in ticks (the name is between the first `(` and the last `)`, which may hold spaces or parentheses). A process's share is Δprocess ticks / Δmachine total ticks, so it is a share of the whole machine without needing a clock.
- **macOS.** No cumulative machine counter is reachable from the shell. `ps -A -o pid=,time=,rss=,comm=` gives each process's CPU time (`[[dd-]hh:]mm:ss.ss`) and resident size in KiB. A process's share is Δcpu seconds / (Δhub time × cores), and the machine's CPU use is the sum of the processes' shares, capped at 100.
- Processes are matched between samples by pid and name; one that is new, or whose counter went down (a reused pid), has no CPU use in that reading.

**Alternatives.** `ps %cpu`: rejected, on Linux it is the average since the process started. `top -l 2` / `top -b -n 2`: rejected, it blocks the command for at least a second and its output differs between versions.

### D4. One script, branching on `uname -s`, with tagged lines

The hub builds the script once (`statsScript()`); it takes no input from a client. Its one parameter, `root` (empty for the hub), prefixes `/proc` and `/sys` so the tests can run it against a fake tree. It exports `LC_ALL=C`: `awk`'s `printf` follows the locale, and a Spanish one writes `54,250`. Its output, one value per line:

| Tag | Fields | Source |
|---|---|---|
| `O` | `Linux` or `Darwin` | `uname -s` |
| `N` | cores | `getconf _NPROCESSORS_ONLN` / `sysctl -n hw.ncpu` |
| `C` | busy ticks, total ticks | `/proc/stat` (Linux only) |
| `M` | total bytes, available bytes | `/proc/meminfo` `MemTotal`/`MemAvailable`; macOS `hw.memsize` and `vm_stat` free + inactive + speculative pages × page size |
| `T` | °C | Linux sensors (D5) |
| `J` | one JSON line | `macmon pipe -s 1 -i 200`, when `command -v macmon` finds it (macOS, PATH extended with `EXTRA_PATH`) |
| `P` | pid, CPU counter, resident bytes, name | Linux: ticks and `rss × PAGESIZE` from `/proc/<pid>/stat`; macOS: seconds and `rss × 1024` from `ps`, name the basename of `comm` |

Every command's errors go to `/dev/null`, so a missing file leaves its tag out and the parser leaves the value out (the spec's «left out alone»). The parser (`parseStats`) and the diff (`computeStats(prev, sample)`) are pure functions of `machine-stats.ts`; `J` is read with `JSON.parse` and narrowed (`temp.cpu_temp_avg` a finite number).

### D5. The temperature reads only CPU sensors

Linux: the maximum `temp*_input` (millidegrees) of the `/sys/class/hwmon/*` whose `name` is `coretemp`, `k10temp`, `zenpower`, `cpu_thermal` or `soc_thermal`; when none exists, the maximum `temp` of the `/sys/class/thermal/thermal_zone*` whose `type` is `x86_pkg_temp`, `cpu-thermal`, `cpu_thermal` or `soc_thermal`. Readings outside 1–150 °C are dropped as bogus. A NVMe, GPU or Wi-Fi sensor never counts: it would show the disk's heat as the machine's.

### D6. Formatting and thresholds are shared pure logic

`shared/machine-stats.ts` holds what the panel shows and tests can check from `server/src/machine-stats.test.ts`: `memUse(stats)`, `statsItems(stats)` (the line's items in order, each with its text and whether it is high: CPU and memory `> 90`, temperature `> 80`), `formatGB(bytes)` (bytes / 1024³ with one decimal and a decimal comma: «1,3 GB») and `formatPct(n)` («13 %»). The web layer only lays them out.

### D7. The line sits under the header; a tap opens the same tooltip

In `Tree.tsx`, `HostBlock` renders a `MachineLoad` component right after the `.host-head` div (both header forms), outside the fold button and the drag handle, so a tap on it neither folds nor drags the machine. It reads `machineStats.value[host.id]` and renders nothing when the host is not `ok` or has no reading.

- Mouse: `useHoverTip(\`stats:${host.id}\`, statsTip(host.id))`. `statsTip` (in `HoverTip.tsx`) looks the reading up again on every render and returns `null` when it is gone, which closes the tip.
- Touch: `HoverTip.tsx` exports `showHoverTip(key, el, render)`, which sets the tip at once. The line's `onClick`, when the click came from a touch (`pointerType` recorded on its `pointerdown`), calls it. The tip's captured `pointerdown` listener is added on mount, after the opening tap, so the next tap anywhere closes it. When that closing tap lands on the line itself, its own click would open the tip again: the listener records the tap's target, and `showHoverTip` does not reopen a tip that a tap on the same element closed less than a second before.

A toast was considered for touch (as the offline error does) and rejected: it is a single line of text that disappears after 3 s, too little for two lists of five processes.

## Risks / Trade-offs

- [macOS CPU use misses the processes that exited between two readings and the kernel's own time] → It reads a little low under heavy short-lived load; acceptable for a glance. Documented in the code.
- [The macOS branch, `ps` time format and `macmon` flags cannot be run on this Linux CI] → The test runs the Darwin branch for real with stub `uname`, `sysctl`, `vm_stat`, `ps` and `macmon` in `PATH`; the owner checks it on a real Mac after the merge.
- [A container's `/proc/stat` shows the host's CPU while `/proc/meminfo` shows the container's limit] → The line shows what the machine itself reports; a container reads as its host for CPU. Not worked around.
- [One more SSH command per machine every 5 s] → Over the existing multiplexed connection, a few kilobytes per reading (one `P` line per process); the 4 s timeout and the no-overlap scheduling keep a slow machine from piling them up.
- [The `/proc/*/stat` loop races with exiting processes] → Errors are dropped; a process that vanished mid-read is just absent.

## Migration Plan

None: no stored data or setting. A rollback removes the message; an older panel ignores an unknown `t`.

The wiring of `index.ts` changes (a reader per machine, stopped on detach, and a new snapshot message): the tasks include a boot smoke test.
