# Tasks

## 1. Create the branch

- [x] 1.1 Create `feature/106-uso-de-cpu-memoria-y-temperatura-bajo-cada-maquina` in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read the tests of every module the change touches (`server/src/index.ts`, `web/src/components/Tree.tsx`, `web/src/components/HoverTip.tsx` and the `shared/` modules it uses, `shared/types.ts`, `web/src/ws.ts`, `web/src/state.ts`) and record one line per module saying «tests up to date» or «tests updated/added in this change». The new modules `server/src/machine-stats.ts` and `shared/machine-stats.ts` get their tests in groups 3 and 4.
  - `server/src/index.ts`: tests up to date (route handlers and wiring have no tests; the boot smoke test of 5.2 covers the wiring).
  - `web/src/components/Tree.tsx`, `web/src/ws.ts`, `web/src/state.ts`: tests up to date (`web` has no test runner).
  - `web/src/components/HoverTip.tsx`: tests up to date; its `shared/` helpers `tip-position.ts` and `window-details.ts` keep their tests (`tip-position.test.ts`, `window-details.test.ts`) and do not change.
  - `shared/types.ts`: tests up to date (type-only).
  - `server/src/machine-stats.ts`, `shared/machine-stats.ts`: tests added in this change (groups 3 and 4).

## 3. Shared formatting and thresholds

- [x] 3.1 Add `MachineStats` and the `{ t: 'machineStats'; host: string; stats: MachineStats | null }` variant of `ServerMessage` to `shared/types.ts` (design D1); verify `pnpm --filter server typecheck` passes.
- [x] 3.2 Write failing tests in `server/src/machine-stats.test.ts` for `shared/machine-stats.ts` (design D6): `memUse` of 16 GiB with 6 GiB available is 62.5 and absent without both values; `statsItems` gives «CPU 23 %», «Mem 61 %», «54 °C» in that order from 23.4 / 61.2 / 54.3, leaves out each absent value alone, marks CPU 95 and 85 °C as high and 90 % memory and 80 °C as not high; `formatGB(1.3 × 1024³)` is «1,3 GB» and `formatGB(16 × 1024³)` is «16,0 GB». See them fail against a stub.
  - Against a stub returning `undefined`, `[]` and `''`: 7 of 8 fail on their assertions; the one that passes expects `undefined` for a missing total, which is what the stub returns.
- [x] 3.3 Implement `shared/machine-stats.ts`; verify 3.2 passes with `pnpm --filter server test`.
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; this first commit carries the change's OpenSpec artifacts.

## 4. Reading a machine's load on the hub

- [x] 4.1 Write failing tests in `server/src/machine-stats.test.ts` for `parseStats` and `computeStats` (design D3, D4): a Linux output (`O`, `N`, `C`, `M`, `T`, `P` lines, a process name with spaces and parentheses) and a macOS output (`ps` times `0:01.50`, `12:03.25` and `1-02:03:04.00`, a `J` line from `macmon`, a `comm` path reduced to its basename); the first sample gives no `cpu` nor `topCpu`; a second Linux sample where one process used 100 of 800 total ticks gives `cpu` from the busy ticks and that process at 12.5; a macOS second sample divides by elapsed time × cores and caps the machine at 100; a reused pid (counter went down) or a new process has no CPU use; `topCpu` and `topMem` hold at most 5, largest first; a missing tag leaves only its value out; a bad `J` line or a temperature outside 1–150 °C gives no `temp`. See them fail.
  - Against a stub returning an empty sample and `{ at }`: the 10 new tests fail on their assertions.
- [x] 4.2 Implement `parseStats` and `computeStats` in `server/src/machine-stats.ts`; verify 4.1 passes with `pnpm --filter server test`.
- [x] 4.3 Write failing tests that run `statsScript(root)` for real with `/bin/sh` (server standards: remote scripts run for real). `root` (default `''`, the hub always passes nothing) prefixes `/proc` and `/sys`, so a test can give it a fake tree: on this Linux machine with no root, its output parses to a reading with `cores`, `memTotal`, `memAvailable` and at least one process; with a fake root holding `proc/stat`, `proc/meminfo`, a `proc/<pid>/stat` whose name has spaces and parentheses, and an `nvme` and a `k10temp` hardware monitor, it gives the busy and total ticks, the memory in bytes, that process with `utime + stime` and `rss × PAGESIZE`, and only the `k10temp` temperature; with no CPU monitor but an `x86_pkg_temp` thermal zone, that zone's temperature; with stub `uname` (printing `Darwin`), `sysctl`, `vm_stat`, `ps` and `macmon` first in `PATH`, it prints the `O`, `N`, `M`, `J` and `P` lines the stubs imply, and without the `macmon` stub it prints no `J` line and still exits 0. See them fail against an empty script.
  - Against `true` as the script: the 6 tests fail. Running the implemented script by hand on this machine (78 processes, 2.3 KB, 17 ms) showed `T	83,125`: `awk`'s `printf` follows the session's Spanish locale. Added a test that runs the script with `LC_ALL=es_ES.UTF-8` and expects 54.25; it failed until the script exported `LC_ALL=C`.
