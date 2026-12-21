# Tasks

## 1. Create the branch
<!-- ka-step: 1 -->

- [x] 1.1 Create `feature/221-seccion-de-ajustes-para-openspec-con-interruptor` from `master` in its own worktree with `/ka:git-worktree create`, and verify `git branch --show-current` prints it

## 2. Review the existing tests
<!-- ka-step: 2 -->

- [x] 2.1 Read `server/src/settings.test.ts`, `server/src/settings-sections.test.ts`, `server/src/git.test.ts`, `server/src/window-tabs.test.ts` and the tests of `GET /api/openspec/changes`, if any, and write one line per module saying «tests up to date» or «tests updated/added in this change»
  - `settings.ts`: tests up to date; tests added in this change (3.2).
  - `git.ts` (`gitScript`, `GitScanner`): tests up to date; tests added in this change (3.3, 3.4).
  - `settings-sections.ts`: tests up to date; tests added in this change (4.2).
  - `window-tabs.ts`: tests up to date; tests added in this change (4.3).
  - `GET /api/openspec/changes`: no HTTP test exists; its 409 is checked by the boot smoke test (3.7).

## 3. Server: the setting, the scanner and the changes' route

- [x] 3.1 Delegate this group to `ka-developer`: layer `server`, tasks 3.2 to 3.7, `design.md` (D1, D4) and the spec deltas of `change-progress` and `change-graph`
- [x] 3.2 Test first in `server/src/settings.test.ts`: a store loaded from a `settings.json` without `openspec` reads it as `true`, `update({ openspec: false })` keeps `false` and saves it, and a non-boolean `openspec` is dropped; then add the documented field `openspec` to `HubSettings` in `shared/types.ts` and its default and validation in `server/src/settings.ts`, and verify the tests pass
- [x] 3.3 Test first in `server/src/git.test.ts`: `gitScript(paths, { changes: false })` run on a throwaway repository with `.claude/ka.json` and `openspec/changes/show-progress/` prints no change line and `parseGit` finds no change for its folder, while the default script still finds «show-progress»; then add the option to `gitScript`, and verify the tests pass
- [x] 3.4 Test first in `server/src/git.test.ts`: a `GitScanner` with a fake `shell` whose reading resolves after the changes were turned off leaves no `changes` on the panes; turning them off drops the panes' `changes` and calls `onChange` at once; turning them on reads again at the next `apply()` without waiting 15 seconds; then implement the setter on `GitScanner`, and verify the tests pass
- [x] 3.5 Add the `openspec` field to `HostMonitor` (`server/src/host.ts`), handed to its scanner, and set it in `server/src/index.ts` at `attachHost` and in `settings.on('change')`, next to `windowTitles`
- [x] 3.6 Make `GET /api/openspec/changes` answer `409 { error: 'OpenSpec está desactivado en Ajustes' }` while `settings.value.openspec` is false, before reading anything, with a test against a listening server if the route is reachable from one in the existing tests, or else by the boot smoke test of 3.7 with `curl`
- [x] 3.7 Boot smoke test (the change touches `index.ts` wiring): start the hub on a loopback port with a throwaway `dataDir`, wait for its ready log line, turn `openspec` off through the websocket or `settings.json`, check that `GET /api/openspec/changes` answers 409, and stop it
- [x] 3.8 Payload audit of `HubSettings`: list every producer and consumer of the `settings` client message and broadcast (`server/src/index.ts`, `web/src/ws.ts`, `web/src/state.ts`, the settings components) and of `PaneInfo.changes`, and confirm each handles `openspec`
  - Producers of the `settings` message: the settings components of `web/src/components/` send partial patches; `server/src/index.ts:730` hands them to `SettingsStore.update()`, which keeps `openspec` only as a boolean. Consumers: the broadcast at `index.ts:483` and the snapshot at `index.ts:680` send the whole `HubSettings`, which `web/src/ws.ts` writes into `hubSettings`; `web` typechecks with the new field.
  - `PaneInfo.changes`: produced only by `GitScanner.apply()` (`server/src/git.ts`), now empty while off; read by `Tree.tsx`, `WindowView.tsx`, `HoverTip.tsx` (through `shared/window-details.ts`), the proposals of `menus.ts` and `ChangeGraph.tsx`, which all show nothing for a pane without changes. «Cambios de OpenSpec» of `menus.ts` and the «Cambios» tab do not depend on it and are handled in group 4. `GET /api/status` does not carry it.
