# Tasks

## 1. Create the branch

- [x] 1.1 Create `feature/108-ajustes-de-la-carga-de-las-maquinas` (the issue's slug shortened to fit 64 characters) in its own worktree with `/ka:git-worktree create`; verify `git branch --show-current` prints it.

## 2. Review the existing tests

- [x] 2.1 Read the tests of every module the change touches (`server/src/machine-stats.ts`, `server/src/settings.ts`, `shared/machine-stats.ts`, `shared/types.ts`, `server/src/index.ts`, `web/src/components/Settings.tsx`, `web/src/styles.css`) and record one line per module saying «tests up to date» or «tests updated/added in this change». The reader test «…then every 5 seconds…» and «…after 30 s without success…» keep describing the default; they stay, and the new behaviour gets tests of its own in groups 3 and 4.
  - `server/src/machine-stats.ts`: tests updated/added in this change (group 4); its 8 reader tests describe a reader with the default settings and stay as they are.
  - `server/src/settings.ts`: tests updated/added in this change (group 3).
  - `shared/machine-stats.ts`: tests up to date (`MACHINE_STATS_INTERVALS` is a constant list; the settings tests exercise it).
  - `shared/types.ts`: tests up to date (type-only).
  - `server/src/index.ts`: tests up to date (wiring has no tests; the boot smoke test of 5.2 covers it).
  - `web/src/components/Settings.tsx`, `web/src/styles.css`: tests up to date (`web` has no test runner; hand check in 6.3).

## 3. The two hub settings

- [x] 3.1 Add `machineStats: boolean` and `machineStatsInterval: number` to `HubSettings` in `shared/types.ts` and `MACHINE_STATS_INTERVALS = [2, 5, 10, 30, 60] as const` to `shared/machine-stats.ts` (design D1); verify `pnpm --filter server typecheck` passes.
- [x] 3.2 Write failing tests in `server/src/settings.test.ts`: a new hub has the load on at 5 s; `update` keeps `false` and 30, ignores `machineStats: "no"`, `machineStatsInterval: 7` and `"5"`, and both values survive a restart; a settings file with `machineStatsInterval: 7` or `machineStats: 1` loads the defaults. See them fail.
  - Without the keys in the defaults, the update or the load: the 3 tests fail on their assertions (`undefined` for a new hub, `false`/30 not kept, the broken file not falling back).
- [x] 3.3 Implement the defaults, `update` and the load in `server/src/settings.ts`; verify 3.2 passes with `pnpm --filter server test`.
- [x] 3.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; this first commit carries the change's OpenSpec artifacts.

## 4. The reader follows the settings

- [x] 4.1 Write failing tests in `server/src/machine-stats.test.ts` for `MachineStatsReader.configure` (design D2), with the fake host and `mock.timers` of the existing reader tests: at 30 s, the reading after the follow-up comes 30 s later and not at 5 s; configured off before the machine connects, a connection runs no reading; turned off while shown, it reports `null` once, cancels the waiting reading and drops a reading under way when it ends; turned on with the machine connected, it reads at once and again 1 s later; turned on with the machine disconnected, it reads nothing; from 60 s to 2 s with the last reading ended 10 s ago, it reads at once; from 5 s to 30 s with the last reading ended 1 s ago, the next reading comes 29 s later; a new interval during the 1 s follow-up leaves the follow-up at 1 s; at 60 s, one failed reading keeps the load and the failure 120 s after the last success reports `null`; `configure` with the same values changes nothing. See them fail.
  - Against the reader without `configure`: the 11 new tests fail (4.3 shows each one failing on its assertion).
- [x] 4.2 Implement `configure` and the interval-aware stale limit in `server/src/machine-stats.ts`, updating the module and class comments that say «every 5 seconds»; verify 4.1 and the existing reader tests pass with `pnpm --filter server test`.
  - The reader now tells the machine's connection (`connected`) from whether it reads (`active`: connected, on and not stopped). 43 of 43 reader tests pass; the server suite 684 of 684.
- [x] 4.3 See the new tests fail for the right reason by breaking the code they guard (ignore the interval in the timer, skip the reschedule on a new interval, keep reading while off, keep 30 s as the stale limit), then restore it; record what failed here.
  - Timer at 5 s whatever the interval: «at a 30 s interval…» and «from 60 s to 2 s…» fail. No reschedule on a new interval: «from 60 s to 2 s…» and «from 5 s to 30 s…» fail. Reading while off: «with the load off…», «turned off, the load is reported gone once…», «turned off while a reading runs…» and «turned on with the machine disconnected…» fail. Stale limit at 30 s: «at a 60 s interval, one failed reading…» fails. Also: rescheduling the follow-up fails «a new interval leaves the follow-up…»; counting the new interval from now fails both reschedule tests; no reading when turned on fails «turned on with the machine connected…»; restarting the reading on every `configure` fails «the same settings again change nothing» (removing only the early return keeps it green, since a reschedule counts from the end of the last reading). Restored: 43 of 43 pass.
- [x] 4.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.
- [x] 4.5 Add a test in `server/src/machine-stats.test.ts` (from the adversarial review, finding LOW): with a regular reading under way, configure 30 s, end the reading, and the next one comes 30 s later, not 5 (design D2: the `finally` of a reading under way schedules with the new interval); see it fail by having `read()` keep the interval it started with, then restore; record it here.
  - «a new interval while a reading runs applies to the reading after it»: with `read()` keeping the interval it started with, it fails (the next reading came at 5 s); restored, 44 of 44 reader tests pass.

## 5. Wiring

- [x] 5.1 In `server/src/index.ts`, configure each reader with the current settings right after creating it in `attachHost`, and every reader in `settings.on('change')` (design D2); verify `pnpm --filter server typecheck` passes.
  - `statsConfig(value)` turns the two keys into the reader's `{ enabled, intervalMs }`; the readers are configured before the settings are broadcast. Typecheck exits 0.
- [x] 5.2 Boot smoke test: start an isolated hub (its own `dataDir`, `HOME` and `TMUX_TMPDIR`, a `local` machine whose `tmux` runs `tmux -f /dev/null` on its own socket, as the testing standards say), wait for its ready log line, connect to `/ws`, check that a `machineStats` reading arrives, send `{ t: 'settings', settings: { machineStats: false } }` and check that `machineStats` with `stats: null` arrives and no reading follows for 6 s, reconnect and check the snapshot holds no `machineStats`, turn it on with `machineStatsInterval: 2` and check readings come every 2 s; then stop it and record the result here.
  - Hub on a loopback port with its own `dataDir`, `HOME` and `TMUX_TMPDIR`, the local machine's `tmux` a wrapper running `tmux -f /dev/null -S ./tsock`. It logged «escuchando en…» and no warning or error. A reading at +61 ms; off: `stats: null` at +112 ms and no reading in the next 6 s; a second panel got no `machineStats` and `settings` with the switch off at 5 s; on at 2 s: readings at 19, 1036, 3052, 5067 and 7083 ms (gaps 1017, 2016, 2015, 2016 ms); an interval of 7 s was ignored (it stayed 2). `settings.json` kept `machineStats: true` and `machineStatsInterval: 2`. Hub and test tmux stopped afterwards.
- [x] 5.3 Audit every producer and consumer of `HubSettings` and of the `settings` message (`grep -rn "HubSettings\|t: 'settings'" server shared web trello-extension`), confirm each handles the two new keys or does not need to, and record the list here.
  - Type: `shared/types.ts` (`HubSettings`, the `settings` variants of `ClientMessage` and `ServerMessage`). Hub: `server/src/settings.ts` (defaults, load, `update`: both keys handled), `server/src/index.ts` (`case 'settings'` calls `update`; the snapshot and `settings.on('change')` send the whole object; the readers take both keys). Panel: `web/src/state.ts` and `web/src/ws.ts` keep the whole object, no change needed; the senders in `Settings.tsx`, `Trello.tsx`, `Machines.tsx`, `ShortcutSettings.tsx`, `KeybarSettings.tsx`, `Folders.tsx` and `AccountRotation.tsx` send partial patches of other keys, no change needed; the two new senders come in 6.1. `trello-extension/src` uses neither.
- [x] 5.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 6. The settings and the line in the panel

- [x] 6.1 In `MachineWideSettings` of `web/src/components/Settings.tsx`, add the `Toggle` «Carga de las máquinas» (its description says that off the hub stops reading the machines) and, while it is on, the `seg` radio group «Cada cuánto se lee» with `MACHINE_STATS_INTERVALS`; update the «Máquinas» hint of the settings list; verify `pnpm --filter web typecheck` passes.
  - The interval is a `setting` section of its own right after the switch, as the dictation's «Tiempo máximo» (there is no style for a choice inside a `Toggle`), with a line on the trade: more often, more current, one more command on each machine. Typecheck exits 0.
- [x] 6.2 Close up `.host-load` and `.host-load.solo` in `web/src/styles.css` so the line starts about 2 px under the machine's name and under «Espacios» (design D3); verify `pnpm --filter web typecheck` passes.
  - Measured first: 11.5 px between the name's text and the line's. The top margin went from -6 px to -15 px (`.host-load.solo` inherits it), and `position: relative` keeps the line above the name's button where they overlap. Typecheck exits 0.
- [x] 6.3 Check by hand against the isolated hub of 5.2 with the Vite dev server, at 1280 px and at 412 px with touch emulation: the gap between the name and the line (measured from the text boxes) in the list of several machines and under «Espacios»; a tap on the line still opens its detail and a tap on the name still folds the machine; the switch off hides every line and the interval choice, and a second browser sees it off; the choice changes the reading rate. Record what was seen here.
  - Isolated hub with the local machine and «box» behind a fake `ssh` (the setup of PR #107's check). Gap from the name's text to the line's text: 2.5 px under «Local» and «box» at 1280 px and at 412 px; 2.4 px under «Espacios» with a single machine.
  - At 412×915 with touch emulation (CDP taps): the centre of «box»'s line lies inside the name's button box; a tap there showed the detail («CPU 95 % · Mem 94 % · 85 °C») and the machine stayed unfolded; a tap elsewhere closed it; a tap on the name folded the machine and a second one unfolded it.
  - Ajustes › Máquinas: «Carga de las máquinas» on and «Cada cuánto se lee» with 5 s marked. Choosing 2 s saved `machineStatsInterval: 2`; turning the switch off saved `machineStats: false`, hid both load lines and the interval choice. A second browser showed no load line and the switch off; turning it on there made the first browser show the switch on with 2 s marked, and both lines back once the settings closed. The reading rate per interval was measured in 5.2 (2 s gaps).
- [x] 6.5 Measure the gap in the «Condensada» list view at 1280 px and at 412 px (from the adversarial review, finding LOW: its name row is 36 px, so the line may nearly touch the name) and, when it is not about 2 px, give `.tree.compact .host-load` the margin that makes it so; record the measure here.
  - Same isolated hub, «Condensada» set in the device's preferences: 0.5 px under «Local» and «box» at 1280 px and at 412 px. `.tree.compact .host-load:not(.solo)` takes a -13 px top margin: 2.5 px at both widths. Under «Espacios» (a single machine) it was already 2.4 px, since its head has no 36 px row.
- [x] 6.4 Commit the group with `/ka:commit` once `pnpm --filter web typecheck`, `pnpm --filter server test` and `pnpm --filter server typecheck` pass.

## 7. Run tests, typecheck and lint

- [x] 7.1 Run `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` and verify they pass.
  - Server tests: 684 pass, 0 fail; both typechecks exit 0.
- [x] 7.2 Run `ka scope`; run `ka features-check` and `ka docs-check` when it lists them, or record them as not applicable.
  - `ka scope` lists both. `ka features-check` exits 0 with 4 pending for the catalogue step (the renamed requirement's old section and three new ones); `ka docs-check` exits 0 with no dead reference.

## 8. Documentation and changelog

- [x] 8.1 Run `/ka:update-docs` (a message payload and a flow visible to the end user change) and add a changelog entry with `/ka:changelog`; update the «Carga de cada máquina» line of `README.md`, which says the load is read every 5 s.
  - `docs/dev-standards/server-standards.md` › Conventions: the `MachineStatsReader` line reads at the interval of the hub's settings while the load is on, through `configure`, instead of every 5 s. `docs/dev-standards/web-standards.md` › Testing: `machine-stats.ts` also holds the intervals the settings offer. `README.md`: «Carga de cada máquina» says 5 s is the default and names the two settings. No other «every 5 s» about the load is left in the documents (two code comments still said it: fixed in 8.3). Changelog entry: `added`, scope `web`, Issue 108.
- [x] 8.2 Commit the group with `/ka:commit`.
- [x] 8.3 Rewrite the comments that still say the load is read every 5 s (from the adversarial review, finding MEDIUM: the `machineStats` variant of `ServerMessage` in `shared/types.ts`, which also omits the null of turning the load off, and the `machineStats` signal in `web/src/state.ts`), correct the note of 8.1, and move the JSDoc of `sanitizeAddresses` in `server/src/settings.ts` back above it (finding LOW); verify with `grep -rn "every 5 s" server shared web` that no comment about the load says it.
  - `shared/types.ts`: the `machineStats` variant reads «on connect, then at the interval of the hub's settings» and lists «the load turned off» among the reasons for null; `web/src/state.ts`: «at the interval of its settings». The JSDoc of `sanitizeAddresses` is back above it. The `grep` finds no «every 5 s» outside the tests.
- [x] 8.4 Commit the fixes of 4.5, 6.5 and 8.3 with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass.

## 9. Review loop

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts.
  - 4/4 requirements implemented (`server/src/machine-stats.ts` `configure`, `server/src/settings.ts`, `server/src/index.ts` `statsConfig`, `web/src/components/Settings.tsx`, `web/src/styles.css`); the hub's scenarios are covered by `machine-stats.test.ts` and `settings.test.ts`, the panel's by the hand check of 6.3 and the boot smoke test of 5.2. D1–D3 followed. One warning fixed in the artifacts: D3 said the line paints above the name's button by document order; the code sets `position: relative` for it. The adversarial review's decision (applies: a payload and the wiring) matches the diff. Remaining tasks are the review loop, the catalogue and the human review.
- [x] 9.2 Run `/ka:adversarial-review machine-stats-settings`: it applies because the change alters a message payload (`HubSettings`, in `{ t: 'settings' }` both ways) and the hub's dependency wiring (the readers configured in `attachHost` and in `settings.on('change')`).
  - One MEDIUM: two code comments still said the load is read every 5 s (the `machineStats` message's, which also missed the null of turning it off, and the panel signal's), against the note of 8.1; fixed through task 8.3. Four LOW: the «Condensada» view left the line 0.5 px under the name (fixed, 6.5); a JSDoc separated from `sanitizeAddresses` (fixed, 8.3); no test of a new interval while a reading runs (added, 4.5); the double casts in the settings tests, which follow the file's existing cases (left as they are). The fixes change comments, CSS and a test, not the payload, the wiring or a migration, so the review does not run again; the checks of 7.1 pass again (685 server tests, both typechecks).
- [x] 9.3 Open the pull request with `/ka:commit --pr`.
  - PR #109; the changelog entry references it.
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says; tick only once `ka review-rounds gate` passes and pending suggestions have gone through `ka-evaluator`.
  - Round 1 (full, 6457690): 1 REQUIRED, 1 NITPICK; the gate shows R1-01 open (fixed in 9.5).
  - Round 2 (incremental, d9cce06): R1-01 and R1-02 resolved; one new NITPICK (the new requirement's last sentence does not repeat that a first reading under way is followed by the 1 s follow-up, which its previous sentence says), dropped. The gate passes on d9cce06; no suggestion is pending, so `ka-evaluator` has nothing to score.
- [x] 9.5 Fix R1-01 of round 1 through the artifacts: the interval requirement did not say that the second reading 1 s after a connection keeps its second, nor that a reading under way is followed at the new interval (design D2 did); re-verify and commit.
  - The delta spec splits the requirement: «The owner chooses how often the load is read» keeps the settings and the choice; the new «A new interval applies to the reading already waiting» holds the reschedule rule, both exceptions and four scenarios. `openspec validate --strict` passes; the proposal counts three new requirements. No code changes: the four scenarios map to «from 60 s to 2 s…», «from 5 s to 30 s…», «a new interval while a reading runs…» and «a new interval leaves the follow-up…», the last one extended to check the reading after the follow-up comes 30 s later (it fails with a 5 s timer). The NITPICK is fixed too: the server standard says `configure` takes the `StatsConfig` that `statsConfig` builds. Server tests: 685 pass.

## 10. Feature catalogue

- [x] 10.1 Run `/ka:update-features machine-stats-settings` for the renamed, modified and added `machine-stats` requirements.
  - In «Carga de las máquinas» of `docs/FEATURES.md`: «Lectura cada 5 segundos» renamed to «Lectura al intervalo elegido», with the new anchor (the delta's RENAMED entry names the pair) and its body rewritten; «Lo que falta se omite solo» takes the two-interval rule; three new sections after the first one: «Apagar la carga», «Cada cuánto se lee» and «Un intervalo nuevo vale desde ya». The area's index line mentions the settings.
- [x] 10.2 Run `ka features-check --strict` and verify it exits 0.
  - Exit 0: 190 sections verified.
- [x] 10.3 Commit the catalogue with `/ka:commit`.

## 11. E2E pipeline

- [x] 11.1 The project has no E2E suite: this step does not apply; record it here.
  - Not applicable: `ka scope` reports no E2E suite.

## 12. Human review

- [x] 12.1 Ask the owner, with `AskUserQuestion`, who reviews the pull request, and record the answer here.
  - The owner takes PR #109 as good, without a manual review (2026-12-01).

## 13. features-check before the archive

- [x] 13.1 Run `ka features-check --strict` as the last task before `/opsx:archive` and verify it exits 0.
  - Exit 0: 190 sections verified.

## Workflow follow-up

- After the approval: `/opsx:archive`, commit the archive moves with `/ka:commit`, check the pull request's head, merge with `--squash`, follow the deploy, then offer the issue comment and the worktree removal.