- [x] 4.4 Implement `statsScript()` (design D4, D5), with `root` quoted by `shQuote` and nothing else from outside, and extending `PATH` with `EXTRA_PATH` for `macmon`; verify 4.3 passes with `pnpm --filter server test`.
- [x] 4.5 Write failing tests for `MachineStatsReader` (design D2) with a fake host (an `EventEmitter` with `exec.shell` answering canned outputs) and `mock.timers` of `node:test`: a host turning `ok` is read at once, again 1 s later, then every 5 s; a reading still running is never overlapped; a failed reading keeps the last one reported, and after 30 s without success the reader reports `null`; a host turning `error` cancels the timer and reports `null`; `stop()` cancels the timer and no reading follows; each `shell` call carries a 4 s timeout. See them fail.
  - Against an empty reader: the 6 tests fail. Reviewing the implementation found one more case: a machine that disconnects and reconnects while a reading of before runs was never read again (the reconnection's first reading waited for that one, which then scheduled nothing). Added «a machine that reconnects while a reading of before is running is read as soon as that one ends»; it failed until the reading that ends starts the reconnected machine's first one.
- [x] 4.6 Implement `MachineStatsReader`; verify 4.5 passes with `pnpm --filter server test`.
- [x] 4.7 See each test of the group fail for the right reason by breaking the code it guards (drop the 1 s follow-up, compute the process share from the hub clock on Linux, skip the 30 s cut), then restore it; record what failed here.
  - Without the 1 s follow-up: «read when it connects, again a second later…», «a failed reading keeps the last one…» and «a stopped reader…» fail (each expects the second reading at 1 s). Process share from the hub clock on Linux: «on Linux the CPU use is the busy share of the ticks…» fails. Without the 30 s cut: «a failed reading keeps the last one, and after 30 s…» fails. Restored: 32 of 32 pass.
- [x] 4.8 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 5. Wiring and broadcast

- [x] 5.1 In `server/src/index.ts`, construct a `MachineStatsReader` per machine in `attachHost`, keep the last reading of each machine in a map, broadcast `{ t: 'machineStats' }` on every report (deleting the map entry on `null`), stop the reader and broadcast `null` in `detachHost` before `removeAllListeners()`, and send one `machineStats` message per machine with a reading in the `/ws` snapshot after the tree (design D1, D2); verify `pnpm --filter server typecheck` passes.
  - The typecheck showed that 3.1 had put the `machineStats` variant in `ClientMessage` instead of `ServerMessage`; moved it to `ServerMessage` in this group.
- [x] 5.2 Boot smoke test: start an isolated hub (its own `dataDir`, its own `TMUX_TMPDIR`, a `local` machine whose `tmux` runs `tmux -f /dev/null` on its own socket, as the testing standards say), wait for its ready log line, connect to `/ws` and check that a `machineStats` message for the local machine arrives within 2 s, then stop it; record the result here.
  - Hub on a loopback port with its own `dataDir`, `HOME` and `TMUX_TMPDIR`, the local machine's `tmux` a wrapper running `tmux -f /dev/null -S ./tsock`. It logged «escuchando en…» and no warning or error. The `/ws` client got the snapshot's `machineStats` at +10 ms (memory, 78 °C, 8 cores, 5 processes by memory, no CPU) and the follow-up reading at +715 ms with `cpu` 5.7 and the processes by CPU. Hub and test tmux stopped afterwards.
- [x] 5.3 Audit every producer and consumer of the new `machineStats` message and of `MachineStats` (`grep -rn "machineStats\|MachineStats" server shared web trello-extension`): the producer is `index.ts` (reports and snapshot), the consumer `web/src/ws.ts`; confirm the trello extension does not read `ServerMessage`; record the list here.
  - Producer: `server/src/index.ts` (`broadcastStats` from each reader's report and from `detachHost`; the `/ws` snapshot). Type: `shared/types.ts` (`MachineStats`, the `ServerMessage` variant), built by `computeStats` in `server/src/machine-stats.ts` and read by `shared/machine-stats.ts`. Consumer: `web/src/ws.ts`, added in 6.1. `trello-extension/src` does not import `ServerMessage`.
- [x] 5.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 6. The load line and its detail in the panel

- [x] 6.1 Add the `machineStats` signal (`Record<string, MachineStats>`) to `web/src/state.ts` and its `case` in `web/src/ws.ts` (set on a reading, delete on `null`); verify `pnpm --filter web typecheck` passes.
  - The `welcome` case also empties the signal: after a reconnection the snapshot brings every machine's reading again, so a machine removed meanwhile keeps none.
- [x] 6.2 Add `statsTip(hostId)` and `showHoverTip(key, el, render)` to `web/src/components/HoverTip.tsx` (design D7): the tip lists «CPU» with the top 5 by CPU and their `formatPct`, «Memoria» with the top 5 by memory and their `formatGB`, «X GB disponibles de Y GB» and «n núcleos», leaves out a list it lacks, and returns `null` when the reading is gone; verify `pnpm --filter web typecheck` passes.
- [x] 6.3 Add a `MachineLoad` component to `web/src/components/Tree.tsx`, rendered after `.host-head` in both header forms when the host is `ok` and has a reading, with the items of `statsItems` joined by « · », the high ones with the `load-high` class; hover through `useHoverTip(\`stats:${host.id}\`, statsTip(host.id))`; a touch `click` calls `showHoverTip`. Add its styles to `web/src/styles.css` (small, dim, the high items in the warning colour custom property and bold, both themes); verify `pnpm --filter web typecheck` passes.
- [x] 6.4 Check by hand against the isolated hub of 5.2 with the Vite dev server, on a wide viewport and on a 412 px one with touch emulation: the line under the machine (and under «Espacios» with a single machine), CPU appearing a second after connecting, the tooltip after a 0.2 s rest with both lists, the memory and the cores, the tooltip following a new reading, a tap opening the detail without folding the machine and the next tap closing it, a high value (forced through a stub reading) in colour and bold, and no line once the machine shows «sin conexión». Record what was seen here.
  - Isolated hub with two machines: the local one (own tmux socket, `-f /dev/null`) and «box» behind a fake `ssh` whose load reading is a stub (95 % CPU, 94 % memory, 85 °C) and which refuses connections while a flag file exists. At 1280 px: «CPU 12 % · Mem 23 % · 75 °C» under «Local» and the three values of «box» in the warning colour and bold. The « · » between them came out highlighted too; moved the separators out of the highlighted spans (`LoadItems`). Resting the mouse on «box»'s line showed «CPU 95 % · Mem 94 % · 85 °C», «8 núcleos», «1,0 GB disponibles de 16,0 GB», and the two lists (node 40 %, postgres 25 %…; node 2,0 GB, postgres 1,5 GB…). The tooltip of «Local» read 9 % / 74 °C and 6 s later 6 % / 70 °C without moving the mouse. With «box» unreachable it showed «sin conexión» and no line. CPU arrived 0.7 s after connecting (5.2).
  - At 412×915 with touch emulation (CDP taps): a tap on «box»'s line showed its detail and the machine stayed unfolded; a tap elsewhere closed it. A tap on the line right after that did not open it: the «closed by this same tap» guard did not check where the closing tap landed. Fixed (`showHoverTip` skips only when that tap was on the line itself); then a tap opened it again and a second tap on the line closed it.
  - With a single machine the line showed under «Espacios», indented as under a machine's name; aligned it with the title (`.host-load.solo`).
  - Light theme not checked by hand: the line and the highlight use only theme custom properties (`--overlay1`, `--peach`).
- [x] 6.5 Commit the group with `/ka:commit` once `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 7. Run tests, typecheck and lint

- [x] 7.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` and verify they pass.
  - Server tests: 670 pass, 0 fail; both typechecks exit 0.
- [x] 7.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.
  - `ka scope` lists both. `ka features-check` exits 0 with the 10 `machine-stats` requirements pending for the catalogue step; `ka docs-check` exits 0 with no dead reference.

## 8. Documentation and changelog

- [x] 8.1 Run `/ka:update-docs` (a new websocket message and a flow visible to the end user) and add a changelog entry with `/ka:changelog`; mention in it that a Mac shows its temperature only with `macmon` installed.
  - `docs/dev-standards/server-standards.md` › Conventions: one line on what the hub reads of the machine itself going into `MachineStatsReader`'s script, apart from the poll, as its own `machineStats` message; and `LC_ALL=C` for a script that prints decimal numbers. `docs/dev-standards/web-standards.md` › Conventions: `showHoverTip` for a detail a touch screen needs too; › Testing: `machine-stats.ts` among the `shared/` modules tested from `server`. Changelog entry: `added`, scope `web`, Issue 106, with the `macmon` note. Nothing renamed or removed, so no stale reference to look for.
- [x] 8.2 Commit the group with `/ka:commit`.
- [x] 8.3 Update `README.md` (from the adversarial review, finding MEDIUM): a line in «Todas tus máquinas en un solo panel» on the load under each machine, its highlight, its detail on hover or tap and the reduced header; and the optional `macmon` of a Mac, in that line and in the machines' setup details.
  - «Carga de cada máquina» added after «Detalles al pasar el ratón»; a «macOS» bullet added to the «Linux, WSL…» details of «Añade tus máquinas», whose summary now starts with macOS.
- [x] 8.4 Commit the README with `/ka:commit`.

## 9. Review loop

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - 10/10 requirements implemented (`server/src/machine-stats.ts`, `shared/machine-stats.ts`, `server/src/index.ts`, `web/src/components/Tree.tsx` `MachineLoad`, `web/src/components/HoverTip.tsx` `statsTip`/`showHoverTip`); the hub's scenarios are covered by `server/src/machine-stats.test.ts`, the panel's by the hand check of 6.4. D1–D7 followed. One warning fixed in the artifacts: D7 said the touch is recorded on `pointerdown`, the code records it on `pointerup`. One suggestion applied: `psSeconds` is no longer exported (only `parseStats` uses it). The adversarial review's decision (applies: a new message payload and new wiring) matches the diff. Remaining tasks are the review loop, the catalogue and the human review.
- [x] 9.2 Run `/ka:adversarial-review machine-stats`: it applies because the change adds a websocket message payload (`machineStats`) and changes the hub's dependency wiring (a reader per machine started in `attachHost` and stopped in `detachHost`).
  - One MEDIUM: the README did not tell the new line nor the optional `macmon` of a Mac; fixed through task 8.3. Six LOW, not blocking: the macOS interval includes the SSH latency; machines are read with no panel open; `k10temp`'s Tctl offset on older Ryzen reads high; the line opens its detail with a touch or the mouse but not from the keyboard; non-null assertions in the tests; the `index.ts` wiring has no automated test (the boot smoke test of 5.2 covers it). The README fix touches no payload, wiring or migration, so the review does not run again.
- [x] 9.3 Open the pull request with `/ka:commit --pr`.
  - PR #107; the changelog entry references it.
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, 754b145): 0 blockers, 2 suggestions, 2 nitpicks; the gate passes. `ka-evaluator`: R1-01 (the Linux script tests depend on the host's `uname`) 5, listed in the PR's final comment; R1-02 (the load line does nothing from the keyboard) 4, dropped. No follow-up work item.

## 10. Feature catalogue

- [x] 10.1 Run `/ka:update-features machine-stats` for the new `machine-stats` requirements.
  - New area «Carga de las máquinas» at the end of `docs/FEATURES.md`, with its index line and one section per requirement (10).
- [x] 10.2 Run `ka features-check --strict` and verify it exits 0.
  - Exit 0: 187 sections verified.
- [x] 10.3 Commit the catalogue with `/ka:commit`.

## 11. E2E pipeline

- [x] 11.1 The project has no E2E suite: this step does not apply.

## 12. Human review

- [x] 12.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.
  - The owner takes PR #107 as good, without a manual review (2026-12-01).

## 13. features-check before the archive

- [x] 13.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.
  - Exit 0: 187 sections verified.

## Workflow follow-up

- After the approval: `/opsx:archive`, commit the archive moves with `/ka:commit`, check the pull request's head, merge with `--squash`, follow the deploy, then offer the issue comment and the worktree removal.