- [x] 3.9 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass; the commit carries the change's OpenSpec artifacts

## 4. Web: the section, the menu and the tab

- [x] 4.1 Delegate this group to `ka-developer`: layers `web` and `server` (for `shared/`), tasks 4.2 to 4.6, `design.md` (D2, D3, D5) and the spec deltas of `settings-screen` and `change-graph`
- [x] 4.2 Test first in `server/src/settings-sections.test.ts`: «OpenSpec» sits in the second block between «Antigravity» and «Dictado», and `sectionValue('openspec', …)` gives «Activado», «Desactivado» or null; then add the section to `SETTINGS_BLOCKS` and `SectionFacts.openspec` in `shared/settings-sections.ts`, and verify the tests pass
- [x] 4.3 Test first in `server/src/window-tabs.test.ts`: `withoutTabs` drops the selected tabs, shows the nearest remaining tab to the left of a dropped shown tab or the terminal, and keeps `shown` when it stays; then add it to `shared/window-tabs.ts`, and verify the tests pass
- [x] 4.4 Add `closeChangeTabs()` to `web/src/windowTabs.ts`, built on `withoutTabs`, and call it from `web/src/ws.ts` when a `settings` message arrives with `openspec: false`
- [x] 4.5 In `web/src/menus.ts`, offer «Cambios de OpenSpec» only when `hubSettings.value?.openspec` is true and the pane has `git`
- [x] 4.6 Add `IconSquareCheck` to `web/src/components/icons.tsx`, its entry in `SECTION_ICONS`, the `openspec` fact in the section facts, and `OpenSpecSettings` in `web/src/components/Settings.tsx`: `ScopeLabel` `all` and one `Toggle` «Mostrar OpenSpec» whose explanation names what it shows (the «☑» lines of the list and «Pendientes», the header buttons, the proposals and «Cambios de OpenSpec» of the window menu, the «Cambios» tab) and that it applies only to repositories with `.claude/ka.json`; verify with `pnpm --filter web typecheck` and by turning it off and on in the dev panel, watching a ka repository's window lose and regain its lines, button, menu entries and open «Cambios» tab
  - Checked in an isolated dev panel (own hub, tmux socket and Vite) on a window of this worktree: on, the list line «☑ 11/35», the graph button, «Propuesta de openspec-settings-switch» and «Cambios de OpenSpec» show and the «Cambios» tab opens; off, all of them go, the open «Cambios» tab closes and the terminal shows, and the endpoint answers 409; on again, they come back at once.
  - `closeTab` now uses `withoutTabs` too, so closing by hand and closing on the switch share one rule.
- [x] 4.7 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 5. Fix of the review before the pull request

- [x] 5.1 Delegate this group to `ka-developer`: layer `web`, findings R1-01, R1-02 and R1-03 of the adversarial review, task 5.4, `design.md` and the spec deltas
- [x] 5.2 R1-01: in the delta of `change-graph`, modify «A window's changes open in one tab» so the menu offers «Cambios de OpenSpec» only while the OpenSpec setting is on, its scenarios kept
- [x] 5.3 R1-02: in the delta of `change-progress`, modify «The active changes of a harness repository are found» and «The changes are read apart from the poll and after each state change» so they hold only while the OpenSpec setting is on, their scenarios kept; run `openspec validate openspec-settings-switch --strict`
- [x] 5.4 R1-03: in `OpenSpecSettings` (`web/src/components/Settings.tsx`), say that the lines and buttons show only in repositories with `.claude/ka.json`, instead of saying the switch affects only those repositories; verify with `pnpm --filter web typecheck`
  - The settings-screen delta now says the same: the explanation says the lines and buttons show only in repositories with `.claude/ka.json`. `/opsx:verify` run again: 9 requirements (4 added, 5 modified) found in the code, no issue.
- [x] 5.5 Commit the group with `/ka:commit` once `pnpm --filter server test`, `pnpm --filter server typecheck` and `pnpm --filter web typecheck` pass

## 6. Fix of round 2

- [x] 6.1 Delegate this group to `ka-developer`: layer `server`, finding R2-01 of round 2 and the nitpick of D3, tasks 6.2 and 6.3, `design.md` (D1, D3) and the delta of `change-progress`
- [x] 6.2 Test first in `server/src/host-offline.test.ts`: a machine that stopped answering, its sessions still held with a pane carrying changes, loses those changes and emits its tree again as soon as `openspec` turns off (scenario «Turning OpenSpec off while a machine does not answer»); see it fail
- [x] 6.3 Make the scanner's callback in `HostMonitor` take the changes out of the held sessions when the machine is not `ok`, without asking the machine anything; verify 6.2 passes
- [x] 6.4 Commit the group with `/ka:commit` once `pnpm --filter server test` and `pnpm --filter server typecheck` pass

