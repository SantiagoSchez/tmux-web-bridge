# Tasks

## 1. Branch

- [x] 1.1 Create the branch `feature/123-uso-del-disco-y-elegir-que-valores-se-muestran` in its own worktree with `/ka:git-worktree create` (the issue's slug shortened to fit 64 characters) and verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read `server/src/machine-stats.test.ts` (the load formats of `shared/machine-stats.ts`, the script, `parseStats`, `computeStats` and `MachineStatsReader`) and `server/src/settings.test.ts` (the hub settings), and confirm what still describes the intended behaviour; the web layer has no tests. Record one line per module: «tests up to date» or «tests updated/added in this change».
  - `shared/machine-stats.ts` (tested in `server/src/machine-stats.test.ts`): tests updated/added in this change; the line, high-value and format tests are up to date, the disk item, the detail's disk row, `visibleStats` and `sanitizeStatsShow` have none.
  - `server/src/machine-stats.ts`, script, `parseStats` and `computeStats`: tests updated/added in this change; the existing ones are up to date, the `D` lines and the script built from the visible values have none.
  - `server/src/machine-stats.ts`, `MachineStatsReader`: tests updated/added in this change; the tests that configure `enabled` describe the removed switch and are rewritten to `show`.
  - `server/src/settings.ts` (tested in `server/src/settings.test.ts`): tests updated/added in this change; «a new hub reads the machines' load every 5 s», «the machines' load takes a boolean…» and «a settings file with a broken machines' load…» assert `machineStats`, which goes away.
  - `web/src/components/Settings.tsx`, `Tree.tsx`, `HoverTip.tsx`, `icons.tsx`: the web layer has no tests; checked by hand in 6.3.

## 3. Visible values in the hub's settings

- [x] 3.1 Add to `server/src/settings.test.ts` failing tests: a saved `settings.json` without `machineStatsShow` loads all four visible; one with `machineStats: false` and no `machineStatsShow` loads all four hidden; the loaded state, and the file after the next save, hold no `machineStats`; a saved value with a non-boolean key keeps that key at its default; an update with `{ machineStatsShow: { cpu: false, mem: true, temp: true, disk: true } }` keeps it and one with a non-boolean key leaves that key as it was. See them fail with `pnpm --filter server test`.
- [x] 3.2 Add `MachineStatsShow` and `HubSettings.machineStatsShow` to `shared/types.ts` and remove `HubSettings.machineStats`; add `sanitizeStatsShow` to `shared/machine-stats.ts`; write the default, load (with the old switch's migration) and update of `server/src/settings.ts` (design D3); update the existing settings tests that set `machineStats`; verify the tests pass.
- [x] 3.3 Add to `server/src/machine-stats.test.ts` failing tests for `visibleStats`: CPU hidden drops `cpu`, `topCpu` and `cores`; memory hidden drops `memTotal`, `memAvailable` and `topMem`; temperature hidden drops `temp`; disk hidden drops `disks`; all visible returns every field. See them fail.
- [x] 3.4 Implement `visibleStats` in `shared/machine-stats.ts` and verify the tests pass.
- [x] 3.5 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; the commit carries the change's OpenSpec artifacts.

## 4. Reading the disks

- [x] 4.1 Add to `server/src/machine-stats.test.ts` failing tests for `parseStats` on `D` lines and for `pickDisks`: a Linux `df -P -k` output with `/` on `/dev/sda2`, `/mnt/data` on `/dev/sdb1`, `tmpfs` on `/run`, a snap on `/dev/loop3` and `/dev/sdb1` bound again on `/mnt/data/www` gives `/` (main) then `/mnt/data`, in bytes; a ZFS root (`tank/containers/dev` on `/`) gives `/` as main; a mount point with a space survives; a macOS output with `/`, `/System/Volumes/VM`, `/System/Volumes/Preboot`, `/System/Volumes/Data`, `/Volumes/Backup`, `/Volumes/.timemachine/…` and `map auto_home` gives `/System/Volumes/Data` (main) then `/Volumes/Backup`; a Mac without the data volume takes `/` as main. See them fail.
- [x] 4.2 Implement the `D` parsing and `pickDisks` in `server/src/machine-stats.ts`, `DiskUse` and `MachineStats.disks` in `shared/types.ts`, and the copy into `computeStats` (design D1); verify the tests pass, including one that `computeStats` carries the disks on the first reading.
- [x] 4.3 Add failing script tests run with `/bin/sh` against a fake `df` on `PATH`: on Linux and macOS the script prints a `D` line per row of `df` (header left out) and calls `df` with `-P -k -l`; on Linux it goes through `timeout 2` when `timeout` exists and runs `df` directly when it does not; a failing `df` leaves every other line. See them fail.
- [x] 4.4 Add the `df` lines to `statsScript` (design D1 and D2) and verify the tests pass.
- [x] 4.5 Add failing tests for `diskUse` and the line's disk item: 60 GB used and 35 GB available give 63 %; `statsItems` ends with «Disco 72 %» after the temperature; above 90 % the item is high, at 90 % it is not; without disks there is no item. Also for the detail's row text: «45,0 GB usados de 78,2 GB · 61 %». See them fail.
- [x] 4.6 Implement `diskUse`, `diskText` and the `disk` item of `statsItems` in `shared/machine-stats.ts` (design D6) and verify the tests pass.
- [x] 4.7 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 5. Reading only the visible values

- [x] 5.1 Add failing script tests for `statsScript(root, show)`: with the disk hidden it never calls the fake `df`; with the temperature hidden it reads no sensor and never calls a fake `macmon`; with the memory hidden it prints no `M` line; with the CPU hidden no `N` or `C` line; with CPU and memory hidden no `P` line; `O` always. See them fail.
- [x] 5.2 Build `statsScript` from `show` (design D4) and verify the tests pass.
- [x] 5.3 Rewrite the reader tests that configure `enabled` to configure `show` (all hidden where they turned the load off, any visible where they turned it on), keeping what each asserts, then add failing reader tests through the fake host of `machine-stats.test.ts`: a reading never carries a hidden value (on a macOS output with the CPU hidden, no `cpu`, `topCpu` or `cores`); `configure` with every value hidden reports `null` and runs no more readings; ticking a value again reads at once and 1 second later, without reporting `null` in between; removing a value keeps the waiting reading's time and the next script leaves its command out. See them fail.
- [x] 5.4 Make `StatsConfig` `{ show, intervalMs }` and implement it in `MachineStatsReader` (design D5); build it from `machineStatsShow` in `statsConfig` of `server/src/index.ts`; verify the tests pass and `grep -rn "machineStats\b" server/src shared web/src` finds no use of the removed setting.
  - 75 load tests pass; the server typecheck exits 0. The grep finds the removed setting only in the loader's migration (`machineStats: oldSwitch`), its tests, and `web/src/components/Settings.tsx`, which task 6.1 rewrites; every other hit is the `machineStats` message or the panel's signal of the same name.
- [x] 5.5 Audit the payloads: list every producer and consumer of `MachineStats` and of `HubSettings` (`grep -rn "MachineStats\|HubSettings\|machineStats" server/src web/src shared trello-extension`) and confirm each handles `disks` and `machineStatsShow` or does not need to; record the list here.
  - `MachineStats`: produced by `MachineStatsReader` (`computeStats`, then `visibleStats`); passed on unchanged by `broadcastStats` and the `/ws` snapshot (`lastStats`) in `server/src/index.ts` and stored by `web/src/ws.ts` in the `machineStats` signal; read by `HostLine` (`Tree.tsx`) and `statsTip` (`HoverTip.tsx`), both updated in 6.2. `trello-extension` does not use it.
  - `HubSettings`: produced by `SettingsStore` (`server/src/settings.ts`, updated); read in `server/src/index.ts` by `statsConfig` (updated) and the settings broadcast and snapshot (unchanged); stored by `web/src/ws.ts` in `hubSettings`. Of its readers in `web/src` (`Settings.tsx`, `Tree.tsx`, `HoverTip.tsx`, `state.ts`, `menus.ts`, `dictation.ts`, `Machines.tsx`, `Mic.tsx`, `KeybarSettings.tsx`, `Folders.tsx`, `ShortcutSettings.tsx`, `AccountRotation.tsx`, `Scheduled.tsx`, `Trello.tsx`, `ExtToken.tsx`, `Header.tsx`, `Dialogs.tsx`, `WindowView.tsx`, `TerminalView.tsx`), only `Settings.tsx` read `machineStats` (rewritten in 6.1); `Tree.tsx` and `HoverTip.tsx` start reading `machineStatsShow` in 6.2. `trello-extension` does not use it.
- [x] 5.6 Boot smoke test (design D8): start an isolated hub (its own `TMUX_TMPDIR`, a `local` machine with `tmux -f /dev/null`, no `TMUX`/`TMUX_PANE`), wait for its ready log line, check that a websocket client receives a `machineStats` with `disks`, then send `machineStatsShow` with the disk hidden and check that the next reading has no `disks`; stop it and record the result here.
  - The hub (own data, `HOME`, short `TMUX_TMPDIR`, a `local` machine with a `tmux -f /dev/null` wrapper, started from a `settings.json` with `machineStats: true` and no choice of values) printed «tmux-web-bridge escuchando en …». A websocket client got a `machineStats` with `disks` `[["/", main]]`, sent `machineStatsShow` with the disk hidden, and the next reading came without `disks` (keys `at,cpu,topCpu,cores,memTotal,memAvailable,topMem,temp`). The saved file holds `machineStatsShow` and no `machineStats`. The hub and the test tmux server were stopped, and none was left.
- [x] 5.7 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 6. The panel

- [x] 6.1 In `web/src/components/Settings.tsx`, replace the «Carga de las máquinas» switch with its section of four checkboxes «CPU», «Memoria», «Temperatura» and «Disco», each sending the whole `machineStatsShow`, followed by «Cada cuánto se lee» while at least one is ticked (design D6); verify `pnpm --filter web typecheck` passes.
- [x] 6.2 Add `IconSpaces` to `web/src/components/icons.tsx` and write the connected state of `HostLine` in `web/src/components/Tree.tsx` as the icon and the number with «N espacios» («1 espacio») in a `visually-hidden` span (design D7), with its size in `web/src/styles.css`; update `HostLine`'s comment. In `Tree.tsx`, filter the reading with `visibleStats` before `statsItems`; in `web/src/components/HoverTip.tsx`, filter it in `statsTip` and add the «Discos» list with the high rows set apart (`ProcList` with an optional `high` per row); verify `pnpm --filter web typecheck` passes.
- [x] 6.3 Check by hand, against an isolated hub with a fake ssh machine (Linux and macOS stubs), on a phone-sized and a wide viewport: the line ends with «Disco n %»; the tooltip lists the disks; a disk above 90 % shows set apart; unticking each checkbox hides its value at once from the line and the tooltip; unticking all four leaves the state alone; ticking «Disco» again brings it back without waiting the interval; «Cada cuánto se lee» hides with all four unticked; the line shows the spaces icon and the number, «1» for one space, and a screen reader (the accessibility tree) reads «3 espacios»; a hub started from a `settings.json` with `machineStats: false` shows the four unticked and reads nothing. Record what was seen here.
  - Seen, on an isolated hub with a local Linux machine and a fake ssh «mac» (macOS stubs, its data volume at 95 %, `/Volumes/Backup` at 50 %), at 1280×800 and 390×844:
    - The accessibility tree reads «3 espacios · CPU … · Disco 61 %» and «1 espacio · … · Disco 95 %»; the line shows the spaces icon and the number.
    - The tooltip lists «Discos»: «/System/Volumes/Data 880,0 GB usados de 926,4 GB · 95 %» set apart in the warning colour, then «/Volumes/Backup».
    - Unticking «Temperatura» removes «°C» from the line and the tooltip at once; with all four unticked the lines hold the state alone and «Cada cuánto se lee» hides; ticking «Disco» again brings «Disco n %» back within 2 s with the interval at 30 s.
    - On the desktop sidebar (about 340 px) the four values were cut with «…»: the line now starts under the chevron (design D7) and both lines fit whole; on the phone they fit too, «Disco 95 %» in the warning colour and bold.
    - A hub started from `{"machineStats": false}` shows «CPU», «Memoria», «Temperatura» and «Disco» unticked, no «Cada cuánto se lee», lines with the state alone, and the fake ssh logged no reading in 16 s.
- [x] 6.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter web typecheck` pass.

## 6b. Fix of the adversarial review

- [x] 6b.1 In `web/src/components/Settings.tsx`, build each checkbox's `machineStatsShow` from `hubSettings.value` when it changes and write it into `hubSettings` right before `hub.send` (design D6), so that two boxes changed before the hub's broadcast do not undo each other; verify `pnpm --filter web typecheck` passes.
- [x] 6b.2 In `server/src/machine-stats.test.ts`, make «a reading never carries a hidden value, even the CPU a Mac computes from its processes» assert the two reports before checking each, so that no report cannot pass it; see it fail with the reports' count wrong, then pass.
  - With 3 expected it failed («expected: 3, actual: 2»); with 2 it passes.
- [x] 6b.3 Check by hand, against the isolated hub, that unticking «CPU» and «Temperatura» in a row, faster than the broadcast, leaves both unticked and both values hidden; record what was seen here.
  - Clicking «CPU» and «Temperatura» in one browser task, before any broadcast could come back, left both unticked; the hub saved `cpu: false, mem: true, temp: false, disk: true`, and the lines read «3 espacios · Mem 15 % · Disco 61 %» and «1 espacio · Mem 71 % · Disco 95 %».
- [x] 6b.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter web typecheck` pass.

## 6c. Fix of review round 1

- [x] 6c.1 In `server/src/machine-stats.test.ts`, add a reader test: with every value shown but the disk, a Linux machine read twice, ticking «Disco» gives a reading at once that carries the CPU use and the disks, with no follow-up 1 second later (requirement «A value shown again is read at once», scenario «Another value shown while the CPU shows»); see it fail.
  - It replaces «a value shown again reads at once and 1 s later…», which pinned the follow-up this fix removes. It failed before the fix (no CPU use in the immediate reading). A second test, «the CPU shown again has no sample to compare with…», pins the follow-up when the CPU itself comes back; it failed with the sample always kept.
- [x] 6c.2 In `MachineStatsReader.configure` (`server/src/machine-stats.ts`), keep the previous sample when a value is added while the CPU showed before and still shows, and drop it otherwise (design D5); update the method's comment; verify the test passes and `pnpm --filter server test` passes.
  - 722 tests pass; `pnpm --filter server typecheck` passes.
- [x] 6c.3 In `showStat` (`web/src/components/Settings.tsx`), write and send only while `wsStatus` is open; otherwise return the box to its value and show the error toast «Sin conexión con el servidor central: no se ha cambiado» (design D6); verify `pnpm --filter web typecheck` passes.
  - Typecheck passes. The review's nitpick on the value's class in `HoverTip.tsx` is fixed with it; `.solo` stays, `.tree.compact .host-line:not(.solo)` still uses it, and `ka changelog add` drops the description's final period itself.
- [x] 6c.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter web typecheck` pass.
- [x] 6c.5 Check by hand, against the isolated hub, at 390×844 and 1280×800: with Ajustes › Máquinas open and the hub stopped, a tap on «Disco» shows the toast «Sin conexión con el servidor central: no se ha cambiado» and the box keeps its value; with the hub back and the panel reconnected, nothing changed, and a tap on «Disco» does change it. Record what was seen here.
  - At 390×844, all four ticked: with the hub stopped, a tap on «Disco» showed the toast «Sin conexión con el servidor central: no se ha cambiado» and «Disco» stayed ticked; with the hub back and the panel reconnected the four were still ticked, and a tap on «Disco» unticked it and the hub saved `disk: false`.
  - At 1280×800, «Disco» unticked: with the hub stopped, a tap showed the same toast and «Disco» stayed unticked; with the hub back (started with that same saved choice) it was still unticked, and a tap ticked it and the hub saved `disk: true`.
- [x] 6c.6 Commit the record with `/ka:commit`.

## 7. Tests, typecheck and checks

- [x] 7.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck` and verify both pass.
- [x] 7.2 Run `pnpm --filter web typecheck` and verify it passes.
- [x] 7.3 Run `ka scope`, then `ka features-check` and `ka docs-check` where they apply, and record each result or why it does not apply.
  - `ka scope`: 18 paths changed; both checks apply. `ka features-check` exits 0 with 6 pending sections (the old switch's, and the five new requirements), which group 10 writes. `ka docs-check` exits 0, no dead reference. The server's 721 tests and both typechecks pass.

## 8. Documentation and changelog

- [x] 8.1 Update the server standards' line on what the hub reads of the machine (`docs/dev-standards/server-standards.md`: the disks, and the script built from the visible values) and the web standards' list of what `shared/machine-stats.ts` holds, with `/ka:update-docs`; correct the README where it lists the load's values, names «Carga de las máquinas» or quotes «N espacios»; record each file changed.
  - `docs/dev-standards/server-standards.md`: the reading's line names the disks, `machineStatsShow`, the script built from the values that show and `visibleStats`.
  - `docs/dev-standards/web-standards.md`: the `machine-stats.ts` entry names the disks and `visibleStats`.
  - `README.md`: «Carga de cada máquina» describes the disk, the four checkboxes and the spaces icon; the macOS note says that without `macmon` the line shows the CPU, the memory and the disk.
- [x] 8.2 Add a changelog entry with `/ka:changelog` (type `added`, Issue 123) and verify the file it writes.
  - `changelogs/unreleased/20261201T202648031-feature-123-uso-del-disco-y-elegir-que-valores-se-muestran.json`: `added`, `web`, Issue 123, read back.
- [x] 8.3 Commit the group with `/ka:commit`.

## 9. Review loop

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - 30/41 tasks done, the 11 left are the review loop, the catalogue, the human review and the archive. The 5 ADDED and 5 MODIFIED requirements of `machine-stats` and the 3 MODIFIED of `machine-head` are implemented; their server scenarios have tests in `server/src/machine-stats.test.ts` and `server/src/settings.test.ts`, and the panel's were checked by hand (6.3). The REMOVED switch is gone from `Settings.tsx`, `settings.ts` and `index.ts`, its saved key migrated. D1 to D8 followed; D7 now records the line starting under the chevron. No issue to fix; the adversarial review decision still holds (payload, settings migration and wiring changed).
- [x] 9.2 Run `/ka:adversarial-review machine-stats-disk-and-visible-values`: it applies because the change alters the `MachineStats` message payload and the `HubSettings` payload (removing `machineStats`, with the migration of the saved setting), and the readers' wiring in `server/src/index.ts`.
  - One MEDIUM: two checkboxes changed before the hub's broadcast undid each other; fixed through D6 and group 6b. Six LOW: the test without a count and task 2.1 left unticked, fixed in 6b; left as they are, not blocking: a Docker container's bind-mounted `/etc/hosts` listed as a disk, read-only volumes (a mounted DMG, a CD) listed at 100 %, a hung local mount on macOS failing each reading without a time limit on `df`, and the unchecked key casts (`Object.keys(...) as …`). The fix sends the same payload and touches no wiring nor migration, so the review does not run again.
- [x] 9.3 Open the pull request with `/ka:commit --pr`. PR #124.
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and the pending suggestions went through `ka-evaluator`.
  - Round 1 (full, `3b1818e`): 2 REQUIRED (the CPU dropped from the immediate reading when another value was shown; the checkboxes did not check `wsStatus`), fixed in group 6c. Round 2 (incremental, `31336d0`): both resolved, 1 REQUIRED (the no-connection fix not checked by hand), fixed in 6c.5. Round 3 (final, `cb43084`): approved, no new finding. `ka review-rounds gate` passes on `cb43084`. The suggestion R1-03 (a shared list of the four keys) scored 3 and is dropped.

## 10. Feature catalogue

- [x] 10.1 Run `/ka:update-features machine-stats-disk-and-visible-values` to update the machines' load and machine head sections of `docs/FEATURES.md`.
- [x] 10.2 Run `ka features-check --strict` and verify it exits 0.
- [x] 10.3 Commit it with `/ka:commit`.

## 11. E2E pipeline

- [x] 11.1 The project has no E2E suite; this step does not apply.

## 12. Human review

- [x] 12.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.
  - The owner takes PR #124 as good without a manual review (2026-12-01).

## 13. features-check before the archive

- [x] 13.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.

## Workflow follow-up

- Archive the change with `/opsx:archive`, commit the archive with `/ka:commit`, merge the pull request with `squash` once its head matches the last push, follow the deploy, and offer the issue comment and the worktree removal.