## 7. Run tests, typecheck and lint
<!-- ka-step: 4 -->

- [x] 7.1 Run `pnpm --filter server test` and `pnpm --filter server typecheck`, and verify they pass
- [x] 7.2 Run `pnpm --filter web typecheck`, and verify it passes
- [x] 7.3 Run `ka pr-check --before-review` and fix every failure it reports

## 8. Update the documentation and the changelog
<!-- ka-step: 5 -->

- [x] 8.1 Run `/ka:update-docs` for the new hub setting, the 409 of `GET /api/openspec/changes` and the new settings section, and list the sections it changed
  - `docs/dev-standards/server-standards.md`: the `GitScanner` bullet says how a hub setting turns a reading off (`openspec`, `GitScanner.changesOn`, the route's 409).
  - `docs/dev-standards/web-standards.md`: the window tabs bullet says tabs close through `withoutTabs`, by hand or with `closeChangeTabs`.
  - `README.md`: «Cómo va cada cambio de OpenSpec» names «Ajustes › OpenSpec».
- [x] 8.2 Add the changelog entry with `/ka:changelog` (a flow visible to the end user)
- [x] 8.3 Commit the group with `/ka:commit` once `pnpm --filter server test` passes

## 9. Review loop
<!-- ka-step: 6 -->

- [x] 9.1 Run `/opsx:verify` and fix what it reports through the artifacts
  - Verify: 6 requirements (1 added and 3 modified in settings-screen, 1 added each in change-progress and change-graph) found in the code; every scenario covered by a server test or by the dev panel check of 4.6 (menu, closing tabs, the 409); design D1 to D5 followed; no critical issue or warning. The tasks left are the review and closing steps.
- [x] 9.2 Run `/ka:adversarial-review openspec-settings-switch`: it applies because the change has a spec delta. Record its round with `ka review-rounds record <file> --source pre-pr`, triage its suggestions, ask its questions, and fix its blockers in the group «Fix of the review before the pull request»
  - Round recorded (`--source pre-pr`): R1-01 and R1-02 REQUIRED (deltas leaving the old requirements unconditional) and R1-03 NITPICK (the switch's text), no suggestion nor question; all three fixed in group 5 (`552f78e`).
- [x] 9.3 Open the pull request with `/ka:commit --pr`
- [x] 9.4 Run `/ka:review-pr` in rounds as the bounded review loop says, and tick this task once `ka review-rounds gate` passes and the suggestions routed to `follow-up` have been offered
  - Round 1 (`a5246b2`): R2-01 SUGGESTION routed to `fix` (an offline machine kept its changes), fixed in group 6 (`87149b9`); one NITPICK fixed with it. Round 2 (`87149b9`, incremental): no finding. `ka review-rounds gate` passed on `87149b9`; no follow-up to offer.

## 10. Update the feature catalogue
<!-- ka-step: 7 -->

- [x] 10.1 Run `/ka:update-features openspec-settings-switch`
- [x] 10.2 Run `ka features-check --strict` and verify it exits 0
- [x] 10.3 Run `pnpm --filter server test` and commit with `/ka:commit` once it passes

## 11. Green E2E pipeline run
<!-- ka-step: 8 -->

- [x] 11.1 The project has no E2E suite; this step does not apply

## 12. Human review
<!-- ka-step: 9 -->

- [x] 12.1 Run the before-human-review action `Deploy the branch on the hub` (`ka scope` says whether it applies)
  - at c17fee4: deployed on the hub at the owner's yes (deploy run 50817789087, success); before the trial the hub ran v1.50.0.
- [x] 12.2 Ask the owner who reviews the pull request, and record the answer here
  - The owner takes it as good without a manual review (asked on 2026-12-21, with the branch deployed on the hub).

## 13. features-check before the archive
<!-- ka-step: 10 -->

- [x] 13.1 Run `ka features-check --strict` and verify it exits 0, as the last task before `openspec archive`

## Workflow follow-up

- After the approval: `openspec archive openspec-settings-switch -y`, `ka pr-check --archived`, commit the archive moves, merge with `gh pr merge --squash`, the harness feedback and the post-merge actions.
